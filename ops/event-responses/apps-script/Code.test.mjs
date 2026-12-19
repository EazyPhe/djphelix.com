import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('./Code.gs', import.meta.url), 'utf8');
const event = 'synthetic-event';
const secondEvent = 'synthetic-neighbor';
const syntheticToken = (index) => createHash('sha256').update('synthetic-rsvp-' + index).digest('base64url');
const browser = syntheticToken(1);
const admin = syntheticToken(2);
const adminDigest = createHash('sha256').update(admin, 'utf8').digest('hex');

function fakeScript(properties = {}) {
  const settings = new Map(Object.entries(properties));
  let now = Date.UTC(2026, 0, 1);
  let locked = false;
  let lockUnavailable = false;
  let writeCount = 0;
  const context = vm.createContext({
    Date: { now: () => now },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      computeDigest(algorithm, value, encoding) {
        return Array.from(createHash(algorithm).update(value, encoding).digest(), (byte) => byte > 127 ? byte - 256 : byte);
      },
      base64EncodeWebSafe(bytes) {
        return Buffer.from(bytes).toString('base64url') + '=';
      }
    },
    PropertiesService: {
      getScriptProperties() {
        return {
          getProperty: (key) => settings.get(key) ?? null,
          setProperty(key, value) {
            assert.equal(locked, true, 'application writes must hold the ScriptLock');
            assert.match(key, /^RSVP_EVENT_[0-9a-f]{64}$/);
            assert.ok(Buffer.byteLength(value, 'utf8') <= 8192);
            settings.set(key, value);
            writeCount++;
          }
        };
      }
    },
    LockService: {
      getScriptLock() {
        return {
          tryLock() {
            if (locked || lockUnavailable) return false;
            locked = true;
            return true;
          },
          releaseLock() {
            assert.equal(locked, true);
            locked = false;
          }
        };
      }
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(value) {
        return { setMimeType(type) { assert.equal(type, 'application/json'); return JSON.parse(value); } };
      }
    }
  });
  new vm.Script(source, { filename: 'Code.gs' }).runInContext(context);
  return {
    settings, context,
    nextMinute() { now += 60000; },
    setLockUnavailable() { lockUnavailable = true; },
    writes() { return writeCount; },
    send({ operation = 'get', event: selected = event, token = browser, response, raw, queryString, pathInfo,
      formType = 'application/x-www-form-urlencoded;charset=UTF-8' } = {}) {
      return context.doPost({
        queryString, pathInfo,
        postData: {
          contents: raw ?? new URLSearchParams({ payload: JSON.stringify({ operation, event: selected, token, response }) }).toString(),
          type: formType
        }
      });
    }
  };
}

function enabled() {
  return fakeScript({
    RSVP_ENABLED: 'true',
    RSVP_ALLOWED_EVENTS: JSON.stringify([event, secondEvent]),
    RSVP_ADMIN_SHA256: adminDigest
  });
}

test('default is disabled and only the POST callback is exposed', () => {
  const script = fakeScript();
  assert.deepEqual(script.send(), { ok: false, code: 'disabled' });
  assert.equal(script.context.doGet, undefined);
  assert.deepEqual(Object.keys(script.context).filter((name) => typeof script.context[name] === 'function'
    && !name.endsWith('_')), ['doPost']);
  const manifest = JSON.parse(readFileSync(new URL('./appsscript.json', import.meta.url), 'utf8'));
  assert.deepEqual(manifest.oauthScopes, []);
  assert.equal(manifest.webapp.access, 'MYSELF');
});

test('requires a single valid form member and a flat exact JSON shape', () => {
  const script = enabled();
  const json = JSON.stringify({ operation: 'get', event, token: browser });
  const payload = (value) => new URLSearchParams({ payload: value }).toString();
  const malformed = [
    { raw: 'other=1&' + payload(json) },
    { raw: payload(json) + '&' + payload(json) },
    { raw: payload(json) + '&' },
    { raw: 'payload=%' },
    { raw: 'payload=%FF' },
    { raw: 'payload=' + 'X'.repeat(2049) },
    { raw: payload(' '.repeat(512) + json) },
    { raw: payload(json.replace('"get"', '"get","operation":"get"')) },
    { raw: payload(json.slice(0, -1) + ',"response":null}') },
    { raw: payload(json.slice(0, -1) + ',"origin":"https://example.test"}') },
    { raw: payload(JSON.stringify({ operation: 'get', event: { id: event }, token: browser })) },
    { queryString: 'anything=extra' },
    { pathInfo: 'unexpected' },
    { formType: 'application/json' },
    { token: browser.slice(0, 42) + 'B' },
    { operation: 'set' },
    { operation: 'set', response: 'waiting' }
  ];
  for (const request of malformed) assert.deepEqual(script.send(request), { ok: false, code: 'bad-request' });
  assert.deepEqual(script.send({ raw: payload(' \n' + json.replace('"event"', '"\\u0065vent"') + '\t ') }),
    { ok: true, response: null });
  assert.deepEqual(script.send({ event: 'outside-allowlist' }), { ok: false, code: 'unknown-event' });
  assert.equal(script.writes(), 0);
});

