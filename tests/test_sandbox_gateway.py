"""Regression coverage for runtime configuration and the registration gateway."""
import http.client
import json
import threading
import unittest
from functools import partial
from pathlib import Path
from unittest.mock import patch

from sandbox import serve


SANDBOX_CONFIG = serve.RuntimeConfig.from_environment({
    "DUNAVRYN_ENVIRONMENT": "sandbox",
    "DUNAVRYN_SITE_ORIGIN": "https://sandbox.example.invalid",
    "DUNAVRYN_REGISTRATION_ORIGIN": "https://registration.sandbox.example.invalid",
    "DUNAVRYN_DEVELOPER_ORIGIN": "https://developers.sandbox.example.invalid",
    "DUNAVRYN_API_ORIGIN": "https://api.sandbox.example.invalid",
})


class SandboxGatewayTests(unittest.TestCase):
    def setUp(self):
        handler = partial(
            serve.SandboxHandler,
            directory=Path(__file__).resolve().parents[1],
            runtime_config=SANDBOX_CONFIG,
        )
        self.server = serve.ThreadingHTTPServer(("127.0.0.1", 0), handler)
        self.thread = threading.Thread(target=self.server.serve_forever)
        self.thread.start()
        self.browser = http.client.HTTPConnection(*self.server.server_address, timeout=3)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.thread.join)
        self.addCleanup(self.server.shutdown)
        self.addCleanup(self.browser.close)

    def request(self, method, path, *, origin=None, body=None, content_type="application/json",
                host="sandbox.example.invalid"):
        headers = {"Host": host, "Content-Type": content_type}
        if origin is not None:
            headers["Origin"] = f"https://{host}" if origin == "same" else origin
        self.browser.request(method, path, body=body, headers=headers)
        response = self.browser.getresponse()
        return response.status, response.headers, response.read()

    def test_preview_identifies_itself_and_disallows_indexing(self):
        status, headers, body = self.request("GET", "/health")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body), {"status": "ok", "environment": "sandbox"})
        self.assertEqual(headers["X-Robots-Tag"], "noindex, nofollow")
        self.assertEqual(headers["X-Frame-Options"], "DENY")
        self.assertIn(b"Disallow: /", self.request("GET", "/robots.txt")[2])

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
    def test_registration_and_verification_use_only_configured_upstream_and_never_redirect(self, upstream):
        connection = upstream.return_value
        response = connection.getresponse.return_value
        response.status = 200
        response.headers.get_content_type.return_value = "application/json"
        response.read.return_value = b'{"challenge":"synthetic"}'
        status, headers, body = self.request("POST", "/v1/customers/register", origin="same", body="{}")
        self.assertEqual(status, 200)
        self.assertEqual(headers["Cache-Control"], "no-store")
        self.assertEqual(json.loads(body), {"challenge": "synthetic"})
        upstream.assert_called_once_with("registration.sandbox.example.invalid", timeout=15)
        self.assertEqual(connection.request.call_args.args[:2], ("POST", "/v1/customers/register"))
        self.assertEqual(connection.request.call_args.args[3]["Origin"],
                         "https://sandbox.example.invalid")

        response.status = 302
        self.assertEqual(self.request("POST", "/v1/customers/verify-email", origin="same", body="{}")[0], 502)
        self.assertEqual(connection.request.call_args.args[:2], ("POST", "/v1/customers/verify-email"))
        self.assertEqual(upstream.call_count, 2)


class RuntimeConfigurationTests(unittest.TestCase):
    def test_public_production_requires_canonical_public_destinations(self):
        config = serve.RuntimeConfig.from_environment({
            "DUNAVRYN_ENVIRONMENT": "public-production",
            "DUNAVRYN_SITE_ORIGIN": "https://dunavryn.com",
            "DUNAVRYN_REGISTRATION_ORIGIN": "https://registration.example.invalid",
            "DUNAVRYN_DEVELOPER_ORIGIN": "https://developers.dunavryn.com",
            "DUNAVRYN_API_ORIGIN": "https://developer-api.dunavryn.com",
        })
        self.assertEqual(config.client_registration_origin, "https://registration.example.invalid")

    def test_invalid_or_cross_environment_configuration_fails_closed(self):
        with self.assertRaises(serve.RuntimeConfigurationError):
            serve.RuntimeConfig.from_environment({})
        with self.assertRaises(serve.RuntimeConfigurationError):
            serve.RuntimeConfig.from_environment({
                "DUNAVRYN_ENVIRONMENT": "sandbox",
                "DUNAVRYN_SITE_ORIGIN": "https://sandbox.example.invalid",
                "DUNAVRYN_REGISTRATION_ORIGIN": "https://registration.sandbox.example.invalid",
                "DUNAVRYN_DEVELOPER_ORIGIN": "https://developers.dunavryn.com",
                "DUNAVRYN_API_ORIGIN": "https://api.sandbox.example.invalid",
            })

    def test_runtime_client_config_does_not_expose_server_destinations(self):
        script = SANDBOX_CONFIG.client_script()
        self.assertIn('"environment":"sandbox"', script)
        self.assertIn('"registrationOrigin":""', script)
        self.assertNotIn("registration.sandbox.example.invalid", script)
