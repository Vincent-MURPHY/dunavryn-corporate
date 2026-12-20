# API · GTI / European Intelligence / Trust Evaluation Engine

Contrat candidat. Définissez `DUNAVRYN_API_BASE` sur un environnement autorisé et chargez
`DUNAVRYN_API_KEY` depuis le gestionnaire de secrets de votre serveur. Consultez
`GET /v1/capabilities` avant d’appeler une opération candidate.

```bash
curl -fsS -H "Authorization: Bearer $DUNAVRYN_API_KEY" \
  "$DUNAVRYN_API_BASE/v1/gti/servers?query=dotsy&limit=5"
```

```python
import os
import urllib.parse
import urllib.request

base = os.environ["DUNAVRYN_API_BASE"].rstrip("/")
params = urllib.parse.urlencode({"cve": "CVE-2021-44228"})
request = urllib.request.Request(
    base + "/v1/european-intelligence/cve?" + params,
    headers={"Authorization": "Bearer " + os.environ["DUNAVRYN_API_KEY"]},
)
with urllib.request.urlopen(request, timeout=10) as response:
    print(response.headers.get("X-Request-ID"))
```

```typescript
const base = process.env.DUNAVRYN_API_BASE!;
const key = process.env.DUNAVRYN_API_KEY!;
const result = await fetch(new URL("/v1/trust/check", base), {
  method: "POST",
  headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  body: JSON.stringify({ tools: [{ name: "calendar", description: "List days" }] }),
});
if (!result.ok) throw new Error(`DUNAVRYN request failed (${result.status})`);
console.log(result.headers.get("X-Request-ID"));
```
