from hashlib import sha256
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
        for parent in ("index", "observatory", "ats-intelligence", "enterprise-iam"):
            assert f'href="{target}"' in (ROOT / f"{parent}{suffix}.html").read_text()


def test_map_geometry_and_observatory_asset_contract():
    geom = (ROOT / "assets/europe-observatory-map.svg").read_text()
    assert "Natural Earth" in geom and geom.count("<path ") > 30
    nodes = json.loads((ROOT / "assets/europe-observatory-nodes.json").read_text())
    assert len(nodes) == 8 and nodes["ireland"]["country"] == "IE"
    assert all(0 < item["x"] < 1000 and 0 < item["y"] < 640 for item in nodes.values())
    script = (ROOT / "assets/european-observatory.js").read_text()
    assert "innerHTML" not in script and "insertAdjacentHTML" not in script
    assert 'credentials:"same-origin"' in script
    assert re.search(r"response\.ok.*coordinates\.ok", script)
