(() => {
  const indicator = document.getElementById("gti-freshness");
  const download = document.querySelector('a[download][href*="gti-registry-snapshot-"]');
  const generation = download?.getAttribute("href")?.match(/gti-registry-snapshot-([a-f0-9]{64})\.json$/)?.[1];
  if (!indicator || !generation) return;

  const french = document.documentElement.lang === "fr";
  const copy = french ? {
    published: "Dernière observation publiée", registry: "Dernière collecte validée du registre",
    assessed: "Dernière évaluation des changements", verified: "Dernière publication vérifiée",
    old: "plus de 4 h", partial: "couverture partielle", invalid: "collecte dégradée",
    pending: "publication en attente de preuves qualifiées", ready: "preuves en cours de validation",
  } : {
    published: "Last published observation", registry: "Last validated Registry collection",
    assessed: "Last change assessment", verified: "Last verified publication",
    old: "over 4 hours old", partial: "partial coverage", invalid: "collection degraded",
    pending: "publication awaiting qualified evidence", ready: "publication evidence under validation",
  };
  const interval = 4 * 60 * 60 * 1000;
  const statusUrl = new URL("assets/gti-freshness.json", document.baseURI);
  statusUrl.searchParams.set("window", String(Math.floor(Date.now() / interval)));
  const format = new Intl.DateTimeFormat(french ? "fr-FR" : "en-GB", {
    dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
  });
  const observed = (value, markAge = true) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T.*Z$/.test(value)) throw new Error("Invalid observation");
    const time = Date.parse(value);
    if (!Number.isFinite(time) || time > Date.now()) throw new Error("Invalid observation time");
    const age = Date.now() - time;
    return `${format.format(time)} UTC${markAge && age >= interval ? ` (${copy.old})` : ""}`;
  };

  fetch(statusUrl, {cache: "no-store", credentials: "same-origin", redirect: "error"}).then(async (response) => {
    if (!response.ok) return;
    const status = await response.json();
    if (status.policy !== "dunavryn-gti-freshness/1" || status.generation !== generation) return;
    const parts = [];
    if (status.registry?.observed_at) {
      parts.push(`${copy.registry} · ${observed(status.registry.observed_at)} (${copy.partial})`);
    }
    if (status.assessed_at) parts.push(`${copy.assessed} · ${observed(status.assessed_at, false)}`);
    if (status.verified_publication_at) parts.push(`${copy.verified} · ${observed(status.verified_publication_at, false)}`);
    parts.push(`${copy.published} · ${observed(status.published_observed_at)}`);
    if (status.collector === "DEGRADED") parts.push(copy.invalid);
    if (status.publication === "AWAITING_EVIDENCE") parts.push(copy.pending);
    if (status.publication === "PENDING_VALIDATION") parts.push(copy.ready);
    indicator.textContent = parts.join(". ") + ".";
  }).catch(() => {
    // Keep the page's localized unavailable state when evidence cannot be read.
  });
})();
