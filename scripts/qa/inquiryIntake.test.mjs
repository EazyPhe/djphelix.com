import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { createInquirySender, inquiryIdentity, mapInquiryFields, readManagedIntakeConfig } from '../../src/lib/inquiryIntake.ts';

const endpoint = 'https://intake.example.invalid/api/v1/public/inquiries';
const requestId = 'e7e66467-2b09-4b8c-b3ef-ce50604ba542';
const config = { PUBLIC_INQUIRY_ENDPOINT: endpoint, PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA' };
const acknowledgement = () => Response.json({ received: true, message: 'Ready for review.' }, { status: 202 });
const details = {
  name: ' Guest Name ', email: ' Guest@Example.invalid ', phone: '', eventType: 'Wedding',
  eventDate: '2027-06-12', location: ' Cape Cod ', guestCount: '80', message: ' Please discuss the event. ', website: ''
};
const fields = (overrides = {}) => {
  const form = new FormData();
  for (const [name, value] of Object.entries({ ...details, ...overrides })) form.set(name, value);
  return form;
};

test('managed intake is opt-in and fails closed for partial or unsafe build configuration', () => {
  assert.equal(readManagedIntakeConfig({}), null);
  assert.equal(readManagedIntakeConfig({ PUBLIC_INQUIRY_ENDPOINT: ' ', PUBLIC_TURNSTILE_SITE_KEY: '' }), null);
  assert.deepEqual(readManagedIntakeConfig(config), { endpoint, siteKey: config.PUBLIC_TURNSTILE_SITE_KEY });
  for (const env of [
    { PUBLIC_INQUIRY_ENDPOINT: endpoint }, { PUBLIC_TURNSTILE_SITE_KEY: config.PUBLIC_TURNSTILE_SITE_KEY },
    ...['http://intake.example.invalid/api/v1/public/inquiries', 'https://intake.example.invalid/api/v1/inquiries',
      `${endpoint}/`, `${endpoint}?token=private`, `${endpoint}#fragment`, 'https://user:secret@intake.example.invalid/api/v1/public/inquiries',
      'https://localhost/api/v1/public/inquiries'].map((url) => ({ ...config, PUBLIC_INQUIRY_ENDPOINT: url })),
    { ...config, PUBLIC_TURNSTILE_SITE_KEY: 'bad key' }
  ]) assert.throws(() => readManagedIntakeConfig(env));
});

test('existing field names map to only the public API fields without invented times', () => {
  const payload = mapInquiryFields(fields({ _subject: 'legacy', status: 'qualified', role: 'owner' }), requestId, 'challenge');
  assert.deepEqual(payload, {
    request_id: requestId, name: 'Guest Name', email: 'guest@example.invalid', phone: null,
    event_type: 'Wedding', event_date: '2027-06-12', location: 'Cape Cod', guest_count: 80,
    message: 'Please discuss the event.', website: '', captcha_token: 'challenge'
  });
  assert.equal(mapInquiryFields(fields({ guestCount: '', phone: ' 774-555-0100 ' }), requestId, 'token').guest_count, null);
  assert.equal(mapInquiryFields(fields({ phone: ' 774-555-0100 ' }), requestId, 'token').phone, '774-555-0100');
});

test('invalid dates, bounds, guest numbers, honeypot and missing challenge never send', async () => {
  let sends = 0;
  const sender = createInquirySender(endpoint, requestId, async () => { sends++; return acknowledgement(); });
  for (const values of [
    { name: '' }, { email: 'wrong' }, { eventDate: '2027-02-30' }, { eventType: 'x'.repeat(81) },
    { phone: 'x'.repeat(41) }, { location: 'x'.repeat(501) }, { message: 'x'.repeat(8001) },
    { guestCount: '1.5' }, { guestCount: '100001' }, { guestCount: '0' }, { name: 'bad\u0000name' }, { website: 'autofilled.example' }
  ]) {
    const result = await sender.send(fields(values), 'token');
    assert.equal(result.state, 'error');
    assert.equal(result.attempted, false);
  }
  assert.equal((await sender.send(fields(), '')).state, 'error');
  assert.equal(sends, 0);
});

test('the UTF-8 JSON cap includes the challenge and rejects oversized multibyte messages', async () => {
  let sends = 0;
  const sender = createInquirySender(endpoint, requestId, async () => { sends++; return acknowledgement(); });
  const result = await sender.send(fields({ message: '界'.repeat(6000) }), 't'.repeat(2048));
  assert.equal(result.state, 'error');
  assert.equal(result.attempted, false);
  assert.match(result.message, /too large/);
  assert.equal(sends, 0);
});

test('retry identity survives a page reload while storage contains only a UUID', () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) };
  const first = inquiryIdentity(endpoint, storage, () => requestId);
  const next = inquiryIdentity(endpoint, storage, () => { throw Error('Must reuse the pending identity'); });
  assert.equal(next.id, first.id);
  assert.deepEqual([...data.values()], [requestId]);
  first.clear();
  assert.equal(data.size, 0);
  const blockedStorage = { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); }, removeItem() { throw Error('blocked'); } };
  assert.equal(inquiryIdentity(endpoint, blockedStorage, () => requestId).id, requestId);
});

