# Event responses

This isolated Cloudflare Worker and D1 migration provide an optional RSVP API for the DJPhelix.com public events site. The checked-in configuration disables the Worker and its routes and starts with an empty event allowlist.

## Contracts

| Caller | Request | Successful response |
| --- | --- | --- |
| Website | GET /responses?event=<public ID> | {"response":"interested"}, {"response":"going"}, or {"response":null} |
| Website | PUT /responses?event=<public ID> with the same response object as JSON | The stored response, or null after removal |
| Operator | GET /internal/totals?event=<public ID> | {"interested":0,"going":0} with browser counts for that event |

Use an Authorization header with a browser-generated 32-byte random bearer encoded as 43-character unpadded base64url. Reuse it when reading, changing, or removing the same browser’s response. Send public requests from the exact configured origin with credentials omitted. Each success has Cache-Control: no-store. Errors return empty bodies and HTTP statuses.

Operator totals require their own 32-byte bearer and accept calls without an Origin header. Counts reflect responding browser tokens. A person can use multiple browsers or clear local browser storage. D1 stores the event ID, its event-scoped token digest, and the response. The Worker derives a keyed value from Cloudflare’s connecting IP and sends the digest to the platform limiter. The 30-request limit applies per location per minute and is approximate.

## Activation

The production blocker is access to an owner-approved Cloudflare Workers Free account with authorization to manage a dedicated Worker and D1 database. Confirm the account and its quota before any production setup. Keep the account and database identifiers out of the checked-in template, and set EVENT_RESPONSES_TOTALS_TOKEN and EVENT_RESPONSES_RATE_KEY as two distinct Worker secrets. Use Wrangler 4.36 or later for the rate-limit binding. The [Workers](https://developers.cloudflare.com/workers/platform/pricing/) and [D1](https://developers.cloudflare.com/d1/platform/pricing/) plans document their free quotas. The [rate-limit binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) documents regional accuracy and Wrangler requirements.

After authorization, apply the migration to the dedicated D1 database and add the DB binding in the deployment config. Set EVENT_RESPONSES_ORIGIN to https://djphelix.com and EVENT_RESPONSES_EVENT_IDS to a JSON array of up to 24 explicitly approved public event IDs matching the website. Assign a unique rate-limit namespace within the account. Enable the Worker’s intended HTTPS route and EVENT_RESPONSES_ENABLED after confirming the bindings. A workers.dev route can be used without a DJPhelix.com DNS change. Verify the route with synthetic data in an isolated test destination before pointing the website at it.

For the site build, set the Pages repository variables PUBLIC_EVENT_RESPONSES_ORIGIN to the approved HTTPS Worker origin and PUBLIC_EVENT_RESPONSES_EVENT_IDS to the same approved CRM public event IDs. Leave both unset to keep all response controls hidden. The browser makes no aggregate request. CRM reporting uses the separate server-to-server totals token.

Set EVENT_RESPONSES_ENABLED to false and redeploy the Worker to close all routes. Removing an event from the allowlist closes its routes. Its rows remain in D1 until removed under the owner’s retention policy.

## Local verification

Node 26.8.1 exercised the Worker entry point against an in-memory SQLite database using the D1 migration and a synthetic platform binding. Checks covered the disabled default, exact origin and preflight, bearer validation, explicit event allowlist, state changes and removal, browser and event isolation, private totals, bounded JSON, and rate-limit failures. Hosted validation is pending account access.
