"""Regression coverage for the configured website and registration boundaries."""
import http.client
import json
import threading
import unittest
from functools import partial
from pathlib import Path
from unittest.mock import patch

from sandbox import serve


def settings(mode):
    if mode == "dev":
        names = ("dunavryn-corporate-sandbox", "ats-customer-registration", "ats-developer-onboarding",
                 "ats-customer-portal", "ats-developer-api")
        origins = ["https://" + name + "-308629595069.europe-west1.run.app" for name in names]
        origins.insert(4, "https://r3-008---ats-customer-portal-k3cxcbcyxq-ew.a.run.app")
    else:
        suffix = "-ppat" if mode == "private-production" else ""
        origins = ["https://dunavryn.com", f"https://ats-customer-registration{suffix}-567919253115.europe-west1.run.app",
                   "https://developers.dunavryn.com", "https://customers.dunavryn.com",
                   "https://customers.dunavryn.com", "https://developer-api.dunavryn.com"]
    keys = ("SITE_ORIGIN", "REGISTRATION_UPSTREAM", "DEVELOPER_ORIGIN", "CUSTOMER_ORIGIN",
            "CUSTOMER_PORTAL_ORIGIN", "DEVELOPER_API_ORIGIN")
    return {"DUNAVRYN_SITE_ENVIRONMENT": mode} | {"DUNAVRYN_" + key: value for key, value in zip(keys, origins)}


def config(mode):
    return serve.SiteConfig.load(settings(mode))


class ConfigurationTests(unittest.TestCase):
    def test_environment_crossovers_fail_closed(self):
        for mode, other in (("dev", "production"), ("private-production", "dev"), ("production", "private-production")):
            for name, value in settings(other).items():
                env = settings(mode)
                if name.endswith("ENVIRONMENT") or env[name] == value:
                    continue
                env[name] = value
                with self.subTest(mode=mode, name=name), self.assertRaises(ValueError):
                    serve.SiteConfig.load(env)
        for value in ("https://localhost", "https://dunavryn.com@evil.example", "https://dunavryn.com:443"):
            with self.assertRaises(ValueError):
                serve.SiteConfig.load(settings("production") | {"DUNAVRYN_SITE_ORIGIN": value})

    def test_stabilization_entry_pins_both_customer_links_and_developer_destinations(self):
        customer = "https://r3-stabilization---ats-customer-portal-k3cxcbcyxq-ew.a.run.app"
        developer = "https://r3-stabilization---ats-developer-onboarding-k3cxcbcyxq-ew.a.run.app"
        docs = "https://r3-stabilization---ats-developer-api-k3cxcbcyxq-ew.a.run.app"
        env = settings("dev") | {
            "DUNAVRYN_SITE_ORIGIN": "https://r3-p0---dunavryn-corporate-sandbox-k3cxcbcyxq-ew.a.run.app",
            "DUNAVRYN_CUSTOMER_ORIGIN": customer,
            "DUNAVRYN_CUSTOMER_PORTAL_ORIGIN": customer,
            "DUNAVRYN_DEVELOPER_ORIGIN": developer,
            "DUNAVRYN_DEVELOPER_API_ORIGIN": docs,
        }
        rules = serve.SiteConfig.load(env)
        root = Path(__file__).resolve().parents[1]
        html = rules.render_html((root / "register/index.html").read_text())
        self.assertIn(f'id="customer-portal-sign-in" href="{customer}/?lang=en"', html)
        self.assertIn(f'id="customer-admin-link" href="{customer}/"', html)
        for locale in ("", "-fr"):
            html = rules.render_html((root / f"developers{locale}.html").read_text())
            self.assertIn(developer + "/developer-login", html)
            self.assertIn(docs + "/developer/docs", html)
        for setting in ("CUSTOMER_ORIGIN", "CUSTOMER_PORTAL_ORIGIN", "DEVELOPER_ORIGIN", "DEVELOPER_API_ORIGIN"):
            name = "DUNAVRYN_" + setting
            for stale in (settings("dev")[name], env[name].replace("r3-stabilization", "r3-integrated")):
                with self.subTest(setting=setting, stale=stale), self.assertRaises(ValueError):
                    serve.SiteConfig.load(env | {name: stale})
        self.assertIn(settings("dev")["DUNAVRYN_CUSTOMER_ORIGIN"],
                      config("dev").render_html((root / "register/index.html").read_text()))
        candidate = env | {
            "DUNAVRYN_DEVELOPER_API_ORIGIN":
            "https://r3-canonical-scanner---ats-developer-api-k3cxcbcyxq-ew.a.run.app",
        }
        candidate_rules = serve.SiteConfig.load(candidate)
        scanner = candidate_rules.render_html((root / "free-scanner.html").read_text())
        self.assertIn(candidate["DUNAVRYN_DEVELOPER_API_ORIGIN"], scanner)
        canonical_candidate = candidate | {
            "DUNAVRYN_SITE_ORIGIN":
            "https://r3-canonical-product---dunavryn-corporate-sandbox-k3cxcbcyxq-ew.a.run.app",
        }
        canonical_rules = serve.SiteConfig.load(canonical_candidate)
        self.assertEqual(
            canonical_rules.site,
            "https://r3-canonical-product---dunavryn-corporate-sandbox-k3cxcbcyxq-ew.a.run.app",
        )

    def test_bilingual_navigation_and_seo_use_the_selected_origins(self):
        source = (Path(__file__).resolve().parents[1] / "developers-fr.html").read_text()
        for mode in ("dev", "private-production", "production"):
            rules = config(mode)
            html = rules.render_html(source)
            self.assertIn(rules.developers + "/developer-register?lang=fr", html)
            self.assertIn(rules.developers + "/developer-login?lang=fr", html)
            self.assertIn(rules.documentation + "/developer/docs", html)
            self.assertIn('rel="canonical" href="https://dunavryn.com/developers-fr.html"', html)
            self.assertIn(rules.customer_portal, rules.render_html(
                '<a href="https://portal.dunavryn.com/?lang=fr">Scanner</a>'
            ))
            if mode != "dev":
                self.assertNotIn(".run.app", html)
            else:
                self.assertNotIn('href="https://developers.dunavryn.com', html)

    def test_user_facing_product_pages_use_qualified_ase_atsi_claims(self):
        root = Path(__file__).resolve().parents[1]
        pages = (
            "ats-semantic-engine.html",
            "ats-semantic-engine-fr.html",
            "ats-intelligence.html",
            "ats-intelligence-fr.html",
            "enterprise-iam.html",
            "enterprise-iam-fr.html",
        )
        stale_claims = ("Coming soon", "Prochainement disponible", "ATSE", "neuro-symbolic", "neuro-symbolique")
        for page in pages:
            source = (root / page).read_text()
            with self.subTest(page=page):
                for claim in stale_claims:
                    self.assertNotIn(claim, source)
        for page in ("research.html", "research-fr.html"):
            source = (root / page).read_text()
            with self.subTest(page=page):
                self.assertIn('id="research-programme"', source)
                programme = source.split('id="research-programme"', 1)[1].split('</section>', 1)[0]
                self.assertEqual(programme.count('<article>'), 6)


