import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree


ROOT = Path(__file__).resolve().parents[1]
SITE = "https://dunavryn.com"
SITEMAP_NAMESPACE = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
SEO_REQUIRED = (
    "index.html",
    "index-fr.html",
    "signal.html",
    "signal-fr.html",
    "founding-five.html",
    "founding-five-fr.html",
)


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.lang = ""
        self.title = []
        self.in_title = False
        self.description = ""
        self.robots = ""
        self.canonicals = []
        self.alternates = []
        self.references = []
        self.images = []
        self.labels = set()
        self.controls = []
        self.language_switches = []
        self.forms = 0
        self.text = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "html":
            self.lang = attrs.get("lang", "")
        elif tag == "title":
            self.in_title = True
        elif tag == "meta":
            if attrs.get("name") == "description":
                self.description = attrs.get("content", "")
            elif attrs.get("name") == "robots":
                self.robots = attrs.get("content", "")
        elif tag == "link":
            rel = attrs.get("rel", "").lower()
            href = attrs.get("href", "")
            if rel == "canonical":
                self.canonicals.append(href)
            elif rel == "alternate" and attrs.get("hreflang"):
                self.alternates.append((attrs["hreflang"].lower(), href))
            if href:
                self.references.append(href)
        elif tag == "a":
            href = attrs.get("href", "")
            if href:
                self.references.append(href)
            if href and (
                "lang-switch" in attrs.get("class", "").split()
                or attrs.get("lang")
                or attrs.get("hreflang")
            ):
                self.language_switches.append((attrs.get("lang") or attrs.get("hreflang"), href))
        elif tag == "script" and attrs.get("src"):
            self.references.append(attrs["src"])
        elif tag == "img":
            self.images.append(attrs)
            if attrs.get("src"):
                self.references.append(attrs["src"])
        elif tag == "label" and attrs.get("for"):
            self.labels.add(attrs["for"])
        elif tag == "form":
            self.forms += 1
        elif tag in ("input", "select", "textarea"):
            self.controls.append(attrs)

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_data(self, data):
        self.text.append(data)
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


def file_for_route(route):
    path = unquote(urlsplit(route).path).lstrip("/")
    if not path:
        path = "index.html"
    elif path.endswith("/"):
        path += "index.html"
    return (ROOT / path).resolve()


def normalize_route(route):
    path = urlsplit(route).path
    if path == "/index.html":
        return "/"
    if path.endswith("/index.html"):
        return path[: -len("index.html")]
    return path


class SiteRegressionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages = html_pages()
        cls.documents = {path: parse_page(path) for path in cls.pages}

    def test_documents_have_language_title_and_accessible_images_and_controls(self):
        for path, document in self.documents.items():
            with self.subTest(page=path.relative_to(ROOT)):
                expected_lang = "fr" if path.stem.endswith("-fr") else "en"
                self.assertEqual(document.lang, expected_lang)
                self.assertTrue("".join(document.title).strip(), "missing page title")
                for image in document.images:
                    self.assertIn("alt", image, "image is missing an alt attribute")
                for control in document.controls:
                    if control.get("type", "").lower() in ("hidden", "submit", "button", "reset"):
                        continue
                    if control.get("aria-label") or control.get("aria-labelledby"):
                        continue
                    self.assertIn(control.get("id"), document.labels, "form control has no associated label")

    def test_bilingual_pages_link_to_their_counterparts(self):
        for french in self.pages:
            if not french.stem.endswith("-fr"):
                continue
            english = french.with_name(french.stem[:-3] + french.suffix)
            if english not in self.documents:
                continue
            with self.subTest(pair=french.relative_to(ROOT)):
                self.assertEqual(self.documents[english].lang, "en")
                self.assertEqual(self.documents[french].lang, "fr")
                expected = {
                    english: ("fr", route_for_file(french)),
                    french: ("en", route_for_file(english)),
                }
                for source, (language, target) in expected.items():
                    switches = [
                        href
                        for target_language, href in self.documents[source].language_switches
                        if target_language == language
                    ]
                    if not switches:
                        continue
                    self.assertEqual(len(switches), 1, "expected one language switch")
                    actual = normalize_route(urljoin(SITE + route_for_file(source), switches[0]))
                    self.assertEqual(actual, normalize_route(urljoin(SITE + route_for_file(source), target)))

    def test_metadata_canonical_and_hreflang_are_consistent(self):
        for relative in SEO_REQUIRED:
            path = ROOT / relative
            document = self.documents[path]
            with self.subTest(page=relative):
                self.assertTrue("".join(document.title).strip())
                self.assertTrue(document.description.strip(), "missing meta description")
                self.assertEqual(len(document.canonicals), 1)
                alternate_languages = {language for language, _ in document.alternates}
                self.assertTrue({"en", "fr"}.issubset(alternate_languages))

        for path, document in self.documents.items():
            with self.subTest(page=path.relative_to(ROOT)):
                route = route_for_file(path)
                if document.canonicals:
                    self.assertEqual(len(document.canonicals), 1)
                    canonical = urlsplit(document.canonicals[0])
                    self.assertEqual(canonical.scheme, "https")
                    self.assertEqual(canonical.netloc, "dunavryn.com")
                    self.assertEqual(canonical.path, route)
                if document.alternates:
                    alternate_languages = {language for language, _ in document.alternates}
                    self.assertTrue({"en", "fr"}.issubset(alternate_languages))
                    for language, href in document.alternates:
                        alternate = urlsplit(href)
                        self.assertEqual(alternate.scheme, "https")
                        self.assertEqual(alternate.netloc, "dunavryn.com")
                        target = file_for_route(alternate.path)
                        self.assertTrue(target.is_file(), f"missing hreflang target: {href}")
                        expected_language = "en" if language == "x-default" else language
                        self.assertEqual(self.documents[target].lang, expected_language)

    def test_sitemap_covers_every_indexable_page_and_robots_declares_it(self):
        sitemap = ElementTree.parse(ROOT / "sitemap.xml").getroot()
        locations = [
            node.text
            for node in sitemap.findall("s:url/s:loc", SITEMAP_NAMESPACE)
        ]
        self.assertTrue(locations)
        self.assertEqual(len(locations), len(set(locations)), "duplicate sitemap locations")
        routes = set()
        for location in locations:
            parsed = urlsplit(location)
            self.assertEqual(parsed.scheme, "https")
            self.assertEqual(parsed.netloc, "dunavryn.com")
            routes.add(parsed.path or "/")
            target = file_for_route(parsed.path)
            self.assertTrue(target.is_file(), f"sitemap target does not exist: {location}")

        for path, document in self.documents.items():
            route = route_for_file(path)
            if "noindex" not in document.robots.lower():
                self.assertIn(route, routes, f"indexable page missing from sitemap: {route}")
            else:
                self.assertNotIn(route, routes, f"noindex page should not be in sitemap: {route}")

        robots = (ROOT / "robots.txt").read_text(encoding="utf-8")
        self.assertIn("Sitemap: https://dunavryn.com/sitemap.xml", robots)

    def test_local_links_and_assets_resolve_within_the_site(self):
        root = ROOT.resolve()
        for path, document in self.documents.items():
            for reference in document.references:
                parsed = urlsplit(reference)
                if parsed.scheme or parsed.netloc or not parsed.path:
                    continue
                relative = unquote(parsed.path)
                target = (root / relative.lstrip("/")) if relative.startswith("/") else path.parent / relative
                target = target.resolve()
                with self.subTest(page=path.relative_to(ROOT), reference=reference):
                    self.assertTrue(target.is_relative_to(root), "local reference escapes the site root")
                    if target.is_dir():
                        target = target / "index.html"
                    self.assertTrue(target.is_file(), "local link or asset does not exist")

    def test_founding_five_intake_is_disabled_by_default(self):
        for relative, expected_text in (
            ("founding-five.html", "applications are not open"),
            ("founding-five-fr.html", "les candidatures ne sont pas ouvertes"),
        ):
            document = self.documents[ROOT / relative]
            with self.subTest(page=relative):
                self.assertIn("noindex", document.robots.lower())
                self.assertEqual(document.forms, 0)
                self.assertIn(expected_text, " ".join(document.text).lower())
                self.assertFalse(
                    any(
                        urlsplit(reference).hostname == "register.dunavryn.com"
                        for reference in document.references
                    )
                )


if __name__ == "__main__":
    unittest.main()
