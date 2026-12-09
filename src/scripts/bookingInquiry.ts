import { createInquirySender, inquiryIdentity } from '../lib/inquiryIntake';

interface Turnstile {
  ready(callback: () => void): void;
  render(container: HTMLElement, options: Record<string, unknown>): string | undefined;
  reset(id: string): void;
}
declare global { interface Window { turnstile?: Turnstile; } }

const form = document.querySelector<HTMLFormElement>('[data-managed-inquiry]');
if (form) {
  const fields = form.querySelector<HTMLFieldSetElement>('[data-inquiry-fields]');
  const submit = form.querySelector<HTMLButtonElement>('[data-booking-submit]');
  const status = form.querySelector<HTMLElement>('[data-booking-status]');
  const challenge = form.querySelector<HTMLElement>('[data-inquiry-challenge]');
  const endpoint = form.dataset.managedInquiry;
  const siteKey = form.dataset.turnstileSiteKey;

  const updateStatus = (message: string, error = false) => {
    if (!status) return;
    status.textContent = message;
    status.dataset.error = String(error);
  };

  // Attach the fail-closed handler before enabling any managed controls.
  form.addEventListener('submit', (event) => event.preventDefault());
  if (fields && submit && challenge && endpoint && siteKey) {
    let storage: Storage | undefined;
    try { storage = window.sessionStorage; } catch { /* Storage is optional. */ }
    let identity: ReturnType<typeof inquiryIdentity> | undefined;
    try { identity = inquiryIdentity(endpoint, storage); } catch { /* Keep the form disabled. */ }
    if (!identity) {
      updateStatus('This browser could not prepare the inquiry form. Use the direct email option below.', true);
    } else {
      const sender = createInquirySender(endpoint, identity.id);
      let token = '';
      let widget: string | undefined;
      let sending = false;
      let finished = false;
      let failedAttempt = false;

      const verificationFailed = () => {
        token = '';
        submit.disabled = true;
        if (!sending && !finished) updateStatus('Verification is unavailable. Reload to try again, or use the direct email option below. Your details have not been confirmed as delivered.', true);
      };
      const resetChallenge = () => {
        token = '';
        submit.disabled = true;
        if (widget !== undefined) window.turnstile?.reset(widget);
      };
      const renderChallenge = () => {
        if (!window.turnstile) { verificationFailed(); return; }
        window.turnstile.ready(() => {
          try {
            widget = window.turnstile!.render(challenge, {
              sitekey: siteKey, action: 'inquiry', theme: 'auto', size: 'flexible', 'response-field': false,
              'refresh-expired': 'manual',
              callback: (value: string) => {
                if (finished || !value || value.length > 2048) return;
                token = value;
                submit.disabled = sending;
                if (!sending && !failedAttempt) updateStatus('Ready to send for review. Sending does not reserve a date or confirm availability, pricing, or services.');
              },
              'expired-callback': () => {
                if (!finished) {
                  if (!sending) updateStatus('Verification expired. Complete the renewed check before sending.', true);
                  resetChallenge();
                }
              },
              'timeout-callback': verificationFailed,
              'error-callback': verificationFailed,
              'unsupported-callback': verificationFailed
            });
            if (widget === undefined) verificationFailed();
          } catch { verificationFailed(); }
        });
      };

      form.addEventListener('submit', async () => {
        if (sending || finished) return;
        if (!form.checkValidity()) { form.reportValidity(); return; }
        if (!token) { updateStatus('Complete the verification check before sending.', true); return; }
        const values = new FormData(form);
        sending = true;
        fields.disabled = true;
        submit.disabled = true;
        submit.textContent = 'Sending…';
        form.setAttribute('aria-busy', 'true');
        updateStatus('Sending your inquiry. Please keep this page open until delivery is confirmed.');
        const result = await sender.send(values, token);
        sending = false;
        form.setAttribute('aria-busy', 'false');
        if (result.state === 'busy') return;
        if (result.state === 'received') {
          finished = true;
          identity!.clear();
          submit.textContent = 'Inquiry received';
          challenge.hidden = true;
          updateStatus(result.message);
          return;
        }
        failedAttempt = true;
        finished = !result.retryable;
        fields.disabled = finished;
        submit.textContent = finished ? 'Use direct email below' : 'Try sending again';
        updateStatus(result.message, true);
        if (result.attempted && !finished) resetChallenge();
        else submit.disabled = finished || !token;
      });

      fields.disabled = false;
      submit.type = 'submit';
      if (window.turnstile) renderChallenge();
      else {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        const timer = window.setTimeout(verificationFailed, 15_000);
        script.addEventListener('load', () => { window.clearTimeout(timer); renderChallenge(); }, { once: true });
        script.addEventListener('error', () => { window.clearTimeout(timer); verificationFailed(); }, { once: true });
        document.head.append(script);
      }
    }
  }
}
