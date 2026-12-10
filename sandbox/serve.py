"""Cloud Run static site and environment-isolated registration gateway."""

import http.client
import io
import json
import os
import re
from dataclasses import dataclass
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Mapping
from urllib.parse import urlsplit, urlunsplit


PUBLIC_SITE_ORIGIN = "https://dunavryn.com"
PUBLIC_DEVELOPER_ORIGIN = "https://developers.dunavryn.com"
PUBLIC_API_ORIGIN = "https://developer-api.dunavryn.com"
RUNTIME_CONFIG_PATH = "/assets/runtime-config.js"
SITE_ROOT = Path(os.environ.get("SANDBOX_SITE_ROOT", Path(__file__).parent / "site"))
ROUTES = {"/v1/customers/register", "/v1/customers/verify-email"}
MAX_REQUEST_BYTES = 8_192
MAX_RESPONSE_BYTES = 65_536


class RuntimeConfigurationError(ValueError):
    """Raised when a deployment environment is missing or unsafe."""


def _origin(value: str, name: str) -> str:
    value = value.strip()
    parsed = urlsplit(value)
    if (
        parsed.scheme != "https"
        or not parsed.hostname
        or parsed.username
        or parsed.password
        or parsed.path not in ("", "/")
        or parsed.query
        or parsed.fragment
    ):
        raise RuntimeConfigurationError(
            f"{name} must be an HTTPS origin without a path, query, or fragment"
        )
    return urlunsplit(("https", parsed.netloc, "", "", ""))


def _host(value: str, name: str) -> str:
    value = value.strip().lower()
    if not value or "://" in value or "/" in value or ":" in value:
        raise RuntimeConfigurationError(f"{name} contains an invalid host")
    if not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+", value):
        raise RuntimeConfigurationError(f"{name} contains an invalid host")
    return value


@dataclass(frozen=True)
class RuntimeConfig:
    """Validated destinations selected at process startup."""

    environment: str
    site_origin: str
    registration_origin: str
    developer_origin: str
    api_origin: str
    allowed_hosts: frozenset[str]
    client_registration_origin: str

    @classmethod
    def from_environment(cls, environ: Mapping[str, str] | None = None) -> "RuntimeConfig":
        values = os.environ if environ is None else environ
        environment = values.get("DUNAVRYN_ENVIRONMENT", "").strip().lower()
        if environment not in {"sandbox", "private-production", "public-production"}:
            raise RuntimeConfigurationError(
                "DUNAVRYN_ENVIRONMENT must be sandbox, private-production, or public-production"
            )

        def required(name: str) -> str:
            value = values.get(name, "").strip()
            if not value:
                raise RuntimeConfigurationError(f"{name} is required")
            return _origin(value, name)

        site_origin = required("DUNAVRYN_SITE_ORIGIN")
        registration_origin = required("DUNAVRYN_REGISTRATION_ORIGIN")
        developer_origin = required("DUNAVRYN_DEVELOPER_ORIGIN")
        api_origin = required("DUNAVRYN_API_ORIGIN")
        client_registration_origin = values.get(
            "DUNAVRYN_CLIENT_REGISTRATION_ORIGIN",
            "" if environment == "sandbox" else registration_origin,
        ).strip()
        if client_registration_origin:
            client_registration_origin = _origin(
                client_registration_origin, "DUNAVRYN_CLIENT_REGISTRATION_ORIGIN"
            )
            if client_registration_origin != registration_origin:
                raise RuntimeConfigurationError(
                    "DUNAVRYN_CLIENT_REGISTRATION_ORIGIN must match "
                    "DUNAVRYN_REGISTRATION_ORIGIN"
                )
        if environment == "sandbox" and client_registration_origin:
            raise RuntimeConfigurationError(
                "sandbox registration must use the same-origin gateway"
            )
        if environment == "public-production" and (
            site_origin != PUBLIC_SITE_ORIGIN
            or developer_origin != PUBLIC_DEVELOPER_ORIGIN
            or api_origin != PUBLIC_API_ORIGIN
        ):
            raise RuntimeConfigurationError(
                "public-production must use the canonical Production site, developer, and API origins"
            )
        if environment == "sandbox" and (
            site_origin == PUBLIC_SITE_ORIGIN
            or developer_origin == PUBLIC_DEVELOPER_ORIGIN
            or api_origin == PUBLIC_API_ORIGIN
        ):
            raise RuntimeConfigurationError(
                "sandbox destinations cannot use public Production origins"
            )
        configured_hosts = values.get("DUNAVRYN_ALLOWED_HOSTS", "").strip()
        allowed_hosts = frozenset(
            _host(host, "DUNAVRYN_ALLOWED_HOSTS")
            for host in (configured_hosts.split(",") if configured_hosts else [urlsplit(site_origin).hostname])
            if host.strip()
        )
        site_host = urlsplit(site_origin).hostname
        if site_host not in allowed_hosts:
            raise RuntimeConfigurationError(
                "DUNAVRYN_ALLOWED_HOSTS must include the site origin host"
            )
        return cls(
            environment=environment,
            site_origin=site_origin,
            registration_origin=registration_origin,
            developer_origin=developer_origin,
            api_origin=api_origin,
            allowed_hosts=allowed_hosts,
            client_registration_origin=client_registration_origin,
        )

    def client_script(self) -> str:
        """Return the browser configuration without server-side secrets."""
        payload = json.dumps(
            {
                "environment": self.environment,
                "registrationOrigin": self.client_registration_origin,
            },
            separators=(",", ":"),
        )
        return f"window.__DUNAVRYN_RUNTIME__=Object.freeze({payload});\n"