test('concurrent and acknowledged duplicate submissions make only one private-data POST', async () => {
  let finish;
  const calls = [];
  const sender = createInquirySender(endpoint, requestId, async (url, options) => {
    calls.push({ url, options });
    return new Promise((resolve) => { finish = resolve; });
  });
  const pending = sender.send(fields(), 'token');
  assert.deepEqual(await sender.send(fields(), 'token'), { state: 'busy' });
  finish(acknowledgement());
  assert.equal((await pending).state, 'received');
  assert.equal((await sender.send(fields(), 'new-token')).state, 'received');
  assert.equal(calls.length, 1);
  const { options } = calls[0];
  assert.equal(options.credentials, 'omit');
  assert.equal(options.redirect, 'error');
  assert.deepEqual(Object.keys(options.headers).sort(), ['Accept', 'Content-Type']);
  assert.equal(JSON.parse(options.body).request_id, requestId);
});

test('ambiguous network failure retries the same inquiry ID with a renewed challenge', async () => {
  const bodies = [];
  const sender = createInquirySender(endpoint, requestId, async (_url, options) => {
    bodies.push(JSON.parse(options.body));
    if (bodies.length === 1) throw Error('response lost after possible commit');
    return acknowledgement();
  });
  const uncertain = await sender.send(fields(), 'first-token');
  assert.equal(uncertain.state, 'error');
  assert.match(uncertain.message, /could not be confirmed/);
  assert.equal((await sender.send(fields(), 'fresh-token')).state, 'received');
  assert.equal(bodies[0].request_id, bodies[1].request_id);
  assert.notEqual(bodies[0].captcha_token, bodies[1].captcha_token);
});

test('HTTP failures and malformed acknowledgements never claim receipt or expose server text', async () => {
  for (const status of [200, 202, 403, 404, 409, 413, 422, 429, 500]) {
    const sender = createInquirySender(endpoint, requestId, async () => Response.json({ detail: 'private server text', received: false }, { status }));
    const result = await sender.send(fields(), 'token');
    assert.equal(result.state, 'error');
    assert.equal(result.attempted, true);
    assert.equal(result.message.includes('private server text'), false);
    assert.equal(result.retryable, status !== 409);
  }
  for (const response of [
    new Response('<html>OK</html>', { status: 202, headers: { 'Content-Type': 'text/html' } }),
    new Response('{broken', { status: 202, headers: { 'Content-Type': 'application/json' } }),
    Response.json({ received: true, message: 'x'.repeat(5000) }, { status: 202 }),
    Response.json({ received: true }, { status: 202 })
  ]) assert.equal((await createInquirySender(endpoint, requestId, async () => response).send(fields(), 'token')).state, 'error');
});

