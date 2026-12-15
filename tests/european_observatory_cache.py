"""Local browser qualification of public snapshot cache and rights invalidation."""

from contextlib import contextmanager
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
VERSION = "/assets/european-observatory-version.json"
SNAPSHOT = "/assets/european-observatory-data.json"
API = "/v1/observatory/european-intelligence"


class PagesServer(SimpleHTTPRequestHandler):
    def __init__(self, *args, directory, state, **kwargs):
        self.state = state
        super().__init__(*args, directory=directory, **kwargs)

    def log_message(self, *_):
        pass

    def send_body(self, body, code=200, content_type="application/json", cache="no-store"):
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        path = urlsplit(self.path).path
        if path.startswith("/assets/") and path not in {VERSION, SNAPSHOT}:
            self.send_header("Cache-Control", "max-age=600")
        super().end_headers()

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == VERSION:
            self.state["markers"].append(self.path)
            self.send_body(json.dumps({"sha256": self.state["version"]}).encode(), self.state["marker_status"])
        elif path == SNAPSHOT:
            self.state["snapshots"].append(self.path)
            body = self.state["body"]
            self.state["snapshot_bytes"] += len(body)
            self.send_body(body, cache="max-age=600")
        elif path == API:
            self.state["api"].append(self.path)
            self.send_body(self.state["private_fixture"], cache="no-store")
        elif path in self.state["pages"]:
            page = self.state["pages"][path]
            if not self.state["stale_html"]:
                page = page.replace(self.state["original_version"], self.state["version"])
            self.send_body(page.encode(), content_type="text/html")
        else:
            super().do_GET()


@contextmanager
def serve(root=ROOT):
    body = (root / SNAPSHOT.lstrip("/")).read_bytes()
    version = sha256(body).hexdigest()
    pages = {f"/european-intelligence{suffix}.html": (root / f"european-intelligence{suffix}.html").read_text()
             for suffix in ("", "-fr")}
    state = {"original_version": version, "version": version, "body": body, "pages": pages,
             "marker_status": 200, "stale_html": False, "markers": [], "snapshots": [], "snapshot_bytes": 0,
             "api": [], "private_fixture": (ROOT / "tests/fixtures/european-observatory-ireland-uk.json").read_bytes()}
    handler = partial(PagesServer, directory=root, state=state)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        yield server.server_port, state
        server.shutdown()


def show_public(page, url, expected_national):
    page.goto(url)
    expect(page.locator('[data-stat="national_advisory_records"]')).to_have_text(str(expected_national))
    ireland = page.locator('#publisher-directory button[data-source="ncsc_ie"]')
    ireland.click()
    expect(page.locator('#source-details > .eu-refs a[href="https://www.ncsc.gov.ie/news/"]')).to_be_visible()
    expect(page.locator("#source-details")).not_to_contain_text("2612110249")


def blocked(page, url):
    page.goto("about:blank")
    page.goto(url)
    expect(page.locator("#observatory-status button")).to_be_visible()
    expect(page.locator("#publisher-directory .eu-publisher")).to_have_count(0)


def verify(browser, suffix):
    with serve() as (port, state), browser.new_context(service_workers="block") as context:
        page = context.new_page()
        url = f"http://dunavryn.com:{port}/european-intelligence{suffix}.html"
        show_public(page, url, 2)
        assert state["snapshots"] == [f"{SNAPSHOT}?v={state['version']}"]
        assert state["snapshot_bytes"] == len(state["body"])
        # Put a blank document between visits so this is navigation, not a reload.
        page.goto("about:blank")
        show_public(page, url, 2)
        assert len(state["snapshots"]) == 1 and len(set(state["markers"])) == 2
        state["marker_status"] = 503
        blocked(page, url)
        assert len(state["snapshots"]) == 1
        state["marker_status"] = 200
        show_public(page, url, 2)
        assert len(state["snapshots"]) == 1

        # Model a newly published rights decision that removes the UK feed.
        update = json.loads(state["body"])
        uk = next(p for p in update["publishers"] if p["id"] == "ncsc_uk")
        uk.update(interfaces=[], publication_scope="publisher_link_only", verified_acquisition_status="rights_restricted")
        update["totals"].update(national_advisory_records=0, national_advisory_identifier_groups=0)
        old_body = state["body"]
        new_body = json.dumps(update).encode()
        state["version"] = sha256(new_body).hexdigest()
        state["stale_html"] = True
        page.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide', {persisted:true}))")
        expect(page.locator("#intelligence")).to_be_hidden()
        with page.expect_navigation(wait_until="load"):
            page.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true}))")
        expect(page.locator("#observatory-status button")).to_be_visible()
        expect(page.locator("#publisher-directory .eu-publisher")).to_have_count(0)
        assert len(state["snapshots"]) == 1
        state["stale_html"] = False
        blocked(page, url)  # Deliberately serve the old body under the new version.
        assert len(state["snapshots"]) == 2 and state["body"] == old_body, state["snapshots"]
        assert not state["api"]
        state["body"] = new_body
        with browser.new_context(service_workers="block") as fresh:
            show_public(fresh.new_page(), url, 0)
        assert state["snapshots"][-1] == f"{SNAPSHOT}?v={state['version']}"
        assert not state["api"]

        private = context.new_page()
        private.add_init_script("""(() => {
          const original = window.fetch;
          window.auditPrivateCache = null;
          window.fetch = (url, opts) => {
            if (url === '/v1/observatory/european-intelligence') window.auditPrivateCache = opts.cache;
            return original(url, opts);
          };
        })();""")
        private.goto(f"http://127.0.0.1:{port}/european-intelligence{suffix}.html")
        expect(private.locator("#publisher-directory .eu-publisher")).to_have_count(2)
        assert private.evaluate("window.auditPrivateCache") == "no-store"
        assert state["api"] == [API]


def main():
    with sync_playwright() as playwright, playwright.chromium.launch(args=[
        "--no-proxy-server", "--host-resolver-rules=MAP dunavryn.com 127.0.0.1",
    ]) as browser:
        for suffix in ("", "-fr"):
            verify(browser, suffix)
    print("PASS: EN/FR cached reuse, withdrawal, integrity mismatch, marker failure and private no-store")


if __name__ == "__main__":
    main()
