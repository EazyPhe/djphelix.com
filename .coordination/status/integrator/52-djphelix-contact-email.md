# Issue 52 — DJ Phelix contact email

- Lane: integrator
- Branch: integrator/djphelix-contact-email
- State: in-progress
- Base reviewed: e3ca19f56c253af049e9a11c9e471ba35a6e19e3
- Last update: 2026-12-16

## Allowed paths

- src/{data,lib,components,layouts,pages,styles}/** for domain contact details and booking links
- scripts/generate_client_documents.py, scripts/client_documents_payload/** and scripts/generate_resource_documents.py for PDF contact details
- scripts/qa/**, docs/review/integrator/** and this status file for validation

## Integration order

Publish the contact change against main first. Draft #51 overlaps the site configuration and privacy page. Keep its managed intake inactive and reconcile email destinations before any future cutover. No changes to DNS, Pages settings, phone, social links, vCard UID or QR destination.

## Acceptance

Verify the form and fallback use bookings, route specialty mail by purpose, check both contact downloads and all six PDFs, then check the rendered layouts and deployment. Confirm FormSubmit activation separately.
