from datetime import datetime, timedelta
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlsplit
import json
import os
import re

import pytest

ROOT = Path(__file__).resolve().parents[1]


def test_bilingual_observatory_routes_and_contextual_links():
    for suffix, lang in (("", "en"), ("-fr", "fr")):
        target = f"european-intelligence{suffix}.html"
        page = (ROOT / target).read_text()
        assert f'lang="{lang}"' in page
        other = "-fr" if not suffix else ""
        assert f'class="lang-switch" href="european-intelligence{other}.html"' in page
        assert 'id="publisher-map"' in page and 'id="vulnerability-filter"' in page
        for parent in ("index", "observatory", "ats-intelligence", "enterprise-iam", "solutions"):
            assert f'href="{target}"' in (ROOT / f"{parent}{suffix}.html").read_text()


def test_map_geometry_and_observatory_asset_contract():
    geom = (ROOT / "assets/europe-observatory-map.svg").read_text()
    assert "Natural Earth" in geom and geom.count("<path ") > 30
    nodes = json.loads((ROOT / "assets/europe-observatory-nodes.json").read_text())
    assert len(nodes) == 10 and nodes["ireland"]["country"] == "IE"
    assert all(0 < item["x"] < 1000 and 0 < item["y"] < 640 for item in nodes.values())
    script = (ROOT / "assets/european-observatory.js").read_text()
    assert "innerHTML" not in script and "insertAdjacentHTML" not in script
    assert 'credentials:"same-origin"' in script
    assert "if (!coordinates.ok) throw new Error" in script
    assert "meta[name=\"observatory-static-data\"]" in script


def test_navigation_hierarchy_and_contextual_entry_points():
    navigation = (ROOT / "assets/navigation.js").read_text()
    assert "resource-observatory" in navigation
    assert "European Intelligence" in navigation
    assert "Renseignement européen" in navigation
    assert "/european-intelligence.html" in navigation
    assert "/european-intelligence-fr.html" in navigation
    for suffix in ("", "-fr"):
        target = f"european-intelligence{suffix}.html"
        for parent in ("index", "ats-intelligence", "solutions", "mcp-scanner"):
            assert target in (ROOT / f"{parent}{suffix}.html").read_text() or (
                parent == "mcp-scanner" and target in navigation
            )
        page = (ROOT / target).read_text()
        assert "<footer>" in page
        assert f'href="{target}"' in page


def test_ireland_and_uk_coordinates_are_qualified_data_driven():
    nodes = json.loads((ROOT / "assets/europe-observatory-nodes.json").read_text())
    assert nodes["ncsc_ie"] == {"country": "IE", "dx": -58, "dy": -18, "x": 267.0, "y": 259.9}
    assert nodes["ncsc_uk"] == {"country": "GB", "dx": 26, "dy": -18, "x": 323.0, "y": 231.0}
    copy = (ROOT / "assets/european-observatory-copy.js").read_text()
    assert 'ncsc_ie:"NCSC Ireland / CSIRT-IE"' in copy
    assert 'ncsc_uk:"NCSC UK"' in copy
    script = (ROOT / "assets/european-observatory.js").read_text()
    assert '"not_modified"' in script
    assert 'publisher.id === "ncsc_ie"' in script or '"ncsc_ie", "ncsc_uk"' in script
    assert "national_advisory_records:" in script
    assert "national_advisory_identifier_groups:" in script
    assert "conditional_evidence" in script
    assert '"www.ncsc.gov.ie"' in script and '"www.ncsc.gov.uk"' in script


def test_public_snapshot_withholds_irish_advisories_but_preserves_publisher_link():
    snapshot = json.loads((ROOT / "assets/european-observatory-data.json").read_text())
    ireland = next(item for item in snapshot["publishers"] if item["id"] == "ncsc_ie")
    uk = next(item for item in snapshot["publishers"] if item["id"] == "ncsc_uk")
    interfaces = [
        interface
        for publisher in snapshot["publishers"]
        for interface in publisher.get("interfaces", [])
    ]

    assert snapshot["totals"]["publishers"] == 9
    assert snapshot["totals"]["current_window_interfaces"] == 6
    assert snapshot["totals"]["fresh_acquisitions"] == sum(
        interface.get("acquisition_freshness") == "fresh"
        for interface in interfaces
    )
    assert snapshot["totals"]["national_advisory_records"] == 2
    assert ireland["publication_scope"] == "publisher_link_only"
    assert ireland["verified_acquisition_status"] == "rights_restricted"
    assert ireland["interfaces"] == []
    assert "https://www.ncsc.gov.ie/news/" in ireland["official_documentation_urls"]
    assert uk["interfaces"][0]["record_count"] == 2
    assert snapshot["provenance"]["public_snapshot_sha256"]


def test_publication_pages_pin_exact_body_and_reuse_corporate_asset_keys():
    assets = ROOT / "assets"
    version = sha256((assets / "european-observatory-data.json").read_bytes()).hexdigest()
    loader = sha256((assets / "european-observatory.js").read_bytes()).hexdigest()
    copy = sha256((assets / "european-observatory-copy.js").read_bytes()).hexdigest()
    assert json.loads((assets / "european-observatory-version.json").read_bytes()) == {"sha256": version}
    for suffix in ("", "-fr"):
        home = (ROOT / f"index{suffix}.html").read_text()
        page = (ROOT / f"european-intelligence{suffix}.html").read_text()
        assert f'name="observatory-static-data" content="assets/european-observatory-data.json?v={version}"' in page
        assert f'src="assets/european-observatory.js?v={loader}"' in page
        assert f'src="assets/european-observatory-copy.js?v={copy}"' in page
        assert 'data-refresh-interval-hours="4"' not in page
        for asset in ("site.css", "navigation.js"):
            shared = re.search(rf'"(assets/{re.escape(asset)}\?v=[^"]+)"', home)
            assert shared is not None and f'"{shared[1]}"' in page
    assert not list((ROOT / "evidence").glob("**/*.*"))


