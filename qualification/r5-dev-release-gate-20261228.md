# R5 DEV release gate — 28 December 2026

Decision: **GO DEV; NO GO PROD.** This is a website candidate gate, not Golden L3 or a declaration that all R5 pillars are complete.

## Candidate changes
- Preserve the bilingual R5 blended illustrations, DUNAVRYN mark, simplified homepage and three commercial API products.
- Keep production-authorized discovery figures in the single public snapshot, without promoting operational counters.
- Render existing sign-in links in the four R5 home/developer HTML pages so the existing gateway performs DEV destination rewriting; no change to the authentication or registration mechanisms.
- Align browser assertions with the simplified CTA hierarchy while retaining existing access and registration journeys.

## Evidence available before hosted deployment
- Local source checks: 15 site regression, 22 mocked gateway, 5 homepage refinement, 2 production reconciliation, 2 ANSSI surface, and 3 developer API contract tests passed (49 total).
- The public metrics renderer check and a mocked non-DEV deployment rejection passed.
- Separate current core R5 tests: 17 contract/operational/presentation checks and 4 correlation benchmark fixtures passed. Fixture results are not live production intelligence-yield evidence.
- The available local workspace does not have authenticated Google Cloud deployment access or a runnable Chromium. Consequently no live deployment, hosted browser qualification, or Golden L3 signing is claimed.

## Exact candidate qualification
Run the committed `scripts/r5-qualify-dev.sh <candidate SHA> --deploy` in the authenticated DEV Cloud Shell. It verifies source blobs, existing DEV service and registry, runs source and browser regression tests, then builds and deploys a zero-default-traffic revision under a unique qualification tag. It verifies traffic, tags, IAM and runtime settings are unchanged and collects hosted security, visual, bilingual, navigation and asset checks. No existing preview tag is overwritten. No production service or branch is targeted.

Evidence is stored privately in the temporary qualification directory and includes the exact source SHA, image digest, candidate URL, logs and screenshots. A failure prevents a PASS decision. Operational metrics are captured privately where available; they are not published by this script.

## Remaining integrated qualification
1. Measure actual extraction, canonicalisation, corroboration, enrichment, qualification and commercially accessible intelligence against authoritative retained data.
2. Prove the three commercial products and five technical families deliver qualified live results with existing authorization, scopes, quotas and isolation.
3. Reconcile all-source operational telemetry freshness and verify publication authorization before any public figures change.
4. Obtain integrated hosted qualification, signed Golden L3 evidence and explicit founder approval before any production promotion.

Protected enrollment, OTP, approval, email, credential, entitlement, licensing, quota and metering mechanisms must remain unchanged.

## Cloud Shell qualification follow-up (28 December 2026)

The founder's Cloud Shell transcript for candidate `16b9643832d220116a03719821129d59642d0432` confirms all 453 source blobs were verified, the existing DEV service configuration and registry preflight passed, and all 49 website/gateway/API-contract checks and the public metrics renderer passed. The browser setup downloaded the full Chromium archive but exceeded the 300-second timeout (exit 124). The script stopped before Cloud Build or Cloud Run deployment; hosted and browser qualification remain pending.

The retry changes only the qualification tooling: install the smaller Chromium headless shell for the existing headless specs, use a private temporary directory and a longer bounded installation timeout, preserve the installation trace, and require a successful launch/render smoke check before starting browser regression or building. No website content, API implementation, customer workflow, traffic or IAM setting is changed by this retry. The operational metrics shown in the transcript were explicitly candidate and not authorized for publication; do not promote them.

## Founder-authorized isolated visual preview

The existing `r5-preview` tag was inspected live and still serves the earlier layout. The founder requested deployment of the illustrated version. The `--preview-only` mode allows staging the exact candidate after the source, static, gateway, API-compatibility and metrics checks, without installing Chromium first. It uses the same zero-traffic, immutable-image DEV deployment and live HTTP/security/asset verification, preserves existing tag assignments and runtime configuration, and reports `WEBSITE_DEV_QUALIFICATION=PENDING_BROWSER_TESTS`. It is not a production or release qualification pass.

After preview staging, run `--qualify-existing` with `R5_PREVIEW_EVIDENCE` set to the successful preview evidence directory. This read-only completion path checks the original source SHA, existing zero-traffic tag, original immutable image digest, live HTTP/asset checks and full local/hosted browser tests without another Cloud Build or Cloud Run deployment. Production still requires integrated API/intelligence qualification, signed Golden L3 and explicit founder approval. The previous R5 preview tag and the service's default traffic remain untouched.
