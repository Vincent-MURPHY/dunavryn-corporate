# DUNAVRYN ATS API — restricted developer preview

Public contract: version **0.1.0**. Last reviewed against published OpenAPI source on 2026-12-02. This is separate from the private ATS engine version 0.3.0.

Authoritative machine-readable contract: https://dunavryn.com/docs/openapi.json
Registration: https://dunavryn.com/docs/access.html

## Service access

A personal sandbox API key is issued following successful email-code verification when registration is available. The access page and service URL are distinct; obtain the currently confirmed assessment base URL before sending any assessment requests. Hosted assessments require a personal Bearer API key in the HTTP Authorization header. Never put this key into browser-side JavaScript, query strings or public logs. External production access is reviewed individually.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /health | Return status, service and preview version |
| POST | /v1/assessments/mcp/tools | Assess MCP tool inventory metadata |

The assessment POST takes Content-Type: application/json and a JSON object with tools (1–20 objects with unique nonempty names) and an optional baseline map of tool name to lowercase 64-character SHA-256 fingerprint. The request size limit is 32,768 bytes; Content-Length is required for POST in the restricted preview.

Example synthetic request:

    {
      "tools": [
        {"name": "quote", "description": "Calculate a synthetic rental quote"}
      ]
    }

Response fields: fingerprints, drift (null without baseline, or added/removed/modified arrays), findings (tool/rule identifiers), status ("review_required" or "no_observed_indicators") and limitations.

Indicative errors: HTTP 401 invalid/expired/revoked key; 413 Content-Length/body cap; 422 malformed inventory or baseline; 429 rate limit. Infrastructure authentication can also fail independently of API authentication.

Do not infer tool runtime behaviour, permissions, tool provenance or overall safety from fingerprints and heuristics. See https://dunavryn.com/docs/security.md
