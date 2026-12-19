const maxBodyBytes = 128;
const maxEvents = 24;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

function isToken(value) {
  return typeof value === 'string' && value.length === 43
    && /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(value);
}

function readBearer(request) {
  const match = /^Bearer (.+)$/i.exec(request.headers.get('Authorization') ?? '');
  return isToken(match?.[1]) ? match[1] : undefined;
}

function hex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function isEventId(value) {
  return typeof value === 'string' && value.length <= 128 && value.trim() === value && value.length > 0
    && !/[\p{Cc}\p{Bidi_Control}]/u.test(value);
}

function isAllowedEvent(params, configured) {
  if (typeof configured !== 'string' || configured.length > 8192 || params.size !== 1) return false;
  const event = params.get('event');
  if (!isEventId(event)) return false;

  const events = JSON.parse(configured);
  return Array.isArray(events) && events.length <= maxEvents && events.every(isEventId) && events.includes(event);
}

async function readResponseBody(request) {
  const type = request.headers.get('Content-Type') ?? '';
  if (!/^application\/json(?:\s*;\s*charset=(?:utf-8|"utf-8"))?$/i.test(type)) return { status: 415 };
  const length = request.headers.get('Content-Length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > maxBodyBytes)) return { status: 413 };
  if (!request.body) return { status: 400 };

  const bytes = new Uint8Array(maxBodyBytes);
  const reader = request.body.getReader();
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > maxBodyBytes - size) {
        await reader.cancel();
        return { status: 413 };
      }
      bytes.set(value, size);
      size += value.byteLength;
    }

    // Require a single JSON member before parsing so duplicate keys are rejected.
    const json = decoder.decode(bytes.subarray(0, size));
    const oneMember = /^[ \t\r\n]*\{[ \t\r\n]*"(?:[^"\\]|\\.)*"[ \t\r\n]*:[ \t\r\n]*(?:"(?:[^"\\]|\\.)*"|null)[ \t\r\n]*\}[ \t\r\n]*$/u;
    if (!oneMember.test(json)) return { status: 400 };

    const { response } = JSON.parse(json);
    return response === null || response === 'interested' || response === 'going'
      ? { response }
      : { status: 400 };
  } catch {
    return { status: 400 };
  } finally {
    reader.releaseLock();
  }
}

async function limitPublicRequest(request, env) {
  const ip = request.headers.get('CF-Connecting-IP');
  if (!request.cf || !ip || !/^[0-9a-f:.]{2,45}$/i.test(ip) || !env.RESPONSE_RATE_LIMIT
    || !isToken(env.EVENT_RESPONSES_RATE_KEY) || env.EVENT_RESPONSES_RATE_KEY === env.EVENT_RESPONSES_TOTALS_TOKEN) {
    return 503;
  }

  // Only a keyed digest goes to the short-window platform counter.
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(env.EVENT_RESPONSES_RATE_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const digest = await crypto.subtle.sign('HMAC', key, encoder.encode(ip));
  const { success } = await env.RESPONSE_RATE_LIMIT.limit({ key: hex(digest) });
  return success ? undefined : 429;
}

async function publicResponse(request, event, env, headers) {
  if (request.method === 'OPTIONS') {
    const method = request.headers.get('Access-Control-Request-Method');
    if (method !== 'GET' && method !== 'PUT') return new Response(null, { status: 405, headers });
    headers.set('Access-Control-Allow-Methods', 'GET, PUT');
    headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    headers.set('Access-Control-Max-Age', '600');
    return new Response(null, { status: 204, headers });
  }

  if (request.method !== 'GET' && request.method !== 'PUT') return new Response(null, { status: 405, headers });
  const token = readBearer(request);
  if (!token) return new Response(null, { status: 401, headers });

  const rateStatus = await limitPublicRequest(request, env);
  if (rateStatus !== undefined) {
    if (rateStatus === 429) headers.set('Retry-After', '60');
    return new Response(null, { status: rateStatus, headers });
  }

  const digest = hex(await crypto.subtle.digest('SHA-256', encoder.encode(event + '\0' + token)));
  if (request.method === 'GET') {
    const row = await env.DB.prepare('SELECT response FROM event_responses WHERE event_id = ? AND token_digest = ?')
      .bind(event, digest).first();
    return Response.json({ response: row?.response ?? null }, { headers });
  }

  const body = await readResponseBody(request);
  if (body.status !== undefined) return new Response(null, { status: body.status, headers });

  const result = body.response === null
    ? await env.DB.prepare('DELETE FROM event_responses WHERE event_id = ? AND token_digest = ?').bind(event, digest).run()
    : await env.DB.prepare(
      'INSERT INTO event_responses (event_id, token_digest, response) VALUES (?, ?, ?) '
      + 'ON CONFLICT (event_id, token_digest) DO UPDATE SET response = excluded.response '
      + 'WHERE event_responses.response <> excluded.response'
    ).bind(event, digest, body.response).run();
  return result.success
    ? Response.json({ response: body.response }, { headers })
    : new Response(null, { status: 503, headers });
}

function mayReadTotals(request, secret) {
  if (request.headers.has('Origin') || !isToken(secret)) return false;
  const token = readBearer(request);
  return token !== undefined && crypto.subtle.timingSafeEqual(encoder.encode(token), encoder.encode(secret));
}

function isWebsiteOrigin(request, configured) {
  if (typeof configured !== 'string' || request.headers.get('Origin') !== configured) return false;
  const expected = new URL(configured);
  return expected.protocol === 'https:' && expected.origin === configured;
}

export default {
  async fetch(request, env) {
    const headers = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    if (env.EVENT_RESPONSES_ENABLED !== 'true') return new Response(null, { status: 404, headers });

    try {
      const url = new URL(request.url);
      if (url.pathname === '/internal/totals') {
        if (request.method !== 'GET' || !mayReadTotals(request, env.EVENT_RESPONSES_TOTALS_TOKEN)) {
          return new Response(null, { status: 404, headers });
        }
        if (!isAllowedEvent(url.searchParams, env.EVENT_RESPONSES_EVENT_IDS)) {
          return new Response(null, { status: 404, headers });
        }
        const totals = await env.DB.prepare(
          "SELECT COUNT(CASE WHEN response = 'interested' THEN 1 END) AS interested, "
          + "COUNT(CASE WHEN response = 'going' THEN 1 END) AS going FROM event_responses WHERE event_id = ?"
        ).bind(url.searchParams.get('event')).first();
        return Response.json({ interested: totals.interested, going: totals.going }, { headers });
      }

      if (url.pathname !== '/responses') return new Response(null, { status: 404, headers });
      headers.set('Vary', 'Origin');
      if (!isWebsiteOrigin(request, env.EVENT_RESPONSES_ORIGIN)) return new Response(null, { status: 403, headers });
      headers.set('Access-Control-Allow-Origin', env.EVENT_RESPONSES_ORIGIN);
      if (!isAllowedEvent(url.searchParams, env.EVENT_RESPONSES_EVENT_IDS)) {
        return new Response(null, { status: 404, headers });
      }
      return await publicResponse(request, url.searchParams.get('event'), env, headers);
    } catch {
      return new Response(null, { status: 503, headers });
    }
  }
};
