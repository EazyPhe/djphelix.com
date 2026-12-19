# Public event details and venue links

- Owner: DJPhelix.com website integration thread
- Branch: integrator/public-event-details
- Worktree: C:/Users/playa/.codex/worktrees/djphelix-event-details
- Base: db3245c56622fc2547e32c8b442d2615303985ac
- Scope: public event cards and details, directions and venue links, and backward-compatible feed validation.
- Release sequence: deploy reader and installer support first. Keep the existing payload compatible. Coordinate the approved CRM writer change and a single subsequent Pages refresh.

## Thumbnail compatibility

- Branch: integrator/public-event-thumbnails, same worktree and owner. Starts from the protected event details release.
- Optional field: thumbnail with only path and optional alt. Path is /data/event-images/<64 lowercase hex SHA-256>.webp. The source must be a regular Git blob at event-images/<hash>.webp on the approved feed commit.
- Limits: still WebP without metadata, 512 KiB per image, at most 1600 px per side, 64 distinct images, and 8 MiB total. Optional alt text is plain text up to 200 characters. The default without alt is decorative.
- Store source images with the approved feed repository only. Activate the writer only after the Pages artifact supports both legacy feeds and verified assets.

## Production verification

- Venue compatibility and Add to calendar merged through PR #60 at f44f24d. Required Check and build and Enforce agent ownership checks passed. Pages run 50478009235 accepted the legacy CRM payload and deployed the details route before the writer enabled the venue fields.
- Thumbnail compatibility merged through PR #61 at d6f5224. Both protected checks passed. Pages run 50478646055 published the approved structured venue payload dated 2026-12-19T10:50:59Z without an image for this event.
- Live details URL: https://djphelix.com/events/details/?source=feed&event=0c79d594986663456118d183 . Desktop and mobile browser checks verified the date, 3:00–7:00 p.m. Eastern hours, exact Google Maps destination, official website URL, and a normal .ics download containing the correct UTC start/end and venue.
- The live calendar retains date-level blocks and explains that blocks may cover part of a day. The event detail shows its exact hours.
- Thumbnail artifact and layout were verified using synthetic WebP inputs only. The installer preserves image-less snapshots, rejects malformed/unsafe input before artifact publication, and handles only files referenced by the same approved Git commit.
- Before reverting either compatibility release, coordinate with the CRM owner to remove its new fields from the writer and confirm a legacy-format snapshot. Then revert through the protected PR workflow. Otherwise the earlier strict installer will reject the new fields and the existing deployed artifact will remain served.
- Live detail proof is .cache/fashion-nails-event-details-live.png. The first protected and thumbnail branches are integrated. The shared worktree and roughly 162 MiB of installed dependencies are retained for the independent RSVP candidate.

- 2026-12-19T05:58:47.3016503-05:00 — Remove three downloads produced by the local and live browser checks. Scope is these three disposable test copies. They can be reproduced through the event calendar control.
  - C:\Users\playa\.codex\worktrees\djphelix-event-details\.playwright-cli\dj-phelix-event.ics
  - C:\Users\playa\.codex\worktrees\djphelix-event-details\.playwright-cli\dj-phelix-event-1.ics
  - C:\Users\playa\.codex\worktrees\djphelix-event-details\.playwright-cli\dj-phelix-event-2.ics
- 2026-12-19T05:58:47.3623870-05:00 — C:\Users\playa\.codex\worktrees\djphelix-event-details\.playwright-cli\dj-phelix-event.ics — deleted and verified absent. Regenerable through the calendar control.
- 2026-12-19T05:58:47.3653021-05:00 — C:\Users\playa\.codex\worktrees\djphelix-event-details\.playwright-cli\dj-phelix-event-1.ics — deleted and verified absent. Regenerable through the calendar control.
- 2026-12-19T05:58:47.3759064-05:00 — C:\Users\playa\.codex\worktrees\djphelix-event-details\.playwright-cli\dj-phelix-event-2.ics — deleted and verified absent. Regenerable through the calendar control.
