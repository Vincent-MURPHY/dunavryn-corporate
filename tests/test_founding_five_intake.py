import io
import json
import unittest
from pathlib import Path

from founding_five_intake import RateLimiter, create_app, validate_application

ROOT = Path(__file__).resolve().parents[1]

SYNTHETIC_APPLICATION = {
    "company": "Example Research Ltd",
    "email": "PILOT@example.test",
    "role": "technical_owner",
    "sector": "ai_software",
    "authorized_test_environment": True,
    "terms_accepted": True,
    "website": "",
}


class FoundingFiveIntakeTests(unittest.TestCase):
    def request(self, app, payload=None, **overrides):
        raw_body = json.dumps(payload if payload is not None else SYNTHETIC_APPLICATION).encode()
        environ = {
            "REQUEST_METHOD": "POST",
            "CONTENT_TYPE": "application/json",
            "CONTENT_LENGTH": str(len(raw_body)),
            "REMOTE_ADDR": "192.0.2.10",
            "wsgi.input": io.BytesIO(raw_body),
        }
        environ.update(overrides)
        result = {}

        def start_response(status, headers):
            result["status"] = status
            result["headers"] = dict(headers)

        result["body"] = b"".join(app(environ, start_response)).decode()
        return result

    def open_app(self, submitted, **options):
        return create_app(
            enabled=True,
            owner_approved=True,
            submit=submitted.append,
            **options,
        )

    def test_default_wsgi_application_is_closed_without_reading_or_saving(self):
        submitted = []
        response = self.request(create_app(submit=submitted.append))
        self.assertEqual(response["status"], "404 Not Found")
        self.assertEqual(submitted, [])
        self.assertEqual(response["headers"]["Cache-Control"], "no-store")

    def test_bilingual_pages_remain_unpublished_and_have_no_live_form(self):
        for filename, closed_notice in (
            ("founding-five.html", "applications are not open"),
            ("founding-five-fr.html", "les candidatures ne sont pas ouvertes"),
        ):
            with self.subTest(filename=filename):
                page = (ROOT / filename).read_text(encoding="utf-8").lower()
                self.assertIn('name="robots" content="noindex,follow"', page)
                self.assertIn(closed_notice, page)
                self.assertNotIn("<form", page)
                self.assertNotIn("<script", page)
                self.assertIn("/docs/founding-five-privacy-draft.md", page)
                self.assertIn("/docs/founding-five-terms-draft.md", page)

    def test_owner_approval_is_a_separate_required_gate(self):
        submitted = []
        app = create_app(enabled=True, submit=submitted.append)
        self.assertEqual(self.request(app)["status"], "404 Not Found")
        self.assertEqual(submitted, [])

    def test_only_minimal_normalized_fields_reach_the_submitter(self):
        submitted = []
        response = self.request(self.open_app(submitted))
        self.assertEqual(response["status"], "202 Accepted")
        self.assertEqual(len(submitted), 1)
        self.assertEqual(
            submitted[0],
            {
                "company": "Example Research Ltd",
                "email": "pilot@example.test",
                "role": "technical_owner",
                "sector": "ai_software",
                "authorized_test_environment": True,
                "terms_accepted": True,
            },
        )
        self.assertNotIn("PILOT@", response["body"])

    def test_rejects_unexpected_or_unapproved_fields(self):
        for key, value in (
            ("message", "Please call me"),
            ("authorized_test_environment", False),
            ("terms_accepted", False),
            ("website", "bot"),
        ):
            with self.subTest(key=key):
                payload = dict(SYNTHETIC_APPLICATION, **{key: value})
                with self.assertRaises(ValueError):
                    validate_application(payload)

    def test_rejects_invalid_email_and_categories(self):
        for key, value in (
            ("email", "not-an-email"),
            ("role", "administrator"),
            ("role", ["technical_owner"]),
            ("sector", "unknown"),
            ("sector", ["ai_software"]),
        ):
            with self.subTest(key=key):
                with self.assertRaises(ValueError):
                    validate_application(dict(SYNTHETIC_APPLICATION, **{key: value}))

    def test_enforces_body_limit_before_reading(self):
        submitted = []
        response = self.request(
            self.open_app(submitted),
            CONTENT_LENGTH="4097",
            **{"wsgi.input": io.BytesIO(b"")},
        )
        self.assertEqual(response["status"], "413 Payload Too Large")
        self.assertEqual(submitted, [])

    def test_rate_limit_uses_remote_address_and_blocks_repeated_requests(self):
        submitted = []
        limiter = RateLimiter(max_requests=1, window_seconds=3600)
        app = self.open_app(submitted, rate_limiter=limiter)
        self.assertEqual(self.request(app)["status"], "202 Accepted")
        blocked = self.request(app, **{"HTTP_X_FORWARDED_FOR": "198.51.100.77"})
        self.assertEqual(blocked["status"], "429 Too Many Requests")
        self.assertEqual(len(submitted), 1)

    def test_rejects_wrong_method_and_content_type(self):
        app = self.open_app([])
        self.assertEqual(self.request(app, REQUEST_METHOD="GET")["status"], "405 Method Not Allowed")
        self.assertEqual(self.request(app, CONTENT_TYPE="text/plain")["status"], "415 Unsupported Media Type")

    def test_rejects_malformed_json_without_calling_submitter(self):
        submitted = []
        raw_body = b'{"company":'
        environ = {
            "REQUEST_METHOD": "POST",
            "CONTENT_TYPE": "application/json",
            "CONTENT_LENGTH": str(len(raw_body)),
            "REMOTE_ADDR": "192.0.2.10",
            "wsgi.input": io.BytesIO(raw_body),
        }
        response_data = {}

        def start_response(status, headers):
            response_data["status"] = status

        b"".join(self.open_app(submitted)(environ, start_response))
        self.assertEqual(response_data["status"], "422 Unprocessable Content")
        self.assertEqual(submitted, [])

    def test_submitter_failure_does_not_expose_exception_details(self):
        def fail(_application):
            raise RuntimeError("synthetic backend detail")

        response = self.request(create_app(enabled=True, owner_approved=True, submit=fail))
        self.assertEqual(response["status"], "503 Service Unavailable")
        self.assertNotIn("synthetic backend detail", response["body"])


if __name__ == "__main__":
    unittest.main()