test('isolates browser and event choices and restricts counts to the admin capability', () => {
  const script = enabled();
  const other = syntheticToken(3);
  assert.deepEqual(script.send({ operation: 'set', response: 'interested' }), { ok: true, response: 'interested' });
  assert.deepEqual(script.send(), { ok: true, response: 'interested' });
  assert.deepEqual(script.send({ event: secondEvent }), { ok: true, response: null });
  assert.deepEqual(script.send({ token: other }), { ok: true, response: null });
  assert.deepEqual(script.send({ operation: 'set', response: 'going' }), { ok: true, response: 'going' });
  assert.deepEqual(script.send({ operation: 'set', token: other, response: 'interested' }),
    { ok: true, response: 'interested' });
  assert.deepEqual(script.send({ operation: 'counts' }), { ok: false, code: 'unauthorized' });
  assert.deepEqual(script.send({ operation: 'counts', token: admin }), { ok: true, interested: 1, going: 1 });
  assert.deepEqual(script.send({ operation: 'counts', event: secondEvent, token: admin }),
    { ok: true, interested: 0, going: 0 });
  for (const operation of ['setup', 'admin', 'config', 'getScriptProperties']) {
    assert.deepEqual(script.send({ operation, token: admin }), { ok: false, code: 'bad-request' });
  }
  const state = [...script.settings].find(([key]) => key.startsWith('RSVP_EVENT_'))?.[1];
  assert.ok(state);
  assert.ok(!state.includes(browser) && !state.includes(other) && !state.includes(admin) && !state.includes(adminDigest));
  assert.equal(script.settings.get('RSVP_ADMIN_SHA256'), adminDigest);
  assert.deepEqual(script.send({ operation: 'set', response: null }), { ok: true, response: null });
  assert.deepEqual(script.send({ operation: 'set', response: null }), { ok: true, response: null });
  assert.equal(script.writes(), 4);
  assert.deepEqual(script.send({ operation: 'counts', token: admin }), { ok: true, interested: 1, going: 0 });
});

test('enforces the event capacity and write windows while preserving idempotency and removals', () => {
  const script = enabled();
  for (let index = 100; index < 250; index++) {
    if (index % 30 === 10) script.nextMinute();
    assert.deepEqual(script.send({ operation: 'set', token: syntheticToken(index), response: 'going' }),
      { ok: true, response: 'going' });
  }
  assert.deepEqual(script.send({ operation: 'set', response: 'going' }), { ok: false, code: 'capacity' });
  assert.deepEqual(script.send({ operation: 'set', token: syntheticToken(100), response: 'going' }),
    { ok: true, response: 'going' });
  assert.deepEqual(script.send({ operation: 'set', token: syntheticToken(100), response: null }),
    { ok: false, code: 'rate-limited' });
  assert.equal(script.writes(), 150);

  script.nextMinute();
  assert.deepEqual(script.send({ operation: 'set', token: syntheticToken(100), response: null }),
    { ok: true, response: null });
  assert.deepEqual(script.send({ operation: 'set', response: 'interested' }), { ok: true, response: 'interested' });
  assert.deepEqual(script.send({ operation: 'counts', token: admin }), { ok: true, interested: 1, going: 149 });

  script.setLockUnavailable();
  assert.deepEqual(script.send({ operation: 'set', response: null }), { ok: false, code: 'unavailable' });
  assert.deepEqual(script.send(), { ok: true, response: 'interested' });
  script.settings.set('RSVP_ENABLED', 'false');
  assert.deepEqual(script.send({ operation: 'counts', token: admin }), { ok: false, code: 'disabled' });
});
