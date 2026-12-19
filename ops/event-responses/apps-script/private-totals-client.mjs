// Server-only reference client. Supply the capability from protected runtime configuration.
export async function readAppsScriptEventTotals({ endpoint, event, token, fetcher = fetch }) {
  const url = new URL(endpoint);
  if (url.origin !== 'https://script.google.com' || !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname)
    || url.search || url.hash || url.username || url.password
    || typeof event !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(event)
    || typeof token !== 'string' || !/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(token)) {
    throw new Error('Invalid private event totals configuration.');
  }
  const first = await fetcher(url, {
    method: 'POST', redirect: 'manual', credentials: 'omit', cache: 'no-store',
    signal: AbortSignal.timeout(12_000),
    body: new URLSearchParams({ payload: JSON.stringify({ operation: 'counts', event, token }) })
  });
  if (first.status !== 302 && first.status !== 303) throw new Error('Unexpected Apps Script totals response.');
  const location = first.headers.get('Location');
  if (!location) throw new Error('Missing Apps Script response redirect.');
  const next = new URL(location);
  if (next.origin !== 'https://script.googleusercontent.com' || next.pathname !== '/macros/echo'
    || next.username || next.password || next.hash || next.href.includes(token)) {
    throw new Error('Unexpected Apps Script totals redirect.');
  }
  // Do not forward the POST body, cookies, Authorization, Origin or any request headers.
  const response = await fetcher(next, {
    method: 'GET', redirect: 'manual', credentials: 'omit', cache: 'no-store',
    signal: AbortSignal.timeout(12_000)
  });
  if (!response.ok) throw new Error('Could not read private event totals.');
  const total = await response.json();
  if (total?.ok !== true || Object.keys(total).length !== 3
    || !Number.isSafeInteger(total.interested) || total.interested < 0
    || !Number.isSafeInteger(total.going) || total.going < 0) {
    throw new Error('Private event totals were unavailable.');
  }
  return { interested: total.interested, going: total.going };
}