class SandboxGatewayTests(unittest.TestCase):
    mode = "dev"

    def setUp(self):
        self.config = config(self.mode)
        handler = partial(serve.SiteHandler, directory=Path(__file__).resolve().parents[1], config=self.config)
        self.server = serve.ThreadingHTTPServer(("127.0.0.1", 0), handler)
        self.thread = threading.Thread(target=self.server.serve_forever)
        self.thread.start()
        self.browser = http.client.HTTPConnection(*self.server.server_address, timeout=3)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.thread.join)
        self.addCleanup(self.server.shutdown)
        self.addCleanup(self.browser.close)

    def request(self, method, path, *, origin=None, body=None, content_type="application/json",
                host=None):
        host = host or self.config.site.removeprefix("https://")
        headers = {"Host": host, "Content-Type": content_type}
        if origin is not None:
            headers["Origin"] = f"https://{host}" if origin == "same" else origin
        self.browser.request(method, path, body=body, headers=headers)
        response = self.browser.getresponse()
        return response.status, response.headers, response.read()

    def test_scanner_entry_is_same_origin_and_api_connectivity_is_explicit(self):
        rendered = self.config.render_html(
            '<a href="https://portal.dunavryn.com/?lang=en#scanner">Free MCP Scanner</a>'
        )
        self.assertIn('/free-scanner.html#scanner', rendered)
        status, headers, body = self.request("GET", "/free-scanner.html")
        self.assertEqual(status, 200)
        self.assertIn(b'id="free-scanner-form"', body)
        self.assertIn(self.config.documentation.encode(), headers["Content-Security-Policy"].encode())

    def test_scanner_pages_are_immediate_and_do_not_route_through_customer_portal(self):
        for path, form_text in (
            ("/free-scanner.html", b"Start a metadata-only assessment"),
            ("/free-scanner-fr.html", b"Demarrer une evaluation de metadonnees"),
        ):
            status, _, body = self.request("GET", path)
            self.assertEqual(status, 200)
            self.assertIn(b'id="scanner-status"', body)
            self.assertIn(b'free-scanner.js', body)
            self.assertIn(form_text, body)
            self.assertNotIn(b"portal.dunavryn.com", body)

    def test_environment_and_indexing_policy(self):
        status, headers, body = self.request("GET", "/health")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body), {"status": "ok", "environment": self.mode})
        self.assertEqual(headers["X-Robots-Tag"], "noindex, nofollow")
        self.assertEqual(headers["X-Frame-Options"], "DENY")
        self.assertIn(b"Disallow: /", self.request("GET", "/robots.txt")[2])

    def test_server_overrides_the_pages_registration_fallback(self):
        status, headers, body = self.request("GET", "/assets/runtime-config.js?v=1")
        self.assertEqual(status, 200)
        self.assertEqual(headers["Cache-Control"], "no-store")
        self.assertIn(b'registrationOrigin:""', body)
        self.assertNotIn(b".run.app", body)

    @patch.object(serve.http.client, "HTTPSConnection")
    def test_rejects_foreign_origins_and_other_post_routes(self, upstream):
        self.assertEqual(self.request("POST", "/v1/customers/register", origin="https://example.net", body="{}")[0], 403)
        self.assertEqual(self.request("POST", "/v1/customers/register", origin="same", body="{}",
                                      host="another-service.europe-west1.run.app")[0], 403)
        self.assertEqual(self.request("POST", "/v1/keys", origin="same", body="{}")[0], 404)
        self.assertEqual(self.request("POST", "/v1/customers/register", origin="same", body="[]")[0], 400)
        self.assertEqual(self.request("POST", "/v1/customers/register", origin="same", body="{}", content_type="text/plain")[0], 415)
        self.assertEqual(self.request("POST", "/v1/customers/register", origin="same", body=" " * (serve.MAX_REQUEST_BYTES + 1))[0], 413)
        upstream.assert_not_called()

    @patch.object(serve.http.client, "HTTPSConnection")
    def test_registration_uses_only_configured_upstream(self, upstream):
        connection = upstream.return_value
        response = connection.getresponse.return_value
        response.status = 200
        response.headers.get_content_type.return_value = "application/json"
        response.read.return_value = b'{"challenge":"synthetic"}'
        status, headers, body = self.request("POST", "/v1/customers/register", origin="same", body="{}")
        self.assertEqual(status, 200)
        self.assertEqual(headers["Cache-Control"], "no-store")
        self.assertEqual(json.loads(body), {"challenge": "synthetic"})
        upstream.assert_called_once_with(self.config.registration.removeprefix("https://"), timeout=15)
        self.assertEqual(connection.request.call_args.args[:2], ("POST", "/v1/customers/register"))
        self.assertEqual(connection.request.call_args.args[3]["Origin"],
                         self.config.site)

        response.status = 302
        self.assertEqual(self.request("POST", "/v1/customers/verify-email", origin="same", body="{}")[0], 502)
        self.assertEqual(connection.request.call_args.args[:2], ("POST", "/v1/customers/verify-email"))
        self.assertEqual(upstream.call_count, 2)

