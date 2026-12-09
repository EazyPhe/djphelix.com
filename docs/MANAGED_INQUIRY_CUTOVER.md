# Prepared contact intake — not activated

This integration is an inactive cutover candidate. With no new build settings,
the contact form continues to use its existing native FormSubmit POST and
confirmation redirect. Nothing in this change enables the backend, creates a
Turnstile widget, supplies credentials, submits a live inquiry, or deploys the site.

## Public build settings

Set both values only after the private inquiry service is configured and accepted:

| Setting | Required value |
| --- | --- |
| `PUBLIC_INQUIRY_ENDPOINT` | An approved HTTPS URL ending exactly in `/api/v1/public/inquiries`, with no trailing slash, credentials, query, or fragment |
| `PUBLIC_TURNSTILE_SITE_KEY` | The public Cloudflare Turnstile site key registered for the accepted contact-site hostname(s) |

Both empty means FormSubmit. A partial or malformed pair fails the build rather
than silently choosing a different delivery provider. These are intentionally
public values, embedded in the static page. Never put the Turnstile secret,
private API bearer token, Google client secret, or dashboard session secret in
either value or in any `PUBLIC_*` variable.

`src/data/site.ts` remains the central delivery configuration. The managed browser
controller loads Cloudflare only when this mode is enabled. It sends JSON with
`credentials: omit`; it never sends the private API token or actor headers.

## Implemented contract

Existing form names map to `name`, `email`, `phone`, `event_type`, `event_date`,
`location`, `guest_count`, and `message`. Optional phone/count become `null`.
Start/end times are not invented. The payload also carries a UUID `request_id`,
empty `website` honeypot, and `captcha_token`. Turnstile action is `inquiry`.
The total UTF-8 JSON request, including the challenge, may not exceed 16 KiB.

A single inquiry keeps its UUID through retries and, when sessionStorage is
available, page reloads. Only that UUID is stored; entered contact/event data and
challenge tokens are never persisted by this code. Blocked storage falls back to
an in-memory UUID, so reload cannot preserve retry identity in that case. The
form prevents concurrent requests and locks after acknowledged receipt. A
successful acknowledgement clears the pending stored UUID.

The API accepts repeated IDs with identical normalized inquiry data and rejects
changed data under an already-used ID with `409`. The browser does not create a
new ID to work around that conflict. It directs the visitor to email for changes.
It also never retries a POST automatically. A timeout/network error says delivery
is unconfirmed, preserves the details, renews verification, and lets the visitor
retry the same inquiry. Only HTTP `202` plus a bounded JSON body with
`received: true` and a message produces the receipt state. Server error text is
not rendered. Receipt does not imply a booking or automatic email.

With JavaScript disabled or failed, managed submission remains disabled and the
form has no native network submission action (`method="dialog"`). The no-script
notice provides direct email and phone links. It never falls back to FormSubmit
in managed mode. The privacy page uses a mode-specific processing paragraph.

## Backend prerequisites and controlled acceptance

Use the private application's `backend/INQUIRY_INBOX.md` as the backend contract.
The public route must be enabled deliberately with exact allowed site origins,
matching Turnstile hostnames, server-only challenge secret, durable rate-limit
secret, migrated production database, and accepted private dashboard access.
The proxy/CORS configuration must permit the JSON preflight from the chosen
contact-site origin. A bare health check does not establish intake readiness.

The prepared backend derives Cloudflare's Siteverify idempotency key from the
inquiry UUID and token digest. Retries of the same challenge reuse that key;
a renewed challenge has its own verification key while retaining the same
business inquiry UUID. Include this behavior in controlled provider acceptance.

After independent review, the owner/integrator supplies the approved public build
settings and runs a controlled test with an explicitly designated test recipient:
one accepted inquiry, a duplicate/retry that creates no second lead, rejected
challenge/origin, rate limit, and a failed or interrupted response. Verify the
private inbox actually contains the accepted test record. Do not route ordinary
customers to managed intake until those checks pass. Outbound email remains a
separate integration; this website does not promise an automatic receipt email.

To roll back delivery, remove **both** public build settings and rebuild/deploy
the reviewed default site. Removing just one intentionally fails validation.

## Local verification

```sh
node --experimental-strip-types --test scripts/qa/inquiryIntake.test.mjs
npm run coordination:test
npm run check
npm run build
```

The focused test runs in CI and uses only synthetic payloads and mocked fetches.
Local build checks also exercise managed markup using an `.invalid` endpoint and
Cloudflare's documented testing site key; no real form submission is needed.
Check that the default build retains the FormSubmit action and hidden delivery
fields, and that the managed build contains neither the FormSubmit action nor
its hidden delivery fields. Confirm disabled initial controls, challenge action,
accessible status, direct contact fallback, and matching privacy text.

References:

- [Cloudflare client rendering](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/)
- [Cloudflare server validation and token lifetime](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
