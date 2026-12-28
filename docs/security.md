# Developer API security and evidence interpretation

Use HTTPS and an active Developer API key authorized for the target environment, scope and entitlement. Send it as a Bearer value from server-side code. Keep keys out of browser code, URLs, source control and logs. A 401 indicates a missing or invalid credential and a 403 indicates scope or entitlement denial. Handle 413 and 422 as invalid input, 429 as quota exhaustion and 503 as unavailable evidence. Follow `Retry-After` when supplied.

Submit synthetic or explicitly authorised metadata. For MCP discovery, confirm authorization for the target and provide explicit consent. An assessment of a declared inventory or a discovery operation does not execute MCP tools, establish tool identity or permissions, or observe runtime behaviour. Fingerprint changes identify metadata differences. `no_observed_indicators` describes the evidence reviewed in that request.

Preserve baselines, evidence provenance, source coverage and freshness under access control. Treat stale, incomplete and unavailable evidence explicitly. Apply independent authorization and tool allowlists according to the consuming environment’s policy. A review finding does not grant authorization or certification.

See the [production REST reference](https://dunavryn.com/docs/api.html), the [French guide](https://dunavryn.com/docs/security-fr.html) or the [research and published evidence](https://dunavryn.com/research.html). For security reporting, contact vincent@dunavryn.com and omit credentials and customer records.
