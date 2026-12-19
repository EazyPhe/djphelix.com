# Public booking calendar

- Branch: `codex/dj-public-calendar`
- Worktree: `C:/Users/playa/.codex/worktrees/djphelix-public-calendar`
- Owner: website calendar Codex thread, delegated by the DJ Business Management thread
- Base: `686b2649eda85425576d41f765bf1bf4ea7077eb`
- Scope: existing Upcoming Events markup and controller, its public booking calendar and feed parser, and the local Pages handoff documented here.
- Task contract: local development and synthetic verification only. The source thread owns the production decision and the CRM thread owns private systems and feed generation.


## Verification

- Coordination self-test passed 10 cases. The existing event suite passed all 13 tests.
- Astro check reported 0 errors and 0 warnings with two existing deprecation hints. The production build generated 15 routes and the existing PDFs.
- Chromium exercised the production preview at 320, 390, 768, and 1280 px. The browser test fixed the clock and intercepted only the feed with synthetic data. It covered one same-origin request, static fallback, duplicate listings and IDs, literal text, HTTPS-only links, Eastern times, booked and unavailable days, Tab and arrow navigation, keyboard selection, month boundaries, omitted and out-of-range days, stale and invalid feeds, and the 13-record archive with zero feed requests.
- The reviewed [320 px screenshot](../../../docs/review/integrator/public-calendar-synthetic-320.png) uses a synthetic October test feed. The local production build contains no feed fixture.
- The browser withholds feed-derived listings and blocks when the snapshot reaches 48 hours old. It also rejects a snapshot dated more than five minutes ahead of the browser clock. Existing vetted site listings still follow their normal Eastern expiry rules.

## Production activation

GitHub Pages already serves the custom domain with the workflow publishing source. The latest reviewed Pages run deployed commit 686b2649eda85425576d41f765bf1bf4ea7077eb. The live site served /events/ with HTTP 200 and /data/dj-public-calendar.json with HTTP 404 at review time. The existing [.github/workflows/deploy.yml](../../../.github/workflows/deploy.yml) builds Astro and uploads dist on pushes to main or manual dispatch. Pages deploys that artifact as a unit.

Keep the existing public host and workflow. Use a private, overwriteable delivery object holding only the curated public snapshot. Grant the CRM publisher write access scoped to that object and the production Actions job read access to it. The website repository is public, so keep credentials and feed snapshots out of its Git history. NEXUS makes only its outbound upload and the visitor fetches only the public Pages URL.

The one-time website change is an authorized edit to the existing workflow that retrieves and validates the object on every deploy path, then copies the exact approved schema fields to dist/data/dj-public-calendar.json before the artifact upload. Use the same workflow for refreshes so routine website deployments include the latest approved snapshot. Start with a periodic workflow trigger at a cadence the owner accepts, allowing for Pages build and cache propagation. Alert on fetch or validation failures. A failed refresh should preserve the last deployed site and date the feed at the time of generation so the browser can expire it. Plan a deliberate feed withdrawal for any publication incident. After activation, check the public JSON content type and allowlisted fields, and confirm today's displayed coverage on /events/.

Deployment, credentials, the delivery object, and the workflow change are pending explicit production authorization. The Pages settings and existing contact intake were outside the implementation scope.

## Retained local outputs

- The linked worktree and branch are retained pending integration.
- dist (277 MiB) is the verified static build retained for local preview. node_modules (163 MiB) is the worktree's installed dependency set for handoff and preview.
- The local browser verification script is retained at .cache/calendar-browser.cjs. It runs against the loopback preview on port 4387 and injects its fixtures through Playwright routing.

## Task scratch cleanup

- 2026-12-19T03:45:52.6612210-05:00 — Remove two task-generated Python bytecode files from this linked worktree after build verification. Regenerate by running the existing npm build. Intended exact paths:
  - C:\Users\playa\.codex\worktrees\djphelix-public-calendar\scripts\__pycache__\contact_emails.cpython-310.pyc
  - C:\Users\playa\.codex\worktrees\djphelix-public-calendar\scripts\__pycache__\generate_resource_documents.cpython-310.pyc
- 2026-12-19T03:45:52.7086533-05:00 — C:\Users\playa\.codex\worktrees\djphelix-public-calendar\scripts\__pycache__\contact_emails.cpython-310.pyc — deleted and verified absent. Regenerable by the existing npm build.
- 2026-12-19T03:45:52.7133366-05:00 — C:\Users\playa\.codex\worktrees\djphelix-public-calendar\scripts\__pycache__\generate_resource_documents.cpython-310.pyc — deleted and verified absent. Regenerable by the existing npm build.
