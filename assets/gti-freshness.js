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


  async function signedCollectionTimestamp() {
    try {
      const url = "https://raw.githubusercontent.com/Vincent-MURPHY/dunavryn-corporate/operations/european-freshness-data/assets/gti-collection-status.json";

      const response = await fetch(url, {
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(8000)
      });

      if (!response.ok) return null;

      const raw = await response.text();
      if (raw.length > 16384) return null;

      const envelope = JSON.parse(raw);

      if (!envelope || typeof envelope !== "object") return null;
      if (Object.keys(envelope).sort().join(",") !== "collection,signature") return null;

      const payload = envelope.collection;

      if (!payload || typeof payload !== "object") return null;
      if (Object.keys(payload).sort().join(",") !== "observed_at,policy") return null;
      if (payload.policy !== "dunavryn-gti-collection-status/1") return null;

      if (typeof payload.observed_at !== "string" ||
          !/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,6})?Z$/.test(payload.observed_at)) return null;

      const observedAt = Date.parse(payload.observed_at);
      if (!Number.isFinite(observedAt) || observedAt > Date.now()) return null;

      if (typeof envelope.signature !== "string" ||
          !/^[a-f0-9]{128}$/.test(envelope.signature)) return null;

      const publicKey = Uint8Array.from(
        atob("MCowBQYDK2VwAyEAv5/YdvCG8IzW+67Nxm8ENNemt2sHshOKG2NDKaMpms0="),
        c => c.charCodeAt(0)
      );

      const key = await crypto.subtle.importKey(
        "spki", publicKey, {name: "Ed25519"}, false, ["verify"]
      );

      const canonical = new TextEncoder().encode(JSON.stringify({
        observed_at: payload.observed_at,
        policy: payload.policy
      }));

      const signature = Uint8Array.from(
        envelope.signature.match(/../g),
        x => parseInt(x, 16)
      );

      const valid = await crypto.subtle.verify(
        {name: "Ed25519"}, key, signature, canonical
      );

      return valid ? payload.observed_at : null;
    } catch {
      return null;
    }
  }

  fetch(statusUrl, {cache: "no-store", credentials: "same-origin", redirect: "error"}).then(async (response) => {
    if (!response.ok) return;
    const status = await response.json();
    if (status.policy !== "dunavryn-gti-freshness/1" || status.generation !== generation) return;
    const parts = [];
    const signedAt = await signedCollectionTimestamp();
    const baselineAt = status.registry?.observed_at;

    const collectionAt = signedAt &&
      (!baselineAt || Date.parse(signedAt) > Date.parse(baselineAt))
      ? signedAt : baselineAt;

    if (collectionAt) {
      parts.push(`${copy.registry} · ${observed(collectionAt)} (${copy.partial})`);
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
