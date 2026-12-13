(() => {
  const form = document.querySelector("#free-scanner-form");
  if (!form) return;
  const input = form.querySelector("[name=target_url]");
  const consent = form.querySelector("[name=consent]");
  const status = document.querySelector("#scanner-status");
  const results = document.querySelector("#scanner-results");
  const apiOrigin = document.querySelector('meta[name="dunavryn-api-origin"]').content.replace(/\/$/, "");
  const language = document.documentElement.lang === "fr" ? "fr" : "en";
  let latest = null;
  let baseline = null;

  const text = {
    en: {
      checking: "Checking the endpoint metadata. No MCP tool will be executed.",
      ready: "Ready. Enter an HTTPS MCP endpoint you own or are authorised to assess.",
      consent: "Explicit consent is required before discovery.",
      invalid: "Enter a public HTTPS endpoint on port 443.",
      failed: "The scan could not be completed. Check the endpoint and try again.",
      complete: "Scan complete. Review the evidence and limitations below.",
      baseline: "Baseline saved for the next scan.",
    },
    fr: {
      checking: "Verification des metadonnees du endpoint. Aucun outil MCP ne sera execute.",
      ready: "Pret. Saisissez un endpoint MCP HTTPS que vous possedez ou etes autorise a evaluer.",
      consent: "Un consentement explicite est requis avant la decouverte.",
      invalid: "Saisissez un endpoint HTTPS public sur le port 443.",
      failed: "Le scan n'a pas pu aboutir. Verifiez l'endpoint et reessayez.",
      complete: "Scan termine. Examinez les preuves et limites ci-dessous.",
      baseline: "Baseline enregistree pour le prochain scan.",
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
    const inventory = result.report.inventory || {};
    const lines = [["tool", "tool_sha256", "input_schema_sha256", "output_schema_sha256"]];
    for (const tool of inventory.tools || []) {
      lines.push([tool.name, tool.tool_sha256, tool.input_schema_sha256, tool.output_schema_sha256 || ""]);
    }
    return lines.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n") + "\n";
  };
  const render = (result) => {
    latest = result;
    results.replaceChildren();
    const report = result.report;
    const inventory = report.inventory || {};
    addRow(language === "fr" ? "Couverture" : "Coverage", report.status);
    addRow(language === "fr" ? "Empreinte de capture" : "Capture fingerprint", inventory.capture_sha256);
    addRow(language === "fr" ? "Empreinte d'inventaire" : "Inventory fingerprint", inventory.inventory_sha256);
    addRow(language === "fr" ? "Verdict" : "Verdict", result.verdict.verdict);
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
    document.querySelector("#scanner-actions").hidden = false;
    setStatus(text.complete, "success");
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
      const response = await fetch(`${apiOrigin}/v1/mcp/scanner/free`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(body),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.detail || text.failed);
      render(payload);
    } catch (error) {
      setStatus(error.message || text.failed, "error");
    } finally {
      form.querySelector("button[type=submit]").disabled = false;
    }
  });
  document.querySelector("#save-baseline").addEventListener("click", () => {
    if (!latest || !latest.report.inventory_capture) return;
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
