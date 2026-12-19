# Public booking calendar

- Branch: `codex/dj-public-calendar`
- Worktree: `C:/Users/playa/.codex/worktrees/djphelix-public-calendar`
- Owner: website calendar Codex thread, delegated by the DJ Business Management thread
- Base: `686b2649eda85425576d41f765bf1bf4ea7077eb`
- Scope: Upcoming Events, the public feed reader and installer, and the opt-in Pages refresh candidate.
- Task contract: local development and synthetic verification only. The source thread assigned integrator ownership of the candidate workflow. The source thread owns the production decision and the CRM thread owns private systems and feed generation.


## Verification

- Coordination self-test passed 10 cases. The existing event suite passed all 13 tests.
- Astro check reported 0 errors and 0 warnings with two existing deprecation hints. The production build generated 15 routes and the existing PDFs.
- Chromium exercised the production preview at 320, 390, 768, and 1280 px. The browser test fixed the clock and intercepted only the feed with synthetic data. It covered one same-origin request, static fallback, duplicate listings and IDs, literal text, HTTPS-only links, Eastern times, booked and unavailable days, Tab and arrow navigation, keyboard selection, month boundaries, omitted and out-of-range days, stale and invalid feeds, and the 13-record archive with zero feed requests.
- The reviewed [320 px screenshot](../../../docs/review/integrator/public-calendar-synthetic-320.png) uses a synthetic October test feed. The local production build contains no feed fixture.
- The browser withholds feed-derived listings and blocks when the snapshot reaches 48 hours old. It also rejects a snapshot dated more than five minutes ahead of the browser clock. Existing vetted site listings still follow their normal Eastern expiry rules.

## Pages publishing candidate

GitHub Pages already serves the custom domain with the workflow publishing source. The latest reviewed Pages run deployed commit 686b2649eda85425576d41f765bf1bf4ea7077eb. The live site served /events/ with HTTP 200 and /data/dj-public-calendar.json with HTTP 404 at review time. Pages deploys the site artifact as a unit.

