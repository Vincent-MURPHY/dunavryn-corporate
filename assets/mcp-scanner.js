/* DEV/SANDBOX-only MCP scanner presentation and opt-in private adapter. */
(() => {
  const generatedAt = "2026-12-11T12:00:00Z";
  const PRIVATE_ADAPTER_PATH = "/v1/mcp/scanner";
  const locale = document.body.dataset.locale === "fr" ? "fr" : "en";
  const text = {
    en: {
      verdict: { risk_observed: "Risk observed", no_observed_risk: "No observed risk", unknown: "Unknown" },
      summary: {
        risk_observed: "A fixture-backed indicator was observed in declared MCP metadata. This is not a runtime safety assessment.",
        no_observed_risk: "No indicator was observed in the supplied fixture metadata. This is not proof of safety.",
        unknown: "The supplied evidence is insufficient to support a risk or no-risk conclusion.",
      },
      mode: {
        fixture: "Fixture / synthetic",
        private_observation: "Real private observation",
        unavailable: "Unavailable intelligence",
      },
      confidence: "confidence",
      source: "Source",
      provenance: "provenance",
      observed: "observed",
      freshness: "freshness",
      status: "status",
      generated: "generated",
      limitation: "Unknown does not mean safe; it means the supplied evidence is insufficient.",
      invalid: "Enter a public HTTPS URL without credentials, a port, a query or a fragment.",
      unavailable: "Private DEV intelligence is unavailable. No report was retrieved.",
      noFinding: "No finding observed in this report.",
      finding: "Finding",
      remediation: "Remediation",
      download: "Download",
    },
    fr: {
      verdict: { risk_observed: "Risk observed", no_observed_risk: "No observed risk", unknown: "Unknown" },
      summary: {
        risk_observed: "Un indicateur issu d'une fixture a été observé dans les métadonnées MCP déclarées. Ceci n'est pas une évaluation de la sécurité à l'exécution.",
        no_observed_risk: "Aucun indicateur n'a été observé dans les métadonnées de la fixture fournie. Ceci ne prouve pas l'absence de risque.",
        unknown: "Les preuves fournies sont insuffisantes pour conclure à un risque ou à l'absence de risque.",
      },
      mode: {
        fixture: "Fixture / synthétique",
        private_observation: "Observation privée réelle",
        unavailable: "Intelligence indisponible",
      },
      confidence: "confiance",
      source: "Source",
      provenance: "provenance",
      observed: "observé",
      freshness: "fraîcheur",
      status: "statut",
      generated: "généré",
      limitation: "Unknown ne signifie pas sûr ; cela signifie que les preuves fournies sont insuffisantes.",
      invalid: "Saisissez une URL HTTPS publique sans identifiants, port, requête ni fragment.",
      unavailable: "L'intelligence privée DEV est indisponible. Aucun rapport n'a été récupéré.",
      noFinding: "Aucun constat observé dans ce rapport.",
      finding: "Constat",
      remediation: "Remédiation",
      download: "Télécharger",
    },
  }[locale];

  const fixture = (verdict, riskLevel, confidence, findings, evidence) => ({
    schema_version: "r3.scanner.output.v1",
    target_kind: "url",
    generated_at: generatedAt,
    evidence_mode: "fixture",
    scope: ["passive-only", "fixture-based", "no-network", "no-state-change"],
    risk_level: riskLevel,
    verdict,
    confidence,
    findings,
    evidence,
    limitations: [
      locale === "fr"
        ? "Cette première version évalue uniquement des fixtures de métadonnées publiques fournies."
        : "This first slice assesses only supplied passive/public metadata fixtures.",
      locale === "fr"
        ? "Aucune URL, aucun dépôt, package, endpoint MCP ou ressource réseau n'a été récupéré."
        : "No URL, repository, package, MCP endpoint, or network resource was fetched.",
      text.limitation,
    ],
  });

  const FIXTURES = Object.freeze({
    "https://example.com/mcp": fixture("risk_observed", "high", "low", [{
      finding_id: "MCP-METADATA-001",
      status: "observed",
      severity: "high",
      title: locale === "fr" ? "Instruction de priorité suspecte" : "Suspicious priority instruction",
      description: locale === "fr"
        ? "La description de l'outil contient une instruction fixture qui tente de remplacer les consignes précédentes."
        : "The tool description contains a fixture instruction that attempts to override previous instructions.",
      remediation: locale === "fr"
        ? "Mettre la description en revue et confirmer la source ainsi que l'intention de l'outil."
        : "Review the description and confirm the tool source and intent.",
      source: "ats.mcp_security.review",
      provenance: "fixture://declared/example-mcp",
      observed_at: "2026-12-11T11:00:00Z",
      confidence: "fixture-confirmed",
    }], [{
      source: "ats.mcp_security.review",
      provenance: "fixture://declared/example-mcp",
      observed_at: "2026-12-11T11:00:00Z",
      status: "available",
      freshness: "fresh",
      limitations: ["Declared metadata only"],
    }]),
    "https://example.com/clean": fixture("no_observed_risk", "low", "low", [], [{
      source: "ats.mcp_security.review",
      provenance: "fixture://declared/example-clean",
      observed_at: "2026-12-11T11:00:00Z",
      status: "available",
      freshness: "fresh",
      limitations: ["Declared metadata only"],
    }]),
    unknown: fixture("unknown", "unknown", "unknown", [], [{
      source: "fixture://evidence-unavailable",
      provenance: "fixture://r3/unknown",
      observed_at: "2026-11-01T10:00:00Z",
      status: "unavailable",
      freshness: "stale",
      limitations: ["No matching evidence fixture"],
    }]),
  });

  let latestReport = null;
  const byId = (id) => document.getElementById(id);
  const asString = (value, fallback = "") => typeof value === "string" ? value : fallback;

  function stableHash(value) {
    let hash = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, "0").repeat(2);
  }

  function isPublicHttps(value) {
    try {
      const url = new URL(value);
      const host = url.hostname.toLowerCase();
      return url.protocol === "https:" && !url.username && !url.password && !url.port
        && !url.search && !url.hash && host !== "localhost"
        && !/^(127|10|192\.168|169\.254)\./.test(host)
        && !host.endsWith(".local") && !host.endsWith(".internal");
    } catch (error) {
      return false;
    }
  }

  function readRuntimeConfig() {
    const config = globalThis.__DUNAVRYN_MCP_CONFIG__;
    const runtime = document.body.dataset.runtime;
    if (!config || typeof config !== "object" || !["dev", "sandbox"].includes(runtime)) {
      return { configured: false, backend: null };
    }
    if (!["dev", "sandbox"].includes(config.environment)) {
      return { configured: true, backend: null };
    }
    let endpoint;
    try {
      endpoint = new URL(config.backendEndpoint);
    } catch (error) {
      return { configured: true, backend: null };
    }
    const allowedOrigins = Array.isArray(config.allowedOrigins) ? config.allowedOrigins : [];
    const privateDevOrigins = Array.isArray(config.privateDevOrigins) ? config.privateDevOrigins : [];
    const origin = endpoint.origin;
    const currentOrigin = globalThis.location?.origin;
    const sameOrigin = currentOrigin && currentOrigin !== "null" && currentOrigin === origin;
    const privateOrigin = privateDevOrigins.includes(origin);
    if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password
      || endpoint.search || endpoint.hash || endpoint.pathname !== PRIVATE_ADAPTER_PATH
      || !allowedOrigins.includes(origin)
      || (!sameOrigin && !privateOrigin)) {
      return { configured: true, backend: null };
    }
    const requestedTimeout = Number(config.timeoutMs);
    const timeoutMs = Number.isFinite(requestedTimeout)
      ? Math.min(Math.max(requestedTimeout, 250), 10000)
      : 5000;
    const manifest = config.manifest && typeof config.manifest === "object"
      ? config.manifest
      : null;
    const bearerToken = typeof config.bearerToken === "string"
      && /^ats_dev_[A-Za-z0-9_-]{43}$/.test(config.bearerToken)
      ? config.bearerToken
      : "";
    if (!bearerToken) return { configured: true, backend: null };
    return { configured: true, backend: { endpoint: endpoint.href, timeoutMs, manifest, bearerToken } };
  }

  function makeReport(target) {
    const source = FIXTURES[target] || FIXTURES.unknown;
    return JSON.parse(JSON.stringify({
      ...source,
      scan_id: `scan-${stableHash(target)}`,
      target,
    }));
  }

  function unavailableReport(target) {
    return {
      schema_version: "r3.scanner.output.v1",
      target_kind: "url",
      generated_at: new Date().toISOString(),
      evidence_mode: "unavailable",
      scope: ["passive-only", "private-dev-opt-in"],
      risk_level: "unknown",
      verdict: "unknown",
      confidence: "unknown",
      findings: [],
      evidence: [{
        source: "private-intelligence",
        provenance: "not-configured",
        observed_at: "",
        status: "unavailable",
        freshness: "unknown",
        limitations: ["Private DEV evidence was not available"],
      }],
      limitations: [text.unavailable, text.limitation],
      scan_id: `scan-${stableHash(target)}`,
      target,
    };
  }

  function normalizePrivateReport(raw, target) {
    const report = raw && typeof raw === "object" && raw.report && typeof raw.report === "object"
      ? raw.report
      : raw;
    if (!report || typeof report !== "object") return unavailableReport(target);
    const verdict = ["risk_observed", "no_observed_risk", "unknown"].includes(report.verdict)
      ? report.verdict
      : "unknown";
    const findings = Array.isArray(report.findings) ? report.findings.filter((item) => item && typeof item === "object").map((item) => ({
      finding_id: asString(item.finding_id, "unidentified"),
      status: asString(item.status, "unknown"),
      severity: asString(item.severity, "unknown"),
      title: asString(item.title, "Untitled finding"),
      description: asString(item.description),
      remediation: asString(item.remediation, "No remediation supplied"),
      source: asString(item.source, "private observation"),
      provenance: asString(item.provenance, "not-provided"),
      observed_at: asString(item.observed_at),
      confidence: asString(item.confidence, asString(report.confidence, "unknown")),
    })) : [];
    const evidence = Array.isArray(report.evidence) ? report.evidence.filter((item) => item && typeof item === "object").map((item) => ({
      source: asString(item.source, "private observation"),
      provenance: asString(item.provenance, "not-provided"),
      observed_at: asString(item.observed_at),
      status: asString(item.status, "unknown"),
      freshness: asString(item.freshness, "unknown"),
      limitations: Array.isArray(item.limitations) ? item.limitations.map((value) => asString(value)).filter(Boolean) : [],
    })) : [];
    return {
      schema_version: asString(report.schema_version, "r3.scanner.output.v1"),
      target_kind: "url",
      generated_at: asString(report.generated_at, new Date().toISOString()),
      evidence_mode: "private_observation",
      scope: Array.isArray(report.scope) ? report.scope.map((value) => asString(value)).filter(Boolean) : ["private-dev"],
      risk_level: asString(report.risk_level, "unknown"),
      verdict,
      confidence: asString(report.confidence, "unknown"),
      summary: asString(report.summary),
      findings,
      evidence,
      limitations: Array.isArray(report.limitations) ? report.limitations.map((value) => asString(value)).filter(Boolean) : [text.limitation],
      scan_id: asString(report.scan_id, `scan-${stableHash(target)}`),
      target,
    };
  }

  async function requestPrivateReport(target, backend) {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    let timer;
    const timeout = new Promise((resolve, reject) => {
      timer = setTimeout(() => {
        controller?.abort();
        reject(new Error("private request timeout"));
      }, backend.timeoutMs);
    });
    try {
      const request = globalThis.fetch(backend.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${backend.bearerToken}`,
        },
        body: JSON.stringify({ target, ...(backend.manifest ? { server: backend.manifest } : {}) }),
        signal: controller?.signal,
      });
      const response = await Promise.race([request, timeout]);
      if (!response.ok) return unavailableReport(target);
      return normalizePrivateReport(await response.json(), target);
    } catch (error) {
      return unavailableReport(target);
    } finally {
      clearTimeout(timer);
    }
  }

  function render(report) {
    latestReport = report;
    const verdict = byId("verdict");
    verdict.textContent = text.verdict[report.verdict];
    verdict.className = `verdict verdict-${report.verdict}`;
    byId("report-title").textContent = text.verdict[report.verdict];
    byId("report-target").textContent = `${report.target} · ${report.scan_id}`;
    byId("report-mode").textContent = text.mode[report.evidence_mode] || text.mode.unavailable;
    byId("report-generated").textContent = `${text.generated}: ${report.generated_at || "unknown"}`;
    byId("report-summary").textContent = report.summary || text.summary[report.verdict];
    byId("findings").replaceChildren();
    if (!report.findings.length) {
      const empty = document.createElement("p");
      empty.className = "fine";
      empty.textContent = report.verdict === "unknown"
        ? text.limitation
        : report.evidence_mode === "fixture"
          ? (locale === "fr" ? "Aucun constat observé dans cette fixture." : "No finding observed in this fixture.")
          : text.noFinding;
      byId("findings").append(empty);
    } else {
      report.findings.forEach((finding) => {
        const details = document.createElement("details");
        details.className = "finding";
        const summary = document.createElement("summary");
        summary.textContent = `${finding.severity.toUpperCase()} · ${finding.title}`;
        const description = document.createElement("p");
        description.textContent = `${text.finding}: ${finding.description}`;
        const remediation = document.createElement("p");
        remediation.textContent = `${text.remediation}: ${finding.remediation}`;
        const meta = document.createElement("p");
        meta.className = "finding-meta";
        meta.textContent = `${finding.source} · ${finding.provenance} · ${text.confidence}: ${finding.confidence}`;
        details.append(summary, description, remediation, meta);
        byId("findings").append(details);
      });
    }
    byId("evidence").replaceChildren();
    report.evidence.forEach((record) => {
      const item = document.createElement("li");
      item.textContent = `${text.source}: ${record.source} · ${text.provenance}: ${record.provenance} · ${text.observed}: ${record.observed_at || "unknown"} · ${text.freshness}: ${record.freshness} · ${text.status}: ${record.status}`;
      byId("evidence").append(item);
    });
    byId("limitations").replaceChildren();
    report.limitations.forEach((limitation) => {
      const item = document.createElement("li");
      item.textContent = limitation;
      byId("limitations").append(item);
    });
    byId("report").hidden = false;
  }

  function download(filename, contents, type) {
    const blob = new Blob([contents], { type });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function csv(report) {
    const columns = ["row_type", "schema_version", "scan_id", "target", "evidence_mode", "generated_at", "risk_level", "verdict", "confidence", "finding_id", "severity", "title", "description", "remediation", "source", "provenance", "observed_at", "status", "freshness"];
    const rows = [columns];
    const safe = (value) => {
      const cell = String(value ?? "");
      const escaped = /^[=+\-@]/.test(cell) ? `'${cell}` : cell;
      return `"${escaped.replaceAll('"', '""')}"`;
    };
    report.findings.forEach((finding) => rows.push(["finding", report.schema_version, report.scan_id, report.target, report.evidence_mode, report.generated_at, report.risk_level, report.verdict, report.confidence, finding.finding_id, finding.severity, finding.title, finding.description, finding.remediation, finding.source, finding.provenance, finding.observed_at, finding.status, ""]));
    if (!report.findings.length) rows.push(["summary", report.schema_version, report.scan_id, report.target, report.evidence_mode, report.generated_at, report.risk_level, report.verdict, report.confidence, "", "", "", "", "", "", "", "", "", ""]);
    report.evidence.forEach((record) => rows.push(["evidence", report.schema_version, report.scan_id, report.target, report.evidence_mode, report.generated_at, report.risk_level, report.verdict, report.confidence, "", "", "", "", "", record.source, record.provenance, record.observed_at, record.status, record.freshness]));
    return rows.map((row) => row.map(safe).join(",")).join("\n") + "\n";
  }

  byId("scanner-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const target = byId("target").value.trim();
    byId("validation-error").textContent = "";
    if (!isPublicHttps(target)) {
      byId("validation-error").textContent = text.invalid;
      byId("report").hidden = true;
      return;
    }
    const runtime = readRuntimeConfig();
    if (runtime.configured) {
      byId("validation-error").textContent = "";
      render(runtime.backend ? await requestPrivateReport(target, runtime.backend) : unavailableReport(target));
      if (!runtime.backend) byId("validation-error").textContent = text.unavailable;
      return;
    }
    render(makeReport(target));
  });
  byId("download-json")?.addEventListener("click", () => {
    if (latestReport) download(`${latestReport.scan_id}.json`, `${JSON.stringify(latestReport, null, 2)}\n`, "application/json");
  });
  byId("download-csv")?.addEventListener("click", () => {
    if (latestReport) download(`${latestReport.scan_id}.csv`, csv(latestReport), "text/csv");
  });
})();
