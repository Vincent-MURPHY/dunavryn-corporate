const { test, expect } = require("@playwright/test");
const fixture = require("./fixtures/european-observatory-ireland-uk.json");
const publicSnapshot = require("../assets/european-observatory-data.json");

const base = process.env.BASE_URL || "http://127.0.0.1:8000";

async function mockObservatory(page) {
  await page.route("**/v1/observatory/european-intelligence", async (route) => {
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(fixture) });
  });
}

for (const language of ["en", "fr"]) {
  test(`Ireland and UK map and directory selection (${language})`, async ({ page }) => {
    await mockObservatory(page);
    await page.goto(`${base}/european-intelligence${language === "fr" ? "-fr" : ""}.html`);
    await expect(page.locator("#observatory-status")).toContainText(
      language === "fr" ? "Dernière collecte réussie" : "Last successful collection",
    );
    await expect(page.locator("#observatory-status > time")).toHaveAttribute(
      "datetime", "2026-12-15T07:00:00.000Z",
    );

    const names = language === "fr"
      ? ["NCSC Ireland / CSIRT-IE", "NCSC UK"]
      : ["NCSC Ireland / CSIRT-IE", "NCSC UK"];
    for (const name of names) {
      await expect(page.locator("#publisher-directory")).toContainText(name);
    }
    await expect(page.locator("#publisher-directory .eu-publisher")).toHaveCount(2);
    await expect(page.locator('#map-nodes g[data-source="ncsc_ie"]')).toHaveAttribute("aria-label", names[0]);
    await expect(page.locator('#map-nodes g[data-source="ncsc_uk"]')).toHaveAttribute("aria-label", names[1]);

    await page.locator('#publisher-directory button[data-source="ncsc_ie"]').click();
    await expect(page.locator("#source-details > h3")).toHaveText(names[0]);
    await page.locator('#map-nodes g[data-source="ncsc_uk"]').press("Enter");
    await expect(page.locator("#source-details > h3")).toHaveText(names[1]);

    for (const id of ["ncsc_ie", "ncsc_uk"]) {
      const box = await page.locator(`#map-nodes g[data-source="${id}"]`).boundingBox();
      expect(box, id).not.toBeNull();
      await expect(page.locator(`#map-nodes g[data-source="${id}"]`)).toHaveAttribute("tabindex", "0");
      await expect(page.locator(`#map-nodes g[data-source="${id}"]`)).toHaveAttribute("role", "button");
    }
    const irelandLabel = await page.locator('#map-nodes g[data-source="ncsc_ie"] text').boundingBox();
    const ukLabel = await page.locator('#map-nodes g[data-source="ncsc_uk"] text').boundingBox();
    expect(irelandLabel?.width).toBeGreaterThan(0);
    expect(ukLabel?.width).toBeGreaterThan(0);
    expect(irelandLabel.x + irelandLabel.width).toBeLessThan(ukLabel.x);
  });
}

test("unqualified Ireland and UK candidates remain withheld", async ({ page }) => {
  const pending = structuredClone(fixture);
  pending.publishers = pending.publishers.map((publisher) => ({
    ...publisher,
    verified_acquisition_status: "pending_qualification",
    interfaces: publisher.interfaces.map((feed) => ({ ...feed, evidence: [] })),
  }));
  await page.route("**/v1/observatory/european-intelligence", async (route) => {
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(pending) });
  });
  await page.goto(`${base}/european-intelligence.html`);
  await expect(page.locator("#publisher-directory .eu-publisher")).toHaveCount(0);
  await expect(page.locator("#map-nodes g[data-source]")).toHaveCount(0);
  await expect(page.locator('[data-stat="publishers"]')).toHaveText("0");
});

test("Pages static snapshot preserves Ireland link while withholding its advisory records", async ({ page }) => {
  await page.route("**/v1/observatory/european-intelligence", async (route) => {
    await route.fulfill({ status: 404, body: "not available on static Pages" });
  });
  await page.goto(`${base}/european-intelligence.html`);
  await expect(page.locator("#observatory-status")).toContainText("Last successful collection");
  const collectionTimes = publicSnapshot.publishers.flatMap(({ interfaces }) =>
    interfaces.filter(({ last_success_at }) => last_success_at).map(({ last_success_at }) => Date.parse(last_success_at)),
  );
  const latestSuccess = new Date(Math.max(...collectionTimes)).toISOString();
  await expect(page.locator("#observatory-status > time")).toHaveAttribute("datetime", latestSuccess);
  await expect(page.locator("#publisher-directory .eu-publisher")).toHaveCount(9);
  const ireland = page.locator('#publisher-directory button[data-source="ncsc_ie"]');
  await expect(ireland).toContainText("Official publisher link only");
  await ireland.click();
  await expect(page.locator("#source-details")).toContainText("Advisory content is withheld");
  await expect(page.locator("#source-details > .eu-refs a[href=\"https://www.ncsc.gov.ie/news/\"]")).toBeVisible();
  await expect(page.locator("#source-details")).not.toContainText("2612110249");
  await expect(page.locator('[data-stat="national_advisory_records"]')).toHaveText("2");
});

