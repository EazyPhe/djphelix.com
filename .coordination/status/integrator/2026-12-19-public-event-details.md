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
