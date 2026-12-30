"use strict";

(() => {
  const panel = document.getElementById("production-source-freshness");
  if (!panel) return;
  const french = document.documentElement.lang === "fr";
  const list = panel.querySelector("ul");
  const sourceNames = {
    anssi_alertes: "ANSSI · CERT-FR — " + (french ? "Alertes" : "Alerts"),
    anssi_avis: "ANSSI · CERT-FR — " + (french ? "Avis" : "Advisories"),
    cert_eu: "CERT-EU",
    euvd: "ENISA · EUVD",
    circl: "CIRCL",
  };
  const labels = french ? {
    fresh: "Actualisé", stale: "Instantané périmé conservé", unavailable: "État non vérifié",
    lastSuccess: "Dernière collecte vérifiée", coverage: "Enregistrements dans la fenêtre de collecte",
  } : {
    fresh: "Fresh", stale: "Retained stale snapshot", unavailable: "Status unverified",
    lastSuccess: "Last verified collection", coverage: "Records in the source window",
  };
  const dates = new Intl.DateTimeFormat(french ? "fr-FR" : "en-GB", {
    dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
  });
  const numbers = new Intl.NumberFormat(french ? "fr-FR" : "en-GB");
  const feed = "https://raw.githubusercontent.com/Vincent-MURPHY/dunavryn-corporate/operations/european-freshness-data/assets/european-production-freshness.json";
  const fallback = "/assets/european-production-freshness.json";
  let snapshot;
  let publishedStatus;

  function render() {
    const now = Date.now();
    const verifiedAt = Date.parse(snapshot?.verified_at);
    const valid = snapshot?.schema === "dunavryn.european-production-freshness.v1"
      && snapshot.freshness_ttl_seconds === 3600 && verifiedAt <= now;
    const statuses = {};
    list.replaceChildren(...Object.entries(sourceNames).map(([id, name]) => {
      const row = valid ? snapshot.sources?.[id] : null;
      const success = Date.parse(row?.last_success_at);
      const hasEvidence = Number.isFinite(success) && success <= verifiedAt
        && /^[a-f0-9]{64}$/.test(row?.snapshot_sha256 || "");
      const status = !hasEvidence ? "unavailable"
        : row.status === "verified" && now - success < 3600000 ? "fresh" : "stale";
      statuses[id] = { status, row: hasEvidence ? row : null };
      const item = document.createElement("li");
      const source = document.createElement("strong");
      source.textContent = name;
      item.append(source, " · ", labels[status]);
      if (hasEvidence) {
        const date = document.createElement("time");
        date.dateTime = row.last_success_at;
        date.textContent = dates.format(success) + " UTC";
        item.append(" · " + labels.lastSuccess + " ", date);
        if (Number.isSafeInteger(row.window_records) && row.window_records >= 0) {
          item.append(" · " + labels.coverage + " " + numbers.format(row.window_records));
        }
      }
      return item;
    }));
    const signature = JSON.stringify(statuses);
    if (signature !== publishedStatus) {
      publishedStatus = signature;
      document.dispatchEvent(new CustomEvent("dunavryn:production-source-status", { detail: statuses }));
    }
  }

  async function load() {
    for (const url of [feed, fallback]) {
      try {
        const response = await fetch(url, {
          credentials: "omit", redirect: "error", cache: "no-cache", signal: AbortSignal.timeout(6000),
        });
        if (!response.ok) continue;
        const candidate = await response.json();
        if (candidate.schema === "dunavryn.european-production-freshness.v1"
            && candidate.freshness_ttl_seconds === 3600 && Date.parse(candidate.verified_at) <= Date.now()) {
          if (!snapshot || Date.parse(candidate.verified_at) >= Date.parse(snapshot.verified_at)) snapshot = candidate;
          // Check both sources and retain the newest verified publication.
        }
      } catch {
        // The dated fallback remains independent from the status publication feed.
      }
    }
    render();
  }

  render();
  load();
  setInterval(render, 30000);
  setInterval(() => {
    if (!document.hidden) load();
  }, 300000);
})();
