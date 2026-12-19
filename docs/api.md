# DUNAVRYN Unified Developer API — Production

Base URL `https://developer-api.dunavryn.com`. The OpenAPI 3.1 contract version is `1.0.0`. Keep the published `/v1/` paths. See the [production OpenAPI](https://developer-api.dunavryn.com/developer/openapi.json), [published JSON](https://dunavryn.com/docs/openapi.json), and REST reference [in English](https://dunavryn.com/docs/api.html) or [in French](https://dunavryn.com/docs/api-fr.html).

| Method and path | Required scope or access |
| --- | --- |
| `GET /health` | Public |
| `GET /v1/capabilities` | Public |
| `POST /v1/assessments/mcp/tools` | `ats.signal.assessment.write` |
| `POST /v1/semantic/analyze` | `ase.assessment` |
| `POST /v1/assessments/package` | `atsi.package.assess` |
| `GET /v1/intelligence/cve/{cve}` | `atsi.cve.read` |
| `POST /v1/mcp/scanner/free` | Public, explicit consent and rate limits |
| `POST /v1/mcp/scanner/discover` | `ats.signal.assessment.write`, approved tenant target and explicit consent |
| `POST /v1/mcp/scanner/discover-public` | `ats.signal.assessment.write`, eligible public HTTPS target and explicit consent |

Use a server-side Developer API key as `Authorization: Bearer <developer-key>` for protected operations. The catalogue describes implemented routes and scopes. Check actual grants in the Developer Portal. Check `/v1/capabilities` for the current semantic mode. The production capability response verified on 15 December 2026 reported semantic inference off and model availability unverified. The ASE route documents heuristic review.

ATS Signal accepts 1–20 declared tools with unique, nonempty names and an optional map of approved tool names to lowercase SHA-256 fingerprints. The assessment requires Content-Length and a body no larger than 32,768 bytes. Inspect `fingerprints`, `drift`, `findings`, `status` and `limitations`. Retain `X-Request-ID` for support. When supplied, respect `Retry-After` on rate-limited responses.

Both authenticated discovery operations accept `format=json|markdown`. They inspect declared metadata. The CVE contract lists NVD, CISA KEV and EPSS and reports source availability, evidence and coverage. Package assessment correlates declared exact versions with OSV. The [European Observatory](https://dunavryn.com/european-intelligence.html) is a separate public snapshot. The deployed Developer API contract exposes no Observatory route or European CVE response.

Illustrative shell examples appear in the [Quickstart](https://dunavryn.com/docs/quickstart.html). Use the [security guide](https://dunavryn.com/docs/security.html) to interpret results.
