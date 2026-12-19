import assert from 'node:assert/strict';
import test from 'node:test';
import { readAppsScriptEventTotals } from './private-totals-client.mjs';

const endpoint = 'https://script.google.com/macros/s/test_deployment/exec';
const destination = 'https://script.googleusercontent.com/macros/echo?user_content_key=test';
const token = 'A'.repeat(43);
const event = 'approved-test-event';

test('posts the private capability only to the initial exact deployment', async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url: url.href, options });
    return calls.length === 1
      ? new Response(null, { status: 302, headers: { Location: destination } })
      : Response.json({ ok: true, interested: 2, going: 3 });
  };
  assert.deepEqual(await readAppsScriptEventTotals({ endpoint, event, token, fetcher }), { interested: 2, going: 3 });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, endpoint);
  assert.equal(calls[0].options.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].options.body.get('payload')), { operation: 'counts', event, token });
  assert.equal(calls[1].url, destination);
  assert.equal(calls[1].options.method, 'GET');
  assert.equal(calls[1].options.body, undefined);
  assert.equal(calls[1].options.headers, undefined);
  assert.ok(calls.every(call => call.options.redirect === 'manual' && call.options.credentials === 'omit'));
});

test('never follows body-preserving redirects or makes requests to another destination', async () => {
  for (const [status, location] of [
    [307, destination],
    [308, destination],
    [302, 'https://example.test/macros/echo'],
    [303, 'https://script.googleusercontent.com/other-path'],
    [302, destination + '&capability=' + token]
  ]) {
    let calls = 0;
    await assert.rejects(readAppsScriptEventTotals({
      endpoint, event, token,
      fetcher: async () => { calls++; return new Response(null, { status, headers: { Location: location } }); }
    }));
    assert.equal(calls, 1);
  }
});

test('rejects an added response field, bad count, and denied receipt', async () => {
  for (const result of [
    { ok: true, interested: 2, going: 3, token },
    { ok: true, interested: -1, going: 3 },
    { ok: false, code: 'denied' }
  ]) {
    let calls = 0;
    await assert.rejects(readAppsScriptEventTotals({
      endpoint, event, token,
      fetcher: async () => ++calls === 1
        ? new Response(null, { status: 303, headers: { Location: destination } })
        : Response.json(result)
    }));
    assert.equal(calls, 2);
  }
});
