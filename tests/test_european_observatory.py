from pathlib import Path
import json
import re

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
    from hashlib import sha256

    assets = ROOT / "assets"
    version = sha256((assets / "european-observatory-data.json").read_bytes()).hexdigest()
    loader = sha256((assets / "european-observatory.js").read_bytes()).hexdigest()
    assert json.loads((assets / "european-observatory-version.json").read_bytes()) == {"sha256": version}
    for suffix in ("", "-fr"):
        home = (ROOT / f"index{suffix}.html").read_text()
        page = (ROOT / f"european-intelligence{suffix}.html").read_text()
        assert f'name="observatory-static-data" content="assets/european-observatory-data.json?v={version}"' in page
        assert f'src="assets/european-observatory.js?v={loader}"' in page
        for asset in ("site.css", "navigation.js"):
            shared = re.search(rf'"(assets/{re.escape(asset)}\?v=[^"]+)"', home)
            assert shared is not None and f'"{shared[1]}"' in page
    assert not list((ROOT / "evidence").glob("**/*.*"))
