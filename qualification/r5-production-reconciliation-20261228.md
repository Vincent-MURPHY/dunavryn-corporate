# R5 DEV production reconciliation — 28 December 2026

Scope: DEV candidate only. No production deployment or Golden L3 release sign-off.

## Production evidence and preservation

- Observed live English and French homepages, Security Observatory and Global Trust Index at `https://dunavryn.com/` on 28 December 2026: 93,916,082,509 web records processed (93.92B rounded), 726,829 MCP declarations and 1,012,414 tool listings. These are discovery observations, not qualified identities, operational servers or security evaluations.
- The production-reference hotfix commit `0415d0498d1c488ca3d5c6590f09cf0a4df5d692` matches those public numbers. Its existing public metrics JSON is reused without introducing new operational data; ten EN/FR surfaces are checked by the existing renderer. The web-only refresh does not imply fresh MCP or software counts. The previous checkpoint `f92f3bc0cc5cd43b082b378d1567dc504991de3e` shows the same declaration and tool counts on 27 December. No new figures are inferred from collection volume.
- Keep the simpler bilingual homepage and three frameless illustrations. Preserve the financial-services use case and scoped design partnership journey, with technical details and source attribution in the Observatory. Retain the Company, GTI, MCP RADAR, European Intelligence, Research, Evidence Centre and investor resource paths. Existing registration, access and sign-in destinations are preserved.

## API consolidation — primary engineering focus

- Live unauthenticated `https://developer-api.dunavryn.com/v1/capabilities` advertises 14 protected operations across nine exact scopes, with a deterministic contextual semantic engine. Capability advertisement is not access permission or source availability.
- Compare published-reference OpenAPI with R5 OpenAPI: 17 operations, 14 scoped and three public. Only presentation tags and `x-api-family` change; all other operations, request/response definitions, status codes, security schemes and scopes are preserved. Normalized contract digest is locked in `tests/test_r5_production_reconciliation.py`.
- Commercial presentation: GTI (2 operations), European Intelligence (4), Trust Evaluation Engine (2); five technical capability groups retain the underlying contract. Exact Registry name lookup is supported by the existing documented route. A 404 is absence of requested published evidence, not proof of no observation; cross-source URL/name lookup against retained evidence remains DEV candidate work.
- No changes to protected registration, OTP, authentication, approval, email, credential, revocation, licensing, entitlement, quota or metering implementation. No service/configuration change in this pass.

## Acceptance evidence and remaining release gates

| Gate | Result |
|---|---|
| Live public figures matched production-reference snapshot | PASS |
| All ten rendered bilingual discovery surfaces | PASS (local renderer check) |
| R5 homepage and production API contract regression tests | PASS (6 local tests) |
| Existing R5 internal contract, index, metrics and presentation tests | PASS (17 local tests; synthetic/fixture tests, not live dataset qualification) |
| Live commercial operation smoke tests with approved tenant credentials | NOT RUN |
| Actual persistent index integration across retained datasets and qualified commercial yield | OPEN; not established by discovery figures or local fixture tests |
| Fresh operational `gti-metrics` execution on discovery VM | NOT RUN in this session; public snapshot copied, no new public promotion |
| Hosted DEV responsive/browser/integrated security qualification | OPEN |
| Signed Golden L3 and founder production approval | REQUIRED; NO GO to production |

Intelligence yield remains the primary release objective: independent measurements of extracted, resolved, correlated, enriched, qualified and commercially exposed evidence are required before promotion. No candidate-only counter is authorized for publication.

## 28 December follow-up: compact discovery callout

The founder supplied the current published homepage callout. The live production homepage at https://dunavryn.com/ was independently checked: it displayed 105.60B web records processed and, in its detailed discovery snapshot, exactly 105,596,073,497 web records processed, 726,829 MCP declarations and 1,012,414 tool listings. These agree with the previously supplied web checkpoint and publication; this is reconciliation of existing public evidence, not promotion of new candidate operational data. No fresh all-source operational reading is claimed here.

The R5 DEV candidate therefore updates only the previously published web-record counter in the single public snapshot, retains the other published counters and regenerates all ten bilingual surfaces. It restores a compact hero callout with one linked Global Trust Index action (“Check with DUNAVRYN” / “Vérifier avec DUNAVRYN”), a clear observation caveat and MCP RADAR attribution. The detailed lower section remains synchronized from the same snapshot. The founder's non-intrusive positioning is applied in both languages; the three blended illustrations are unchanged. This is DEV presentation only, not a production release.
