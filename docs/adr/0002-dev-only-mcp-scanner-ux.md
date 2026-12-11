# ADR 0002: DEV-only MCP scanner UX slice

**Status:** Proposed — DEV/SANDBOX only
**Scope:** Static corporate UX with opt-in private DEV adapters; no production routing

## Decision

Add a prominent homepage card and bilingual `/mcp-scanner/` pages. The pages
accept exactly one public HTTPS URL and render a deterministic report from
browser-local fixtures by default. A host may inject
`window.__DUNAVRYN_MCP_CONFIG__` at runtime to opt into a private DEV/SANDBOX
backend. The adapter sends only the accepted `{ "target": "..." }` shape by
HTTPS POST to the configured endpoint after exact origin allowlisting, with a
bounded timeout. The configured URL must use the single adapter path
`/v1/mcp/scanner`; no other endpoint path is accepted. The runtime payload may
include a short-lived `ats_dev_` bearer credential and one integrity-verified
passive `manifest` supplied by the private environment; without a valid
credential the page remains unavailable and makes no unauthenticated request.
The browser never resolves Registry or repository URLs. No endpoint or
destination is supplied by the site.

The report keeps the verdict, evidence provenance, source freshness,
limitations and expandable findings together, and offers JSON and CSV
downloads generated locally. It labels fixture/synthetic evidence, real
private observation, and unavailable intelligence separately. The bilingual
`/mcp-scanner/evidence.html` explorer renders only an injected private
`evidencePayload`, covering registry observations, snapshot history, drift and
advisory correlation; without that payload it shows unavailable state.

The visible product language is **Free MCP Security Scanner** and
**NON-INTRUSIVE MCP SCANNING**. `Unknown` is an explicit outcome: absent or
insufficient fixture evidence is never presented as safe.

## Boundaries

- With no runtime configuration, no network resource, DNS resolution, MCP
  call, tool execution, authentication, persistence or state change is
  present. The opt-in adapter calls only its configured private endpoint.
- Runtime configuration is accepted only on pages marked `dev` or `sandbox`,
  with `environment` set to one of those values, an HTTPS endpoint, an exact
  `allowedOrigins` match, and either same-origin access or an exact
  `privateDevOrigins` match. Errors never expose endpoint or response details.
- The scanner has one supported input only: a public HTTPS URL.
- Existing R2 pages, registration, authentication and navigation flows are
  not changed; the new card and pages are additive.
- Pages are marked `noindex,nofollow` and are not wired into runtime
  configuration or deployment workflows.

This browser adapter does not replace a backend threat model. Before any
private source adapter or backend route is added or deployed, create a
separate threat model and approval for egress, SSRF/DNS rebinding, privacy,
quotas, timeouts, authorization and evidence retention.
