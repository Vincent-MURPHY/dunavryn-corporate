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
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "data-operation" in attrs:
            self.operations.append(attrs["data-operation"])
        if "id" in attrs:
            self.anchors.add(attrs["id"])
        if tag == "script" and "src" in attrs:
            self.scripts.append(attrs["src"])


def test_catalogue_and_legacy_download_present_the_same_operations():
    raw = (ROOT / "docs/openapi.json").read_bytes()
    assert (ROOT / "docs/openapi-r2.json").read_bytes() == raw
    spec = json.loads(raw)
    assert spec["openapi"] == "3.1.0" and spec["info"]["version"] == "1.0.0"
    operations = {
        f"{method.upper()} {path}" for path, methods in spec["paths"].items()
        for method in methods if method in METHODS
    }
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
    runner = (ROOT / "assets/developer-reference.js").read_text(encoding="utf-8")
    for setting in ("supportedSubmitMethods: []", "tryItOutEnabled: false", "persistAuthorization: false", "validatorUrl: null"):
        assert setting in runner
    assert 'fetch(`openapi.json?v=${explorer.dataset.contractVersion}`, { credentials: "omit" })' in runner
    version = sha256((ROOT / "docs/openapi.json").read_bytes()).hexdigest()[:16]
    for suffix in ("", "-fr"):
        path = ROOT / f"docs/swagger{suffix}.html"
        assert f'data-contract-version="{version}"' in path.read_text(encoding="utf-8")
        page = Reference(path)
        assert "swagger-ui" in page.anchors
        assert "../assets/developer-reference.js" in page.scripts
