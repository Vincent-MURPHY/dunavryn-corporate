"""Keep the public API catalogue, legacy download and read-only explorer aligned."""

from html.parser import HTMLParser
from hashlib import sha256
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
METHODS = {"get", "post", "put", "patch", "delete", "head", "options", "trace"}


class Reference(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.operations = []
        self.anchors = set()
        self.scripts = []
        self.styles = []
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "data-operation" in attrs:
            self.operations.append(attrs["data-operation"])
        if "id" in attrs:
            self.anchors.add(attrs["id"])
        if tag == "script" and "src" in attrs:
            self.scripts.append(attrs["src"])
        if tag == "link" and attrs.get("rel") == "stylesheet":
            self.styles.append(attrs["href"])


def catalogue_operations(spec):
    return {
        f"{method.upper()} {path}" for path, methods in spec["paths"].items()
        for method in methods if method in METHODS
    }


def test_catalogue_exposes_the_release_operations_and_preserves_the_legacy_download():
    raw = (ROOT / "docs/openapi.json").read_bytes()
    assert (ROOT / "docs/openapi-commercial-candidate.json").read_bytes() == raw
    legacy = (ROOT / "docs/openapi-r2.json").read_bytes()
    assert sha256(legacy).hexdigest() == "c3d3c865e8b114efe40f62f14cc9de32714d49bbfd57f08696e76c0415fc3770"
    spec = json.loads(raw)
    assert spec["openapi"] == "3.1.0" and spec["info"]["version"] == "1.0.0"
    operations = catalogue_operations(spec)
    assert len(operations) == 17
    assert catalogue_operations(json.loads(legacy)) < operations
    assert "/v1/trust" not in spec["paths"]
    assert spec["paths"]["/v1/mcp/scanner/free"]["post"]["security"] == []
    for suffix in ("", "-fr"):
        index = Reference(ROOT / f"docs/index{suffix}.html")
        details = Reference(ROOT / f"docs/api{suffix}.html")
        for document in (index, details):
            assert set(document.operations) == operations
            assert len(document.operations) == len(operations)
        assert {"r2-engines", "quickstart", "authentication", "assessment", "errors", "versions", "support"} <= index.anchors


def test_explorer_reads_the_canonical_contract_without_submitting_requests():
    runner_bytes = (ROOT / "assets/developer-reference.js").read_bytes()
    runner = runner_bytes.decode("utf-8")
    for setting in ("supportedSubmitMethods: []", "tryItOutEnabled: false", "persistAuthorization: false", "validatorUrl: null"):
        assert setting in runner
    assert 'fetch(`openapi.json?v=${explorer.dataset.contractVersion}`, { credentials: "omit" })' in runner
    assert 'asset.crossOrigin = "anonymous"' in runner and "asset.integrity = integrity" in runner
    version = sha256((ROOT / "docs/openapi.json").read_bytes()).hexdigest()[:16]
    runner_version = sha256(runner_bytes).hexdigest()[:16]
    for suffix in ("", "-fr"):
        path = ROOT / f"docs/swagger{suffix}.html"
        assert f'data-contract-version="{version}"' in path.read_text(encoding="utf-8")
        page = Reference(path)
        assert {"swagger-ui", "swagger-load", "swagger-status"} <= page.anchors
        assert f"../assets/developer-reference.js?v={runner_version}" in page.scripts
        assert all("cdn.jsdelivr.net" not in url for url in page.scripts + page.styles)


def test_access_pages_reuse_the_developer_pages_browser_cache_key():
    version = sha256((ROOT / "assets/redesign-developers.js").read_bytes()).hexdigest()[:16]
    for suffix in ("", "-fr"):
        for path in (f"developers{suffix}.html", f"docs/index{suffix}.html", f"docs/access{suffix}.html"):
            assert f"/assets/redesign-developers.js?v={version}" in Reference(ROOT / path).scripts
