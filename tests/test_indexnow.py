import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location(
    "indexnow", Path(__file__).resolve().parents[1] / "scripts" / "indexnow.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)


class IndexNowTests(unittest.TestCase):
    def test_canonical_urls(self):
        self.assertEqual(mod.url_for("index.html"), "https://dunavryn.com/")
        self.assertEqual(mod.url_for("index-fr.html"), "https://dunavryn.com/index-fr.html")
        self.assertEqual(mod.url_for("docs/index.html"), "https://dunavryn.com/docs/")

    def test_sitemap_has_french_and_english(self):
        urls = mod.sitemap_urls((mod.ROOT / "sitemap.xml").read_text())
        self.assertIn("https://dunavryn.com/", urls)
        self.assertIn("https://dunavryn.com/index-fr.html", urls)

    def test_sitemap_rejects_foreign_domain(self):
        with self.assertRaises(ValueError):
            mod.sitemap_urls('<urlset><url><loc>https://example.com/</loc></url></urlset>')

    def test_email_obfuscation_does_not_change_signature(self):
        raw = b'<html lang="en"><head><title>Title</title></head><body><h1>Fresh</h1><a href="mailto:a@b.com">Email</a><a href="/docs/">Docs</a></body></html>'
        cf = b'<html lang="en"><head><title>Title</title></head><body><h1>Fresh</h1><a href="/cdn-cgi/l/email-protection#123">Email</a><a href="/docs/">Docs</a><script src="/cdn-cgi/decoder.js"></script></body></html>'
        self.assertEqual(mod.signature(raw), mod.signature(cf))
        self.assertNotEqual(mod.signature(raw), mod.signature(cf.replace(b"Fresh", b"Stale")))

    def test_changed_pages_included(self):
        with patch.object(mod, "changed_files", return_value=[
            ("M", "index-fr.html"), ("M", "research.html")]):
            plan = mod.build_plan()
        self.assertIn("https://dunavryn.com/index-fr.html", plan["urls"])
        self.assertIn("https://dunavryn.com/research.html", plan["urls"])

    def test_new_indexnow_key_submits_all_existing_pages(self):
        with patch.object(mod, "changed_files", return_value=[("A", mod.KEY_FILE)]):
            plan = mod.build_plan()
        self.assertEqual(set(plan["urls"]),
                         mod.sitemap_urls((mod.ROOT / "sitemap.xml").read_text()))

    def test_asset_change_notifies_all_pages(self):
        with patch.object(mod, "changed_files", return_value=[("M", "assets/site.css")]):
            plan = mod.build_plan()
        self.assertEqual(set(plan["urls"]),
                         mod.sitemap_urls((mod.ROOT / "sitemap.xml").read_text()))

    def test_no_changed_pages(self):
        with patch.object(mod, "changed_files", return_value=[]):
            self.assertEqual(mod.build_plan()["urls"], [])

    def test_key_file(self):
        self.assertEqual((mod.ROOT / mod.KEY_FILE).read_text().strip(), mod.KEY)


if __name__ == "__main__":
    unittest.main()
