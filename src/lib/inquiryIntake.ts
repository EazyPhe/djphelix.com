export const MAX_INQUIRY_BYTES = 16 * 1024;
const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface ManagedIntakeConfig { endpoint: string; siteKey: string; }

export function readManagedIntakeConfig(env: {
  PUBLIC_INQUIRY_ENDPOINT?: string;
  PUBLIC_TURNSTILE_SITE_KEY?: string;
}): ManagedIntakeConfig | null {
  const endpoint = env.PUBLIC_INQUIRY_ENDPOINT?.trim() || '';
  const siteKey = env.PUBLIC_TURNSTILE_SITE_KEY?.trim() || '';
  if (!endpoint && !siteKey) return null;
  if (!endpoint || !siteKey) throw new Error('Managed inquiry intake requires PUBLIC_INQUIRY_ENDPOINT and PUBLIC_TURNSTILE_SITE_KEY together.');
  let url: URL;
  try { url = new URL(endpoint); } catch { throw new Error('PUBLIC_INQUIRY_ENDPOINT must be an HTTPS public inquiry URL.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash
    || url.pathname !== '/api/v1/public/inquiries'
    || ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(url.hostname)) {
    throw new Error('PUBLIC_INQUIRY_ENDPOINT must use HTTPS and the exact /api/v1/public/inquiries path, without credentials, query, or fragment.');
  }
  if (!/^[A-Za-z0-9_-]{10,256}$/.test(siteKey)) throw new Error('PUBLIC_TURNSTILE_SITE_KEY must be a public Turnstile site key.');
  return { endpoint: url.href, siteKey };
}

class InquiryInputError extends Error {}
type Fields = Pick<FormData, 'get'>;

export function mapInquiryFields(fields: Fields, requestId: string, captchaToken: string) {
  const field = (name: string, label: string, max: number, required = false) => {
    const raw = fields.get(name);
    const value = typeof raw === 'string' ? raw.trim() : '';
    if ((required && !value) || value.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) {
      throw new InquiryInputError(`Check ${label}; ${required ? 'it is required and ' : ''}must be no more than ${max} characters.`);
    }
    return value;
  };
  if (!requestIdPattern.test(requestId)) throw new InquiryInputError('This form could not prepare a safe retry. Reload the page or use direct email.');
  const email = field('email', 'your email address', 320, true).toLowerCase();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) throw new InquiryInputError('Enter a valid email address.');
  const eventDate = field('eventDate', 'the event date', 10, true);
  const date = new Date(`${eventDate}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== eventDate) {
    throw new InquiryInputError('Enter a valid event date.');
  }
  const guests = field('guestCount', 'the guest count', 6);
  const guestCount = guests ? Number(guests) : null;
  if (guests && (!/^\d+$/.test(guests) || !Number.isInteger(guestCount) || guestCount! < 1 || guestCount! > 100000)) {
    throw new InquiryInputError('Guest count must be a whole number between 1 and 100,000.');
  }
  const website = field('website', 'the additional website field', 500);
  // The API silently acknowledges honeypot entries. Do not present that as
  // successful delivery to a visitor whose browser accidentally filled it.
  if (website) throw new InquiryInputError('The form could not be sent. Use the direct email option below.');
  if (!captchaToken || captchaToken.length > 2048) throw new InquiryInputError('Complete the verification check before sending.');
  return {
    request_id: requestId,
    name: field('name', 'your name', 160, true),
    email,
    phone: field('phone', 'your phone number', 40) || null,
    event_type: field('eventType', 'the event type', 80, true),
    event_date: eventDate,
    location: field('location', 'the venue or location', 500, true),
    guest_count: guestCount,
    message: field('message', 'your message', 8000, true),
    website,
    captcha_token: captchaToken
  };
}

type RetryStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export function inquiryIdentity(endpoint: string, storage?: RetryStorage, generate = () => crypto.randomUUID()) {
  const key = `djphelix.inquiry-retry:${endpoint}`;
  let id: string | null = null;
  try { id = storage?.getItem(key) ?? null; } catch { /* Private modes may disable storage. */ }
  if (!id || !requestIdPattern.test(id)) id = generate();
  if (!requestIdPattern.test(id)) throw new Error('A secure request identifier is unavailable.');
  try { storage?.setItem(key, id); } catch { /* The in-memory ID still protects retries. */ }
  return { id, clear() { try { storage?.removeItem(key); } catch { /* No stored identity. */ } } };
}

export type InquiryResult =
  | { state: 'busy' }
  | { state: 'received'; message: string }
  | { state: 'error'; message: string; retryable: boolean; attempted: boolean };

const uncertainDelivery = 'Delivery could not be confirmed. Your details are still here. Try sending again to check the same inquiry, or contact DJ Phelix directly before sending a separate request.';
const receivedMessage = 'Thank you. Your inquiry was received for review. This does not reserve a date or confirm availability, pricing, or services.';

async function isAcknowledged(response: Response): Promise<boolean> {
  if (response.status !== 202 || response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json' || !response.body) return false;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 4096) { await reader.cancel(); return false; }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const data: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  return !!data && typeof data === 'object' && !Array.isArray(data)
    && (data as { received?: unknown }).received === true
    && typeof (data as { message?: unknown }).message === 'string';
}

/** One sender represents one inquiry. Never automatically replace its ID on error. */
export function createInquirySender(endpoint: string, requestId: string, fetcher: typeof fetch = fetch, timeoutMs = 15_000) {
  let pending = false;
  let received = false;
  return {
    async send(fields: Fields, captchaToken: string): Promise<InquiryResult> {
      if (pending) return { state: 'busy' };
      if (received) return { state: 'received', message: receivedMessage };
      let body: string;
      try {
        body = JSON.stringify(mapInquiryFields(fields, requestId, captchaToken));
        if (new TextEncoder().encode(body).byteLength > MAX_INQUIRY_BYTES) {
          throw new InquiryInputError('This inquiry is too large to send. Shorten the message and try again.');
        }
      } catch (error) {
        return { state: 'error', message: error instanceof InquiryInputError ? error.message : 'Check the inquiry fields and try again.', retryable: true, attempted: false };
      }
      pending = true;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetcher(endpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body,
          mode: 'cors', credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controller.signal
        });
        if (await isAcknowledged(response)) {
          received = true;
          return { state: 'received', message: receivedMessage };
        }
        const messages: Record<number, string> = {
          403: 'Verification was not accepted. Complete the check again and retry, or use direct email.',
          409: 'An earlier version of this inquiry may already be on file. Email DJ Phelix to confirm or update it; an additional delivery has not been confirmed.',
          413: 'This inquiry is too large to send. Shorten the message and try again.',
          422: 'Some inquiry details were not accepted. Check the fields and try again.',
          429: 'Too many attempts. Wait 15 minutes before trying again, or use direct email.'
        };
        return { state: 'error', message: messages[response.status] || uncertainDelivery, retryable: response.status !== 409, attempted: true };
      } catch {
        return { state: 'error', message: uncertainDelivery, retryable: true, attempted: true };
      } finally {
        clearTimeout(timer);
        pending = false;
      }
    }
  };
}
