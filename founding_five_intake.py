"""Unpublished Founding Five intake scaffold; the default WSGI app is closed."""

from __future__ import annotations

import ipaddress
import json
import re
import threading
import time
from collections import deque
from collections.abc import Callable, Mapping
from typing import Any

MAX_BODY_BYTES = 4096
RATE_LIMIT_REQUESTS = 5
RATE_LIMIT_WINDOW_SECONDS = 3600
MAX_RATE_LIMIT_KEYS = 4096

_EMAIL = re.compile(
    r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@"
    r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?"
    r"(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$",
    re.ASCII,
)
_ROLES = frozenset({"technical_owner", "security", "product", "leadership"})
_SECTORS = frozenset({"telecom", "finance", "industry", "ai_software", "cybersecurity", "other"})
_FIELDS = frozenset(
    {
        "company",
        "email",
        "role",
        "sector",
        "authorized_test_environment",
        "terms_accepted",
        "website",
    }
)


class RateLimiter:
    """Bounded, process-local limiter; it does not persist or log client addresses."""

    def __init__(
        self,
        max_requests: int = RATE_LIMIT_REQUESTS,
        window_seconds: int = RATE_LIMIT_WINDOW_SECONDS,
        max_keys: int = MAX_RATE_LIMIT_KEYS,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        if min(max_requests, window_seconds, max_keys) < 1:
            raise ValueError("Rate-limit settings must be positive.")
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.max_keys = max_keys
        self._clock = clock
        self._requests: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def allow(self, client_address: str) -> bool:
        try:
            client_address = ipaddress.ip_address(client_address).compressed
        except (TypeError, ValueError):
            return False
        now = self._clock()
        cutoff = now - self.window_seconds
        with self._lock:
            for address, timestamps in list(self._requests.items()):
                while timestamps and timestamps[0] <= cutoff:
                    timestamps.popleft()
                if not timestamps:
                    del self._requests[address]
            timestamps = self._requests.get(client_address)
            if timestamps is None:
                if len(self._requests) >= self.max_keys:
                    return False
                timestamps = self._requests[client_address] = deque()
            if len(timestamps) >= self.max_requests:
                return False
            timestamps.append(now)
            return True


def _text(value: Any, maximum: int) -> str:
    if not isinstance(value, str):
        raise ValueError("Invalid application.")
    value = value.strip()
    if not value or len(value) > maximum or any(ord(char) < 32 or ord(char) == 127 for char in value):
        raise ValueError("Invalid application.")
    return value


def validate_application(payload: Any) -> dict[str, Any]:
    """Validate and normalize the minimal proposed application schema."""
    if not isinstance(payload, Mapping) or set(payload) != _FIELDS:
        raise ValueError("Invalid application.")
    company = _text(payload["company"], 120)
    email = _text(payload["email"], 254)
    if not _EMAIL.fullmatch(email) or ".." in email.split("@", 1)[0]:
        raise ValueError("Invalid application.")
    if len(email.split("@", 1)[0]) > 64:
        raise ValueError("Invalid application.")
    role = payload["role"]
    sector = payload["sector"]
    if not isinstance(role, str) or role not in _ROLES:
        raise ValueError("Invalid application.")
    if not isinstance(sector, str) or sector not in _SECTORS:
        raise ValueError("Invalid application.")
    if payload["authorized_test_environment"] is not True or payload["terms_accepted"] is not True:
        raise ValueError("Invalid application.")
    if not isinstance(payload["website"], str) or payload["website"]:
        raise ValueError("Invalid application.")
    return {
        "company": company,
        "email": email.casefold(),
        "role": role,
        "sector": sector,
        "authorized_test_environment": True,
        "terms_accepted": True,
    }


def _respond(start_response: Callable[..., Any], status: str, message: str) -> list[bytes]:
    body = (message + "\n").encode("utf-8")
    start_response(
        status,
        [
            ("Content-Type", "text/plain; charset=utf-8"),
            ("Content-Length", str(len(body))),
            ("Cache-Control", "no-store"),
            ("X-Content-Type-Options", "nosniff"),
            ("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"),
            ("Referrer-Policy", "no-referrer"),
        ],
    )
    return [body]


def create_app(
    *,
    enabled: bool = False,
    owner_approved: bool = False,
    submit: Callable[[dict[str, Any]], Any] | None = None,
    rate_limiter: RateLimiter | None = None,
) -> Callable[..., list[bytes]]:
    """Create an isolated WSGI handler; acceptance also requires an explicit submitter."""
    limiter = rate_limiter or RateLimiter()
    is_open = enabled and owner_approved and callable(submit)

    def application(environ: Mapping[str, Any], start_response: Callable[..., Any]) -> list[bytes]:
        if not is_open:
            return _respond(start_response, "404 Not Found", "Founding Five intake is not open.")
        if environ.get("REQUEST_METHOD") != "POST":
            return _respond(start_response, "405 Method Not Allowed", "Method not allowed.")
        content_type = environ.get("CONTENT_TYPE", "").split(";", 1)[0].strip().lower()
        if content_type != "application/json":
            return _respond(start_response, "415 Unsupported Media Type", "Unsupported media type.")
        raw_length = environ.get("CONTENT_LENGTH", "")
        if (
            not isinstance(raw_length, str)
            or not raw_length.isdigit()
            or len(raw_length) > len(str(MAX_BODY_BYTES))
        ):
            return _respond(start_response, "400 Bad Request", "Invalid request.")
        content_length = int(raw_length)
        if content_length > MAX_BODY_BYTES:
            return _respond(start_response, "413 Payload Too Large", "Request is too large.")
        client_address = environ.get("REMOTE_ADDR", "")
        if not client_address:
            return _respond(start_response, "400 Bad Request", "Invalid request.")
        if not limiter.allow(client_address):
            return _respond(start_response, "429 Too Many Requests", "Request unavailable.")
        stream = environ.get("wsgi.input")
        if stream is None:
            return _respond(start_response, "400 Bad Request", "Invalid request.")
        raw_body = stream.read(content_length)
        if len(raw_body) != content_length:
            return _respond(start_response, "400 Bad Request", "Invalid request.")
        try:
            payload = json.loads(raw_body)
            application_data = validate_application(payload)
        except (UnicodeDecodeError, json.JSONDecodeError, RecursionError, ValueError):
            return _respond(start_response, "422 Unprocessable Content", "Invalid application.")
        try:
            submit(application_data)
        except Exception:
            return _respond(start_response, "503 Service Unavailable", "Application unavailable.")
        return _respond(start_response, "202 Accepted", "Application received.")

    return application


application = create_app()
