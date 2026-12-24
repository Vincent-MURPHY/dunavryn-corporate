import json
import unittest

from qualification.r3_website_regression import _compare, _parse_html


class WebsiteInventoryTests(unittest.TestCase):
    def test_inventory_covers_regions_assets_forms_and_controls(self):
        inventory = _parse_html(
            b"""<!doctype html><html lang="fr"><body>
            <header><nav><a href="/docs/">Docs</a><details><summary>Menu</summary>
            <a href="/register/">Register</a></details></nav></header>
            <main><img src="/assets/logo.svg" alt="Logo">
            <link rel="stylesheet" href="/assets/site.css"><script src="/assets/site.js"></script>
            <form action="/v1/customers/register" method="post"><label for="email">Email</label>
            <input id="email" name="email"><button type="submit">Send</button></form></main>
            <footer><a href="#privacy">Privacy</a></footer></body></html>"""
        )
        self.assertEqual(inventory["lang"], "fr")
        self.assertEqual(inventory["regions"]["nav"][0]["links"][1]["href"], "/register/")
        self.assertEqual(inventory["images"][0]["alt"], "Logo")
        self.assertEqual(inventory["stylesheets"][0]["href"], "/assets/site.css")
        self.assertEqual(inventory["scripts"][0]["src"], "/assets/site.js")
        self.assertEqual(inventory["forms"][0]["method"], "post")
        self.assertEqual(inventory["interactive"][0]["tag"], "details")
        self.assertIn({"id": "email", "tag": "input"}, inventory["anchors"])

    def test_compare_blocks_removed_approved_routes_and_links(self):
        old_page = {
            "status": 200,
            "sha256": "old",
            "inventory": {"links": [{"href": "/docs/", "text": "Docs"}]},
        }
        new_page = {
            "status": 200,
            "sha256": "new",
            "inventory": {"links": []},
        }
        comparison = _compare(
            {"origin": "https://r2.example", "routes": {"/": old_page}},
            {"origin": "https://r3.example", "routes": {"/": new_page}},
        )
        self.assertEqual(comparison["differences"][0]["classification"], "missing")
        self.assertTrue(comparison["blocking_findings"])

    def test_parser_serialises_as_json(self):
        payload = _parse_html(b'<html lang="en"><body><a href="/">Home</a></body></html>')
        json.dumps(payload)


if __name__ == "__main__":
    unittest.main()
