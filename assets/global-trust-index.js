(() => {
  "use strict";

  const text = document.documentElement.lang === "fr" ? {
    observed: "Début de l’observation (UTC)",
    count: "Serveurs dans l’échantillon",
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

  function renderVersion(version) {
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
    row.append(element("h3", `${version.version} · ${version.source_latest ? text.latest : text.previous}`), details);
    return row;
  }

  function renderServer(server) {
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
    history.append(...server.versions.map(renderVersion));
    card.append(summary, element("p", text.coverage), history);
    item.append(card);
    return item;
  }

  function setUp(snapshot) {
    if (snapshot.schema_version !== 1 || snapshot.capture.coverage !== "PARTIAL" ||
        !snapshot.capture.pages.length || !snapshot.servers.length) {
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
      node: renderServer(server),
      searchable: [server.name, ...server.versions.map(version => version.version)].map(value => value.toLowerCase()),
    }));

    function search() {
      const term = query.value.trim().toLowerCase();
      const matches = records.filter(record => record.searchable.some(value => value.includes(term)));
      results.replaceChildren(...matches.map(record => record.node));
      status.textContent = matches.length ? text.results(matches.length) : text.empty;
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

  status.textContent = status.dataset.loading;
  fetch("assets/gti-registry-snapshot.json", { credentials: "same-origin", redirect: "error" })
    .then(response => {
      if (!response.ok) throw new Error("Registry snapshot unavailable");
      return response.json();
    })
    .then(setUp)
    .catch(() => { status.textContent = status.dataset.unavailable; });
})();
