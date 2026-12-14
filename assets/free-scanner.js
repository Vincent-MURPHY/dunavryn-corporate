(() => {
  const form = document.querySelector("#free-scanner-form");
  if (!form) return;
  const input = form.querySelector("[name=target_url]");
  const consent = form.querySelector("[name=consent]");
  const methodology = form.querySelector("[name=methodology]");
  const status = document.querySelector("#scanner-status");
  const results = document.querySelector("#scanner-results");
  const apiOrigin = document.querySelector('meta[name="dunavryn-api-origin"]').content.replace(/\/$/, "");
  const language = document.documentElement.lang === "fr" ? "fr" : "en";
  let latest = null;
  let baseline = null;

  const text = {
    en: {
      checking: "Checking the endpoint metadata. No MCP tool will be executed.",
      ready: "Ready. Confirm responsible use before assessing published metadata.",
      consent: "Explicit consent is required before discovery.",
      invalid: "Enter a public HTTPS endpoint on port 443.",
      failed: "The scan could not be completed. Check the endpoint and try again.",
      authentication: "This endpoint requires authentication. No credentials were sent.",
      incompatible: "The endpoint did not complete a compatible MCP metadata exchange.",
      partial: "Scan partially complete. Review the available evidence and limitations below.",
      complete: "Scan complete. Review the evidence and limitations below.",
      copied: "Fingerprint copied.",
      copyFailed: "The fingerprint could not be copied.",
      baseline: "Baseline saved for the next scan.",
      methodology: "ANSSI methodology evidence",
      methodologyUnavailable: "This scan returned no ANSSI methodology evidence.",
      methodologyNoObservations: "This scan returned no methodology-linked observations.",
      methodologyReview: "Independent human review suggested",
    },
    fr: {
      checking: "Verification des metadonnees du endpoint. Aucun outil MCP ne sera execute.",
      ready: "Prêt. Confirmez l'usage responsable avant d'évaluer les métadonnées publiées.",
      consent: "Un consentement explicite est requis avant la decouverte.",
      invalid: "Saisissez un endpoint HTTPS public sur le port 443.",
      failed: "Le scan n'a pas pu aboutir. Verifiez l'endpoint et reessayez.",
      authentication: "Cet endpoint necessite une authentification. Aucun identifiant n'a ete transmis.",
      incompatible: "L'endpoint n'a pas termine un echange de metadonnees MCP compatible.",
      partial: "Scan partiel. Examinez les preuves disponibles et les limites ci-dessous.",
      complete: "Scan termine. Examinez les preuves et limites ci-dessous.",
      copied: "Empreinte copiee.",
      copyFailed: "Impossible de copier l'empreinte.",
      baseline: "Baseline enregistree pour le prochain scan.",
      methodology: "Éléments liés à la méthode ANSSI",
      methodologyUnavailable: "Ce scan n’a pas fourni d’éléments liés à la méthode ANSSI.",
      methodologyNoObservations: "Ce scan n’a fourni aucune observation liée à la méthode.",
      methodologyReview: "Examen humain indépendant conseillé",
    },
  }[language];

  const setStatus = (message, kind = "") => {
    status.textContent = message;
    status.dataset.state = kind;
  };
  const addRow = (label, value) => {
    const row = document.createElement("div");
    row.className = "scanner-row";
    const key = document.createElement("strong");
    key.textContent = label;
    const valueNode = document.createElement("code");
    valueNode.textContent = value || "unknown";
    row.append(key, valueNode);
    if (value && String(value).startsWith("sha256:")) {
      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "outline";
      copy.textContent = language === "fr" ? "Copier" : "Copy";
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(String(value));
          setStatus(text.copied, "success");
        } catch {
          setStatus(text.copyFailed, "error");
        }
      });
      row.append(copy);
    }
    results.append(row);
  };
  const download = (name, type, content) => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([content], {type}));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 0);
  };
  const csv = (result) => {
    const report = result.report || {};
    const inventory = result.report.inventory || {};
    const lines = [[
      "record_type", "stage", "field", "value", "tool",
      "tool_sha256", "input_schema_sha256", "output_schema_sha256",
    ]];
    const add = (recordType, stage, field, value, tool = "", toolSha = "", inputSha = "", outputSha = "") => {
      lines.push([recordType, stage, field, value ?? "", tool, toolSha, inputSha, outputSha]);
    };
    add("assessment", "", "assessment_status", report.assessment_status || report.status);
    add("assessment", "", "coverage", report.status);
    add("assessment", "", "target_url", report.target_url);
    add("assessment", "", "verdict", result.verdict?.verdict);
    for (const stage of report.stages || []) {
      add("stage", stage.stage, "http_status", stage.http_status);
      add("stage", stage.stage, "media_type", stage.media_type);
      add("stage", stage.stage, "content_length", stage.content_length);
      add("stage", stage.stage, "sha256", stage.sha256);
      add("stage", stage.stage, "response_structure", JSON.stringify(stage.response_structure || []));
    }
    for (const tool of inventory.tools || []) {
      add("tool", "", "", "", tool.name, tool.tool_sha256, tool.input_schema_sha256, tool.output_schema_sha256);
    }
    for (const limitation of report.limitations || []) add("limitation", "", "", limitation);
    return lines.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n") + "\n";
  };
  const renderMethodology = (evidence) => {
    if (evidence?.profile !== "anssi-agentic-v1.0") {
      addRow(text.methodology, text.methodologyUnavailable);
      return;
    }
    const ids = new Set((evidence.observations || []).flatMap(
      observation => (observation.references || []).map(reference => reference.id),
    ));
    addRow(text.methodology, [...ids].sort().join(", ") || text.methodologyNoObservations);
    for (const advice of evidence.action_recommendations || []) {
      if (advice.recommendation === "HUMAN_APPROVAL_REQUIRED") {
        addRow(text.methodologyReview, advice.tool);
      }
    }
  };
  const render = (result, includeMethodology) => {
    latest = result;
    results.replaceChildren();
    const report = result.report;
    const inventory = report.inventory || {};
    const assessmentStatus = report.assessment_status || report.status || "failed";
    const statusText = {
      complete: text.complete,
      partial: text.partial,
      "authentication-required": text.authentication,
      "protocol-incompatible": text.incompatible,
      failed: text.failed,
    }[assessmentStatus] || text.failed;
    addRow(language === "fr" ? "Etat de l'evaluation" : "Assessment status", assessmentStatus);
    addRow(language === "fr" ? "Couverture" : "Coverage", report.status);
    if (report.server) {
      addRow(language === "fr" ? "Serveur" : "Server", `${report.server.name} ${report.server.version}`);
    }
    if (report.protocol_version) addRow(language === "fr" ? "Protocole" : "Protocol", report.protocol_version);
    for (const stage of report.stages || []) {
      addRow(
        `${language === "fr" ? "Etape" : "Stage"} ${stage.stage}`,
        `HTTP ${stage.http_status} ${stage.media_type || "unknown"} · ${stage.sha256}`,
      );
    }
    addRow(language === "fr" ? "Empreinte de capture" : "Capture fingerprint", inventory.capture_sha256);
    addRow(language === "fr" ? "Empreinte d'inventaire" : "Inventory fingerprint", inventory.inventory_sha256);
    addRow(language === "fr" ? "Verdict" : "Verdict", result.verdict?.verdict);
    for (const tool of inventory.tools || []) {
      addRow(`${language === "fr" ? "Outil" : "Tool"} ${tool.name}`, tool.tool_sha256);
      addRow(`${language === "fr" ? "Schema d'entree" : "Input schema"} ${tool.name}`, tool.input_schema_sha256);
      if (tool.output_schema_sha256) addRow(`${language === "fr" ? "Schema de sortie" : "Output schema"} ${tool.name}`, tool.output_schema_sha256);
    }
    const comparison = inventory.comparison;
    if (comparison) {
      const drift = comparison.changes || [];
      const summary = document.createElement("p");
      summary.textContent = `${language === "fr" ? "Drift" : "Drift"}: ${drift.length} ${language === "fr" ? "changement(s)" : "change(s)"}; ${comparison.coverage}.`;
      results.append(summary);
    }
    const limitations = document.createElement("p");
    limitations.textContent = (report.limitations || []).join(" ");
    results.append(limitations);
    if (includeMethodology) renderMethodology(result.methodology);
    document.querySelector("#scanner-actions").hidden = false;
    const saveBaseline = document.querySelector("#save-baseline");
    const hasInventory = Boolean(report.inventory_capture && inventory.tools);
    saveBaseline.disabled = !hasInventory;
    saveBaseline.title = hasInventory
      ? ""
      : (language === "fr" ? "Une couverture d'inventaire valide est requise." : "A valid inventory is required.");
    setStatus(statusText, assessmentStatus === "complete" ? "success" : "error");
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!consent.checked) {
      setStatus(text.consent, "error");
      consent.focus();
      return;
    }
    if (!/^https:\/\/[^/?#]+(?::443)?(?:\/[^?#]*)?$/.test(input.value.trim())) {
      setStatus(text.invalid, "error");
      input.focus();
      return;
    }
    setStatus(text.checking, "working");
    form.querySelector("button[type=submit]").disabled = true;
    try {
      const body = {target_url: input.value.trim(), consent: true};
      if (baseline) body.baseline = baseline;
      const includeMethodology = Boolean(methodology?.checked);
      const query = includeMethodology ? "?methodology=anssi-agentic-v1.0" : "";
      const response = await fetch(`${apiOrigin}/v1/mcp/scanner/free${query}`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(body),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.detail || text.failed);
      render(payload, includeMethodology);
    } catch (error) {
      setStatus(error.message || text.failed, "error");
    } finally {
      form.querySelector("button[type=submit]").disabled = false;
    }
  });
  document.querySelector("#save-baseline").addEventListener("click", () => {
    if (!latest || !latest.report.inventory_capture || !latest.report.inventory?.tools) return;
    baseline = latest.report.inventory_capture;
    setStatus(text.baseline, "success");
  });
  document.querySelector("#download-json").addEventListener("click", () => {
    if (latest) download("dunavryn-mcp-scan.json", "application/json", JSON.stringify(latest, null, 2));
  });
  document.querySelector("#download-csv").addEventListener("click", () => {
    if (latest) download("dunavryn-mcp-scan.csv", "text/csv", csv(latest));
  });
  document.querySelector("#download-markdown").addEventListener("click", () => {
    if (latest) download("dunavryn-mcp-scan.md", "text/markdown", latest.markdown);
  });
  setStatus(text.ready);
})();
