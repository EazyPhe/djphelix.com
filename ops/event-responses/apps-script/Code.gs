const RSVP_MAX_FORM_ = 2048;
const RSVP_MAX_JSON_ = 512;
const RSVP_MAX_EVENTS_ = 8;
const RSVP_MAX_ROWS_ = 150;
const RSVP_MAX_STATE_ = 8192;
const RSVP_MAX_WRITES_PER_MINUTE_ = 30;
const RSVP_EVENT_PREFIX_ = 'RSVP_EVENT_';

const RSVP_FORM_ = /^payload=(?:[A-Za-z0-9*._+-]|%[0-9a-fA-F]{2})+$/;
const RSVP_JSON_SPACE_ = '[ \\t\\r\\n]*';
const RSVP_JSON_STRING_ = '"(?:[^"\\\\]|\\\\.)*"';
const RSVP_JSON_MEMBER_ = RSVP_JSON_STRING_ + RSVP_JSON_SPACE_ + ':' + RSVP_JSON_SPACE_
  + '(?:' + RSVP_JSON_STRING_ + '|null)';
const RSVP_JSON_OBJECT_ = new RegExp(
  '^' + RSVP_JSON_SPACE_ + '\\{' + RSVP_JSON_SPACE_ + RSVP_JSON_MEMBER_
  + '(?:' + RSVP_JSON_SPACE_ + ',' + RSVP_JSON_SPACE_ + RSVP_JSON_MEMBER_ + '){2}'
  + '(' + RSVP_JSON_SPACE_ + ',' + RSVP_JSON_SPACE_ + RSVP_JSON_MEMBER_ + ')?'
  + RSVP_JSON_SPACE_ + '\\}' + RSVP_JSON_SPACE_ + '$',
  'u'
);

function doPost(e) {
  const request = readRequest_(e);
  if (!request) return error_('bad-request');

  try {
    const store = PropertiesService.getScriptProperties();
    if (store.getProperty('RSVP_ENABLED') !== 'true') return error_('disabled');

    const approved = readAllowlist_(store.getProperty('RSVP_ALLOWED_EVENTS'));
    if (!approved.includes(request.event)) return error_('unknown-event');

    const eventKey = RSVP_EVENT_PREFIX_ + digestHex_(request.event);
    if (request.operation === 'counts') {
      if (!mayReadCounts_(request.token, store.getProperty('RSVP_ADMIN_SHA256'))) return error_('unauthorized');
      return json_(readCounts_(readState_(store, eventKey).rows));
    }

    const digest = Utilities.base64EncodeWebSafe(digestBytes_(request.event + '\0' + request.token)).replace(/=+$/, '');
    if (request.operation === 'get') {
      return json_({ ok: true, response: publicChoice_(readState_(store, eventKey).rows[digest]) });
    }
    return writeResponse_(store, eventKey, digest, request.response);
  } catch {
    return error_('unavailable');
  }
}

function readRequest_(e) {
  const raw = e?.postData?.contents;
  if (!e || e.queryString || e.pathInfo || typeof raw !== 'string' || raw.length > RSVP_MAX_FORM_
    || !/^application\/x-www-form-urlencoded(?:\s*;\s*charset=(?:utf-8|"utf-8"))?$/i.test(e.postData.type)
    || !RSVP_FORM_.test(raw)) return null;

  try {
    const json = decodeURIComponent(raw.slice('payload='.length).replace(/\+/g, ' '));
    // The grammar bounds the flat member count before JSON.parse can collapse duplicate keys.
    if (json.length > RSVP_MAX_JSON_) return null;
    const match = RSVP_JSON_OBJECT_.exec(json);
    if (!match) return null;

    const request = JSON.parse(json);
    const { operation, event, token, response } = request;
    const keys = Object.keys(request);
    const isSet = operation === 'set';
    if ((!isSet && operation !== 'get' && operation !== 'counts')
      || !isEventId_(event) || !isCapability_(token)
      || Boolean(match[1]) !== isSet || keys.length !== (isSet ? 4 : 3)
      || (isSet && response !== null && response !== 'interested' && response !== 'going')) return null;
    return request;
  } catch {
    return null;
  }
}

