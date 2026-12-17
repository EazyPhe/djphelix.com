# Issue 52 — DJ Phelix contact email

- Lane: integrator
- Branch: integrator/djphelix-contact-email
- State: ready-for-integration
- Pull request: #53
- Base reviewed: e3ca19f56c253af049e9a11c9e471ba35a6e19e3
- Last update: 2026-12-16

## Allowed paths

- src/{data,lib,components,layouts,pages,styles}/** for domain contact details and booking links
- scripts/contact_emails.py, scripts/generate_client_documents.py, scripts/client_documents_payload/** and scripts/generate_resource_documents.py for PDF contact details
- scripts/qa/**, docs/review/integrator/** and this status file for validation

## Integration order

Publish the contact change against main first. Draft #51 overlaps the site configuration and privacy page. Keep its managed intake inactive and reconcile email destinations before any future cutover. No changes to DNS, Pages settings, phone, social links, vCard UID or QR destination.

## Acceptance

Verify the form and fallback use bookings, route specialty mail by purpose, check both contact downloads and all six PDFs, then check the rendered layouts and deployment. Confirm FormSubmit activation separately.

## Shared source

The PDF scripts use scripts/contact_emails.py to read the same address map used by site.ts. The validated, formerly compressed PDF source is now plain Python so contact details can be reviewed directly.

## Review

- Coordination self-test passed. Astro check had zero errors or warnings. The production build emitted 15 pages.
- 429 checks passed across 34 email links, the booking form destination, both contact cards, the site and one-sheet QR codes and the six public PDFs. All 437 form fields retained their names, types and flags.
- Chromium review covered seven pages at eight widths from 320 to 1440 pixels with reduced motion. The email directory fits on tablet and mobile. Keyboard focus, required fields and an intercepted local POST passed. Live delivery and provider activation are separate deployment checks.
