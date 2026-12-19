# Public event responses candidate

- Owner: DJPhelix.com website integration thread
- Branch: integrator/public-event-responses in C:/Users/playa/.codex/worktrees/djphelix-event-details
- Scope: detail-page response controls, optional edge Worker and isolated D1 schema, and a private aggregate endpoint for NEXUS.
- Default activation: disabled. Public build variables are unset. Worker exposure and response writes are disabled and no cloud account or credential was provisioned.
- The supported hosted path requires access to an owner-approved Cloudflare Workers Free account, a dedicated Worker and D1 database, and scoped deployment and secret permissions. The existing Apps Script account has no verified drop-in visitor transport or private aggregate API for this candidate.

## Synthetic verification

- Site browser check confirmed save, switch, repeat visit, network failure, retry, and removal against a routed synthetic response service. One anonymous bearer was reused across reload.
- Worker verification used its actual entry point and in-memory SQLite with the D1 schema. Aggregate authentication and browser/event isolation were exercised. No production responses or totals were generated.
- Hosted activation and NEXUS reporting remain gated on supported provider access or a verified Workspace alternative.
