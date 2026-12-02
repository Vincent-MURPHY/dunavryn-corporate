# DUNAVRYN ATS — security boundary and interpretation

Updated 2026-12-02. This page documents the restricted v0.1.0 preview and published research scope; it is not an independent security audit.

## Assessment boundary

MCP tool inventory metadata → validation → canonical SHA-256 fingerprints → optional baseline comparison → heuristic suspicious-instruction review → structured evidence. This metadata assessment does not execute tools, grant permissions, detect runtime exfiltration or prove provider identity.

Indicators may include tool-description attempts to override instructions or request secrets. Heuristic signals may produce both false positives and false negatives. A changed hash indicates a changed serialised definition, not an established threat. No observed indicator is not proof of safety.

## Integration controls

- Submit only synthetic or explicitly authorised MCP tool metadata. Do not send credentials, confidential information or personal customer data.
- Use HTTPS and short-lived scoped credentials where supported; keep sandbox Bearer credentials server-side.
- Apply independent authorisation and tool allowlisting in the consuming environment.
- Record baseline provenance, protect integrity and request renewed approval for relevant changes.
- Rate-limit callers and treat 401, 413, 422, 429 and server failures as unavailable evidence rather than successful evaluation.
- Do not use ATS observations as a sole automatic enforcement or certification decision.

## Validation limitations

Initial internal 144-case reference benchmark on 18 real MCP tools: precision 75%, recall 75%, false-positive rate 25%. A tuned result on the same cases achieved 100% precision/recall and 0% observed FPR, but it does not represent independent held-out production accuracy. Stripe MCP controlled evaluation is a separate laboratory sample; no financial operation was executed. No measured customer SLA, field accuracy or broad continuous monitoring coverage is established by these publications.

Research: https://dunavryn.com/research.html
Dated structured evidence: https://dunavryn.com/evidence/latest.json
OpenAPI: https://dunavryn.com/docs/openapi.json

Security disclosures: vincent@dunavryn.com. Do not include live secrets in email.
