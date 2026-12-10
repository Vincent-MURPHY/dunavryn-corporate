"""Regression coverage for the Sandbox boundary and the DEV-only proxy."""
import http.client
import json
import threading
import unittest
from functools import partial
from pathlib import Path
from unittest.mock import patch

from sandbox import serve


class SandboxGatewayTests(unittest.TestCase):
    def setUp(self):
        handler = partial(serve.SandboxHandler, directory=Path(__file__).resolve().parents[1])
        self.server = serve.ThreadingHTTPServer(("127.0.0.1", 0), handler)
        self.thread = threading.Thread(target=self.server.serve_forever)
        self.thread.start()
        self.browser = http.client.HTTPConnection(*self.server.server_address, timeout=3)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.thread.join)
        self.addCleanup(self.server.shutdown)
        self.addCleanup(self.browser.close)

    def request(self, method, path, *, origin=None, body=None, content_type="application/json",
                host="dunavryn-corporate-sandbox-k3cxcbcyxq-ew.a.run.app"):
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
    def test_registration_and_verification_use_only_dev_and_never_redirect(self, upstream):
        connection = upstream.return_value
        response = connection.getresponse.return_value
        response.status = 200
        response.headers.get_content_type.return_value = "application/json"
        response.read.return_value = b'{"challenge":"synthetic"}'
        status, headers, body = self.request("POST", "/v1/customers/register", origin="same", body="{}")
        self.assertEqual(status, 200)
        self.assertEqual(headers["Cache-Control"], "no-store")
        self.assertEqual(json.loads(body), {"challenge": "synthetic"})
        upstream.assert_called_once_with(serve.DEV_REGISTRATION_HOST, timeout=15)
        self.assertEqual(connection.request.call_args.args[:2], ("POST", "/v1/customers/register"))
        self.assertEqual(connection.request.call_args.args[3]["Origin"],
                         "https://dunavryn-corporate-sandbox-k3cxcbcyxq-ew.a.run.app")

        response.status = 302
        self.assertEqual(self.request("POST", "/v1/customers/verify-email", origin="same", body="{}")[0], 502)
        self.assertEqual(connection.request.call_args.args[:2], ("POST", "/v1/customers/verify-email"))
        self.assertEqual(upstream.call_count, 2)
