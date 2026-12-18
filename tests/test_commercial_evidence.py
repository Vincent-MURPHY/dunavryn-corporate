from html.parser import HTMLParser
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class EvidencePage(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.details = 0
        self.links = []
        self.downloads = []
        self.noindex = False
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
            self.noindex = "noindex" in attrs.get("content", "")


def test_draft_evidence_pages_have_bilingual_interactive_demo():
    for suffix, other in (("", "-fr"), ("-fr", "")):
        page = EvidencePage(ROOT / f"evidence-centre{suffix}.html")
        assert page.details == 4
        assert page.noindex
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
