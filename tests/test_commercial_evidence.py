from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree

import pytest
from playwright.sync_api import expect

from test_website_parity_matrix import browser, restrict_network, websites  # noqa: F401


ROOT = Path(__file__).resolve().parents[1]


class EvidencePage(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.details = 0
        self.links = []
        self.downloads = []
        self.noindex = False
        self.canonical = None
        self.alternates = {}
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "details":
            self.details += 1
        if tag == "a":
            self.links.append(attrs.get("href"))
            if "download" in attrs:
                self.downloads.append(attrs.get("href"))
        if tag == "meta" and attrs.get("name") == "robots":
            self.noindex = self.noindex or "noindex" in attrs.get("content", "").lower()
        if tag == "link" and attrs.get("rel") == "canonical":
            self.canonical = attrs.get("href")
        if tag == "link" and attrs.get("rel") == "alternate":
            self.alternates[attrs.get("hreflang")] = attrs.get("href")


def test_public_evidence_pages_have_bilingual_interactive_demo():
    sitemap = ElementTree.parse(ROOT / "sitemap.xml")
    urls = {node.text for node in sitemap.findall(".//{*}loc")}
    for suffix, other in (("", "-fr"), ("-fr", "")):
        page = EvidencePage(ROOT / f"evidence-centre{suffix}.html")
        assert page.details == 4
        assert not page.noindex
        origin = "https://dunavryn.com"
        assert page.canonical == f"{origin}/evidence-centre{suffix}.html"
        assert page.canonical in urls
        assert page.alternates == {
            "en": f"{origin}/evidence-centre.html",
            "fr": f"{origin}/evidence-centre-fr.html",
            "x-default": f"{origin}/evidence-centre.html",
        }
        assert f"evidence-centre{other}.html" in page.links
        assert f"research{suffix}.html" in page.links
        assert f"docs/api{suffix}.html" in page.links
        assert f"free-scanner{suffix}.html" in page.links
        language = "fr" if suffix else "en"
        assert page.downloads == [f"assets/mcp-assessment-sample-{language}.pdf"]
        report = (ROOT / page.downloads[0]).read_bytes()
        assert report.startswith(b"%PDF-")
        assert b"%%EOF" in report[-1024:]
        home = EvidencePage(ROOT / f"index{suffix}.html")
        assert f"evidence-centre{suffix}.html" in home.links


@pytest.mark.parametrize("language", ["en", "fr"])
@pytest.mark.parametrize("width", [390, 1440])
def test_evidence_browser_journey(language, width, websites, browser):
    production, _ = websites
    suffix = "-fr" if language == "fr" else ""
    other = "fr" if language == "en" else "en"

    with browser.new_context(viewport={"width": width, "height": 900}, accept_downloads=True) as context:
        attempted = []
        context.route("**/*", lambda route: restrict_network(route, {production}, attempted))
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        assert page.goto(f"{production}/index{suffix}.html").ok
        page.locator(f'main a[href="evidence-centre{suffix}.html"]').first.click()
        expect(page.locator("html")).to_have_attribute("lang", language)
        expect(page.locator("#maturity")).to_contain_text("OpenAPI")
        # The qualified evidence centre links to the research archive instead of repeating historic counts.
        expect(page.locator(f'#methodology a[href="research{suffix}.html#benchmark-execution"]')).to_be_visible()
        expect(page.locator("#methodology")).to_contain_text("29")
        expect(page.locator("#methodology")).to_contain_text("2026")
        expect(page.locator("#methodology")).to_contain_text("OpenAPI")
        expect(page.locator('#partners a[href^="mailto:"]')).to_have_count(2)
        expect(page.locator('main a[href^="mailto:"]').first).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2")

        for summary in page.locator("#demo summary").all():
            summary.click()
            assert summary.evaluate("element => element.parentElement.open")

        with page.expect_download() as downloaded:
            page.locator("#sample-report a[download]").click()
        report = downloaded.value
        assert report.suggested_filename == f"mcp-assessment-sample-{language}.pdf"
        assert sha256(report.path().read_bytes()).digest() == sha256(
            (ROOT / "assets" / report.suggested_filename).read_bytes(),
        ).digest()

        page.locator("header .lang-switch").click()
        expect(page.locator("html")).to_have_attribute("lang", other)
        page.locator("header .lang-switch").click()
        page.locator(f'main a[href="free-scanner{suffix}.html"]').first.click()
        expect(page).to_have_url(f"{production}/free-scanner{suffix}.html")
        assert not attempted
        assert not errors
