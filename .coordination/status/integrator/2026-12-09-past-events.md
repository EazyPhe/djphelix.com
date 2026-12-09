# Public past events log

- Lane: integrator (delegated by the reviewing integrator)
- Branch: integrator/add-past-events-log
- State: READY_FOR_QA (hosted checks pending)
- Base reviewed: 870b185b261e4e78817e0eabc339689120a574a9
- Pull request: draft on integrator/add-past-events-log
- Last update: 2026-12-09
- Task contract: user-requested public past-events log, assigned directly by the integrator in this session.

## Allowed paths

- src/pages/events.astro
- src/pages/events/past.astro
- src/components/EventCalendar.astro
- src/lib/eventSchedule.ts
- src/scripts/upcomingEvents.ts (rename)
- src/scripts/eventCalendar.ts
- scripts/qa/events.test.mjs
- This unique task status file

## Acceptance criteria

- Link Upcoming Events to a public Past Events page and back.
- Keep all 13 existing verified records unchanged and show elapsed records newest first.
- Use the same America/New_York end timestamps for both views; an event belongs to exactly one date period.
- Re-evaluate expiration, tag counts, and resumed pages; provide accessible status and truthful no-JavaScript fallback.
- Preserve existing booking and gallery behavior.
- Run focused event tests, coordination tests, Astro check, production build, and hosted CI/scope; the integrator independently reviews and merges.

## Completed

- Read repository guidance and ownership rules; created an isolated worktree from current main.
- Added reciprocal Upcoming/Past navigation and `/events/past/` with newest-first public history.
- Shared the existing calendar markup/controller so both periods use the same Eastern end timestamps, filters, accessible status, and no-JavaScript fallback. All 13 event records remain unchanged.
- Thirteen focused event/controller tests pass, including date partition, archive order, exact expiry, filters/counts, and suspended/history resume.
- Coordination self-test: 10 cases pass. Astro check: 0 errors, 0 warnings, 2 pre-existing hints. Production build: 15 pages plus client PDFs pass.
- Built HTML confirms equal preserved record sets/end timestamps, opposite chronological ordering, initial hidden cards, reciprocal links, accessible status, and fallback in both routes.
- Inspected open PR #19 and #32 file lists; no overlapping changed paths.

## Next

- Run hosted CI/scope on the published draft, then obtain independent integrator review and live deployment verification.

## Blockers and requests

- Available cloud browser controls do not expose viewport resizing or JavaScript disabling. Desktop live review is available after deployment; report responsive/no-JavaScript verification limits explicitly.
