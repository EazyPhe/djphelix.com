# Public event responses candidate

- Owner: DJPhelix.com website integration thread
- Branch: integrator/public-event-responses in C:/Users/playa/.codex/worktrees/djphelix-event-details
- Scope: detail-page response controls, optional edge Worker and isolated D1 schema, and a private aggregate endpoint for NEXUS.
- Default activation: disabled. Public build variables are unset. Worker exposure and response writes are disabled and no cloud account or credential was provisioned.
- Apps Script is the current production candidate. The owner approved the credential-free wildcard CORS transport after the actual browser probe. The existing Worker/D1 implementation remains an optional alternative requiring an approved Cloudflare account.

## Synthetic verification

- Site browser check confirmed save, switch, repeat visit, network failure, retry, and removal against a routed synthetic response service. One anonymous bearer was reused across reload.
- Worker verification used its actual entry point and in-memory SQLite with the D1 schema. Aggregate authentication and browser/event isolation were exercised. No production responses or totals were generated.
- Local Apps Script tests covered strict form bodies, no anonymous config/RPC access, browser and event isolation, lock and rate behavior, and counts authentication. The reference NEXUS client rejected body-preserving and unapproved redirects. Browser checks exercised the Apps Script response shape with synthetic responses.

- 2026-12-19T05:55:39.8271252-05:00 — Remove the task-generated development-only test configuration after synthetic UI checks. Authorized scope is that single ignored synthetic configuration file. It can be recreated from the synthetic browser test contract.
  - C:\Users\playa\.codex\worktrees\djphelix-event-details\.env.development.local
- 2026-12-19T05:55:39.8580478-05:00 — Deleted C:\Users\playa\.codex\worktrees\djphelix-event-details\.env.development.local and verified it is absent. Regenerable from the synthetic test setup.

## Workspace probe and remaining gate

- The authorized business@djphelix.com session deployed a dedicated synthetic test Web App as the owner with Anyone access. The app requested zero OAuth scopes. A credential-free form-encoded POST from the live DJPhelix.com browser origin returned HTTP 200 and a readable JSON save receipt. A GET verified the single synthetic marker.
- Google's redirect and final response both returned Access-Control-Allow-Origin: *. The redirected request origin was null. The protocol uses no cookies or user data, authorizes one browser's state with a random capability, and authorizes totals separately from a server-only runtime capability.
- The synthetic deployment was archived, and a credential-free request to the former route returned HTTP 404. Its isolated project still contains one synthetic marker. There is no public probe route or real response data.
- The protected Pages release remains gated on real validation of the dedicated Apps Script deployment and a positive NEXUS counts check. The website selects the Apps Script transport through PUBLIC_EVENT_RESPONSES_APPS_SCRIPT_URL and uses the approved IDs in PUBLIC_EVENT_RESPONSES_EVENT_IDS. These public build values carry no admin credentials.
