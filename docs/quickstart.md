# DUNAVRYN ATS API — developer quickstart

Contract: public restricted preview v0.1.0. Production access is separate. This example uses synthetic metadata only.

1. Request sandbox access at https://dunavryn.com/docs/access.html and verify your email.
2. Keep the personal key server-side. Confirm the assessment service's currently authorised base URL with DUNAVRYN; obtaining an API key alone does not establish an externally reachable production endpoint.
3. Set ATS_BASE_URL and ATS_TOKEN locally. Do not publish, embed in browser code or commit your token.
4. Send a synthetic inventory assessment:

    curl --fail-with-body --max-time 30 "$ATS_BASE_URL/v1/assessments/mcp/tools" \
      -H "Authorization: Bearer $ATS_TOKEN" \
      -H "Content-Type: application/json" \
      --data '{"tools":[{"name":"quote","description":"Synthetic rental quote"}]}'

5. Store the returned fingerprints as an approved baseline under access control. Change a tool description and make another authorised request with the baseline map; inspect drift.modified and any findings. Review differences manually before approving a new baseline.

Expected semantics: fingerprint differences demonstrate metadata changes, not malicious execution. A successful response is not a security certification. Never treat a non-2xx response as a clean assessment. Hosted service availability, quotas and credentials are enforced separately.

OpenAPI: https://dunavryn.com/docs/openapi.json
Security interpretation: https://dunavryn.com/docs/security.md
French access: https://dunavryn.com/docs/access-fr.html
