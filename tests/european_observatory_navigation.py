"""Local browser acceptance for the Ireland/UK Observatory frontend contract.

The API response is an explicitly synthetic fixture. It is never bundled into
the site or used as evidence for production intelligence.
"""

import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
BASE_URL = os.environ.get("BASE_URL", "http://127.0.0.1:8000")
FIXTURE = json.loads(
    (ROOT / "tests/fixtures/european-observatory-ireland-uk.json").read_text()
)


def mock_api(page, payload):
    page.route(
        "**/v1/observatory/european-intelligence",
        lambda route: route.fulfill(
            content_type="application/json", body=json.dumps(payload)
        ),
    )


def assert_qualified_publishers(page, language):
    page.wait_for_selector("#publisher-directory .eu-publisher")
    assert page.locator("#publisher-directory .eu-publisher").count() == 2
    for name in ("NCSC Ireland / CSIRT-IE", "NCSC UK"):
        assert page.locator("#publisher-directory").get_by_text(name, exact=True).count() == 1
    for source in ("ncsc_ie", "ncsc_uk"):
        node = page.locator(f'#map-nodes g[data-source="{source}"]')
        assert node.get_attribute("role") == "button"
        assert node.get_attribute("tabindex") == "0"
        assert node.bounding_box() is not None
    ireland_label = page.locator('#map-nodes g[data-source="ncsc_ie"] text').bounding_box()
    uk_label = page.locator('#map-nodes g[data-source="ncsc_uk"] text').bounding_box()
    assert ireland_label and uk_label
    assert ireland_label["width"] > 0 and uk_label["width"] > 0
    assert ireland_label["x"] + ireland_label["width"] < uk_label["x"]
    expected_status = "Dernière collecte réussie" if language == "fr" else "Last successful collection"
    status = page.locator("#observatory-status")
    assert expected_status in status.inner_text()
    assert status.locator("time").get_attribute("datetime") == "2026-12-15T07:00:00.000Z"


def run_browser(browser_type, language):
    with browser_type.launch() as browser:
        page = browser.new_page()
        mock_api(page, FIXTURE)
        suffix = "-fr" if language == "fr" else ""
        page.goto(f"{BASE_URL}/european-intelligence{suffix}.html")
        assert_qualified_publishers(page, language)
        page.locator('#publisher-directory button[data-source="ncsc_ie"]').click()
        assert page.locator("#source-details > h3").inner_text() == "NCSC Ireland / CSIRT-IE"
        page.locator('#map-nodes g[data-source="ncsc_uk"]').press("Enter")
        assert page.locator("#source-details > h3").inner_text() == "NCSC UK"

        page.set_viewport_size({"width": 390, "height": 844})
        page.reload()
        mock_api(page, FIXTURE)
        page.reload()
        assert_qualified_publishers(page, language)
        page.locator("header .mobile-toggle").click()
        assert page.locator("header nav .links").get_attribute("hidden") is None

        pending = json.loads(json.dumps(FIXTURE))
        for publisher in pending["publishers"]:
            publisher["verified_acquisition_status"] = "pending_qualification"
            for feed in publisher["interfaces"]:
                feed["evidence"] = []
        page.unroute("**/v1/observatory/european-intelligence")
        mock_api(page, pending)
        page.reload()
        assert page.locator("#publisher-directory .eu-publisher").count() == 0
        assert page.locator("#map-nodes g[data-source]").count() == 0
        assert page.locator('[data-stat="publishers"]').inner_text() == "0"

        page.set_viewport_size({"width": 1440, "height": 900})
        suffix = "-fr" if language == "fr" else ""
        resource_label = "Ressources" if language == "fr" else "Resources"
        observatory_path = f"/european-intelligence{suffix}.html"
        page.goto(f"{BASE_URL}/index{suffix}.html")
        hero_cta = page.locator(".hero .european-intelligence-cta")
        assert hero_cta.inner_text() == (
            "Explorer le renseignement européen ↗"
            if language == "fr"
            else "Explore European intelligence ↗"
        )
        assert hero_cta.get_attribute("href") == observatory_path
        assert page.locator(".hero .actions > a").count() == 4
        hero_cta.click()
        assert page.url.endswith(observatory_path)
        page.locator("header .brand").click()
        assert page.url.endswith(f"/index{suffix}.html")
        page.locator("header nav .links > details > summary").filter(
            has_text=resource_label
        ).click()
        page.locator(".resource-observatory > summary").click()
        page.locator(f'.resource-observatory a[href="{observatory_path}"]').click()
        assert page.url.endswith(observatory_path)
        page.locator("header .brand").click()
        assert page.url.endswith(f"/index{suffix}.html")
        journey_link = "Explorer le renseignement européen ↗" if language == "fr" else "Explore European intelligence ↗"
        page.get_by_role("link", name=journey_link).first.click()
        assert page.url.endswith(observatory_path)
        page.goto(f"{BASE_URL}/ats-intelligence{suffix}.html")
        page.get_by_role("link", name=journey_link).click()
        assert page.url.endswith(observatory_path)
        page.goto(f"{BASE_URL}/mcp-scanner{suffix}.html")
        page.get_by_role("link", name=journey_link).click()
        assert page.url.endswith(observatory_path)
        page.locator("header .lang-switch").click()
        assert page.url.endswith("/european-intelligence-fr.html" if not suffix else "/european-intelligence.html")
        page.locator("header .lang-switch").click()
        assert page.url.endswith(observatory_path)

        mobile = browser.new_page()
        mock_api(mobile, FIXTURE)
        mobile.set_viewport_size({"width": 390, "height": 844})
        mobile.goto(f"{BASE_URL}/index{suffix}.html")
        mobile.locator(".mobile-toggle").click()
        mobile.locator("header nav .links > details > summary").filter(
            has_text=resource_label
        ).click()
        mobile.locator(".resource-observatory > summary").click()
        mobile.locator(
            f'.resource-observatory a[href="{observatory_path}"]'
        ).click()
        assert mobile.url.endswith(observatory_path)
        mobile.close()


def main():
    browsers = os.environ.get("BROWSERS", "chromium,firefox").split(",")
    with sync_playwright() as playwright:
        for browser_name in browsers:
            browser_type = getattr(playwright, browser_name.strip())
            for language in ("en", "fr"):
                run_browser(browser_type, language)
    print("PASS: qualified Ireland/UK map, directory, accessibility, mobile and withholding checks")


if __name__ == "__main__":
    main()