test('request timeout aborts without claiming delivery and permits a safe retry', async () => {
  let aborted = false;
  const sender = createInquirySender(endpoint, requestId, (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => { aborted = true; reject(Error('timeout')); });
  }), 5);
  const result = await sender.send(fields(), 'token');
  assert.equal(aborted, true);
  assert.equal(result.state, 'error');
  assert.equal(result.retryable, true);
});

function controllerHarness(fetcher) {
  const node = () => ({ disabled: true, hidden: false, textContent: '', dataset: {}, type: 'button' });
  const nodes = Object.fromEntries(['inquiry-fields', 'booking-submit', 'booking-status', 'inquiry-challenge'].map((key) => [`[data-${key}]`, node()]));
  const listeners = [];
  const data = fields();
  let options;
  let resets = 0;
  const form = {
    dataset: { managedInquiry: endpoint, turnstileSiteKey: config.PUBLIC_TURNSTILE_SITE_KEY },
    querySelector: (key) => nodes[key], addEventListener: (_name, callback) => listeners.push(callback),
    checkValidity: () => true, reportValidity() {}, setAttribute() {}, values: data
  };
  const window = { turnstile: {
    ready: (callback) => callback(), render: (_container, value) => { options = value; return 'widget'; },
    reset: () => { resets++; options.callback('renewed-token'); }
  } };
  class BrowserFormData extends FormData { constructor(value) { super(); for (const [key, item] of value.values) this.set(key, item); } }
  const source = readFileSync(new URL('../../src/scripts/bookingInquiry.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  vm.runInNewContext(outputText, {
    document: { querySelector: () => form }, window, FormData: BrowserFormData, exports: {},
    require: (path) => {
      assert.equal(path, '../lib/inquiryIntake');
      return { inquiryIdentity: () => ({ id: requestId, clear() {} }), createInquirySender: (url, id) => createInquirySender(url, id, fetcher) };
    }
  });
  return {
    nodes, form, options, resets: () => resets,
    async submit() {
      let prevented = false;
      await Promise.all(listeners.map((listener) => listener({ preventDefault: () => { prevented = true; } })));
      assert.equal(prevented, true);
    }
  };
}

test('actual controller retains failed input, renews verification, and locks acknowledged success', async () => {
  const bodies = [];
  const view = controllerHarness(async (_url, options) => {
    bodies.push(JSON.parse(options.body));
    if (bodies.length === 1) throw Error('network interrupted');
    return acknowledgement();
  });
  assert.equal(view.options.action, 'inquiry');
  assert.equal(view.options['response-field'], false);
  assert.equal(view.nodes['[data-booking-submit]'].disabled, true);
  view.options.callback('first-token');
  assert.equal(view.nodes['[data-booking-submit]'].disabled, false);
  await view.submit();
  assert.equal(view.form.values.get('message'), details.message);
  assert.equal(view.nodes['[data-inquiry-fields]'].disabled, false);
  assert.equal(view.resets(), 1);
  assert.match(view.nodes['[data-booking-status]'].textContent, /could not be confirmed/);
  await view.submit();
  assert.equal(view.nodes['[data-booking-submit]'].textContent, 'Inquiry received');
  assert.equal(view.nodes['[data-inquiry-fields]'].disabled, true);
  assert.equal(view.nodes['[data-inquiry-challenge]'].hidden, true);
  assert.equal(bodies[0].request_id, bodies[1].request_id);
  await view.submit();
  assert.equal(bodies.length, 2);
});

test('actual controller stops a conflicting retry and keeps contact fallback available', async () => {
  let sends = 0;
  const view = controllerHarness(async () => { sends++; return Response.json({}, { status: 409 }); });
  view.options.callback('token');
  await view.submit();
  assert.equal(view.nodes['[data-booking-submit]'].disabled, true);
  assert.match(view.nodes['[data-booking-status]'].textContent, /earlier version/);
  await view.submit();
  assert.equal(sends, 1);
});
