# DUNAVRYN Developer API quickstart

1. Request developer access and verify your email. After approval, obtain a key authorized for `ats.signal.assessment.write` in the Developer Portal.
2. Set `ATS_API_KEY` from your server-side secret manager. Keep the key out of browsers, URLs, source control and logs.
3. Run this command from your server to submit synthetic MCP metadata to production.

```bash
export ATS_BASE_URL="https://developer-api.dunavryn.com"
curl --fail-with-body --max-time 30 "$ATS_BASE_URL/v1/assessments/mcp/tools" \
  -H "Authorization: Bearer $ATS_API_KEY" \
  -H 'Content-Type: application/json' \
  --data '{"tools":[{"name":"quote","description":"Calculate a synthetic rental quote"}]}'
```

A successful assessment includes `fingerprints`, `drift`, `findings`, `status` and `limitations`. Keep an approved baseline under access control. Compare new fingerprints and drift to that baseline and route changes for independent review. An unsuccessful request represents unavailable evidence.

Try the [local Playground](https://dunavryn.com/developers.html#api-playground) for synthetic responses without API execution. See the [production contract](https://developer-api.dunavryn.com/developer/openapi.json), [security guide](https://dunavryn.com/docs/security.html) or [French Quickstart](https://dunavryn.com/docs/quickstart-fr.html).
