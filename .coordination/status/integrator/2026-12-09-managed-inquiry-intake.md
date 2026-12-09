# Prepare managed contact intake — inactive cutover candidate

- Lane: integrator (delegated by the reviewing integrator)
- Branch: integrator/prepare-managed-inquiry-intake
- State: READY_FOR_QA — inactive candidate; do not merge or deploy
- Base reviewed: e3ca19f56c253af049e9a11c9e471ba35a6e19e3
- Pull request: draft on integrator/prepare-managed-inquiry-intake
- Last update: 2026-12-09
- Task contract: prepare the user-requested contact integration for independent review; do not activate production configuration, submit a real form, merge, or deploy.

## Allowed paths

- src/components/BookingForm.astro
- src/data/site.ts
- src/lib/inquiryIntake.ts
- src/scripts/bookingInquiry.ts
- src/pages/privacy.astro (mode-specific processing disclosure)
- scripts/qa/inquiryIntake.test.mjs
- .github/workflows/ci.yml (focused regression gate only)
- docs/MANAGED_INQUIRY_CUTOVER.md
- This unique task status file

## Acceptance criteria

- No configuration preserves native FormSubmit delivery; opt-in requires an HTTPS public inquiry endpoint and Turnstile site key together.
- Map existing fields to the implemented public API; bound JSON to 16 KiB; never expose private API credentials.
- Maintain a request UUID across retries; prevent concurrent or acknowledged duplicate sends; show success only for the expected acknowledgement.
- Use Turnstile action `inquiry`, a honeypot, honest error states, and actionable no-JavaScript contact fallback.
- Preserve entered details on failure and existing visual/content structure.
- Verify focused mapping/retry/error behavior, both build modes with synthetic public config, and hosted CI/scope. No live submission or cutover.

## Completed

- Reviewed repository guidance, ownership, existing contact/privacy behavior, and the backend schemas, public handler, idempotency, Turnstile verifier, and INQUIRY_INBOX.md contract.
- Added opt-in paired public build configuration, exact public API mapping/bounds, Turnstile action/honeypot, stable retry identity, duplicate suppression, and explicit submission states.
- Preserved the existing FormSubmit default. Managed mode disables native submission and exposes direct no-JavaScript email/phone fallback; privacy text follows the selected delivery mode.
- Eleven focused tests pass, including actual controller retention/verification renewal/receipt/conflict behavior. Added this focused suite to existing CI without changing check names or permissions.
- Coordination tests: 10 cases pass. Astro check: 0 errors, 0 warnings, 2 pre-existing hints. Default full production build: 15 pages plus client PDFs pass.
- Synthetic managed static build: 15 pages pass. HTML assertions verify both delivery modes, initial disabled managed controls, no FormSubmit route/hidden fields in managed mode, honeypot, challenge, fallback and privacy text. Restored local output to default FormSubmit mode afterward.
- Backend integrator now scopes Siteverify idempotency to request UUID plus token digest, preserving safe retries when a challenge is renewed.

## Next

- Run hosted CI/scope and obtain independent review. Keep this PR inactive and unmerged until the explicit cutover step.

## Blockers and requests

- Provider credentials and controlled live acceptance remain a later owner/integrator cutover step.
- No real form submission, Google/Turnstile provider acceptance, browser viewport/no-JavaScript emulation, production configuration change, merge, or deployment was performed for this candidate.