function isEventId_(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

function isCapability_(value) {
  return typeof value === 'string' && value.length === 43 && /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(value);
}

function readAllowlist_(raw) {
  if (raw === null || raw === '') return [];
  if (raw.length > 1100) throw new Error('Invalid RSVP configuration.');
  const ids = JSON.parse(raw);
  if (!Array.isArray(ids) || ids.length > RSVP_MAX_EVENTS_ || !ids.every(isEventId_)
    || new Set(ids).size !== ids.length) throw new Error('Invalid RSVP configuration.');
  return ids;
}

function digestBytes_(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
}

function digestHex_(value) {
  return Array.from(digestBytes_(value), (byte) => (byte & 255).toString(16).padStart(2, '0')).join('');
}

function mayReadCounts_(token, expectedDigest) {
  if (typeof expectedDigest !== 'string' || !/^[0-9a-f]{64}$/.test(expectedDigest)) return false;

  const digest = digestHex_(token);
  let difference = 0;
  // Compare every position of the fixed-size digests, regardless of where they differ.
  for (let index = 0; index < 64; index++) {
    difference |= digest.charCodeAt(index) ^ expectedDigest.charCodeAt(index);
  }
  return difference === 0;
}

function readState_(store, key) {
  const raw = store.getProperty(key);
  if (raw === null) return { minute: 0, writes: 0, rows: {} };
  if (raw.length > RSVP_MAX_STATE_) throw new Error('Invalid RSVP state.');
  const state = JSON.parse(raw);
  if (!state || Object.keys(state).length !== 3
    || !Number.isSafeInteger(state.minute) || state.minute < 0
    || !Number.isSafeInteger(state.writes) || state.writes < 0 || state.writes > RSVP_MAX_WRITES_PER_MINUTE_
    || !state.rows || typeof state.rows !== 'object' || Array.isArray(state.rows)) throw new Error('Invalid RSVP state.');

  const rows = Object.entries(state.rows);
  if (rows.length > RSVP_MAX_ROWS_
    || !rows.every(([digest, choice]) => isCapability_(digest) && (choice === 'i' || choice === 'g'))) {
    throw new Error('Invalid RSVP state.');
  }
  return state;
}

function publicChoice_(stored) {
  if (stored === 'i') return 'interested';
  if (stored === 'g') return 'going';
  return null;
}

function readCounts_(rows) {
  let interested = 0;
  let going = 0;
  for (const choice of Object.values(rows)) {
    if (choice === 'i') interested++;
    else going++;
  }
  return { ok: true, interested, going };
}

function writeResponse_(store, key, digest, choice) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1500)) return error_('unavailable');

  try {
    const state = readState_(store, key);
    const existing = publicChoice_(state.rows[digest]);
    if (existing === choice) return json_({ ok: true, response: choice });
    if (existing === null && Object.keys(state.rows).length >= RSVP_MAX_ROWS_) return error_('capacity');

    const minute = Math.floor(Date.now() / 60000);
    if (minute > state.minute) {
      state.minute = minute;
      state.writes = 0;
    }
    if (state.writes >= RSVP_MAX_WRITES_PER_MINUTE_) return error_('rate-limited');

    if (choice === null) delete state.rows[digest];
    else state.rows[digest] = choice === 'interested' ? 'i' : 'g';
    state.writes++;

    const value = JSON.stringify(state);
    if (value.length > RSVP_MAX_STATE_) return error_('unavailable');
    store.setProperty(key, value);
    return json_({ ok: true, response: choice });
  } finally {
    lock.releaseLock();
  }
}

function error_(code) {
  return json_({ ok: false, code });
}

function json_(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