class PrivateProductionGatewayTests(SandboxGatewayTests):
    mode = "private-production"

    @patch.object(serve, "_registration_token", return_value="fake.identity.token")
    @patch.object(serve.http.client, "HTTPSConnection")
    def test_registration_uses_only_configured_upstream(self, upstream, token):
        response = upstream.return_value.getresponse.return_value
        response.status = 200
        response.headers.get_content_type.return_value = "application/json"
        response.read.return_value = b'{"ok":true}'
        self.assertEqual(self.request("POST", "/v1/customers/register", origin="same", body="{}")[0], 200)
        upstream.assert_called_once_with(self.config.registration.removeprefix("https://"), timeout=15)
        token.assert_called_once_with(self.config.registration)
        self.assertEqual(upstream.return_value.request.call_args.args[3]["X-Serverless-Authorization"],
                         "Bearer fake.identity.token")


class PublicProductionGatewayTests(PrivateProductionGatewayTests):
    mode = "production"

    def test_environment_and_indexing_policy(self):
        status, headers, body = self.request("GET", "/health")
        self.assertEqual((status, json.loads(body)["environment"]), (200, self.mode))
        self.assertIsNone(headers["X-Robots-Tag"])
        self.assertIn(b"Sitemap: https://dunavryn.com/sitemap.xml", self.request("GET", "/robots.txt")[2])

    @patch.object(serve, "_registration_token")
    @patch.object(serve.http.client, "HTTPSConnection")
    def test_registration_uses_only_configured_upstream(self, upstream, token):
        response = upstream.return_value.getresponse.return_value
        response.status = 302
        self.assertEqual(self.request("POST", "/v1/customers/verify-email", origin="same", body="{}")[0], 502)
        upstream.assert_called_once_with(self.config.registration.removeprefix("https://"), timeout=15)
        token.assert_not_called()
