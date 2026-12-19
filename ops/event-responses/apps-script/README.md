# Apps Script event responses

This backend is for a dedicated, owner-executed Apps Script project. It starts disabled through the RSVP_ENABLED property and the owner-only manifest default. The script uses its own PropertiesService store and ScriptLock. The manifest declares an empty OAuth scope list.

## Wire contract

Send one URL-encoded form field named payload containing a JSON object. Use POST and omit browser credentials.

| Caller | JSON member names | Successful JSON response |
| --- | --- | --- |
| Browser read | operation="get", event, token | {"ok":true,"response":null} or the stored choice |
| Browser write | operation="set", event, token, response | {"ok":true,"response":...} with the stored choice |
| NEXUS totals | operation="counts", event, token | {"ok":true,"interested":0,"going":0} with browser totals |

Event IDs must match the public catalog exactly and contain 1–128 ASCII letters, digits, underscores or hyphens. A token is 32 random bytes encoded as canonical unpadded base64url. Browser reads and writes use the same event-scoped browser token. The only choices are interested, going and null. Null deletes the browser's row. NEXUS uses a separate runtime-only admin capability. Errors have the shape {"ok":false,"code":"..."} without request values. Read the JSON ok field to determine application success because Google controls the HTTP status and the redirect.

The script exposes one POST callback and reads configuration from owner-managed Script Properties. It stores one property per event. The property contains event-scoped SHA-256 digests, choice codes and a per-minute write counter. It supports up to 150 browsers and 30 state changes per event per UTC minute. Unchanged choices and removal of absent rows are idempotent. Counts represent browser tokens. An anonymous caller can create additional tokens, and the per-event limits can temporarily block legitimate writes if exhausted. The Apps Script service also has its own execution and storage quotas. [Google Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas)

## Staging and activation

1. Create a dedicated standalone project under the approved Workspace owner. Use Code.gs and appsscript.json as the Apps Script source files. In Overview, verify that the project requests zero OAuth scopes.
2. In Script Properties, set RSVP_ENABLED to false and RSVP_ALLOWED_EVENTS to a JSON array of at most eight exact approved IDs. Keep the production allowlist empty during staging. For an isolated staging copy, use a synthetic event ID and separately supplied synthetic capability material.
3. For private totals, set RSVP_ADMIN_SHA256 to the 64-character lowercase SHA-256 hex digest of the canonical admin token string encoded as UTF-8. The raw capability belongs in protected NEXUS runtime configuration only. The server-only private-totals-client.mjs handles the Google redirect as a GET and keeps the POST body on the original host.
4. When authorized to test staging, deploy the synthetic copy as a Web app with Execute as Me and access Anyone, then set its RSVP_ENABLED switch to true. Test a credential-free read, write, and removal from the website. Verify totals in the protected client and verify that a visitor token cannot read them. Google’s ContentService transport uses wildcard CORS in the observed Workspace setup. Authorization relies on the event allowlist and separate capabilities.
5. After staging acceptance and production authorization, configure a separate approved production deployment and the matching website event allowlist. To close access, set RSVP_ENABLED to false. Archive the deployment to remove its public endpoint. Event properties persist until removed under the owner's retention policy.

Run the local synthetic check from the repository root with node --test ops/event-responses/apps-script/Code.test.mjs.
