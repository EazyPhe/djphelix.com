# Issue 56 — Verified Google listing

- Lane: integrator
- Branch: integrator/56-google-business
- State: ready-for-integration
- Pull request: #57
- Base reviewed: b60f206cfbffc617293a120bd15ffb21f60ccdc9
- Last update: 2026-12-17

## Scope

Connect the verified business listing on Google and link to reviews. Limit changes to site data, layout, footer, related home or service content, and this integration record. Keep Google-hosted reviews at their source. No copied testimonials, client identifiers, invented scores or draft intake changes.

## Validation

Check the official Google destinations, metadata, booking behavior, layouts, CI and live deployment. Keep PR #51 separate.

The verified listing matches the public website and phone number. The Maps link opens DJ Phelix and the review URL opens its Google review form. No review was submitted. All 15 built pages include both public links and a matching sameAs entry. No rating or testimonial was added. Local QA covered 45 layouts, 33 links, 99 anchor checks, nine posters and three intercepted booking submissions.
