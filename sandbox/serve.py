"""Cloud Run static site and same-origin DEV registration gateway."""

import http.client
import io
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
DEV_DEVELOPER_ORIGIN = f"https://ats-developer-onboarding-{DEV_PROJECT_NUMBER}.europe-west1.run.app"
SANDBOX_HOSTS = {
    "dunavryn-corporate-sandbox-k3cxcbcyxq-ew.a.run.app",
    f"dunavryn-corporate-sandbox-{DEV_PROJECT_NUMBER}.europe-west1.run.app",
}
SITE_ROOT = Path(os.environ.get("SANDBOX_SITE_ROOT", Path(__file__).parent / "site"))
ROUTES = {"/v1/customers/register", "/v1/customers/verify-email"}
MAX_REQUEST_BYTES = 8_192
MAX_RESPONSE_BYTES = 65_536


class SandboxHandler(SimpleHTTPRequestHandler):
    timeout = 20

    def end_headers(self):
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        self.send_header("Content-Security-Policy", "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; connect-src 'self'; object-src 'none'")
        super().end_headers()

    def send_head(self):
        path = Path(self.translate_path(self.path))
        if path.is_dir() and urlsplit(self.path).path.endswith("/"):
            path = path / "index.html"
        content_type = "text/html; charset=utf-8"
        if path.suffix == ".html" and path.is_file():
            content = path.read_text(encoding="utf-8")
            for public, sandbox in (
                ("https://developers.dunavryn.com/", DEV_DEVELOPER_ORIGIN + "/"),
                ("https://developer-api.dunavryn.com/developer/docs", "/docs/swagger.html"),
                ("https://developer-api.dunavryn.com/developer/openapi.json", "/docs/openapi-r2.json"),
            ):
                content = content.replace(public, sandbox)
            content = re.sub(r'(href=["\'])https://(?:www\.)?dunavryn\.com(/register/)', r"\1\2", content)
        elif urlsplit(self.path).path == "/assets/customer-register.js" and path.is_file():
            content = path.read_text(encoding="utf-8")
            source = 'const API = "https://ats-customer-registration-l45uyg7y7a-ew.a.run.app";'
            if content.count(source) != 1:
                self.send_error(503, "Unknown registration client")
                return None
            content = content.replace(source, 'const API = "";')
            content_type = "text/javascript; charset=utf-8"
        else:
            return super().send_head()
        payload = content.encode()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        return io.BytesIO(payload)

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
            host not in SANDBOX_HOSTS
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
