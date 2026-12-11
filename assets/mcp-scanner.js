/* DEV-only fixture presentation. Deliberately no network or backend integration. */
(() => {
  const generatedAt = "2026-12-11T12:00:00Z";
  const locale = document.body.dataset.locale === "fr" ? "fr" : "en";
  const text = {
    en: {
      verdict: { risk_observed: "Risk observed", no_observed_risk: "No observed risk", unknown: "Unknown" },
      summary: {
        risk_observed: "A fixture-backed indicator was observed in declared MCP metadata. This is not a runtime safety assessment.",
        no_observed_risk: "No indicator was observed in the supplied fixture metadata. This is not proof of safety.",
        unknown: "The supplied evidence is insufficient to support a risk or no-risk conclusion.",
      },
      confidence: "confidence",
      source: "Source",
      provenance: "provenance",
      observed: "observed",
      freshness: "freshness",
      status: "status",
      limitation: "Unknown does not mean safe; it means the supplied evidence is insufficient.",
      invalid: "Enter a public HTTPS URL without credentials, a port, a query or a fragment.",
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
      confidence: "confiance",
      source: "Source",
      provenance: "provenance",
      observed: "observé",
      freshness: "fraîcheur",
      status: "statut",
      limitation: "Unknown ne signifie pas sûr ; cela signifie que les preuves fournies sont insuffisantes.",
      invalid: "Saisissez une URL HTTPS publique sans identifiants, port, requête ni fragment.",
      finding: "Constat",
      remediation: "Remédiation",
      download: "Télécharger",
    },
  }[locale];

  const fixture = (verdict, riskLevel, confidence, findings, evidence) => ({
    schema_version: "r3.scanner.output.v1",
    target_kind: "url",
    generated_at: generatedAt,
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

  function makeReport(target) {
    const source = FIXTURES[target] || FIXTURES.unknown;
    return JSON.parse(JSON.stringify({
      ...source,
      scan_id: `scan-${stableHash(target)}`,
      target,
    }));
  }

  function render(report) {
    latestReport = report;
    const verdict = byId("verdict");
    verdict.textContent = text.verdict[report.verdict];
    verdict.className = `verdict verdict-${report.verdict}`;
    byId("report-title").textContent = text.verdict[report.verdict];
    byId("report-target").textContent = `${report.target} · ${report.scan_id}`;
    byId("report-summary").textContent = text.summary[report.verdict];
    byId("findings").replaceChildren();
    if (!report.findings.length) {
      const empty = document.createElement("p");
      empty.className = "fine";
      empty.textContent = report.verdict === "unknown"
        ? text.limitation
        : (locale === "fr" ? "Aucun constat observé dans cette fixture." : "No finding observed in this fixture.");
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
      item.textContent = `${text.source}: ${record.source} · ${text.provenance}: ${record.provenance} · ${text.observed}: ${record.observed_at} · ${text.freshness}: ${record.freshness} · ${text.status}: ${record.status}`;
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
    const columns = ["row_type", "schema_version", "scan_id", "target", "risk_level", "verdict", "confidence", "finding_id", "severity", "title", "description", "remediation", "source", "provenance", "observed_at", "status", "freshness"];
    const rows = [columns];
    const safe = (value) => {
      const cell = String(value ?? "");
      const escaped = /^[=+\-@]/.test(cell) ? `'${cell}` : cell;
      return `"${escaped.replaceAll('"', '""')}"`;
    };
    report.findings.forEach((finding) => rows.push(["finding", report.schema_version, report.scan_id, report.target, report.risk_level, report.verdict, report.confidence, finding.finding_id, finding.severity, finding.title, finding.description, finding.remediation, finding.source, finding.provenance, finding.observed_at, finding.status, ""]));
    if (!report.findings.length) rows.push(["summary", report.schema_version, report.scan_id, report.target, report.risk_level, report.verdict, report.confidence, "", "", "", "", "", "", "", "", "", ""]);
    report.evidence.forEach((record) => rows.push(["evidence", report.schema_version, report.scan_id, report.target, report.risk_level, report.verdict, report.confidence, "", "", "", "", "", record.source, record.provenance, record.observed_at, record.status, record.freshness]));
    return rows.map((row) => row.map(safe).join(",")).join("\n") + "\n";
  }

  byId("scanner-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const target = byId("target").value.trim();
    byId("validation-error").textContent = "";
    if (!isPublicHttps(target)) {
      byId("validation-error").textContent = text.invalid;
      byId("report").hidden = true;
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