for (const language of ["en", "fr"]) {
  test(`homepage primary scanner and European Intelligence evidence link (${language})`, async ({ page }) => {
    const suffix = language === "fr" ? "-fr" : "";
    const target = `/european-intelligence${suffix}.html`;
    await page.goto(`${base}/index${suffix}.html`);
    const cta = page.locator(`main a[href="european-intelligence${suffix}.html"]`);
    await expect(cta).toHaveText(language === "fr"
      ? "Renseignement européen"
      : "European Intelligence");
    await expect(cta).toHaveAttribute("href", target.slice(1));
    const heroActions=page.locator(".hero .actions > a");
    await expect(heroActions).toHaveCount(2);
    await expect(heroActions.nth(0)).toHaveAttribute("href", `free-scanner${suffix}.html`);
    await expect(heroActions.nth(1)).toHaveAttribute("href", `docs/commercial-apis${suffix}.html`);
    await cta.click();
    await expect(page).toHaveURL(`${base}${target}`);
    await page.locator("header .brand").click();
    await expect(page).toHaveURL(`${base}/index${suffix}.html`);
  });
}

for (const language of ["en", "fr"]) {
  test("production freshness is independent per source (" + language + ")", async ({page}) => {
    const success = "2026-12-21T20:06:00Z";
    const snapshot = {
      schema: "dunavryn.european-production-freshness.v1",
      verified_at: "2026-12-21T20:07:00Z",
      freshness_ttl_seconds: 3600,
      sources: {},
    };
    for (const id of ["anssi_avis", "anssi_alertes", "cert_eu", "euvd", "circl"]) {
      snapshot.sources[id] = {
        status: id === "cert_eu" ? "stale" : "verified",
        last_success_at: success, snapshot_sha256: "a".repeat(64), window_records: 8,
      };
    }
    await page.route("https://raw.githubusercontent.com/**/european-production-freshness.json", route =>
      route.fulfill({ json: snapshot, headers: { "Access-Control-Allow-Origin": "*" } }));
    await page.clock.setFixedTime(new Date("2026-12-21T20:10:00Z"));
    await page.goto(base + (language === "en" ? "/european-intelligence.html" : "/european-intelligence-fr.html"));
    const rows = page.locator("#production-source-freshness li");
    const fresh = language === "en" ? "Fresh" : "Actualisé";
    const stale = language === "en" ? "Retained stale snapshot" : "Instantané périmé conservé";
    await expect(rows).toHaveCount(5);
    await expect(rows.filter({hasText: "CERT-EU"})).toContainText(stale);
    await expect(rows.filter({hasText: "CIRCL"})).toContainText(fresh);
    await expect(rows.filter({hasText: "CERT-EU"}).locator("time")).toHaveAttribute("datetime", success);
    await page.clock.setFixedTime(new Date("2026-12-21T21:07:00Z"));
    await page.reload();
    await expect(rows.filter({hasText: "CIRCL"})).toContainText(stale);
    await expect(rows.filter({hasText: "CIRCL"}).locator("time")).toHaveAttribute("datetime", success);
  });
}

for (const language of ["en", "fr"]) {
  test("publisher cards show current production evidence separately from archive (" + language + ")", async ({page}) => {
    const current = require("../assets/european-production-freshness.json");
    await page.route("https://raw.githubusercontent.com/**/european-production-freshness.json", route =>
      route.fulfill({ json: current, headers: { "Access-Control-Allow-Origin": "*" } }));
    await page.route("**/v1/observatory/european-intelligence", route => route.fulfill({status: 404}));
    await page.clock.setFixedTime(new Date(Date.parse(current.verified_at) + 60000));
    await page.goto(base + (language === "en" ? "/european-intelligence.html" : "/european-intelligence-fr.html"));
    const panel = page.locator("#source-details");
    for (const [publisher, feeds] of Object.entries({
      cert_fr: ["anssi_avis", "anssi_alertes"], cert_eu: ["cert_eu"], euvd: ["euvd"], circl: ["circl"],
    })) {
      await page.locator('#publisher-directory button[data-source="' + publisher + '"]').click();
      for (const id of feeds) await expect(panel).toContainText(current.sources[id].snapshot_sha256);
      await expect(panel).not.toContainText("null");
      await expect(panel.locator("details > summary").filter({hasText: language === "fr" ? "Consulter l’instantané historique" : "View historical snapshot"})).toHaveCount(feeds.length);
    }
  });
}
