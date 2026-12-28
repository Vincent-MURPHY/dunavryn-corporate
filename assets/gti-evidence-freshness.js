(() => {
  "use strict";
  // Read only the existing signed release and collection receipts; never traverse the public server catalogue.
  const ASSET_LIMIT = 256 * 1024;
  const ASSET_OPTIONS = { credentials: "same-origin", redirect: "error" };
  const COLLECTION_FEED = "https://raw.githubusercontent.com/Vincent-MURPHY/dunavryn-corporate/operations/european-freshness-data/assets/gti-collection-status.json";
  const sha256 = /^[a-f0-9]{64}$/;
  const registryPin = { bytes: 1652, sha256: "fab3aa5751d4c1d3e249b01bd2bff0587c59db327de866649d493cab9e85de69" };
  const registryPath = "gti-registry-snapshot-fab3aa5751d4c1d3e249b01bd2bff0587c59db327de866649d493cab9e85de69.json";
  let selectedPin = registryPin;
  let selectedPath = registryPath;
  const filterPattern = /^[a-f0-9]{512}$/;
  const registryEndpoint = "https://registry.modelcontextprotocol.io/v0.1/servers";

  const status = document.getElementById("gti-status");
  const text = { unavailableDate: document.documentElement.lang === "fr" ? "Indisponible" : "Unavailable" };
  const dateFormat = new Intl.DateTimeFormat(document.documentElement.lang === "fr" ? "fr-FR" : "en-GB", {
    dateStyle: "medium", timeStyle: "medium", timeZone: "UTC",
  });

  function element(tag, value) {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function timestamp(value) {
    if (!value) return text.unavailableDate;
    const node = element("time", dateFormat.format(new Date(value)));
    node.dateTime = value;
    node.title = value;
    return node;
  }

  function fact(label, value) {
    const row = element("div");
    const detail = element("dd");
    detail.append(value);
    row.append(element("dt", label), detail);
    return row;
  }

  async function getAsset(path, signal, part, maxBytes = ASSET_LIMIT) {
    return getJSON(`assets/${path}`, { ...ASSET_OPTIONS, signal, cache: part ? "default" : "no-cache" }, part, maxBytes);
  }

  async function getJSON(url, options, part, maxBytes) {
    const response = await fetch(url, options);
    if (!response.ok || !response.body) throw new Error("Registry snapshot unavailable");
    const reader = response.body.getReader();
    const limit = part ? part.bytes : maxBytes;
    const bytes = new Uint8Array(limit);
    let used = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.length > limit - used) {
        await reader.cancel();
        throw new Error("Registry snapshot exceeds its byte limit");
      }
      bytes.set(value, used);
      used += value.length;
    }
    const body = bytes.subarray(0, used);
    if (part) {
      if (used !== part.bytes) throw new Error("Unexpected snapshot part size");
      const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", body));
      const digest = Array.from(hash, byte => byte.toString(16).padStart(2, "0")).join("");
      if (digest !== part.sha256) throw new Error("Unexpected snapshot part digest");
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  }

  function positive(value, maximum = Number.MAX_SAFE_INTEGER) {
    return Number.isSafeInteger(value) && value > 0 && value <= maximum;
  }

  function validRef(ref, kind) {
    return ref && positive(ref.bytes, ASSET_LIMIT) && positive(ref.count) && sha256.test(ref.sha256) &&
      (kind === "provenance" || filterPattern.test(ref.search));
  }

  function validateSnapshot(snapshot) {
    const { catalog, provenance } = snapshot;
    const scope = snapshot.capture;
    const validCounts = unit => {
      const observed = scope?.[`observed_${unit}`];
      const eligible = scope?.[`eligible_${unit}`];
      const indexed = scope?.[`indexed_${unit}`];
      const reviewed = scope?.[`reviewed_${unit}`];
      const held = scope?.[`held_${unit}`];
      return positive(observed) && positive(eligible, observed) && positive(indexed, eligible) &&
        Number.isSafeInteger(reviewed) && reviewed >= 0 && reviewed <= indexed && held === eligible - indexed;
    };
    if (snapshot.schema_version !== 3 || snapshot.policy !== "dunavryn-gti-evaluation/1" ||
        snapshot.publication_policy !== "dunavryn-gti-publication/1" ||
        snapshot.source?.endpoint !== registryEndpoint || !["PARTIAL", "COMPLETE"].includes(scope?.coverage) ||
        !validRef(catalog, "catalog") || !validRef(provenance, "provenance") ||
        !validCounts("servers") || !validCounts("versions") ||
        catalog.count !== scope.indexed_servers || provenance.count !== scope.page_count ||
        !Number.isSafeInteger(scope.mixed_servers) || scope.mixed_servers < 0 ||
        scope.mixed_servers + scope.reviewed_servers > scope.indexed_servers ||
        scope.evaluated_versions !== scope.reviewed_versions || scope.assessed_servers !== 0 || scope.assessed_tools !== 0) {
      throw new Error("Unrecognized Registry manifest");
    }

  }

  const timeFields = ["last_successful_collection_at", "last_successful_assessment_at", "last_verified_publication_at"];
  const freshness = document.getElementById("gti-freshness");
  const french = document.documentElement.lang === "fr";
  const interval = 4 * 60 * 60 * 1000;
  const freshnessText = french ? {
    collection: "Dernière collecte validée du registre MCP",
    published: "Dernière observation incluse dans les preuves publiées",
    assessment: "Dernière évaluation des changements",
    publication: "Dernière publication vérifiée",
    unknown: "Non vérifiée",
    stale: " (plus de 4 h)",
    partial: " (couverture partielle)",
  } : {
    collection: "Latest validated MCP Registry collection",
    published: "Last observation in published evidence",
    assessment: "Last change assessment",
    publication: "Last verified publication",
    unknown: "Unverified",
    stale: " (over 4 hours old)",
    partial: " (partial coverage)",
  };

  function renderFreshness(release, snapshot, observedAt) {
    const collection = element("p");
    collection.append(element("strong", freshnessText.collection), " · ");
    const observation = element("p");
    observation.className = "gti-caption";
    observation.append(`${freshnessText.published} · `);
    for (const [row, value] of [[collection, observedAt],
      [observation, snapshot.capture.last_observed_at]]) {
      row.append(value ? timestamp(value) : freshnessText.unknown);
      if (value) {
        row.append(" UTC");
        if (Date.now() - Date.parse(value) > interval) row.append(freshnessText.stale);
      }
    }
    if (snapshot.capture.coverage === "PARTIAL") collection.append(freshnessText.partial);
    freshness.dataset.generation = release.generation_sha256;
    freshness.replaceChildren(collection, observation);
    const lifecycle = document.getElementById("gti-provenance-times");
    lifecycle.replaceChildren(...[
      [freshnessText.assessment, release.last_successful_assessment_at],
      [freshnessText.publication, release.last_verified_publication_at],
    ].map(([label, value]) => {
      const detail = element("span");
      detail.append(value ? timestamp(value) : freshnessText.unknown);
      if (value) detail.append(" UTC");
      return fact(label, detail);
    }));
  }

  function fromHex(hex) {
    return Uint8Array.from(hex.match(/../g), value => parseInt(value, 16));
  }

  async function currentRelease(publicKey, signal) {
    const { release, signature } = await getAsset("gti-current.json", signal, null, 4096);
    const fields = ["policy", "generation_sha256", "manifest_bytes", ...timeFields].sort();
    if (!release || Object.keys(release).sort().join() !== fields.join() ||
        release.policy !== "dunavryn-gti-current/1" || !sha256.test(release.generation_sha256) ||
        !positive(release.manifest_bytes, ASSET_LIMIT) || !/^[a-f0-9]{128}$/.test(signature) ||
        !release.last_verified_publication_at || !sha256.test(publicKey)) {
      throw new Error("Unrecognized GTI release");
    }
    for (const field of timeFields) {
      if (release[field] !== null && !validTime(release[field])) throw new Error("Invalid GTI release timestamp");
    }
    await verifySigned(release, signature, publicKey);
    return release;
  }

  function validTime(value) {
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/.test(value) &&
      Number.isFinite(Date.parse(value)) && Date.parse(value) <= Date.now();
  }

  async function verifySigned(document, signature, publicKey) {
    const key = await crypto.subtle.importKey("raw", fromHex(publicKey), "Ed25519", false, ["verify"]);
    const body = JSON.stringify(Object.fromEntries(Object.keys(document).sort().map(field => [field, document[field]])));
    if (!await crypto.subtle.verify("Ed25519", key, fromHex(signature), new TextEncoder().encode(body))) {
      throw new Error("Unverified GTI signature");
    }
  }

  async function currentCollection(publicKey) {
    const envelope = await getJSON(COLLECTION_FEED, {
      credentials: "omit", redirect: "error", cache: "no-cache", signal: AbortSignal.timeout(8000),
    }, null, 4096);
    const { collection, signature } = envelope;
    if (Object.keys(envelope).sort().join() !== "collection,signature" || !collection ||
        Object.keys(collection).sort().join() !== "observed_at,policy" ||
        collection.policy !== "dunavryn-gti-collection-status/1" || !validTime(collection.observed_at) ||
        !/^[a-f0-9]{128}$/.test(signature)) {
      throw new Error("Unrecognized collection receipt");
    }
    await verifySigned(collection, signature, publicKey);
    return collection.observed_at;
  }

  async function initialise() {
    const key = document.querySelector('meta[name="gti-release-key"]')?.content;
    const signal = AbortSignal.timeout(15000);
    let release = null;
    if (key) {
      try {
        release = await currentRelease(key, signal);
      } catch (error) {
        if (error.name !== "NotSupportedError") throw error;
      }
    }
    if (release) {
      selectedPin = { bytes: release.manifest_bytes, sha256: release.generation_sha256 };
      selectedPath = `gti-registry-snapshot-${selectedPin.sha256}.json`;
    }
    const snapshot = await getAsset(selectedPath, signal, selectedPin);
    if (release && Date.parse(release.last_verified_publication_at) < Date.parse(snapshot.capture?.last_observed_at)) {
      throw new Error("GTI release predates its published observation");
    }
    validateSnapshot(snapshot);
    if (release && freshness) {
      let observedAt = release.last_successful_collection_at;
      renderFreshness(release, snapshot, observedAt);
      async function refreshCollection() {
        try {
          const incoming = await currentCollection(key);
          if (!observedAt || Date.parse(incoming) > Date.parse(observedAt)) observedAt = incoming;
        } catch {
          // Keep the last verified observation and its age warning when the public feed is unavailable.
        }
        renderFreshness(release, snapshot, observedAt);
      }
      refreshCollection();
      setInterval(refreshCollection, interval);
    } else if (key && freshness) {
      freshness.textContent = french ? "Instantané historique vérifié. Signature du catalogue actuel indisponible sur ce navigateur."
        : "Verified historical snapshot. This browser cannot verify the current catalogue signature.";
    }
  }

  if (status) {
    status.textContent = status.dataset.loading;
    initialise().then(() => { status.textContent = ""; }).catch(() => { status.textContent = status.dataset.unavailable; });
  }
})();
