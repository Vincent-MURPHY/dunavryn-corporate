(() => {
  "use strict";

  const ASSET_LIMIT = 256 * 1024;
  const SERVERS_PER_PART = 100;
  const FANOUT = 16;
  const CACHE_SIZE = 8;
  const ASSET_OPTIONS = { credentials: "same-origin", redirect: "error" };
  const COLLECTION_FEED = "https://raw.githubusercontent.com/Vincent-MURPHY/dunavryn-corporate/operations/european-freshness-data/assets/gti-collection-status.json";
  const text = document.documentElement.lang === "fr" ? {
    firstCapture: "Première collecte de cet instantané (UTC)",
    observedCount: "Serveurs observés",
    eligibleCount: "Serveurs admissibles",
    count: "Serveurs indexés",
    reviewedCount: "Serveurs entièrement examinés",
    mixedCount: "Serveurs partiellement examinés",
    runtimeCount: "Serveurs évalués à l’exécution",
    heldCount: "Serveurs admissibles retenus",
    more: "Afficher plus de serveurs",
    back: "Serveurs précédents",
    earlier: "Page précédente",
    later: "Page suivante",
    range: (first, last) => `Serveurs ${first} à ${last}`,
    evidenceUnavailable: "Éléments indisponibles.",
    retry: "Réessayer",
    completed: "Pagination du registre MCP officiel terminée. DUNAVRYN a observé les métadonnées publiées. L’inventaire des outils et leur comportement à l’exécution restent non évalués.",
    manifest: "Télécharger le manifeste JSON",
    results: count => count === 1 ? "1 serveur trouvé" : `${count} serveurs trouvés`,
    empty: "Aucun serveur correspondant dans cet échantillon. Essayez un autre terme ou ouvrez le scanner MCP gratuit.",
    indexed: "Indexé — non encore évalué",
    reviewed: "Examiné — preuves vérifiées",
    mixed: "Indexé — examen partiel",
    coverage: "Métadonnées du registre observées. Sécurité à l’exécution inconnue.",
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
    firstCapture: "First capture in this snapshot (UTC)",
    observedCount: "Observed servers",
    eligibleCount: "Eligible servers",
    count: "Indexed servers",
    reviewedCount: "Fully reviewed servers",
    mixedCount: "Partially reviewed servers",
    runtimeCount: "Runtime-assessed servers",
    heldCount: "Eligible servers held",
    more: "Show more servers",
    back: "Previous servers",
    earlier: "Previous page",
    later: "Next page",
    range: (first, last) => `Servers ${first} to ${last}`,
    evidenceUnavailable: "Evidence unavailable.",
    retry: "Retry",
    completed: "Official MCP Registry pagination completed. DUNAVRYN observed published metadata. Tool inventories and runtime behaviour remain unassessed.",
    manifest: "Download the JSON manifest",
    results: count => count === 1 ? "1 server found" : `${count} servers found`,
    empty: "No matching servers in this sample. Try another term or open the free MCP scanner.",
    indexed: "Indexed — not yet evaluated",
    reviewed: "Reviewed — evidence verified",
    mixed: "Indexed — partially reviewed",
    coverage: "Registry metadata observed. Runtime security unknown.",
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
  const registryPin = { bytes: 1652, sha256: "fab3aa5751d4c1d3e249b01bd2bff0587c59db327de866649d493cab9e85de69" };
  const registryPath = "gti-registry-snapshot-fab3aa5751d4c1d3e249b01bd2bff0587c59db327de866649d493cab9e85de69.json";
  let selectedPin = registryPin;
  let selectedPath = registryPath;
  const filterPattern = /^[a-f0-9]{512}$/;
  const registryEndpoint = "https://registry.modelcontextprotocol.io/v0.1/servers";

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

  function renderVersion(name, version) {
    const assessment = version.evaluation;
    if (typeof version.version !== "string" || !sha256.test(version.declaration_sha256) ||
        !positive(version.page) || !positive(version.first_page, version.page) ||
        typeof version.first_observed_at !== "string" || typeof version.last_observed_at !== "string" ||
        typeof version.source_latest !== "boolean" ||
        (assessment && (assessment.name !== name || assessment.version !== version.version ||
          assessment.declaration_sha256 !== version.declaration_sha256 ||
          !sha256.test(assessment.receipt_sha256) || assessment.runtime_inventory !== "UNKNOWN"))) {
      throw new Error("Invalid GTI version evidence");
    }
    const row = element("li");
    row.className = "gti-version";
    const details = element("dl");
    details.className = "gti-facts";
    if (assessment) {
      details.append(
        fact(text.published, timestamp(version.source_published_at)),
        fact(text.updated, timestamp(version.source_updated_at)),
      );
    }
    details.append(fact(text.firstSeen, timestamp(version.first_observed_at)));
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
    const badge = element("p", assessment ? text.reviewed : text.indexed);
    badge.className = "gti-version-state";
    row.append(element("h3", `${version.version} · ${version.source_latest ? text.latest : text.previous}`), badge, details);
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

  function searchFilter(term) {
    if (!/^[\x00-\x7f]{3,}$/.test(term)) return [];
    const bits = new Set();
    for (let index = 0; index + 2 < term.length; index += 1) {
      const a = term.charCodeAt(index);
      const b = term.charCodeAt(index + 1);
      const c = term.charCodeAt(index + 2);
      for (const multiplier of [31, 131]) {
        bits.add(((a * multiplier + b) * multiplier + c) % 2048);
      }
    }
    return [...bits];
  }

  function maybeMatches(ref, filter) {
    return filter.every(bit => Number.parseInt(ref.search[511 - Math.floor(bit / 4)], 16) & (1 << (bit % 4)));
  }

  function partitionReader() {
    const cache = new Map();

    function checkNode(node, ref, kind) {
      if (node.schema_version !== 3 || node.kind !== kind || ("entries" in node) === ("children" in node)) {
        throw new Error("Unrecognized GTI partition");
      }
      if ("entries" in node) {
        if (!Array.isArray(node.entries) || !positive(node.entries.length, SERVERS_PER_PART) ||
            node.entries.length !== ref.count) throw new Error("Unexpected GTI partition size");
        return;
      }
      if (!Array.isArray(node.children) || node.children.length < 2 || node.children.length > FANOUT ||
          !node.children.every(child => validRef(child, kind) && child.count < ref.count) ||
          node.children.reduce((total, child) => total + child.count, 0) !== ref.count) {
        throw new Error("Invalid GTI child references");
      }
    }

    async function read(ref, kind, signal) {
      signal.throwIfAborted();
      const cached = cache.get(ref.sha256);
      if (cached) {
        if (cached.bytes !== ref.bytes) throw new Error("Unexpected cached GTI partition size");
        checkNode(cached.node, ref, kind);
        cache.delete(ref.sha256);
        cache.set(ref.sha256, cached);
        return cached.node;
      }
      const node = await getAsset(`gti-partitions-${selectedPin.sha256}/${ref.sha256}.json`,
        AbortSignal.any([signal, AbortSignal.timeout(10000)]), ref);
      signal.throwIfAborted();
      checkNode(node, ref, kind);
      cache.set(ref.sha256, { node, bytes: ref.bytes });
      if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
      return node;
    }

    return async function* walk(ref, kind, start, filter, signal, base = 0) {
      signal.throwIfAborted();
      if (start >= base + ref.count || !maybeMatches(ref, filter)) return;
      const node = await read(ref, kind, signal);
      if (node.entries) {
        for (let index = Math.max(0, start - base); index < node.entries.length; index += 1) {
          signal.throwIfAborted();
          yield [node.entries[index], base + index];
        }
        return;
      }
      for (const child of node.children) {
        yield* walk(child, kind, start, filter, signal, base);
        base += child.count;
      }
    };
  }

  function button(label, target) {
    const control = element("button", label);
    control.type = "button";
    control.className = "button";
    control.setAttribute("aria-controls", target.id);
    return control;
  }

  function navigation(previous, next, target) {
    const bar = element("div");
    bar.className = "gti-pagination";
    const back = button(previous, target);
    const more = button(next, target);
    bar.append(back, more);
    bar.hidden = true;
    return { bar, back, more };
  }

  function evidencePager(host, render, ref, pageSize, kind, walk, signal) {
    const { bar, back, more } = navigation(text.earlier, text.later, host);
    const error = element("p");
    error.setAttribute("role", "status");
    error.hidden = true;
    const retry = button(text.retry, host);
    retry.hidden = true;
    host.after(error, retry, bar);
    let offset = 0;

    async function go(start) {
      back.disabled = true;
      more.disabled = true;
      retry.disabled = true;
      host.setAttribute("aria-busy", "true");
      try {
        const rows = [];
        const limit = Math.min(pageSize, ref.count - start);
        for await (const [row, index] of walk(ref, kind, start, [], signal)) {
          rows.push(render(row, index));
          if (rows.length === limit) break;
        }
        if (rows.length !== limit) throw new Error("GTI evidence page is incomplete");
        host.replaceChildren(...rows);
        offset = start;
        error.hidden = true;
        retry.hidden = true;
        bar.hidden = ref.count <= pageSize;
      } catch {
        if (signal.aborted) return;
        error.textContent = text.evidenceUnavailable;
        error.hidden = false;
        retry.hidden = false;
        retry.onclick = () => go(start);
      } finally {
        if (!signal.aborted) {
          host.removeAttribute("aria-busy");
          back.disabled = offset === 0;
          more.disabled = offset + pageSize >= ref.count;
          retry.disabled = false;
        }
      }
    }
    back.addEventListener("click", () => go(offset - pageSize));
    more.addEventListener("click", () => go(offset + pageSize));
    go(0);
  }

  function renderServer(server, ordinal, walk, signal) {
    const item = element("li");
    const card = element("details");
    card.className = "gti-record";
    const summary = element("summary");
    const badge = element("span", !server.reviewed_version_count ? text.indexed :
      server.reviewed_version_count === server.version_count ? text.reviewed : text.mixed);
    badge.className = "gti-state";
    const historyCount = element("span", text.history(server.version_count));
    historyCount.className = "gti-history-count";
    summary.append(element("strong", server.name), " ", badge, " ", historyCount);
    const history = element("ol");
    history.id = `gti-history-${ordinal}`;
    history.className = "gti-version-list";
    card.append(summary, element("p", text.coverage), history);
    const render = version => renderVersion(server.name, version);
    if (server.versions) {
      history.append(...server.versions.map(render));
    } else {
      const expand = () => {
        if (!card.open) return;
        card.removeEventListener("toggle", expand);
        evidencePager(history, render, server.history, 12, "history", walk, signal);
      };
      card.addEventListener("toggle", expand);
    }
    item.append(card);
    return item;
  }

  function showProvenance(snapshot, walk) {
    const facts = element("dl");
    facts.id = "gti-source-pages";
    facts.className = "gti-facts";
    sourceFacts.replaceChildren(
      fact(text.schema, snapshot.source.api_schema),
      fact(text.canonicalization, snapshot.source.canonicalization),
      fact(text.collector, element("code", snapshot.source.collector_commit)),
    );
    sourceFacts.after(facts);
    const pageFact = (page, index) => {
      if (page.page_number !== index + 1 || !sha256.test(page.raw_sha256)) throw new Error("Invalid GTI page");
      const observation = element("span");
      observation.append(timestamp(page.observed_at), " · ", element("code", page.raw_sha256));
      return fact(text.pageDigest(page.page_number), observation);
    };
    const expand = () => {
      if (!sourceDetails.open) return;
      sourceDetails.removeEventListener("toggle", expand);
      evidencePager(facts, pageFact, snapshot.provenance, 25, "provenance", walk, new AbortController().signal);
    };
    sourceDetails.addEventListener("toggle", expand);
    if (sourceDetails.open) expand();
    sourceDetails.hidden = false;
  }

  function validateServer(server) {
    if (typeof server.name !== "string" || !positive(server.version_count) ||
        !Number.isSafeInteger(server.reviewed_version_count) || server.reviewed_version_count < 0 ||
        server.reviewed_version_count > server.version_count ||
        server.coverage?.tool_inventory !== "UNOBSERVED" || server.coverage?.assessment !== "NOT_ASSESSED" ||
        (server.versions
          ? server.history || !Array.isArray(server.versions) || server.versions.length !== server.version_count ||
            server.versions.length > 12 ||
            server.versions.filter(version => version.evaluation).length !== server.reviewed_version_count
          : !validRef(server.history, "history") || server.history.count !== server.version_count)) {
      throw new Error("Invalid GTI catalog entry");
    }
  }

  async function serverMatches(server, term, filter, walk, signal) {
    if (server.name.toLowerCase().includes(term)) return true;
    if (server.versions) return server.versions.some(version => version.version.toLowerCase().includes(term));
    for await (const [version] of walk(server.history, "history", 0, filter, signal)) {
      if (version.version.toLowerCase().includes(term)) return true;
    }
    return false;
  }

  function setUp(snapshot) {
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

    const walk = partitionReader();
    const { bar, back, more } = navigation(text.back, text.more, results);
    const retry = button(text.retry, results);
    retry.hidden = true;
    results.after(bar, retry);
    let locations = [0];
    let page = 0;
    let next = 0;
    let operation;

    async function search(target, pageNavigation = false) {
      operation?.abort();
      operation = new AbortController();
      const { signal } = operation;
      const term = query.value.trim().toLowerCase();
      const filter = searchFilter(term);
      const rows = [];
      const start = locations[target];
      let following = catalog.count;
      back.disabled = true;
      more.disabled = true;
      retry.hidden = true;
      results.setAttribute("aria-busy", "true");
      status.textContent = status.dataset.loading;
      try {
        for await (const [server, index] of walk(catalog, "catalog", start, filter, signal)) {
          validateServer(server);
          if (term && !await serverMatches(server, term, filter, walk, signal)) continue;
          if (rows.length === SERVERS_PER_PART) {
            following = index;
            break;
          }
          rows.push(renderServer(server, index, walk, signal));
          if (!term && rows.length === SERVERS_PER_PART) {
            following = index + 1;
            break;
          }
        }
        signal.throwIfAborted();
        page = target;
        next = following;
        const hasMore = next < catalog.count;
        results.replaceChildren(...rows);
        back.disabled = page === 0;
        more.disabled = !hasMore;
        bar.hidden = back.disabled && more.disabled;
        if (pageNavigation) {
          results.tabIndex = -1;
          results.focus();
        }
        const prior = page * SERVERS_PER_PART;
        status.textContent = !rows.length ? text.empty : !term ? text.results(catalog.count) :
          hasMore ? text.range(prior + 1, prior + rows.length) : text.results(prior + rows.length);
      } catch {
        if (signal.aborted) return;
        results.replaceChildren();
        bar.hidden = true;
        status.textContent = status.dataset.unavailable;
        retry.hidden = false;
        retry.onclick = () => search(target);
      } finally {
        if (!signal.aborted) results.removeAttribute("aria-busy");
      }
    }

    back.addEventListener("click", () => search(page - 1, true));
    more.addEventListener("click", () => {
      locations[page + 1] = next;
      search(page + 1, true);
    });
    let debounce;
    query.addEventListener("input", () => {
      operation?.abort();
      locations = [0];
      clearTimeout(debounce);
      results.replaceChildren();
      results.setAttribute("aria-busy", "true");
      status.textContent = status.dataset.loading;
      bar.hidden = true;
      retry.hidden = true;
      debounce = setTimeout(() => search(0), 120);
    });
    const download = document.querySelector('a[download][href*="gti-registry-snapshot-"]');
    download.href = `assets/${selectedPath}`;
    download.textContent = text.manifest;
    if (scope.coverage === "COMPLETE") document.querySelector(".gti-scope").textContent = text.completed;
    capture.replaceChildren(
      fact(text.firstCapture, timestamp(scope.first_observed_at)),
      fact(text.lastSeen, timestamp(scope.last_observed_at)),
      fact(text.observedCount, String(scope.observed_servers)),
      fact(text.eligibleCount, String(scope.eligible_servers)),
      fact(text.count, String(scope.indexed_servers)),
      fact(text.reviewedCount, String(scope.reviewed_servers)),
      fact(text.mixedCount, String(scope.mixed_servers)),
      fact(text.runtimeCount, String(scope.assessed_servers)),
      fact(text.heldCount, String(scope.held_servers)),
    );
    capture.hidden = false;
    showProvenance(snapshot, walk);
    query.disabled = false;
    search(0);
  }

  const timeFields = ["last_successful_collection_at", "last_successful_assessment_at", "last_verified_publication_at"];
  const freshness = document.getElementById("gti-freshness");
  const french = document.documentElement.lang === "fr";
  const interval = 4 * 60 * 60 * 1000;
  const freshnessText = french ? {
    collection: "Dernière collecte validée du registre MCP",
    published: "Dernière observation publiée",
    assessment: "Dernière évaluation des changements",
    publication: "Dernière publication vérifiée",
    unknown: "Non vérifiée",
    stale: " (plus de 4 h)",
    partial: " (couverture partielle)",
  } : {
    collection: "Latest validated MCP Registry collection",
    published: "Last published observation",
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
    setUp(snapshot);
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

  status.textContent = status.dataset.loading;
  initialise().catch(() => { status.textContent = status.dataset.unavailable; });
})();
