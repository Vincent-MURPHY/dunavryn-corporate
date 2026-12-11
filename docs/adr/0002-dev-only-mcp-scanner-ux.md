# ADR 0002: DEV-only MCP scanner UX slice

**Status:** Proposed — DEV only
**Scope:** Static corporate UX; no deployment or backend integration

## Decision

Add a prominent homepage card and bilingual `/mcp-scanner/` pages. The pages
accept exactly one public HTTPS URL and render a deterministic report from
browser-local fixtures. The report keeps the verdict, evidence provenance,
source freshness, limitations and expandable findings together, and offers
JSON and CSV downloads generated locally.

The visible product language is **Free MCP Security Scanner** and
**NON-INTRUSIVE MCP SCANNING**. `Unknown` is an explicit outcome: absent or
insufficient fixture evidence is never presented as safe.

## Boundaries

- No `fetch`, network resource, DNS resolution, MCP call, tool execution,
  authentication, persistence or state change is present.
- The scanner has one supported input only: a public HTTPS URL.
- Existing R2 pages, registration, authentication and navigation flows are
  not changed; the new card and pages are additive.
- Pages are marked `noindex,nofollow` and are not wired into runtime
  configuration or deployment workflows.

Before any real source adapter or backend route is added, create a separate
threat model and approval for egress, SSRF/DNS rebinding, privacy, quotas,
timeouts, authorization and evidence retention.