class SandboxHandler(SimpleHTTPRequestHandler):
    timeout = 20

    def __init__(self, *args, runtime_config: RuntimeConfig | None = None, **kwargs):
        self.runtime_config = runtime_config or RuntimeConfig.from_environment()
        super().__init__(*args, **kwargs)

    def end_headers(self):
        if self.runtime_config.environment != "public-production":
            self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        connect_sources = "'self'"
        if self.runtime_config.client_registration_origin:
            connect_sources += f" {self.runtime_config.client_registration_origin}"
        self.send_header(
            "Content-Security-Policy",
            "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; "
            f"connect-src {connect_sources}; object-src 'none'",
        )
        super().end_headers()

    def send_runtime_config(self):
        payload = self.runtime_config.client_script().encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/javascript; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        return io.BytesIO(payload)

    def send_head(self):
        request_path = urlsplit(self.path).path
        path = Path(self.translate_path(request_path))
        if request_path == RUNTIME_CONFIG_PATH:
            return self.send_runtime_config()
        if path.is_dir() and request_path.endswith("/"):
            path = path / "index.html"
        content_type = "text/html; charset=utf-8"
        if path.suffix == ".html" and path.is_file():
            content = path.read_text(encoding="utf-8")
            for public, sandbox in (
                (PUBLIC_DEVELOPER_ORIGIN, self.runtime_config.developer_origin),
                (PUBLIC_API_ORIGIN, self.runtime_config.api_origin),
            ):
                content = content.replace(public, sandbox)
            content = re.sub(
                r'(href=["\'])https://(?:www\.)?dunavryn\.com(/register/)',
                r"\1\2",
                content,
            )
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
        request_path = urlsplit(self.path).path
        if request_path == "/health":
            self.send_json(
                200,
                {"status": "ok", "environment": self.runtime_config.environment},
                head=head,
            )
        elif request_path == "/robots.txt" and self.runtime_config.environment != "public-production":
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
        request_path = urlsplit(self.path).path
        if request_path not in ROUTES:
            self.send_json(404, {"error": "unknown_route"})
            return
        host = self.headers.get("Host", "").lower()
        origin = self.headers.get("Origin", "")
        if (
            host not in self.runtime_config.allowed_hosts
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

        upstream = urlsplit(self.runtime_config.registration_origin)
        connection = http.client.HTTPSConnection(upstream.netloc, timeout=15)
        try:
            connection.request(
                "POST", request_path, json.dumps(body).encode(),
                {"Content-Type": "application/json", "Accept": "application/json", "Origin": origin},
            )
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
        self.log_message("%s %s %s", self.command, urlsplit(self.path).path, code)


if __name__ == "__main__":
    runtime_config = RuntimeConfig.from_environment()
    handler = partial(
        SandboxHandler,
        directory=str(SITE_ROOT),
        runtime_config=runtime_config,
    )
    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT", "8080"))), handler).serve_forever()
