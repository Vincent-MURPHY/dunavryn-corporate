"""Cloud Run static site and same-origin DEV registration gateway."""

import http.client
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


DEV_PROJECT_NUMBER = "308629595069"
DEV_REGISTRATION_HOST = (
    f"ats-customer-registration-{DEV_PROJECT_NUMBER}.europe-west1.run.app"
)
SITE_ROOT = Path(os.environ.get("SANDBOX_SITE_ROOT", Path(__file__).parent / "site"))
ROUTES = {"/v1/customers/register", "/v1/customers/verify-email"}
MAX_REQUEST_BYTES = 16_384
MAX_RESPONSE_BYTES = 65_536


class SandboxHandler(SimpleHTTPRequestHandler):
    timeout = 20

    def end_headers(self):
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        self.send_header("Content-Security-Policy", "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)
        return None

    def send_json(self, status, value, *, head=False):
        data = json.dumps(value, separators=(",", ":")).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if not head:
            self.wfile.write(data)

    def serve_status(self, *, head=False):
        if self.path == "/health":
            self.send_json(200, {"status": "ok", "environment": "sandbox"}, head=head)
        elif self.path == "/robots.txt":
            data = b"User-agent: *\nDisallow: /\n"
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            if not head:
                self.wfile.write(data)
        else:
            return False
        return True

    def do_GET(self):
        if not self.serve_status():
            super().do_GET()

    def do_HEAD(self):
        if not self.serve_status(head=True):
            super().do_HEAD()

    def do_POST(self):
        if self.path not in ROUTES:
            self.send_json(404, {"error": "unknown_route"})
            return
        host = self.headers.get("Host", "")
        origin = self.headers.get("Origin", "")
        if (
            not re.fullmatch(r"[a-z0-9-]+(?:\.[a-z0-9-]+)*\.run\.app", host)
            or origin != f"https://{host}"
            or self.headers.get("Sec-Fetch-Site", "same-origin") != "same-origin"
        ):
            self.send_json(403, {"error": "origin_denied"})
            return
        content_length = self.headers.get("Content-Length", "")
        if (
            self.headers.get("Transfer-Encoding")
            or not content_length.isascii()
            or not content_length.isdecimal()
            or len(content_length) > 6
        ):
            self.send_json(400, {"error": "invalid_content_length"})
            return
        length = int(content_length)
        if not 0 < length <= MAX_REQUEST_BYTES:
            self.send_json(413, {"error": "invalid_request_size"})
            return
        if self.headers.get_content_type() != "application/json":
            self.send_json(415, {"error": "unsupported_media_type"})
            return
        try:
            body = json.loads(self.rfile.read(length))
        except (UnicodeDecodeError, ValueError):
            self.send_json(400, {"error": "invalid_json"})
            return
        if not isinstance(body, dict):
            self.send_json(400, {"error": "invalid_json"})
            return

        connection = http.client.HTTPSConnection(DEV_REGISTRATION_HOST, timeout=15)
        try:
            connection.request(
                "POST", self.path, json.dumps(body).encode(),
                {"Content-Type": "application/json", "Accept": "application/json", "Origin": origin},
            )
            response = connection.getresponse()
            data = response.read(MAX_RESPONSE_BYTES + 1)
            if (
                300 <= response.status < 400
                or len(data) > MAX_RESPONSE_BYTES
                or response.headers.get_content_type() != "application/json"
            ):
                self.send_json(502, {"error": "invalid_dev_response"})
                return
            result = json.loads(data)
            if not isinstance(result, dict):
                self.send_json(502, {"error": "invalid_dev_response"})
                return
        except (OSError, ValueError, http.client.HTTPException):
            self.send_json(502, {"error": "dev_registration_unavailable"})
            return
        finally:
            connection.close()
        self.send_json(response.status, result)

    def log_request(self, code="-", size="-"):
        # Registration challenges and customer data belong only in the DEV backend.
        self.log_message("%s %s %s", self.command, urlsplit(self.path).path, code)


if __name__ == "__main__":
    handler = partial(SandboxHandler, directory=str(SITE_ROOT))
    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT", "8080"))), handler).serve_forever()
