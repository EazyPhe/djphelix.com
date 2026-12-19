type ResponseChoice = 'interested' | 'going' | null;
type ResponseEndpoint = { url: URL; transport: 'worker' | 'apps-script' };

function browserToken(event: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('djphelix-event-responses', 1);
    open.onupgradeneeded = () => { open.result.createObjectStore('tokens'); };
    open.onerror = open.onblocked = () => reject(new Error('Browser storage is unavailable.'));
    open.onsuccess = () => {
      const database = open.result;
      // A write transaction serializes token creation when two tabs first open this event.
      try {
        const transaction = database.transaction('tokens', 'readwrite');
        const store = transaction.objectStore('tokens');
        let token: string;
        const saved = store.get(event);
        saved.onsuccess = () => {
          if (typeof saved.result === 'string' && /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(saved.result)) {
            token = saved.result;
            return;
          }
          const bytes = crypto.getRandomValues(new Uint8Array(32));
          token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
          store.put(token, event);
        };
        transaction.oncomplete = () => { database.close(); resolve(token); };
        transaction.onabort = () => { database.close(); reject(new Error('Browser storage is unavailable.')); };
      } catch {
        database.close();
        reject(new Error('Browser storage is unavailable.'));
      }
    };
  });
}

function eventEndpoint(event: string): ResponseEndpoint | undefined {
  try {
    const origin = import.meta.env.PUBLIC_EVENT_RESPONSES_ORIGIN;
    const script = import.meta.env.PUBLIC_EVENT_RESPONSES_APPS_SCRIPT_URL;
    const events: unknown = JSON.parse(import.meta.env.PUBLIC_EVENT_RESPONSES_EVENT_IDS || '[]');
    if (!Array.isArray(events) || !events.includes(event) || Boolean(origin) === Boolean(script)) return;
    if (script) {
      const url = new URL(script);
      if (url.origin === 'https://script.google.com' && /^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname)
        && !url.search && !url.hash && !url.username && !url.password) return { url, transport: 'apps-script' };
      return;
    }
    const url = new URL(origin);
    if (url.protocol === 'https:' && url.origin === origin) {
      return { url: new URL('/responses?' + new URLSearchParams({ event }), url), transport: 'worker' };
    }
  } catch {
    // Missing or invalid configuration keeps the controls hidden.
  }
  return undefined;
}

async function requestResponse(endpoint: ResponseEndpoint, event: string, token: string, choice?: ResponseChoice): Promise<ResponseChoice> {
  const appsScript = endpoint.transport === 'apps-script';
  const common = { mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(12_000) } as const;
  const response = appsScript
    ? await fetch(endpoint.url, {
      ...common, method: 'POST', redirect: 'follow',
      body: new URLSearchParams({ payload: JSON.stringify({
        operation: choice === undefined ? 'get' : 'set', event, token, response: choice
      }) })
    })
    : await fetch(endpoint.url, {
      ...common, method: choice === undefined ? 'GET' : 'PUT', redirect: 'error',
      headers: choice === undefined
        ? { Authorization: 'Bearer ' + token }
        : { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: choice === undefined ? undefined : JSON.stringify({ response: choice })
    });
  if (!response.ok) throw new Error('Response unavailable.');
  if (appsScript) {
    const destination = new URL(response.url);
    if (destination.origin !== 'https://script.googleusercontent.com' || destination.pathname !== '/macros/echo') {
      throw new Error('Response unavailable.');
    }
  }
  const body: unknown = await response.json();
  if (typeof body === 'object' && body !== null && Object.keys(body).length === (appsScript ? 2 : 1)
    && (!appsScript || ('ok' in body && body.ok === true)) && 'response' in body
    && (body.response === null || body.response === 'interested' || body.response === 'going')
    && (choice === undefined || body.response === choice)) return body.response;
  throw new Error('Response unavailable.');
}

export async function showEventResponses(root: HTMLElement, event: string) {
  const endpoint = eventEndpoint(event);
  if (!endpoint) return;

  const status = root.querySelector<HTMLElement>('[data-response-status]')!;
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-response-choice]'));
  const remove = root.querySelector<HTMLButtonElement>('[data-response-remove]')!;
  const retry = root.querySelector<HTMLButtonElement>('[data-response-retry]')!;
  let token: string | undefined;
  let confirmed: ResponseChoice | undefined;
  let pending = false;

  function render() {
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.responseChoice === confirmed));
      button.setAttribute('aria-disabled', String(pending || confirmed === undefined));
    }
    remove.hidden = confirmed == null;
    remove.setAttribute('aria-disabled', String(pending));
    retry.hidden = confirmed !== undefined;
    retry.setAttribute('aria-disabled', String(pending));
  }

  async function synchronize(choice?: ResponseChoice) {
    if (pending || (choice !== undefined && confirmed === undefined)) return;
    const active = document.activeElement;
    pending = true;
    status.textContent = choice === undefined ? 'Checking your response…' : 'Saving your response…';
    render();
    try {
      token ??= await browserToken(event);
      confirmed = await requestResponse(endpoint!, event, token, choice);
      status.textContent = confirmed
        ? 'Your response: ' + (confirmed === 'going' ? 'I’m going.' : 'I’m interested.')
        : choice === null ? 'Your response was removed.' : 'Choose how you’d like to respond.';
    } catch {
      confirmed = undefined;
      status.textContent = 'Your response could not be confirmed. Please retry.';
    } finally {
      pending = false;
      render();
      if ((active === remove && remove.hidden) || (active === retry && retry.hidden)) buttons[0]?.focus();
    }
  }

  for (const button of buttons) {
    const choice = button.dataset.responseChoice === 'going' ? 'going' : 'interested';
    button.addEventListener('click', () => { void synchronize(choice); });
  }
  remove.addEventListener('click', () => { void synchronize(null); });
  retry.addEventListener('click', () => { void synchronize(); });
  root.hidden = false;
  await synchronize();
}
