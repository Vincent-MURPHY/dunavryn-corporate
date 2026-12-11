import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[1]


class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.lang = ""
        self.title = []
        self.in_title = False
        self.ids = set()
        self.links = []
        self.scripts = []
        self.inputs = []
        self.text = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "html":
            self.lang = attrs.get("lang", "")
        if tag == "title":
            self.in_title = True
        if attrs.get("id"):
            self.ids.add(attrs["id"])
        if tag == "a" and attrs.get("href"):
            self.links.append(attrs["href"])
        if tag == "script" and attrs.get("src"):
            self.scripts.append(attrs["src"])
        if tag == "input":
            self.inputs.append(attrs)

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_data(self, data):
        self.text.append(data)
        if self.in_title:
            self.title.append(data)


class McpScannerSiteTests(unittest.TestCase):
    def parse(self, relative):
        parser = Document()
        parser.feed((ROOT / relative).read_text(encoding="utf-8"))
        return parser

    def test_bilingual_pages_and_homepage_card_are_additive(self):
        english = self.parse("index.html")
        french = self.parse("index-fr.html")
        scanner = self.parse("mcp-scanner/index.html")
        scanner_fr = self.parse("mcp-scanner/index-fr.html")
        explorer = self.parse("mcp-scanner/evidence.html")
        explorer_fr = self.parse("mcp-scanner/evidence-fr.html")

        self.assertEqual(english.lang, "en")
        self.assertEqual(french.lang, "fr")
        self.assertEqual(scanner.lang, "en")
        self.assertEqual(scanner_fr.lang, "fr")
        self.assertEqual(explorer.lang, "en")
        self.assertEqual(explorer_fr.lang, "fr")
        self.assertIn("Free MCP Security Scanner", "".join(english.text))
        self.assertIn("Free MCP Security Scanner", "".join(french.text))
        for document in (english, french, scanner, scanner_fr):
            self.assertIn("NON-INTRUSIVE MCP SCANNING", "".join(document.text))
        self.assertIn("Private Evidence Explorer", "".join(explorer.text))
        self.assertIn("Explorateur de preuves privées", "".join(explorer_fr.text))
        for document, relative in (
            (scanner, "mcp-scanner/index.html"),
            (scanner_fr, "mcp-scanner/index-fr.html"),
            (explorer, "mcp-scanner/evidence.html"),
            (explorer_fr, "mcp-scanner/evidence-fr.html"),
        ):
            source = (ROOT / relative).read_text(encoding="utf-8")
            self.assertIn("noindex,nofollow", source)
            self.assertIn('data-runtime="sandbox"', source)
        self.assertIn("Unknown", "".join(scanner.text))
        self.assertIn("Unknown", "".join(scanner_fr.text))
        self.assertIn("unavailable", "".join(explorer.text).lower())
        self.assertIn("indisponible", "".join(explorer_fr.text).lower())

    def test_scanner_has_one_public_input_and_local_assets(self):
        for relative in ("mcp-scanner/index.html", "mcp-scanner/index-fr.html"):
            document = self.parse(relative)
            self.assertEqual([item.get("id") for item in document.inputs], ["target"])
            self.assertEqual(
                document.scripts,
                ["../assets/navigation.js?v=unified20261130a", "../assets/mcp-scanner.js"],
            )
            self.assertIn("scanner-form", document.ids)
            self.assertIn("download-json", document.ids)
            self.assertIn("download-csv", document.ids)

    def test_private_explorer_has_required_sections_and_local_assets(self):
        for relative in ("mcp-scanner/evidence.html", "mcp-scanner/evidence-fr.html"):
            document = self.parse(relative)
            self.assertEqual(
                document.scripts,
                ["../assets/navigation.js?v=unified20261130a", "../assets/mcp-evidence.js"],
            )
            for element_id in (
                "evidence-status",
                "registry-observations",
                "snapshot-history",
                "drift",
                "advisory-correlation",
            ):
                self.assertIn(element_id, document.ids)

    def test_configuration_is_gated_and_private_adapter_is_bounded(self):
        script = (ROOT / "assets/mcp-scanner.js").read_text(encoding="utf-8")
        self.assertIn("FIXTURES", script)
        self.assertIn('"unknown"', script)
        self.assertIn("freshness", script)
        self.assertIn("provenance", script)
        self.assertIn("URL.createObjectURL", script)
        self.assertIn("__DUNAVRYN_MCP_CONFIG__", script)
        self.assertIn("backendEndpoint", script)
        self.assertIn("bearerToken", script)
        self.assertIn("allowedOrigins", script)
        self.assertIn("privateDevOrigins", script)
        self.assertIn('PRIVATE_ADAPTER_PATH = "/v1/mcp/scanner"', script)
        self.assertIn("endpoint.pathname !== PRIVATE_ADAPTER_PATH", script)
        self.assertIn('method: "POST"', script)
        self.assertIn("AbortController", script)
        self.assertIn("Math.min(Math.max(requestedTimeout, 250), 10000)", script)
        self.assertNotRegex(script, r"backendEndpoint\s*:\s*[\"']")
        self.assertNotIn("XMLHttpRequest", script)
        self.assertRegex(script, r"details\.className\s*=\s*[\"']finding")
        urls = set(re.findall(r"https://[^\"'\s]+", script))
        self.assertEqual(urls, {"https://example.com/mcp", "https://example.com/clean"})

    def test_fixture_real_and_unavailable_labels_are_bilingual(self):
        for relative, expected in (
            ("assets/mcp-scanner.js", ("Fixture / synthetic", "Real private observation", "Unavailable intelligence", "Fixture / synthétique", "Observation privée réelle", "Intelligence indisponible")),
            ("assets/mcp-evidence.js", ("evidencePayload", "DEV/SANDBOX", "indisponible")),
        ):
            content = (ROOT / relative).read_text(encoding="utf-8")
            for label in expected:
                self.assertIn(label, content)

    def test_scanner_links_resolve(self):
        for relative in (
            "index.html",
            "index-fr.html",
            "mcp-scanner/index.html",
            "mcp-scanner/index-fr.html",
            "mcp-scanner/evidence.html",
            "mcp-scanner/evidence-fr.html",
        ):
            document = self.parse(relative)
            source = ROOT / relative
            for link in document.links:
                if link.startswith(("#", "mailto:", "https://", "/")):
                    continue
                target = (source.parent / urlsplit(link).path).resolve()
                if target.is_dir():
                    target /= "index.html"
                self.assertTrue(target.is_file(), f"{relative}: missing {link}")


if __name__ == "__main__":
    unittest.main()
