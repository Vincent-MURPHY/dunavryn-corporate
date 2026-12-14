from pathlib import Path
import unittest

from test_site_regression import PageParser

ROOT = Path(__file__).resolve().parents[1]
GUIDE = "https://messervices.cyber.gouv.fr/documents-guides/anssi_essentiels_ia-agentique_v1.0.pdf"
SOURCES = {
    "https://cert.cyber.gouv.fr/alerte/feed/",
    "https://euvd.enisa.europa.eu/",
    "https://cert.europa.eu/publications/security-advisories",
    "https://vulnerability.circl.lu/",
}


def page(name):
    parser = PageParser()
    parser.feed((ROOT / name).read_text(encoding="utf-8"))
    return parser


class AnssiSurfacesTests(unittest.TestCase):
    def test_scanner_opt_in_is_optional_and_accessible_in_both_languages(self):
        for suffix, language in (("", "en"), ("-fr", "fr")):
            with self.subTest(language=language):
                scanner = page(f"free-scanner{suffix}.html")
                self.assertEqual(scanner.lang, language)
                self.assertIn(GUIDE, scanner.references)
                self.assertIn("assets/free-scanner.js?v=r3-anssi-1.0", scanner.references)
                opt_in, = [control for control in scanner.controls if control["name"] == "methodology"]
                self.assertEqual(opt_in["type"], "checkbox")
                self.assertNotIn("checked", opt_in)
                self.assertIn(opt_in["id"], scanner.labels)
                self.assertIn("scanner-consent", scanner.labels)

    def test_observatory_links_to_matching_localized_scanner_and_publishers(self):
        for suffix, language in (("", "en"), ("-fr", "fr")):
            with self.subTest(language=language):
                observatory = page(f"observatory{suffix}.html")
                self.assertEqual(observatory.lang, language)
                self.assertTrue(SOURCES.issubset(observatory.references))
                self.assertIn(GUIDE, observatory.references)
                self.assertIn(f"free-scanner{suffix}.html", observatory.references)
