# Owner-directed repair — upcoming event expiry

- Lane: integrator
- Branch: integrator/fix-upcoming-event-expiry
- State: in-progress
- Base reviewed: 36e34e15c4098a9c09a20dc0dc4882cc367f1002
- Request: repair expired events still advertised as upcoming; preserve event records.
- Last update: 2026-12-09

## Allowed paths

- src/pages/events.astro
- src/lib/eventSchedule.ts
- src/scripts/upcomingEvents.ts
- src/data/events.ts (scheduling documentation only; preserve every record)
- scripts/qa/events.test.mjs
- .coordination/status/integrator/2026-12-09-event-expiry.md

## Scope and acceptance

Resolve event expiry in America/New_York, keep the static page current between
builds and while open, and count/filter only unexpired public appearances.
Show a truthful empty state and a useful no-JavaScript fallback. Do not change
contact delivery, event facts, other pages, dependencies, or deployment settings.

## Coordination

Open draft PRs #19 and #32 were inspected; neither changes these paths. The
owner requested this repair directly during the review. Task coordination stays
in this status file and PR metadata; no unsolicited issue/comment is posted.
The parent integrator will independently review and merge the verified patch.

## Verification

Pending focused date/filter/runtime regression checks, existing coordination,
Astro/build gates, and responsive browser review.
