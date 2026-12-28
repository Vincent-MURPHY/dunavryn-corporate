import unittest
import subprocess
import sys
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree


ROOT = Path(__file__).resolve().parents[1]
SITE = "https://dunavryn.com"
SITEMAP_NAMESPACE = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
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
        if not any(
            part.startswith(".") or part in {"node_modules", "worktrees", "evidence", "qualification"}
            for part in path.relative_to(ROOT).parts
        )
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

    def test_homepage_api_copy_has_no_internal_legacy_terminology(self):
        for page, sentence, legacy in (
            ("index.html", 'Three commercial APIs</h2>', "legacy operations"),
            ("index-fr.html", 'Trois API commerciales</h2>', "opérations historiques"),
        ):
            source = (ROOT / page).read_text(encoding="utf-8")
            self.assertIn(sentence, source)
            self.assertNotIn(legacy, source.lower())

    def test_public_discovery_callouts_match_canonical_snapshot(self):
        subprocess.run(
            [sys.executable, str(ROOT / "scripts/render-global-metrics.py"), "--check"],
            cwd=ROOT, check=True
        )

    def test_observatory_contains_current_metrics_without_historical_study(self):
        for suffix, date_label in (("", "29 NOVEMBER 2026"), ("-fr", "29 NOVEMBRE 2026")):
            observatory = (ROOT / f"observatory{suffix}.html").read_text(encoding="utf-8")
            research = (ROOT / f"research{suffix}.html").read_text(encoding="utf-8")
            self.assertNotIn("redesign-explorers.js", observatory)
            self.assertNotIn('id="registry-evidence"', observatory)
            self.assertNotIn(date_label.lower(), observatory.lower())
            self.assertIn('id="gti-global-discovery"', observatory)
            self.assertIn('id="registry-evidence"', research)
            self.assertIn(date_label, research)
        explorers = (ROOT / "assets/redesign-explorers.js").read_text(encoding="utf-8")
        self.assertNotIn("coverage-explorer", explorers)
        self.assertNotIn("observatory: coverage", explorers)

    def test_public_discovery_has_no_legacy_targets_or_catalogue(self):
        for page in ("index.html", "index-fr.html", "global-trust-index.html",
                     "global-trust-index-fr.html", "observatory.html", "observatory-fr.html",
                     "ats-signal.html", "ats-signal-fr.html"):
            source = (ROOT / page).read_text(encoding="utf-8")
            self.assertNotIn("metric:coverage_target", source)
            self.assertNotIn("metric:mcp_candidate_endpoints", source)
            self.assertNotIn("metric:historical_server_listings", source)
            self.assertNotIn("metric:combined_mcp_discovery", source)
            self.assertNotIn("metric:official_registry_versions", source)
            if page.startswith("global-trust-index"):
                self.assertNotIn('id="gti-query"', source)
                self.assertNotIn('id="gti-results"', source)
                self.assertNotIn('gti-registry-snapshot-', source)
                self.assertIn('id="gti-freshness"', source)
                self.assertIn("assets/gti-evidence-freshness.js", source)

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
        for path, document in self.documents.items():
            with self.subTest(page=path.relative_to(ROOT)):
                route = route_for_file(path)
                self.assertTrue("".join(document.title).strip())
                if "noindex" not in document.robots.lower():
                    self.assertTrue(document.description.strip(), "missing meta description")
                    self.assertEqual(len(document.canonicals), 1)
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

                english = path.with_name(path.stem.removesuffix("-fr") + path.suffix)
                french = path.with_name(path.stem.removesuffix("-fr") + "-fr" + path.suffix)
                if english in self.documents and french in self.documents:
                    alternate_languages = {language for language, _ in document.alternates}
                    self.assertTrue({"en", "fr", "x-default"}.issubset(alternate_languages))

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

    def test_shared_cta_system_covers_corporate_action_surfaces(self):
        site_css = (ROOT / "assets/site.css").read_text(encoding="utf-8")
        developer_css = (ROOT / "assets/redesign-developers.css").read_text(encoding="utf-8")
        for selector in (
            ".button,.outline",
            ".dev-actions>a:not(.button):not(.outline)",
            ".actions>a:not(.button):not(.outline)",
            ".page-actions>a:not(.button):not(.outline)",
        ):
            with self.subTest(selector=selector):
                self.assertIn(selector, site_css)
        for state in ("min-height:46px", "border:1px solid var(--forest)", ":focus-visible", ":active"):
            with self.subTest(state=state):
                self.assertIn(state, site_css)
        self.assertIn(".dev-panel button", developer_css)
        self.assertIn("main p a:not(.button):not(.outline)", developer_css)

    def test_scanner_ui_preserves_partial_status_and_inventory_baseline_boundaries(self):
        scanner_js = (ROOT / "assets/free-scanner.js").read_text(encoding="utf-8")
        for marker in (
            "assessment_status",
            "authentication-required",
            "protocol-incompatible",
            "saveBaseline.disabled = !hasInventory",
            "response_structure",
            "navigator.clipboard.writeText",
        ):
            with self.subTest(marker=marker):
                self.assertIn(marker, scanner_js)
        for page in ("free-scanner.html", "free-scanner-fr.html"):
            source = (ROOT / page).read_text(encoding="utf-8")
            self.assertIn('id="save-baseline"', source)
            self.assertIn('id="download-json"', source)
        english = (ROOT / "free-scanner.html").read_text(encoding="utf-8")
        french = (ROOT / "free-scanner-fr.html").read_text(encoding="utf-8")
        self.assertIn(
            "I confirm that I am authorised to assess this endpoint's published metadata "
            "and will use the scanner responsibly.",
            english,
        )
        self.assertIn(
            "Je confirme disposer de l'autorisation d'évaluer les métadonnées publiées "
            "de cet endpoint et m'engage à utiliser le scanner de manière responsable.",
            french,
        )

    def test_homepage_scanner_ctas_are_public_and_bilingual(self):
        english = (ROOT / "index.html").read_text(encoding="utf-8")
        french = (ROOT / "index-fr.html").read_text(encoding="utf-8")
        self.assertIn('href="free-scanner.html">Try the free MCP scanner', english)
        self.assertIn('href="free-scanner-fr.html">Essayer le scanner MCP gratuit', french)
        self.assertNotIn("portal.dunavryn.com", english)
        self.assertNotIn("portal.dunavryn.com", french)

    def test_scanner_seo_surfaces_are_bilingual_and_indexable(self):
        for page, title, canonical, alternate in (
            ("mcp-scanner.html", "Free MCP Security Scanner", "https://dunavryn.com/mcp-scanner.html", "mcp-scanner-fr.html"),
            ("mcp-scanner-fr.html", "Scanner de sécurité MCP gratuit", "https://dunavryn.com/mcp-scanner-fr.html", "mcp-scanner.html"),
            ("free-scanner.html", "Free MCP Scanner", "https://dunavryn.com/free-scanner.html", "free-scanner-fr.html"),
            ("free-scanner-fr.html", "Scanner MCP gratuit", "https://dunavryn.com/free-scanner-fr.html", "free-scanner.html"),
        ):
            source = (ROOT / page).read_text(encoding="utf-8")
            with self.subTest(page=page):
                self.assertIn(f"<title>{title} | DUNAVRYN</title>", source)
                self.assertIn(f'<link rel="canonical" href="{canonical}">', source)
                self.assertIn(f'hreflang="{("fr" if page.endswith("-fr.html") else "en")}"', source)
                self.assertIn(f'href="https://dunavryn.com/{alternate}"', source)
                self.assertIn('property="og:title"', source)
                self.assertIn('property="og:description"', source)
                self.assertIn('application/ld+json', source)
                self.assertNotIn("portal.dunavryn.com", source)

        business_value_fr = (ROOT / "business-value-fr.html").read_text(encoding="utf-8")
        self.assertIn("Sécurité IA en entreprise : valeur métier et ROI", business_value_fr)
        self.assertIn("valeur métier d’une sécurité IA en entreprise", business_value_fr)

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

    def test_retired_programme_has_no_public_content_or_metadata(self):
        for relative in ("founding-five.html", "founding-five-fr.html"):
            self.assertFalse((ROOT / relative).exists())
        public_sources = [*self.pages, ROOT / "sitemap.xml", ROOT / "llms.txt", ROOT / "llms-full.txt"]
        for path in public_sources:
            with self.subTest(page=path.relative_to(ROOT)):
                self.assertNotRegex(
                    path.read_text().lower(),
                    r"founding[\s_-]*(?:five|5)|one focused pilot|cinq partenaires de conception"
                    r"|design partner programme|programme de partenariat",
                )

    def test_environment_destinations_are_not_embedded_in_public_sources(self):
        sources = [
            path
            for path in ROOT.rglob("*")
            if path.is_file()
            and path.suffix in {".html", ".js", ".py", ".md", ".json", ".xml", ".txt", ".yml", ".yaml", ".sh"}
            and ".git" not in path.parts
            and "tests" not in path.parts
            and "evidence" not in path.parts
            and "qualification" not in path.parts
        ]
        forbidden_destination = re.compile(
            r"https://(?:ats-(?:customer-registration|developer-onboarding)-[a-z0-9-]+"
            r"\.(?:(?:europe-west1|a)\.)?run\.app|[a-z0-9-]*sandbox[a-z0-9.-]*\.a\.run\.app)",
            re.IGNORECASE,
        )
        for path in sources:
            with self.subTest(path=path.relative_to(ROOT)):
                text = path.read_text(encoding="utf-8")
                if path == ROOT / "assets/runtime-config.js":
                    self.assertEqual(forbidden_destination.findall(text),
                                     ["https://ats-customer-registration-l45uyg7y7a-ew.a.run.app"])
                    self.assertIn('environment: "public-production-pages"', text)
                else:
                    self.assertNotRegex(text, forbidden_destination)
                self.assertNotIn("DEV_PROJECT_NUMBER", text)
                self.assertNotIn("DEV_REGISTRATION_HOST", text)
                self.assertNotIn("DEV_DEVELOPER_ORIGIN", text)


if __name__ == "__main__":
    unittest.main()
