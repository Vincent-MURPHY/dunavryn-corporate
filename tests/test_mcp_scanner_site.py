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

        self.assertEqual(english.lang, "en")
        self.assertEqual(french.lang, "fr")
        self.assertEqual(scanner.lang, "en")
        self.assertEqual(scanner_fr.lang, "fr")
        self.assertIn("Free MCP Security Scanner", "".join(english.text))
        self.assertIn("Free MCP Security Scanner", "".join(french.text))
        for document in (english, french, scanner, scanner_fr):
            self.assertIn("NON-INTRUSIVE MCP SCANNING", "".join(document.text))
        for document, relative in ((scanner, "mcp-scanner/index.html"), (scanner_fr, "mcp-scanner/index-fr.html")):
            self.assertIn("noindex,nofollow", (ROOT / relative).read_text(encoding="utf-8"))
        self.assertIn("Unknown", "".join(scanner.text))
        self.assertIn("Unknown", "".join(scanner_fr.text))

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

    def test_fixture_script_is_offline_and_evidence_led(self):
        script = (ROOT / "assets/mcp-scanner.js").read_text(encoding="utf-8")
        self.assertNotIn("fetch(", script)
        self.assertNotIn("XMLHttpRequest", script)
        self.assertIn("FIXTURES", script)
        self.assertIn('"unknown"', script)
        self.assertIn("freshness", script)
        self.assertIn("provenance", script)
        self.assertIn("URL.createObjectURL", script)
        self.assertRegex(script, r"details\.className\s*=\s*[\"']finding")

    def test_scanner_links_resolve(self):
        for relative in ("index.html", "index-fr.html", "mcp-scanner/index.html", "mcp-scanner/index-fr.html"):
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