The local [.github/workflows/deploy.yml](../../../.github/workflows/deploy.yml) candidate builds the existing Astro site and runs the [feed preparer](../../../scripts/prepare-public-calendar.mjs) before uploading dist. When enabled, main pushes, manual runs on main, and the six-hour schedule all use the same preparation step. The schedule is 00:23, 06:23, 12:23, and 18:23 UTC. With the switch unset or false, scheduled builds are skipped in a separate concurrency group and ordinary site builds continue without fetching a feed. GitHub may delay scheduled runs or disable the schedule after 60 days without activity in a public repository. Monitor feed age and workflow failures after activation. [GitHub schedule behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

The preparer requires a direct HTTPS 200 response with `Content-Type: application/json`. It refuses redirects, times out after 15 seconds, and caps the decoded UTF-8 input at 512 KiB. It rejects unexpected fields, invalid values, snapshots at least 48 hours old, and timestamps more than five minutes ahead. It installs a valid snapshot at `dist/data/dj-public-calendar.json` via an atomic rename. A failed preparation stops the workflow before the artifact is uploaded. The previously deployed site keeps its original generation timestamp, and the browser expires the feed-derived data at 48 hours.

### CRM snapshot and delivery contract

- Use one private, overwriteable HTTPS delivery object. Give NEXUS an outbound write credential limited to that object and give Pages a separate read credential. Publish a complete replacement only after building the full snapshot successfully. Upload the latest snapshot on changes and renew it periodically even when dates are unchanged. Record the actual UTC generation timestamp. Keep credentials and feed history out of the public site repository.
- Allowed envelope fields are `schemaVersion` (1), `timezone` (America/New_York), `generatedAt` (UTC ISO), `startDate` and `endDate` (inclusive local dates), `publicEvents`, and `busyDates`.
- Emit busy records with exactly `date` and `status` (`booked` or `unavailable`) within coverage. Publish one day-level status per date. The reader uses booked when duplicate blocks overlap. Keep titles, causes, event times, locations, contacts, and source references out of busy records.
- Publish only explicitly approved public appearances. Event fields are `id` (opaque public ID up to 128 characters), `title` (up to 200), `start` (ISO timestamp with offset), and optional `end` (same format), `venue` (up to 200), and `url` (public HTTPS link on a named host, up to 2048). Omit empty optional fields. Curate every value. Schema validation cannot recognize customer details or credentials placed inside a permitted text field or event URL.
- NEXUS makes the outbound upload. GitHub Actions pulls from the delivery object. The browser reads only the Pages copy for availability updates.

### Activation and local verification

1. After production authorization, configure the private delivery object and give the CRM its scoped writer. In the website repository, set the Actions secret `DJ_PUBLIC_CALENDAR_FEED_URL` to the direct read URL. Set `DJ_PUBLIC_CALENDAR_FEED_TOKEN` for a bearer-protected URL, or provide a signed read URL in the first secret and plan its rotation before expiration. [GitHub Actions secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets)
2. Integrate the candidate, then set the Actions repository variable `DJ_PUBLIC_CALENDAR_REFRESH_ENABLED` to `true` when the first approved, fresh snapshot is ready. Verify the public JSON fields, content type, and coverage shown at `/events/` after the first approved deployment. For feed withdrawal, disable the switch and deploy a fresh ordinary main artifact with no feed; the switch alone does not remove an already deployed snapshot.
3. Local preview accepts synthetic files via `node scripts/prepare-public-calendar.mjs --fixture path/to/synthetic.json` after a build. Run this in an isolated build when preparing a releasable artifact.

Node 22.24 passed 20 preparation checks using a local fixture and mocked HTTPS responses. Rejected content preserved the previous file and left no staging files. A local check of the workflow YAML verified preparation order and all 18 event/ref/switch combinations. Astro check and the 15-route production build passed, and the generated calendar browser bundles had identical filenames to the previous verified build. No feed was added to the default build. Hosted Actions execution and the live object are pending production authorization.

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

- 2026-12-19T03:51:50.4805601-05:00 — Remove task-generated bytecode and synthetic fixture outputs from this worktree following the publishing candidate checks. Regenerate bytecode with the existing npm build or fixtures with the retained .cache/calendar-publish-check/verify.mjs harness. Exact paths:
  - C:\Users\playa\.codex\worktrees\djphelix-public-calendar\scripts\__pycache__\contact_emails.cpython-310.pyc
  - C:\Users\playa\.codex\worktrees\djphelix-public-calendar\scripts\__pycache__\generate_resource_documents.cpython-310.pyc
  - C:\Users\playa\.codex\worktrees\djphelix-public-calendar\.cache\calendar-publish-check\fixture.json
  - C:\Users\playa\.codex\worktrees\djphelix-public-calendar\.cache\calendar-publish-check\dist\data\dj-public-calendar.json
- 2026-12-19T03:51:50.5616623-05:00 — C:\Users\playa\.codex\worktrees\djphelix-public-calendar\scripts\__pycache__\contact_emails.cpython-310.pyc — deleted and verified absent. Recovery through regeneration as recorded above.
- 2026-12-19T03:51:50.5686425-05:00 — C:\Users\playa\.codex\worktrees\djphelix-public-calendar\scripts\__pycache__\generate_resource_documents.cpython-310.pyc — deleted and verified absent. Recovery through regeneration as recorded above.
- 2026-12-19T03:51:50.5821042-05:00 — C:\Users\playa\.codex\worktrees\djphelix-public-calendar\.cache\calendar-publish-check\fixture.json — deleted and verified absent. Recovery through regeneration as recorded above.
- 2026-12-19T03:51:50.6012077-05:00 — C:\Users\playa\.codex\worktrees\djphelix-public-calendar\.cache\calendar-publish-check\dist\data\dj-public-calendar.json — deleted and verified absent. Recovery through regeneration as recorded above.
