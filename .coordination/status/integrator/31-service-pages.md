# Issue 31 - Dedicated service pages

- Role: integrator
- Branch: `integrator/service-pages-31`
- State: ready for review
- Base reviewed: `389988c90c3ab8c8e837fbf4bf33727ad0718671`
- Pull request: #32
- Last update: 2026-12-24

## Scope

- Build dedicated Karaoke, Corporate Events, and Birthdays & Private Parties routes.
- Give each page distinct audience, planning, FAQ, and booking content.
- Update Services navigation and overview links to the new routes.
- Preserve service context in the booking inquiry.
- Keep all claims within verified DJ Phelix offerings.

## Allowed paths

- `src/pages/**`
- `src/components/services/**`
- `src/data/site.ts`
- `src/styles/global.css`
- `src/components/BookingForm.astro`
- `src/components/Header.astro`
- `src/components/Footer.astro`
- `docs/review/integrator/issue-31/**`
- `.coordination/status/integrator/31-service-pages.md`

## Integration decisions

- Carry the service selection through the header, drawer, page and footer booking links. Fix Escape on a focused submenu link, keep the drawer and backdrop anchored to the viewport, contain keyboard focus, and keep the form clear of the sticky header.
- Sequence #32 first. The separate draft #51 also touches booking and site data. Keep the current delivery provider and leave #51 unchanged for a separate review.

## Verification

- Built 19 HTML pages and generated the client documents. Astro checked 61 files with zero errors, zero warnings and two existing deprecation hints.
- All 10 coordination tests and 15 event tests passed. The link review found no broken internal links or assets and confirmed the three legacy service anchors.
- Chrome passed all 21 journeys from the menu to the booking form at 320, 390, 768, 1024, 1080, 1081 and 1440 CSS pixels. The tests cover direct overview links, active navigation, the drawer after scrolling, keyboard focus, Escape, reduced motion, FAQs and event type changes.
- Confirmed wedding preselection, empty and unknown event type handling and unchanged delivery settings. No forms were submitted.
- Screenshots and browser results are in `docs/review/integrator/issue-31/release/`.
