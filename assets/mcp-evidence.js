/* DEV/SANDBOX-only private evidence explorer. It never fetches evidence. */
(() => {
  const locale = document.body.dataset.locale === "fr" ? "fr" : "en";
  const text = {
    en: {
      unavailable: "Private evidence is unavailable because no DEV/SANDBOX evidence payload is configured.",
      available: "Configured private evidence payload",
      observations: "Registry observations",
      snapshots: "Snapshot history",
      drift: "Drift",
      advisories: "Advisory correlation",
      empty: "No observations supplied.",
      generated: "Generated",
      provenance: "Provenance",
    },
    fr: {
      unavailable: "Les preuves privées sont indisponibles car aucune charge de preuves DEV/SANDBOX n'est configurée.",
      available: "Charge de preuves privées configurée",
      observations: "Observations du registre",
      snapshots: "Historique des instantanés",
      drift: "Dérive",
      advisories: "Corrélation des avis",
      empty: "Aucune observation fournie.",
      generated: "Généré",
      provenance: "Provenance",
    },
  }[locale];

  const byId = (id) => document.getElementById(id);
  const asString = (value, fallback = "unknown") => typeof value === "string" ? value : fallback;
  const list = (value) => Array.isArray(value) ? value : [];

  function configuredPayload() {
    const config = globalThis.__DUNAVRYN_MCP_CONFIG__;
    if (!config || typeof config !== "object" || !["dev", "sandbox"].includes(document.body.dataset.runtime)
      || !["dev", "sandbox"].includes(config.environment)
      || !config.evidencePayload || typeof config.evidencePayload !== "object") {
      return null;
    }
    return config.evidencePayload;
  }

  function renderRows(id, rows, emptyLabel) {
    const target = byId(id);
    target.replaceChildren();
    if (!rows.length) {
      const empty = document.createElement("li");
      empty.textContent = emptyLabel;
      target.append(empty);
      return;
    }
    rows.forEach((row) => {
      const item = document.createElement("li");
      const values = Object.entries(row && typeof row === "object" ? row : { value: row })
        .map(([key, value]) => `${key}: ${typeof value === "object" ? JSON.stringify(value) : asString(value)}`);
      item.textContent = values.join(" · ");
      target.append(item);
    });
  }

  function render() {
    const payload = configuredPayload();
    byId("evidence-status").textContent = payload ? text.available : text.unavailable;
    byId("evidence-status").className = payload ? "evidence-available" : "evidence-unavailable";
    if (!payload) {
      ["registry-observations", "snapshot-history", "drift", "advisory-correlation"].forEach((id) => {
        renderRows(id, [], text.empty);
      });
      return;
    }
    byId("evidence-meta").textContent = `${text.generated}: ${asString(payload.generated_at)} · ${text.provenance}: ${asString(payload.provenance, asString(payload.source, "configured payload"))}`;
    renderRows("registry-observations", list(payload.registry_observations), text.empty);
    renderRows("snapshot-history", list(payload.snapshot_history), text.empty);
    renderRows("drift", list(payload.drift), text.empty);
    renderRows("advisory-correlation", list(payload.advisory_correlation), text.empty);
  }

  render();
})();
