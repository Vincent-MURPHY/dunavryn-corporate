"""Configured static website and same-origin customer registration gateway."""

import http.client
import io
import json
import os
import re
from dataclasses import dataclass
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen


SITE_ROOT = Path(os.environ.get("DUNAVRYN_SITE_ROOT", Path(__file__).parent / "site"))
ROUTES = {"/v1/customers/register", "/v1/customers/verify-email"}
MAX_REQUEST_BYTES = 8_192
MAX_RESPONSE_BYTES = 65_536


def _origin(value):
    parsed = urlsplit(value)
    if (parsed.scheme != "https" or not parsed.hostname
            or not re.fullmatch(r"[a-z0-9][a-z0-9.-]*", parsed.hostname)
            or parsed.netloc != parsed.hostname or parsed.path or parsed.query or parsed.fragment
            or value != "https://" + parsed.hostname):
        raise ValueError("Website destinations require an exact HTTPS origin")
    return value


@dataclass(frozen=True)
class SiteConfig:
    environment: str
    site: str
    registration: str
    developers: str
    customers: str
    customer_portal: str
    documentation: str

    @classmethod
    def load(cls, env):
        mode = env.get("DUNAVRYN_SITE_ENVIRONMENT")
        if mode not in {"dev", "private-production", "production"}:
            raise ValueError("Configure a supported website environment")
        urls = tuple(_origin(env.get("DUNAVRYN_" + key, "")) for key in (
            "SITE_ORIGIN", "REGISTRATION_UPSTREAM", "DEVELOPER_ORIGIN", "CUSTOMER_ORIGIN",
            "CUSTOMER_PORTAL_ORIGIN", "DEVELOPER_API_ORIGIN",
        ))
        site, registration, developers, customers, customer_portal, documentation = map(
            lambda url: urlsplit(url).hostname, urls
        )
        if mode == "dev":
            expected_registration = "ats-customer-registration-308629595069.europe-west1.run.app"
            if site in {
                "r3-p0---dunavryn-corporate-sandbox-k3cxcbcyxq-ew.a.run.app",
                "r3-canonical-product---dunavryn-corporate-sandbox-k3cxcbcyxq-ew.a.run.app",
            }:
                customer = "r3-stabilization---ats-customer-portal-k3cxcbcyxq-ew.a.run.app"
                if (registration, developers, customers, customer_portal) != (
                    expected_registration,
                    "r3-stabilization---ats-developer-onboarding-k3cxcbcyxq-ew.a.run.app",
                    customer,
                    customer,
                ) or documentation not in {
                    "r3-stabilization---ats-developer-api-k3cxcbcyxq-ew.a.run.app",
                    "r3-canonical-scanner---ats-developer-api-k3cxcbcyxq-ew.a.run.app",
                }:
                    raise ValueError("The R3 corporate entry requires the stabilization destinations")
                return cls(mode, *urls)
            approved_developers = {
                "ats-developer-onboarding-308629595069.europe-west1.run.app",
                "r3-devhub---ats-developer-onboarding-k3cxcbcyxq-ew.a.run.app",
            }
            approved_customers = {
                "ats-customer-portal-308629595069.europe-west1.run.app",
                "r3-008---ats-customer-portal-k3cxcbcyxq-ew.a.run.app",
                "r3-integrated---ats-customer-portal-k3cxcbcyxq-ew.a.run.app",
                "r3-002-public-url---ats-customer-portal-k3cxcbcyxq-ew.a.run.app",
            }
            approved_documentation = {
                "ats-developer-api-308629595069.europe-west1.run.app",
                "r3-008---ats-developer-api-k3cxcbcyxq-ew.a.run.app",
                "r3-integrated---ats-developer-api-k3cxcbcyxq-ew.a.run.app",
                "r3-002-public-url---ats-developer-api-k3cxcbcyxq-ew.a.run.app",
            }
            if (
                site != "dunavryn-corporate-sandbox-308629595069.europe-west1.run.app"
                or registration != expected_registration
                or developers not in approved_developers
                or customers not in approved_customers
                or customer_portal not in approved_customers
                or documentation not in approved_documentation
            ):
                raise ValueError("DEV destinations must be approved DEV services")
        else:
            if (site != "dunavryn.com" or developers != "developers.dunavryn.com"
                    or customers != "customers.dunavryn.com"
                    or customer_portal != "customers.dunavryn.com"
                    or documentation != "developer-api.dunavryn.com"):
                raise ValueError("Production destinations must be canonical DUNAVRYN domains")
            service = "ats-customer-registration-ppat" if mode == "private-production" else "ats-customer-registration"
            if registration != service + "-567919253115.europe-west1.run.app":
                raise ValueError("Production registration upstream does not match the deployment mode")
        return cls(mode, *urls)

    @property
    def indexed(self):
        return self.environment == "production"

    def render_html(self, text):
        # The gateway rewrites navigation. Canonical and alternate metadata
        # continue identifying the public website in private deployments.
        metadata = re.compile(r"(<link\b[^>]*\brel=[\"'](?:canonical|alternate)[\"'][^>]*>)", re.IGNORECASE)

        def render_navigation(text):
            text = re.sub(r'(href=["\'])https://(?:www\.)?dunavryn\.com(/register/)', r"\1\2", text)
            text = re.sub(
                r'href=(["\'])https://portal\.dunavryn\.com/\?lang=(en|fr)#scanner\1',
                lambda match: f'href={match.group(1)}/free-scanner{"-fr" if match.group(2) == "fr" else ""}.html#scanner{match.group(1)}',
                text,
            )
            for domain, configured in (
                ("developers.dunavryn.com", self.developers),
                ("customers.dunavryn.com", self.customers),
                ("portal.dunavryn.com", self.customer_portal),
                ("developer-api.dunavryn.com", self.documentation),
                ("www.dunavryn.com", self.site),
                ("dunavryn.com", self.site),
            ):
                text = re.sub(r"https://" + re.escape(domain) + r"(?=[/\"'?#\s<]|$)",
                              lambda _: configured, text)
            return text

        return "".join(part if index % 2 else render_navigation(part)
                       for index, part in enumerate(metadata.split(text)))


