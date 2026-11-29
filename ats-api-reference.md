![DUNAVRYN](assets/dunavryn-mark.svg)

**DUNAVRYN · Agent Trust Signal**

# Agent Trust Signal — API reference

DUNAVRYN | 29 November 2026 | Engineering preview

## Availability and access
Private development API v0.3.0 and restricted preview implementation v0.1.0 are distinct. Public cloud access is not confirmed. Obtain the authorised service URL and authentication instructions from vincent@dunavryn.com. Do not send credentials or confidential tool definitions to public demonstrations.

## Endpoint inventory
| Method | Path | Input |
|---|---|---|
| GET | /health | None |
| POST | /v1/assessments/mcp/tools | tools, optional baseline, private engine also allowed |
| POST | /v1/assessments/package | ecosystem, name, version |
| GET | /v1/intelligence/cve/{cve} | CVE identifier |
| GET | /v1/mcp/discovery | limit (1–100, default 10), optional cursor |
| POST | /v1/assessments/mcp | name, version, packages, remotes |

Only health and MCP tool metadata assessment are implemented in the restricted preview. Other listed endpoints belong to the private development implementation; deployment of every endpoint has not been verified.

## Quickstart
Set ATS_BASE_URL to the authorised endpoint and ATS_TOKEN to a valid identity token supplied via the agreed access procedure. The example assumes bearer authentication at the deployment boundary; confirm with the service operator.

```bash
curl --fail-with-body --max-time 30 "$ATS_BASE_URL/v1/assessments/mcp/tools" \
  -H "Authorization: Bearer $ATS_TOKEN" \
  -H 'Content-Type: application/json' \
  --data '{"tools":[{"name":"quote","description":"Calculate a synthetic rental quote"}]}'
```

Save the returned fingerprints map as baseline in a subsequent request. Change the tool description, resubmit, and inspect drift.modified. Do not interpret a changed fingerprint as proof of malicious intent.

## Tool assessment request
tools: array of JSON objects with unique nonempty string names. Restricted preview requires 1–20 tools and a maximum 32768-byte request with Content-Length. baseline: optional mapping of tool names to lowercase SHA-256 hexadecimal hashes; restricted preview permits up to 20 entries. Private implementation additionally supports an optional allowed list of tool names and at most 100 tools.

## Response
- fingerprints: map of observed tool names to SHA-256 digests.
- drift: null without baseline; otherwise added, removed and modified arrays.
- findings: array of tool and rule identifiers.
- status: review_required if drift or findings exist; otherwise no_observed_indicators.
- limitations: scope disclaimer.

## Errors
HTTP 422: invalid inventory or schema; HTTP 413: restricted preview request exceeds body limit or required Content-Length is absent/invalid. Deployment authentication and infrastructure errors depend on the deployment boundary. Treat non-2xx as unavailable evidence, never as a successful assessment.

## Architecture
MCP tools/list → inventory validation → deterministic JSON serialization → SHA-256 fingerprint → baseline comparison + heuristic review → structured evidence. No MCP tool execution occurs in this assessment.

## Evidence and limits
Metadata review does not establish runtime behaviour, permissions, identity or safety. Internal benchmark: 144 synthetic cases across 18 real tools; 75% precision, 75% recall, 25% false-positive rate. Independent validation and full reproducibility artifacts are pending. No measured cloud latency or SLA is published.

## Standards and references
- [OpenAPI 3.1](https://spec.openapis.org/oas/v3.1.0.html)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [Research and benchmark](https://dunavryn.com/research.html)
- [Developers](https://dunavryn.com/developers.html)

Contact: vincent@dunavryn.com
