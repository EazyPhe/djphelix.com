# Owner-directed repair — upcoming event expiry

- Lane: integrator
- Branch: integrator/fix-upcoming-event-expiry
- State: ready-for-integration-review
- Base reviewed: 36e34e15c4098a9c09a20dc0dc4882cc367f1002
- Request: repair expired events still advertised as upcoming; preserve event records.
- Last update: 2026-12-09

## Allowed paths

- src/pages/events.astro
- src/lib/eventSchedule.ts
- src/scripts/upcomingEvents.ts
- src/data/events.ts (scheduling documentation only; preserve every record)
- scripts/qa/events.test.mjs
- .github/workflows/agent-scope.yml (trigger repair authorized by parent integrator)
- .coordination/status/integrator/2026-12-09-event-expiry.md

## Scope and acceptance

Resolve event expiry in America/New_York, keep the static page current between
builds and while open, and count/filter only unexpired public appearances.
Show a truthful empty state and a useful no-JavaScript fallback. Do not change
contact delivery, event facts, other pages, dependencies, or deployment settings.
The parent integrator also authorized the necessary ownership-workflow trigger
repair after GitHub blocked the existing `pull_request_target` trigger.

## Coordination

Open draft PRs #19 and #32 were inspected; neither changes these paths. The
owner requested this repair directly during the review. Task coordination stays
in this status file and PR metadata; no unsolicited issue/comment is posted.
The parent integrator will independently review and merge the verified patch.

## Verification

- Nine focused Node tests pass: Eastern summer/winter offsets, exact end,
  overnight/year rollover, DST boundaries, invalid input, combined tags/counts,
  preserved historical records, actual client timer/filter/reset behavior, and
  return from suspended tabs/browser history. The historical fixture allows new
  future appearances without changing the test.
- Coordination self-tests: 10 passed. Local changed-path ownership check passes;
  neither existing draft PR has overlapping paths.
- Astro: zero errors/warnings, two existing unrelated deprecation hints.
- Static/PDF build: 14 pages generated successfully. Built HTML retains 13
  initially hidden cards, exact expiry timestamps, a no-JavaScript fallback, and
  a polite live status.
- Hosted check/build passed for product commit b9edbe06d7cbb5d9efaef54aa2c8b349fab8aba8
  (run 48270770323). Final-head checks must pass before merge.
- Live pre-fix browser review confirmed 13 expired appearances labeled upcoming.
  Local preview was unavailable across isolated tool network sessions; the parent
  will verify the deployed empty state in the browser after integration.

## Ownership workflow repair

Run 48270770448 failed before creating a job because GitHub restricts
`pull_request_target` on public repositories by default. Switch only its trigger
to ordinary `pull_request`. Preserve the check/job name, pinned checkout of the
trusted base, filename-only head comparison, read-only token permissions and
overlap enforcement. No Actions policy, required-check or ownership-rule bypass.