def _registration_token(origin):
    query = urlencode({"audience": origin, "format": "full"})
    request = Request(
        "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?" + query,
        headers={"Metadata-Flavor": "Google"},
    )
    with urlopen(request, timeout=3) as response:
        token = response.read(8193).decode("ascii")
        if response.headers.get("Metadata-Flavor") != "Google" or not re.fullmatch(
                r"[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+", token) or len(token) > 8192:
            raise ValueError("Registration upstream identity is unavailable")
        return token


class SiteHandler(SimpleHTTPRequestHandler):
    timeout = 20

    def __init__(self, *args, config, **kwargs):
        self.config = config
        super().__init__(*args, **kwargs)

    def end_headers(self):
        if not self.config.indexed:
            self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        api_origin = self.config.documentation
        self.send_header(
            "Content-Security-Policy",
            "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; "
            f"connect-src 'self' {api_origin}; object-src 'none'",
        )
        super().end_headers()

    def send_head(self):
        path = Path(self.translate_path(self.path))
        if path.is_dir() and urlsplit(self.path).path.endswith("/"):
            path = path / "index.html"
        if not path.is_file():
            return super().send_head()
        if path.suffix == ".html":
            content_type = "text/html; charset=utf-8"
            payload = self.config.render_html(path.read_text(encoding="utf-8")).encode()
        else:
            return super().send_head()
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
        if urlsplit(self.path).path == "/assets/runtime-config.js":
            payload = b'window.__DUNAVRYN_RUNTIME__=Object.freeze({registrationOrigin:""});\n'
            self.send_response(200)
            self.send_header("Content-Type", "application/javascript; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            if not head:
                self.wfile.write(payload)
        elif self.path == "/health":
            self.send_json(200, {"status": "ok", "environment": self.config.environment}, head=head)
        elif self.path == "/sitemap.xml" and not self.config.indexed:
            self.send_error(404)
        elif self.path == "/robots.txt" and not self.config.indexed:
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
            f"https://{host}" != self.config.site
            or origin != self.config.site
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

        connection = http.client.HTTPSConnection(urlsplit(self.config.registration).hostname, timeout=15)
        try:
            headers = {"Content-Type": "application/json", "Accept": "application/json", "Origin": origin}
            if self.config.environment == "private-production":
                headers["X-Serverless-Authorization"] = "Bearer " + _registration_token(self.config.registration)
            connection.request("POST", self.path, json.dumps(body).encode(), headers)
            response = connection.getresponse()
            data = response.read(MAX_RESPONSE_BYTES + 1)
            if (
                300 <= response.status < 400
                or len(data) > MAX_RESPONSE_BYTES
                or response.headers.get_content_type() != "application/json"
            ):
                self.send_json(502, {"error": "invalid_registration_response"})
                return
            result = json.loads(data)
            if not isinstance(result, dict):
                self.send_json(502, {"error": "invalid_registration_response"})
                return
        except (OSError, ValueError, http.client.HTTPException):
            self.send_json(502, {"error": "registration_unavailable"})
            return
        finally:
            connection.close()
        self.send_json(response.status, result)

    def log_request(self, code="-", size="-"):
        # Avoid logging query parameters or registration data.
        self.log_message("%s %s %s", self.command, urlsplit(self.path).path, code)


if __name__ == "__main__":
    handler = partial(SiteHandler, directory=str(SITE_ROOT), config=SiteConfig.load(os.environ))
    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT", "8080"))), handler).serve_forever()
