(() => {
  "use strict";

  const ASSET_LIMIT = 256 * 1024;
  const SERVERS_PER_PART = 100;
  const MAX_PARTS = 10;
  const ASSET_OPTIONS = { credentials: "same-origin", redirect: "error" };
  const text = document.documentElement.lang === "fr" ? {
    observed: "Début de l’observation (UTC)",
    count: "Serveurs dans l’échantillon",
    more: "Afficher plus de serveurs",
    manifest: "Télécharger le manifeste JSON",
    results: count => count === 1 ? "1 serveur trouvé" : `${count} serveurs trouvés`,
    empty: "Aucun serveur correspondant dans cet échantillon. Essayez un autre terme ou ouvrez le scanner MCP gratuit.",
    unassessed: "Non évalué",
    coverage: "Métadonnées du registre observées. Inventaire des outils non observé.",
    latest: "Dernière version selon le registre",
    previous: "Version antérieure selon le registre",
    history: count => count === 1 ? "1 version observée" : `${count} versions observées`,
    firstSeen: "Première observation (UTC)",
    lastSeen: "Dernière observation (UTC)",
    sightings: "Observations réussies",
    unavailableDate: "Indisponible",
    published: "Publication par le registre (UTC)",
    updated: "Mise à jour par le registre (UTC)",
    signature: "Empreinte de la déclaration (SHA-256)",
    page: "Page source de l’instantané",
    pageDigest: number => `Empreinte de la page ${number} (SHA-256)`,
    collector: "Commit du collecteur GTI",
    canonicalization: "Canonicalisation",
    schema: "Schéma de l’API du registre",
  } : {
    observed: "Observation started (UTC)",
    count: "Servers in this sample",
    more: "Show more servers",
    manifest: "Download the JSON manifest",
    results: count => count === 1 ? "1 server found" : `${count} servers found`,
    empty: "No matching servers in this sample. Try another term or open the free MCP scanner.",
    unassessed: "Unassessed",
    coverage: "Registry metadata observed. Tool inventory unobserved.",
    latest: "Registry’s latest version",
    previous: "Earlier Registry version",
    history: count => count === 1 ? "1 version observed" : `${count} versions observed`,
    firstSeen: "First observed (UTC)",
    lastSeen: "Last observed (UTC)",
    sightings: "Successful observations",
    unavailableDate: "Unavailable",
    published: "Registry publication (UTC)",
    updated: "Registry update (UTC)",
    signature: "Declaration fingerprint (SHA-256)",
    page: "Snapshot source page",
    pageDigest: number => `Page ${number} digest (SHA-256)`,
    collector: "GTI collector commit",
    canonicalization: "Canonicalization",
    schema: "Registry API schema",
  };

  const evidenceText = document.documentElement.lang === "fr" ? {
    evaluated: "Évaluation des éléments disponibles (UTC)",
    temporal: "Historique observé",
    dependencies: "Avis sur les dépendances déclarées",
    checked: "Dernière corrélation des dépendances (UTC)",
    receipt: "Empreinte du rapport (SHA-256)",
    quality: "Couverture des éléments disponibles",
    limited: "Limitée",
    verified: "Vérifiée dans le périmètre observé",
    stale: "Dernier résultat connu, à actualiser",
    changes: "Catégories de changement observé",
    identifiers: "Identifiants des avis",
    states: {
      BASELINE_ONLY: "Première observation",
      NO_OBSERVED_CHANGE: "Aucun changement observé",
      OBSERVED_CHANGE: "Changement observé",
      OBSERVED_DELETED: "Retrait signalé par le registre",
      COMPARISON_UNAVAILABLE: "Comparaison indisponible",
      NO_MATCH_IN_DECLARED_PACKAGES: "Aucun avis correspondant aux versions vérifiées",
      MATCH_FOUND: "Avis correspondant à une dépendance déclarée",
      STALE: "Dernier résultat connu, à actualiser",
      PARTIAL: "Couverture partielle",
      UNKNOWN: "Inconnue",
      SCHEMA: "Schéma",
      DESCRIPTION_OR_INSTRUCTIONS: "Description ou instructions",
      CAPABILITY_OR_ANNOTATION: "Capacité ou annotation",
      DEPENDENCY_DECLARATION: "Dépendance déclarée",
      TRANSPORT: "Transport",
      SOURCE_LIFECYCLE: "État dans le registre",
      PROVENANCE_OR_PRESENTATION: "Provenance ou présentation",
      PUBLISHER_VERSION: "Version de l’éditeur",
      UNCLASSIFIED: "Changement non classé",
    },
    reasons: {
      TOOL_COVERAGE_UNKNOWN: "Inventaire des outils inconnu",
      REGISTRY_SOURCE_UNKNOWN: "Disponibilité actuelle du registre inconnue",
      ADVISORY_SOURCE_UNKNOWN: "Disponibilité actuelle de la source d’avis inconnue",
      DEPENDENCY_EVIDENCE_INCOMPLETE: "Dépendances partiellement documentées",
      INCOMPLETE_CHANGE_EVIDENCE: "Comparaison historique partielle",
    },
  } : {
    evaluated: "Evidence evaluated (UTC)",
    temporal: "Observed history",
    dependencies: "Declared dependency advisories",
    checked: "Last dependency correlation (UTC)",
    receipt: "Evaluation fingerprint (SHA-256)",
    quality: "Evidence coverage",
    limited: "Limited",
    verified: "Verified within observed scope",
    stale: "Last known result needs refresh",
    changes: "Observed change categories",
    identifiers: "Advisory identifiers",
    states: {
      BASELINE_ONLY: "First observation",
      NO_OBSERVED_CHANGE: "No observed change",
      OBSERVED_CHANGE: "Observed change",
      OBSERVED_DELETED: "Registry-reported withdrawal",
      COMPARISON_UNAVAILABLE: "Comparison unavailable",
      NO_MATCH_IN_DECLARED_PACKAGES: "No matching advisories for the checked versions",
      MATCH_FOUND: "Advisory matches a declared dependency",
      STALE: "Last known result needs refresh",
      PARTIAL: "Partial coverage",
      UNKNOWN: "Unknown",
      SCHEMA: "Schema",
      DESCRIPTION_OR_INSTRUCTIONS: "Description or instructions",
      CAPABILITY_OR_ANNOTATION: "Capability or annotation",
      DEPENDENCY_DECLARATION: "Declared dependency",
      TRANSPORT: "Transport",
      SOURCE_LIFECYCLE: "Registry lifecycle",
      PROVENANCE_OR_PRESENTATION: "Provenance or presentation",
      PUBLISHER_VERSION: "Publisher version",
      UNCLASSIFIED: "Unclassified change",
    },
    reasons: {
      TOOL_COVERAGE_UNKNOWN: "Tool inventory unknown",
      REGISTRY_SOURCE_UNKNOWN: "Current Registry availability unknown",
      ADVISORY_SOURCE_UNKNOWN: "Current advisory source availability unknown",
      DEPENDENCY_EVIDENCE_INCOMPLETE: "Dependency evidence incomplete",
      INCOMPLETE_CHANGE_EVIDENCE: "Historical comparison incomplete",
    },
  };

  const sha256 = /^[a-f0-9]{64}$/;
  const registryPin = { bytes: 6041, sha256: "b46f42e6b949b256297499dc9351a81cf709bd1c0fdfd824396505d7e33f4c42" };
  const evidencePin = { bytes: 222581, sha256: "ee73c562c9186026dcc56470ca4fa8b670344e2d678f791cbe0cd36fb1fd6a54" };
  const evidenceKey = (name, version, digest) => JSON.stringify([name, version, digest]);

  const query = document.getElementById("gti-query");
  const status = document.getElementById("gti-status");
  const results = document.getElementById("gti-results");
  const capture = document.getElementById("gti-capture");
  const sourceDetails = document.getElementById("gti-provenance-details");
  const sourceFacts = document.getElementById("gti-provenance-facts");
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

  function renderEvaluation(details, evidence) {
    const reasons = evidence.confidence_reasons.map(reason => evidenceText.reasons[reason]).filter(Boolean);
    const quality = evidence.confidence === "VERIFIED_IN_SCOPE" ? evidenceText.verified : evidenceText.limited;
    const historyState = evidenceText.states[evidence.temporal] || evidenceText.states.UNKNOWN;
    const dependencyState = evidenceText.states[evidence.dependencies] || evidenceText.states.UNKNOWN;
    const expired = evidence.dependency_checked_at && Date.now() - Date.parse(evidence.dependency_checked_at) > 86400000;
    const changes = evidence.change_categories.map(item => evidenceText.states[item]).filter(Boolean);
    details.append(
      fact(evidenceText.evaluated, timestamp(evidence.evaluated_at)),
      fact(evidenceText.quality, [quality, ...reasons].join(" · ")),
      fact(evidenceText.temporal, historyState),
      fact(evidenceText.dependencies, expired ? [dependencyState, evidenceText.stale].join(" · ") : dependencyState),
    );
    if (evidence.dependency_checked_at) details.append(fact(evidenceText.checked, timestamp(evidence.dependency_checked_at)));
    if (changes.length) details.append(fact(evidenceText.changes, changes.join(" · ")));
    if (evidence.advisory_identifiers.length) {
      details.append(fact(evidenceText.identifiers, evidence.advisory_identifiers.join(" · ")));
    }
    details.append(fact(evidenceText.receipt, evidence.receipt_sha256));
  }

  function renderVersion(version, assessment) {
    const row = element("li");
    row.className = "gti-version";
    const details = element("dl");
    details.className = "gti-facts";
    details.append(
      fact(text.published, timestamp(version.source_published_at)),
      fact(text.updated, timestamp(version.source_updated_at)),
      fact(text.firstSeen, timestamp(version.first_observed_at)),
    );
    if (version.last_observed_at) {
      details.append(fact(text.lastSeen, timestamp(version.last_observed_at)));
    }
    if (Number.isInteger(version.sightings)) {
      details.append(fact(text.sightings, String(version.sightings)));
    }
    details.append(
      fact(text.signature, element("code", version.declaration_sha256)),
      fact(text.page, String(version.page)),
    );
    if (assessment) renderEvaluation(details, assessment);
    row.append(element("h3", `${version.version} · ${version.source_latest ? text.latest : text.previous}`), details);
    return row;
  }

  function renderServer(server, evidence) {
    const item = element("li");
    const card = element("details");
    card.className = "gti-record";
    const summary = element("summary");
    const badge = element("span", text.unassessed);
    badge.className = "gti-state";
    const historyCount = element("span", text.history(server.versions.length));
    historyCount.className = "gti-history-count";
    summary.append(element("strong", server.name), " ", badge, " ", historyCount);
    const history = element("ol");
    history.className = "gti-version-list";
    history.append(...server.versions.map(version =>
      renderVersion(version, evidence.get(evidenceKey(server.name, version.version, version.declaration_sha256)))));
    card.append(summary, element("p", text.coverage), history);
    item.append(card);
    return item;
  }

  function setUp(snapshot, evidence) {
    if (snapshot.capture.coverage !== "PARTIAL" || !snapshot.capture.pages.length ||
        !snapshot.servers.length || snapshot.servers.length > SERVERS_PER_PART * MAX_PARTS) {
      throw new Error("Unrecognized Registry snapshot");
    }

    const { source, servers } = snapshot;
    const { pages } = snapshot.capture;
    const provenance = [
      fact(text.schema, source.api_schema),
      fact(text.canonicalization, source.canonicalization),
      fact(text.collector, element("code", source.collector_commit)),
      ...pages.map(page => {
        const observation = element("span");
        observation.append(timestamp(page.observed_at), " · ", element("code", page.raw_sha256));
        return fact(text.pageDigest(page.page_number), observation);
      }),
    ];

    const records = servers.map(server => ({
      node: null,
      server,
      searchable: [server.name, ...server.versions.map(version => version.version)].map(value => value.toLowerCase()),
    }));

    const more = element("button", text.more);
    more.type = "button";
    more.className = "button";
    more.hidden = true;
    more.setAttribute("aria-controls", results.id);
    results.after(more);
    let matches = [];
    let shown = 0;

    function displayMore() {
      const next = matches.slice(shown, shown + SERVERS_PER_PART);
      for (const record of next) {
        record.node ||= renderServer(record.server, evidence);
        results.append(record.node);
      }
      shown += next.length;
      more.hidden = shown >= matches.length;
    }

    function search() {
      const term = query.value.trim().toLowerCase();
      matches = records.filter(record => record.searchable.some(value => value.includes(term)));
      shown = 0;
      results.replaceChildren();
      displayMore();
      status.textContent = matches.length ? text.results(matches.length) : text.empty;
    }
    more.addEventListener("click", displayMore);
    if (snapshot.schema_version === 2) {
      document.querySelector('a[download][href="assets/gti-registry-snapshot.json"]').textContent = text.manifest;
    }

    sourceFacts.replaceChildren(...provenance);
    capture.replaceChildren(
      fact(text.observed, timestamp(pages[0].observed_at)),
      fact(text.lastSeen, timestamp(pages.at(-1).observed_at)),
      fact(text.count, String(servers.length)),
    );
    capture.hidden = false;
    sourceDetails.hidden = false;
    query.addEventListener("input", search);
    query.disabled = false;
    search();
  }

  async function getAsset(path, signal, part) {
    const response = await fetch(`assets/${path}`, { ...ASSET_OPTIONS, signal });
    if (!response.ok || !response.body) throw new Error("Registry snapshot unavailable");
    const reader = response.body.getReader();
    const limit = part ? part.bytes : ASSET_LIMIT;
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

  async function readSnapshot() {
    const signal = AbortSignal.timeout(15000);
    const snapshot = await getAsset("gti-registry-snapshot.json?v=" + registryPin.sha256.slice(0, 12),
                                    signal, registryPin);
    if (snapshot.schema_version === 1) return snapshot;
    const parts = snapshot.shards;
    if (snapshot.schema_version !== 2 || !Array.isArray(parts) || parts.length < 2 || parts.length > MAX_PARTS ||
        !parts.every((part, index) =>
          part.path === `gti-registry-part-${String(index + 1).padStart(2, "0")}.json` &&
          Number.isInteger(part.bytes) && part.bytes > 0 && part.bytes <= ASSET_LIMIT &&
          typeof part.sha256 === "string" && /^[a-f0-9]{64}$/.test(part.sha256) &&
          Number.isInteger(part.server_count) && part.server_count > 0 && part.server_count <= SERVERS_PER_PART
        )) throw new Error("Unrecognized Registry manifest");
    const servers = [];
    // Bound the concurrent static reads through the existing origin.
    for (let index = 0; index < parts.length; index += 2) {
      const group = parts.slice(index, index + 2);
      const bodies = await Promise.all(group.map(part => getAsset(part.path, signal, part)));
      for (const [member, body] of bodies.entries()) {
        if (body.schema_version !== 2 || !Array.isArray(body.servers) ||
            body.servers.length !== group[member].server_count) throw new Error("Unrecognized Registry part");
        servers.push(...body.servers);
      }
    }
    if (servers.length !== snapshot.capture.reviewed_servers ||
        new Set(servers.map(server => server.name)).size !== servers.length ||
        servers.reduce((total, server) => total + server.versions.length, 0) !== snapshot.capture.reviewed_versions) {
      throw new Error("Registry manifest totals differ from its parts");
    }
    return { ...snapshot, servers };
  }

  async function evaluationSnapshot() {
    if (!globalThis.crypto?.subtle) return null;
    const source = await getAsset("gti-evaluation.json?v=" + evidencePin.sha256.slice(0, 12),
                                  AbortSignal.timeout(2500), evidencePin);
    if (source.schema_version !== 1 || source.policy !== "dunavryn-gti-evaluation/1"
        || source.registry_snapshot_sha256 !== registryPin.sha256
        || !Array.isArray(source.records) || source.records.length > 1000) return null;
    return source;
  }

  async function load() {
    const evaluations = evaluationSnapshot().catch(() => null);
    const snapshot = await readSnapshot();
    const document = await evaluations;
    const records = new Map();
    if (document && document.records.length === snapshot.capture.reviewed_versions) {
      for (const row of document.records) {
        if (row.runtime_inventory !== "UNKNOWN" || !sha256.test(row.receipt_sha256) ||
            !sha256.test(row.declaration_sha256) || !Number.isFinite(Date.parse(row.evaluated_at))) continue;
        records.set(evidenceKey(row.name, row.version, row.declaration_sha256), row);
      }
    }
    setUp(snapshot, records);
  }

  status.textContent = status.dataset.loading;
  load().catch(() => { status.textContent = status.dataset.unavailable; });
})();
