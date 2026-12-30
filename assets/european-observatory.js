"use strict";

(() => {
  const language = document.documentElement.lang === "fr" ? "fr" : "en";
  const c = europeanObservatoryCopy[language];
  const names = observatoryPublisherNames;
  const collectionIntervalHours = 4;
  const collectionIntervalMs = collectionIntervalHours * 60 * 60 * 1000;
  const $ = (id) => document.getElementById(id);
  const namespace = "http://www.w3.org/2000/svg";
  const dates = new Intl.DateTimeFormat(language === "fr" ? "fr-FR" : "en-GB",
    {dateStyle:"medium", timeStyle:"short", timeZone:"UTC"});
  const numbers = new Intl.NumberFormat(language);
  const allowedHosts = new Set([
    "advisories.ncsc.nl", "cert.cyber.gouv.fr", "www.cert.cyber.gouv.fr", "cert.europa.eu",
    "euvd.enisa.europa.eu", "euvdservices.enisa.europa.eu", "vulnerability.circl.lu",
    "www.vulnerability-lookup.org", "wid.cert-bund.de", "www.bsi.bund.de", "www.ncsc.nl",
    "www.cert.at", "www.enisa.europa.eu", "www.data.gouv.fr", "www.ncsc.gov.ie",
    "www.ncsc.gov.uk",
    "messervices.cyber.gouv.fr", "www.cve.org",
  ]);
  const publicStaticHosts = new Set(["dunavryn.com", "www.dunavryn.com"]);
  let data;
  let locations = {};
  let selection;
  let loading = false;
  let productionStatus = {};
  const productionLabels = language === "fr" ? {
    current: "Collecte de production", fresh: "Actualisé", stale: "Fraîcheur dépassée", unavailable: "État de production non vérifié",
    archive: "Consulter l’instantané historique", window: "Enregistrements dans la fenêtre", metadata: "Métadonnées de production — preuves JSON",
    summary: "Dernière collecte de l’archive", retained: "Enregistrements conservés en production",
  } : {
    current: "Production collection", fresh: "Fresh", stale: "Freshness window exceeded", unavailable: "Production status unverified",
    archive: "View historical snapshot", window: "Records in source window", metadata: "Production metadata — JSON evidence",
    summary: "Last archive collection", retained: "Records retained in production",
  };

  function el(tag, value, className) {
    const node = document.createElement(tag);
    if (value !== undefined && value !== null) node.textContent = String(value);
    if (className) node.className = className;
    return node;
  }
  function svg(tag, attributes = {}) {
    const node = document.createElementNS(namespace, tag);
    for (const [name,value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }
  function official(url, label) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" || !allowedHosts.has(parsed.hostname)
          || parsed.username || parsed.password || parsed.port) return el("span", label);
      const link = el("a", label);
      link.href = parsed.href;
      link.rel = "noopener noreferrer";
      return link;
    } catch { return el("span", label); }
  }
  function linkLabel(url) {
    try { return new URL(url).hostname; } catch { return c.references; }
  }
  function localizedDate(value) {
    if (!value) return c.unknownDate;
    const time = new Date(value);
    return Number.isNaN(time.valueOf()) ? c.unknownDate : dates.format(time) + " UTC";
  }
  function statusLabel(value) {
    if (value === "unavailable") return c.unavailableSource;
    return c[value] || c.unknown;
  }
  function successfulCollection(feed, now) {
    const time = Date.parse(feed.last_success_at);
    return Number.isFinite(time) && time <= now ? time : null;
  }
  function collectionTiming(feed, now) {
    const lastSuccess = successfulCollection(feed, now);
    if (lastSuccess === null) return "unknown";
    return now - lastSuccess >= collectionIntervalMs ? "collectionDelayed" : "collectionWithinInterval";
  }
  function collectionFailed(feed, now) {
    const attempt = Date.parse(feed.last_attempt_at);
    return Number.isFinite(attempt) && attempt <= now && (
      feed.status === "stale" || feed.status === "unavailable"
    );
  }
  function showCollectionSummary(status, publishers, now) {
    const feeds = publishers.flatMap(publisher => publisher.interfaces || []);
    const successes = feeds.map(feed => successfulCollection(feed, now)).filter(time => time !== null);
    status.textContent = c.lastCollection + " (archive) · ";
    if (successes.length === 0) {
      status.append(c.unknownDate);
      return;
    }
    const latest = new Date(Math.max(...successes)).toISOString();
    const stamp = el("time", localizedDate(latest));
    stamp.dateTime = latest;
    status.append(stamp);

    // The release operator sets the interval only after qualifying the active schedule.
    const scheduleAttested = status.dataset.refreshIntervalHours === String(collectionIntervalHours);
    if (scheduleAttested && feeds.some(feed => {
      const next = Date.parse(feed.next_scheduled_at);
      return successfulCollection(feed, now) !== null && next > now && next - now <= collectionIntervalMs;
    })) status.append(el("span", " · " + c.refreshInterval));
  }
  function detailsList(entries, className = "") {
    const node = el("dl", null, className);
    for (const [label,value] of entries) {
      const output = el("dd");
      if (value instanceof Node) output.append(value);
      else output.textContent = typeof value === "number" ? numbers.format(value) : value ?? "—";
      node.append(el("dt", label), output);
    }
    return node;
  }
  function receiptEntries(original) {
    const block = el("details");
    block.append(el("summary", c.receipts));
    for (const receipt of original || []) {
      if (!receipt || !receipt.source) continue;
      const item = el("p");
      item.append(official(receipt.source, receipt.source), el("span", " · " + localizedDate(receipt.retrieved_at)));
      if (receipt.sha256) item.append(el("code", "SHA-256 " + receipt.sha256));
      block.append(item);
    }
    return block;
  }
  function advisoryRecords(feed) {
    if (!feed.records?.length) return null;
    const block=el("details");
    block.append(el("summary",c.advisoryRecords + " · " + numbers.format(feed.records.length)));
    for (const record of feed.records) {
      const identifiers=record.identifiers?.cve || [];
      const label=identifiers.join(", ") || record.publisher_id || c.unknown;
      const item=el("p");
      item.append(official(record.url,label),el("span"," · " + localizedDate(record.published_at)));
      block.append(item);
    }
    return block;
  }
  function isQualifiedPublisher(publisher) {
    if (publisher.publication_scope === "publisher_link_only") return true;
    if (!["ncsc_ie", "ncsc_uk"].includes(publisher.id)) return true;
    if (!["acquired", "not_modified", "acquired_current_only"].includes(
      publisher.verified_acquisition_status)) return false;
    return (publisher.interfaces || []).some(feed =>
      (feed.evidence || []).length > 0 || Boolean(feed.conditional_evidence));
  }
  function qualifiedPublishers(publishers) {
    return publishers.filter(isQualifiedPublisher);
  }
  function publicSnapshot(payload) {
    if (!publicStaticHosts.has(location.hostname)) return payload;
    const snapshot = JSON.parse(JSON.stringify(payload));
    for (const publisher of snapshot.publishers || []) {
      if (publisher.id !== "ncsc_ie") continue;
      publisher.interfaces = [];
      delete publisher.archive;
      publisher.publication_scope = "publisher_link_only";
      publisher.verified_acquisition_status = "rights_restricted";
    }
    const nationalFeeds = (snapshot.publishers || [])
      .filter(publisher => ["ncsc_ie", "ncsc_uk"].includes(publisher.id))
      .flatMap(publisher => publisher.interfaces || []);
    const nationalRecords = nationalFeeds.flatMap(feed => feed.records || []);
    snapshot.totals = {
      ...snapshot.totals,
      current_window_interfaces: (snapshot.publishers || [])
        .reduce((count, publisher) => count + (publisher.interfaces || []).length, 0),
      national_advisory_records: nationalRecords.length,
      national_advisory_identifier_groups: new Set(
        nationalRecords.flatMap(record => record.identifiers?.cve || [])
      ).size,
    };
    return snapshot;
  }
  function map(publishers) {
    const nodes = $("map-nodes"), lines = $("map-edges");
    nodes.replaceChildren();
    lines.replaceChildren();
    for (const publisher of publishers) {
      const position = locations[publisher.id];
      if (!position || !["x","y","dx","dy"].every(k => Number.isFinite(position[k]))) continue;
      const {x,y,dx,dy} = position, historic = !publisher.interfaces?.length;
      const labelX = x + dx, labelY = y + dy;
      const name = names[publisher.id] || publisher.publisher;
      lines.append(svg("path", {class:historic ? "route historical" : "route",
        d:`M${x},${y}Q${(x+445)/2+30},${(y+360)/2-55} 445,360`}));
      const group = svg("g", {class:historic ? "node historical" : "node",
        tabindex:"0", role:"button", "aria-label":name, "aria-pressed":"false"});
      group.dataset.source = publisher.id;
      const title = svg("title"); title.textContent = name;
      const text = svg("text",{x:labelX,y:labelY,"text-anchor":dx < 0 ? "end" : "start"});
      text.textContent = name;
      group.append(title, svg("line",{class:"leader",x1:x,y1:y,x2:labelX,y2:labelY-4}),
        svg("circle",{class:"halo",cx:x,cy:y,r:"14"}),
        svg("circle",{class:"center",cx:x,cy:y,r:"5.5"}),
        svg("circle",{cx:x,cy:y,r:"13",fill:"transparent"}),text);
      group.addEventListener("click", () => select(publisher.id));
      group.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          select(publisher.id);
        }
      });
      nodes.append(group);
    }
  }
  function directory(publishers, now) {
    const list = $("publisher-directory");
    list.replaceChildren();
    for (const publisher of publishers) {
      const item = el("li");
      const button = el("button", null, "eu-publisher");
      button.type = "button";
      button.dataset.source = publisher.id;
      button.setAttribute("aria-controls","source-details");
      button.setAttribute("aria-pressed","false");
      const body = el("span");
      body.append(el("strong", names[publisher.id] || publisher.publisher));
      const feeds = publisher.interfaces || [];
      const type = publisher.publication_scope === "publisher_link_only"
        ? c.publisherLinkOnly
        : feeds.length ? c.current
        : publisher.id === "cert_at" ? c.warnings : c.archive;
      const small = el("small");
      small.append(el("i", null, feeds.length ? "eu-dot" : "eu-dot historical"), document.createTextNode(type));
      const live = feeds.map(feed => productionStatus[feed.id]).filter(item => item?.row);
      if (live.length) {
        const state = live.some(item => item.status === "unavailable") ? "unavailable"
          : live.some(item => item.status === "stale") ? "stale" : "fresh";
        small.append(" · " + productionLabels[state]);
      } else if (feeds.some(feed => collectionFailed(feed, now))) small.append(" · " + c.collectionFailed);
      else if (feeds.some(feed => collectionTiming(feed, now) === "collectionDelayed")) small.append(" · " + c.collectionDelayed);
      body.append(small);
      const arrow = el("span", "›", "arrow"); arrow.setAttribute("aria-hidden","true");
      button.append(el("span", locations[publisher.id]?.country || "—", "region"),body,arrow);
      button.addEventListener("click", () => select(publisher.id));
      item.append(button); list.append(item);
    }
  }
  function sourceEvidence(publisher) {
    const panel = $("source-details");
    const isFrench = language === "fr";
    const terms = isFrench ? observatoryLegalFr[publisher.id]
      : [publisher.commercial_reuse.confirmed_conditions, publisher.commercial_reuse.attribution, publisher.publisher_authority];
    const title = el("h3", names[publisher.id] || publisher.publisher);
    const links = el("p", null, "eu-refs");
    for (const url of publisher.official_documentation_urls || []) {
      links.append(official(url, linkLabel(url)));
    }
    const group = el("div", null, "eu-source-grid");
    const now = Date.now();
    for (const feed of publisher.interfaces || []) {
      const box = el("article");
      const titles = observatoryInterfaces[feed.id] || [feed.id,feed.id];
      const values = [collectionFailed(feed, now) ? c.collectionFailed : statusLabel(feed.status),c[collectionTiming(feed, now)],
        localizedDate(feed.last_attempt_at),localizedDate(successfulCollection(feed, now)),
        localizedDate(feed.last_publisher_update),
        feed.record_count,feed.new_count,feed.updated_count];
      box.append(el("h4", titles[language === "fr" ? 1 : 0]),
        el("p", feed.kind === "live_store" ? c.live : c.replayed),
        detailsList(c.fields.map((label,i)=>[label,values[i]])));
      if (feed.publisher_freshness === "timestamp_anomaly_future") {
        box.append(el("p", c.timestamp_anomaly_future));
      }
      const records=advisoryRecords(feed);
      if (records) box.append(records);
      if (feed.snapshot_sha256 || feed.content_sha256) box.append(el("p", c.proof),
        el("code", feed.snapshot_sha256 || feed.content_sha256));
      box.append(receiptEntries([...(feed.evidence || []), ...(feed.conditional_evidence ? [feed.conditional_evidence] : [])]));
      const live = productionStatus[feed.id];
      if (live && live.row) {
        const row = live.row;
        const current = el("article");
        current.append(el("h4", titles[language === "fr" ? 1 : 0]),
          el("p", productionLabels.current),
          detailsList([
            [c.fields[0], row.status === "verified" ? c.success : productionLabels.unavailable],
            [c.fields[1], productionLabels[live.status]],
            [c.fields[2], localizedDate(row.last_attempt_at)],
            [c.fields[3], localizedDate(row.last_success_at)],
            [c.fields[4], localizedDate(row.publisher_last_update)],
            [productionLabels.retained, row.retained_records],
            [productionLabels.window, row.window_records],
          ]),
          el("p", c.proof), el("code", row.snapshot_sha256));
        const source = el("p", undefined, "eu-refs");
        source.append(official(row.publisher_url, linkLabel(row.publisher_url)));
        const evidence = el("a", productionLabels.metadata);
        evidence.href = document.querySelector("#production-source-freshness a")?.href || "/assets/european-production-freshness.json";
        source.append(evidence);
        current.append(source);
        const archived = el("details");
        archived.append(el("summary", productionLabels.archive), box);
        current.append(archived);
        group.append(current);
      } else {
        if (live) box.prepend(el("p", productionLabels.unavailable));
        group.append(box);
      }
    }
    if (publisher.archive) {
      const a=publisher.archive, box=el("article");
      box.append(el("h4",publisher.id === "cert_at" ? c.warnings : c.archive),
        detailsList([[c.historical,localizedDate(a.checked_at)],[c.fields[5],a.record_count],
          [c.scope,a.years?.length ? a.years.join(", ") : null]]),
        receiptEntries(a.receipts));
      for (const item of a.records || []) box.append(detailsList([[item.publisher_id,localizedDate(item.published_at)],
        [c.modified,localizedDate(item.modified_at)],[c.references,official(item.receipt.source,item.publisher_id)]]));
      group.append(box);
    }
    const rights = el("div", null, "eu-source-registry");
    rights.append(el("h3",c.terms),el("p",terms?.[0] || c.reuse),
      el("p",terms?.[1] || c.reuse));
    if (!isFrench) rights.append(el("p",publisher.commercial_reuse.unresolved));
    const citations = el("p",null,"eu-refs");
    for (const url of publisher.commercial_reuse.official_references || []) {
      citations.append(official(url,linkLabel(url)));
    }
    rights.append(citations);
    const restriction = publisher.publication_scope === "publisher_link_only"
      ? el("p", c.publisherLinkOnlyDescription, "eu-rights-restriction")
      : null;
    panel.replaceChildren(title,el("p",terms?.[2]),...(restriction ? [restriction] : []),links,group,rights);
  }
  function select(id) {
    const publisher = data?.publishers?.find(item=>item.id===id);
    if (!publisher) return;
    selection = id;
    for (const control of document.querySelectorAll("[data-source]")) {
      const active = control.dataset.source === id;
      control.setAttribute("aria-pressed",String(active));
      control.classList.toggle("selected",active);
    }
    sourceEvidence(publisher);
  }
  function records() {
    const output = $("vulnerability-records"), empty = $("vulnerability-empty");
    output.replaceChildren();
    const query = $("vulnerability-filter").value.trim().toLocaleLowerCase(language);
    const original = data?.historical_records || [];
    const result = original.filter(entry => {
      const text = [entry.cve,entry.cna,"CIRCL","ENISA","EUVD", ...entry.record.affected_products.flatMap(p=>[p.product,p.package_name,p.vendor]),
        ...entry.euvd.map(row => row.id)];
      return text.join(" ").toLocaleLowerCase(language).includes(query);
    });
    empty.hidden = result.length > 0;
    empty.textContent = original.length ? c.noMatch : c.noRecords;
    for (const entry of result) {
      const row = el("li");
      const details=el("details"), summary=el("summary");
      summary.append(el("strong",entry.cve),
        el("span",[...new Set(entry.record.affected_products.map(p=>p.package_name || p.product))].join(" · "),"record-products"));
      const products=el("ul");
      for (const p of entry.record.affected_products) {
        const versions=p.affected_versions.map(v => {
          const start = v.lessThan || v.lessThanOrEqual ? "≥ " + v.version : v.version;
          const until = v.lessThan ? " · < " + v.lessThan : v.lessThanOrEqual ? " · ≤ " + v.lessThanOrEqual : "";
          return start + until;
        }).join(" / ");
        products.append(el("li",(p.package_name || p.product) + " · " + versions));
      }
      const tags=el("p",null,"evidence-tags");
      tags.append(official(entry.record.url,"CIRCL · " + entry.cve));
      for (const ref of entry.euvd) {
        tags.append(official(ref.url,ref.id));
        for (const ghsa of ref.identifiers?.ghsa || []) tags.append(el("span",ghsa));
      }
      details.append(summary,products,el("p",c.origin + " · " + (entry.cna || "—") + " • "
        + c.published + " " + localizedDate(entry.record.published_at) + " • "
        + c.modified + " " + localizedDate(entry.record.modified_at)),
        tags,el("p",c.applicability),el("p",c.echo),receiptEntries([entry.receipt]));
      row.append(details);output.append(row);
    }
  }
  function methodology(profile) {
    const panel=$("methodology-principles");
    panel.replaceChildren();
    const grouped=Map.groupBy ? Map.groupBy(profile.recommendations,row=>row.principle) : null;
    const officialDoc=profile.official_document.url;
    for (let principle=1;principle<=7;principle++) {
      const rows=grouped ? grouped.get(principle) : profile.recommendations.filter(row=>row.principle===principle);
      if (!rows?.length) continue;
      const detail=el("details");
      detail.append(el("summary",c.principles[principle-1] + " · " + c.count(rows.length)));
      for (const row of rows) {
        const index=profile.recommendations.indexOf(row);
        const [objective,contribution,boundary]=language==="fr" ? anssiRecommendationsFr[index]
          : [row.scope,row.observation,row.gap];
        const article=el("article");
        const status=el("span",c.coverage[row.coverage] || row.coverage,"class");status.dataset.coverage=row.coverage;
        const id=el("p",null,"rec-id");
        id.append(official(officialDoc + "#page=" + row.page,row.id),document.createTextNode(" · "),status);
        article.append(id,el("strong",objective));
        if (contribution) article.append(el("p",c.contribution + " · " + contribution));
        article.append(el("p",c.pending + " · " + boundary));
        if (row.evidence.length) {
          const evidence=el("details");
          evidence.append(el("summary",c.implementation));
          for (const citation of row.evidence) {
            evidence.append(el("code",citation.implementation),el("code",citation.test),el("br"));
          }
          article.append(evidence);
        }
        detail.append(article);
      }
      panel.append(detail);
    }
    const guide=el("p",null,"eu-note"); guide.append(official(officialDoc,c.methodologyGuide));panel.append(guide);
  }
  function provenance() {
    const panel=$("provenance"), source=data.provenance;
    const live = Object.values(productionStatus).filter(item => item?.row);
    const latest = live.map(item => Date.parse(item.row.last_success_at)).filter(Number.isFinite);
    const production = el("div", undefined, "eu-source-registry");
    production.append(el("h3", productionLabels.current));
    if (latest.length) production.append(el("p", c.lastCollection + " · " + localizedDate(Math.max(...latest))));
    else production.append(el("p", productionLabels.unavailable));
    const evidence = el("a", productionLabels.metadata);
    evidence.href = document.querySelector("#production-source-freshness a")?.href || "/assets/european-production-freshness.json";
    production.append(evidence);
    panel.replaceChildren(production, el("h3", c.archiveProvenance), el("p",c.notAttested), detailsList([
      [c.snapshotTime,localizedDate(data.historical_checked_at)],[c.digest,el("code",source.package_sha256)],
      [c.historicalRun,el("code",source.history_receipt_sha256)],[c.liveReceipt,el("code",source.runtime_receipt_sha256)],
    ],"eu-inline-data"));
    if (Object.keys(data.shared_identifiers || {}).length) {
      const detail=el("details");
      detail.append(el("summary",c.matches),el("p",c.echo));
      for (const id of Object.keys(data.shared_identifiers)) detail.append(el("code",id));
      panel.append(detail);
    }
  }
  async function load() {
    if (loading) return;
    loading=true;
    const mode=$("evidence-mode"), status=$("observatory-status");
    mode.textContent=c.opening;
    status.textContent=c.opening;
    mode.dataset.state="";
    status.dataset.tone="";
    try {
      const staticData = document.querySelector('meta[name="observatory-static-data"]')?.content;
      const loadData = async () => {
        if (publicStaticHosts.has(location.hostname)) {
          if (!staticData) throw new Error("public snapshot");
          const url = new URL(staticData, location.href);
          const version = url.searchParams.get("v") || "";
          if (url.origin !== location.origin || url.pathname !== "/assets/european-observatory-data.json"
              || url.search !== `?v=${version}` || url.hash || !/^[0-9a-f]{64}$/.test(version)) {
            throw new Error("invalid public snapshot version");
          }
          // Check the current publication before consulting the reusable snapshot body.
          const current = new URL("/assets/european-observatory-version.json", location.href);
          current.searchParams.set("check", crypto.getRandomValues(new Uint32Array(2)).join("-"));
          const marker = await fetch(current, {
            cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
          });
          if (!marker.ok || (await marker.json()).sha256 !== version) {
            throw new Error("public snapshot version out of date");
          }
          const digest = String.fromCharCode(...version.match(/../g).map(byte => parseInt(byte, 16)));
          const fallback = await fetch(url, {
            integrity: `sha256-${btoa(digest)}`, redirect: "error", signal: AbortSignal.timeout(8000),
          });
          if (!fallback.ok) throw new Error("static snapshot");
          return publicSnapshot(await fallback.json());
        }
        const response = await fetch("/v1/observatory/european-intelligence",
          {cache:"no-store",credentials:"same-origin",signal:AbortSignal.timeout(8000)});
        if (response.ok) return response.json();
        if (!staticData) throw new Error("evidence service");
        const fallback = await fetch(staticData,{cache:"no-store",signal:AbortSignal.timeout(8000)});
        if (!fallback.ok) throw new Error("static snapshot");
        return fallback.json();
      };
      const [payload,coordinates]=await Promise.all([
        loadData(),
        fetch("assets/europe-observatory-nodes.json",{signal:AbortSignal.timeout(8000)}),
      ]);
      if (!coordinates.ok) throw new Error("coordinates");
      data=payload;
      locations=await coordinates.json();
      if (data.schema!=="dunavryn.european.observatory.v1" || !Array.isArray(data.publishers)) throw new Error("format");
      mode.textContent=({live_store:c.live,mixed:c.mixed,verified_snapshot:c.snapshot})[data.mode] || c.offline;
      mode.dataset.state=data.mode || "";
      const publishers=qualifiedPublishers(data.publishers);
      const now = Date.now();
      showCollectionSummary(status, publishers, now);
      const metricLabels=language==="fr"
        ? {national_advisory_records:"Avis nationaux",national_advisory_identifier_groups:"Groupes d’identifiants nationaux"}
        : {national_advisory_records:"National advisory records",national_advisory_identifier_groups:"National advisory identifier groups"};
      const metrics=document.querySelector(".eu-metrics");
      if (metrics) for (const [stat,label] of Object.entries(metricLabels)) {
        if (metrics.querySelector(`[data-stat="${stat}"]`)) continue;
        const metric=el("div","", "eu-metric");
        metric.append(el("dt",label),el("dd","—"));
        metric.querySelector("dd").dataset.stat=stat;
        metrics.append(metric);
      }
      for (const metric of document.querySelectorAll("[data-stat]")) {
        const measured=data.totals?.[metric.dataset.stat];
        const value=metric.dataset.stat === "publishers" ? publishers.length : measured;
        metric.textContent=typeof value==="number" ? numbers.format(value) : "—";
      }
      directory(publishers, now);map(publishers);
      if (publishers.length) select(selection && publishers.some(item => item.id === selection)
        ? selection : publishers[0].id);
      records();methodology(data.methodology);provenance();
    } catch {
      data=undefined;
      mode.textContent=c.offline;mode.dataset.state="error";status.dataset.tone="error";
      const retry=el("button",c.retry);retry.type="button";retry.addEventListener("click",load);
      status.replaceChildren(document.createTextNode(c.unavailable),retry);
      for (const metric of document.querySelectorAll("[data-stat]")) metric.textContent="—";
      for (const id of ["publisher-directory","map-nodes","map-edges","source-details","methodology-principles","provenance"]) $(id).replaceChildren();
      records();
    } finally { loading=false; }
  }

  document.addEventListener("dunavryn:production-source-status", event => {
    productionStatus = event.detail || {};
    if (!data) return;
    directory(qualifiedPublishers(data.publishers), Date.now());
    if (selection) select(selection);
    provenance();
  });
  $("vulnerability-filter").addEventListener("input", records);
  $("clear-vulnerability-filter").addEventListener("click", () => {
    $("vulnerability-filter").value=""; records(); $("vulnerability-filter").focus();
  });
  if (publicStaticHosts.has(location.hostname)) {
    // A history restore can reuse the rendered DOM without running the publication check.
    window.addEventListener("pagehide", event => {
      if (event.persisted) $("intelligence").hidden = true;
    });
    window.addEventListener("pageshow", event => {
      if (event.persisted) location.reload();
    });
  }
  load();
})();
