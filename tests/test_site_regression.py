import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree


ROOT = Path(__file__).resolve().parents[1]
SITE = "https://dunavryn.com"
SITEMAP_NAMESPACE = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
SEO_PAGES = (
    "business-value.html", "business-value-fr.html",
    "company.html", "company-fr.html",
    "developers.html", "developers-fr.html",
    "how-it-works.html", "how-it-works-fr.html",
    "investors.html", "investors-fr.html",
    "observatory.html", "observatory-fr.html",
    "research.html", "research-fr.html",
    "signal.html", "signal-fr.html",
    "solutions.html", "solutions-fr.html",
    "technology.html", "technology-fr.html",
)


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.lang = ""
        self.title = []
        self.in_title = False
        self.description = ""
        self.canonicals = []
        self.alternates = {}
        self.robots = ""
        self.references = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "html":
            self.lang = attrs.get("lang", "")
        elif tag == "title":
            self.in_title = True
        elif tag == "meta" and attrs.get("name", "").lower() == "robots":
            self.robots = attrs.get("content", "")
        elif tag == "meta" and attrs.get("name", "").lower() == "description":
            self.description = attrs.get("content", "")
        elif tag == "link":
            href = attrs.get("href", "")
            if attrs.get("rel", "").lower() == "canonical":
                self.canonicals.append(href)
            elif attrs.get("rel", "").lower() == "alternate" and attrs.get("hreflang"):
                self.alternates.setdefault(attrs["hreflang"].lower(), []).append(href)
            if href:
                self.references.append(href)
        elif tag in ("a", "script", "img"):
            reference = attrs.get("href") if tag == "a" else attrs.get("src")
            if reference:
                self.references.append(reference)

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.title.append(data)


def html_pages():
    return sorted(
        path
        for path in ROOT.rglob("*.html")
        if not any(part.startswith(".") or part == "node_modules" for part in path.relative_to(ROOT).parts)
    )


def parse_page(path):
    parser = PageParser()
    parser.feed(path.read_text(encoding="utf-8"))
    return parser


def route_for_file(path):
    relative = path.relative_to(ROOT).as_posix()
    if relative == "index.html":
        return "/"
    if relative.endswith("/index.html"):
        return "/" + relative[: -len("index.html")]
    return "/" + relative


def page_for_route(route):
    path = unquote(urlsplit(route).path).lstrip("/")
    if not path:
        path = "index.html"
    elif path.endswith("/"):
        path += "index.html"
    return ROOT / path


def paired_pages(pages):
    documents = set(pages)
    for french in pages:
        if french.stem.endswith("-fr"):
            english = french.with_name(french.stem[:-3] + french.suffix)
            if english in documents:
                yield english, french


class SiteRegressionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages = html_pages()
        cls.documents = {path: parse_page(path) for path in cls.pages}

    def test_bilingual_pages_have_reciprocal_canonical_and_language_alternates(self):
        for english, french in paired_pages(self.pages):
            expected = {
                english: ("en", route_for_file(english)),
                french: ("fr", route_for_file(french)),
            }
            for path, (language, route) in expected.items():
                with self.subTest(page=path.relative_to(ROOT)):
                    document = self.documents[path]
                    self.assertEqual(document.lang, language)
                    self.assertEqual(document.canonicals, [SITE + route])
                    self.assertEqual(
                        document.alternates,
                        {
                            "en": [SITE + route_for_file(english)],
                            "fr": [SITE + route_for_file(french)],
                            "x-default": [SITE + route_for_file(english)],
                        },
                    )

    def test_corporate_seo_metadata_is_present_and_unique(self):
        titles = set()
        descriptions = set()
        for relative in SEO_PAGES:
            document = self.documents[ROOT / relative]
            title = "".join(document.title).strip()
            description = document.description.strip()
            with self.subTest(page=relative):
                self.assertTrue(title)
                self.assertTrue(description)
                self.assertLessEqual(len(title), 60)
                self.assertLessEqual(len(description), 160)
                self.assertNotIn(title, titles, "duplicate SEO title")
                self.assertNotIn(description, descriptions, "duplicate SEO description")
            titles.add(title)
            descriptions.add(description)

    def test_sitemap_routes_exist_and_unready_pages_are_not_indexed(self):
        sitemap = ElementTree.parse(ROOT / "sitemap.xml").getroot()
        locations = [
            node.text
            for node in sitemap.findall("s:url/s:loc", SITEMAP_NAMESPACE)
        ]
        self.assertEqual(len(locations), len(set(locations)), "duplicate sitemap locations")
        for location in locations:
            with self.subTest(location=location):
                parsed = urlsplit(location)
                self.assertEqual(parsed.scheme, "https")
                self.assertEqual(parsed.netloc, "dunavryn.com")
                self.assertTrue(page_for_route(parsed.path).is_file())
                self.assertNotRegex(parsed.path, r"(?i)founding[-_]five")
                self.assertNotEqual(parsed.path, "/preview/")

        preview = self.documents[ROOT / "preview/index.html"]
        self.assertIn("noindex", preview.robots.lower())
        self.assertEqual(preview.canonicals, [SITE + "/preview/"])
        self.assertFalse(any(re.search(r"(?i)founding[-_]five", path.as_posix()) for path in self.pages))
        self.assertFalse((ROOT / "founding_five_intake.py").exists())
        for page in self.pages:
            self.assertNotRegex(page.read_text(encoding="utf-8"), r"(?i)founding[\s_-]*five")

    def test_local_html_references_stay_within_the_site_and_exist(self):
        site_root = ROOT.resolve()
        for page, document in self.documents.items():
            for reference in document.references:
                parsed = urlsplit(reference)
                if parsed.scheme or parsed.netloc or not parsed.path:
                    continue
                relative = unquote(parsed.path)
                target = site_root / relative.lstrip("/") if relative.startswith("/") else page.parent / relative
                target = target.resolve()
                with self.subTest(page=page.relative_to(ROOT), reference=reference):
                    self.assertTrue(target.is_relative_to(site_root), "reference escapes the site root")
                    if target.is_dir():
                        target = target / "index.html"
                    self.assertTrue(target.is_file(), "local link or asset does not exist")


if __name__ == "__main__":
    unittest.main()