@pytest.mark.parametrize("language", ["en", "fr"])
def test_observatory_reports_collection_time_and_only_attested_cadence(language):
    playwright = pytest.importorskip("playwright.sync_api")
    published_path = "assets/european-observatory-data.json"
    published = (ROOT / published_path).read_bytes()
    original_digest = sha256(published).hexdigest()
    snapshot = json.loads(published)
    published_latest = max(
        datetime.fromisoformat(feed["last_success_at"].replace("Z", "+00:00"))
        for publisher in snapshot["publishers"]
        if publisher["id"] != "ncsc_ie"
        for feed in publisher.get("interfaces", [])
        if feed.get("last_success_at")
    )
    expected_published_stamp = published_latest.isoformat(
        timespec="milliseconds"
    ).replace("+00:00", "Z")
    feeds = {feed["id"]: feed for publisher in snapshot["publishers"] for feed in publisher["interfaces"]}
    # Keep the synthetic schedule scenario independent of later publications.
    for feed in feeds.values():
        feed.update(
            last_success_at="2026-12-15T07:06:04.279Z",
            last_attempt_at="2026-12-15T07:06:04.279Z",
            next_scheduled_at=None,
        )
    feeds["anssi_avis"].update(
        last_success_at="2026-12-16T08:30:00Z", last_attempt_at="2026-12-16T08:29:00Z",
        next_scheduled_at="2026-12-16T12:30:00Z", last_publisher_update="2026-12-01T10:00:00Z",
        acquisition_freshness="stale",
    )
    feeds["euvd"].update(status="stale", last_attempt_at="2026-12-16T11:30:00Z",
                         last_success_at="2026-12-16T08:00:00Z", acquisition_freshness="fresh")
    feeds["ncsc_uk"]["last_success_at"] = "2026-12-16T13:00:00Z"
    ireland = next(publisher for publisher in snapshot["publishers"] if publisher["id"] == "ncsc_ie")
    ireland["archive"] = {"checked_at": None, "records": [], "record_count": 99123}
    scheduled_snapshot = json.dumps(snapshot).encode()
    scheduled_digest = sha256(scheduled_snapshot).hexdigest()
    suffix = "-fr" if language == "fr" else ""
    page_path = f"european-intelligence{suffix}.html"
    url = "https://dunavryn.com/" + page_path
    phrase = "Cycle d'actualisation : toutes les 4 heures" if suffix else "Refresh interval: every 4 hours"
    delayed = "Mise à jour de la collecte retardée" if suffix else "Collection update delayed"
    failed = "Échec de la dernière tentative de collecte" if suffix else "Last collection attempt failed"
    within_interval = "Dans l’intervalle de collecte" if suffix else "Within the collection interval"
    active = False

    def serve(route):
        target = urlsplit(route.request.url)
        if target.hostname != "dunavryn.com":
            route.abort()
            return
        path = target.path.lstrip("/")
        if path == "assets/european-observatory-version.json":
            route.fulfill(json={"sha256": scheduled_digest if active else original_digest})
        elif path == published_path and active:
            route.fulfill(body=scheduled_snapshot, content_type="application/json")
        elif path == page_path and active:
            page = (ROOT / page_path).read_text().replace(original_digest, scheduled_digest)
            route.fulfill(body=page.replace('id="observatory-status"', 'id="observatory-status" data-refresh-interval-hours="4"'),
                          content_type="text/html; charset=utf-8")
        elif (ROOT / path).is_file():
            route.fulfill(path=ROOT / path)
        else:
            route.abort()

    with playwright.sync_playwright() as pw, pw.chromium.launch(executable_path=os.getenv("ATS_BROWSER_CHROMIUM")) as browser:
        page = browser.new_page(viewport={"width": 390 if suffix else 1440, "height": 900})
        page.route("**/*", serve)
        page.clock.set_fixed_time(published_latest + timedelta(hours=4, seconds=1))
        page.goto(url)
        summary = page.locator("#observatory-status")
        stamp = summary.locator("time")
        assert stamp.get_attribute("datetime") == expected_published_stamp
        assert phrase not in summary.inner_text()
        directory = page.locator("#publisher-directory")
        assert directory.locator("button").count() == 9
        assert delayed in directory.inner_text()
        assert "Périmé" not in directory.inner_text() and "Stale" not in directory.inner_text()

        active = True
        page.clock.set_fixed_time(datetime.fromisoformat("2026-12-16T12:00:00+00:00"))
        page.reload()
        assert stamp.get_attribute("datetime") == "2026-12-16T08:30:00.000Z"
        assert phrase in summary.inner_text()
        panel = page.locator("#source-details")
        directory.locator("[data-source=cert_fr]").click()
        assert within_interval in panel.inner_text()
        assert "10:00 UTC" in panel.inner_text()
        directory.locator("[data-source=euvd]").click()
        assert delayed in panel.inner_text() and failed in panel.inner_text()
        directory.locator("[data-source=ncsc_ie]").click()
        assert panel.locator("a[href='https://www.ncsc.gov.ie/news/']").count()
        assert panel.locator(".eu-source-grid article").count() == 0
        directory.locator("[data-source=bsi]").click()
        assert panel.locator(".eu-source-grid article").count() == 1
        assert delayed not in panel.inner_text()

        page.clock.set_fixed_time(datetime.fromisoformat("2026-12-16T12:31:00+00:00"))
        page.reload()
        assert stamp.get_attribute("datetime") == "2026-12-16T08:30:00.000Z"
        assert phrase not in summary.inner_text()
