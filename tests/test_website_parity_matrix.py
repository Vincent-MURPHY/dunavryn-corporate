"""Execute the website matrix against local Production and Sandbox serving modes."""
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

import pytest

from qualification.website_parity_matrix import CorporateWebsiteMatrix, PageStatus
from sandbox import serve
from test_sandbox_gateway import config


ROOT = Path(__file__).resolve().parents[1]
VIEWPORTS = {"mobile": 390, "tablet": 768, "desktop": 1440}
APPROVED = tuple(page for page in CorporateWebsiteMatrix.APPROVED_PAGES
                 if page.status == PageStatus.APPROVED)
SWAGGER_PATH = "/npm/swagger-ui-dist@5.17.14/"


@pytest.fixture(scope="module")
def websites():
    servers = [
        ThreadingHTTPServer(("127.0.0.1", 0), partial(serve.SiteHandler, directory=ROOT, config=config(mode)))
        for mode in ("production", "dev")
    ]
    threads = [Thread(target=server.serve_forever, daemon=True) for server in servers]
    for thread in threads:
        thread.start()
    try:
        yield tuple(f"http://127.0.0.1:{server.server_port}" for server in servers)
    finally:
        for server, thread in zip(servers, threads):
            server.shutdown()
            server.server_close()
            thread.join(timeout=3)


@pytest.fixture(scope="module")
def browser(websites):
    pytest.importorskip("playwright.sync_api")
    from playwright.sync_api import sync_playwright

    with sync_playwright() as playwright:
        chrome = playwright.chromium.launch(executable_path=os.getenv("ATS_BROWSER_CHROMIUM"))
        yield chrome
        chrome.close()


def restrict_network(route, origins, attempted, *, registration_origin=None):
    target = urlsplit(route.request.url)
    origin = f"{target.scheme}://{target.netloc}"
    if route.request.method != "GET":
        attempted.append((origin, target.path))
        if origin == registration_origin and target.path in serve.ROUTES:
            body = ({"challenge": "a" * 64} if target.path.endswith("register")
                    else {"status": "pending_approval"})
            route.fulfill(json=body)
            return
        if origin not in origins or target.path not in serve.ROUTES:
            route.abort()
            return
    if origin in origins:
        route.continue_()
        return
    asset = target.path.removeprefix(SWAGGER_PATH)
    if (target.netloc == "cdn.jsdelivr.net" and target.path.startswith(SWAGGER_PATH)
            and asset in {"swagger-ui-bundle.js", "swagger-ui.css"} and os.getenv("ATS_BROWSER_SITE_DIR")):
        route.fulfill(path=Path(os.environ["ATS_BROWSER_SITE_DIR"]) / "assets" / asset,
                      headers={"access-control-allow-origin": "*"})
        return
    route.abort()


def page_paths(site_page):
    path = site_page.path
    if path == "/":
        return (("/", "en"), ("/index-fr.html", "fr"))
    if path == "/docs/":
        return ((path, "en"), ("/docs/index-fr.html", "fr"))
    if path.endswith(".html"):
        return ((path, "en"), (path.removesuffix(".html") + "-fr.html", "fr"))
    return ((path, None),)


@pytest.mark.parametrize("site_page", APPROVED, ids=[page.path for page in APPROVED])
def test_approved_pages(site_page, websites, browser):
    production, sandbox = websites
    context = browser.new_context(service_workers="block")
    attempted = []
    context.route("**/*", lambda route: restrict_network(route, websites, attempted))
    page = context.new_page()
    page.set_default_timeout(4000)
    try:
        for path, lang in page_paths(site_page):
            rendered = []
            for origin in websites:
                response = page.goto(origin + path, wait_until="load", timeout=10000)
                assert response.status == 200 and page.url == origin + path
                if origin == sandbox:
                    assert response.headers["x-robots-tag"] == "noindex, nofollow"
                if lang is None:
                    rendered.append(response.body())
                    continue
                assert page.locator("html").get_attribute("lang") == lang
                assert page.title()
                assert page.locator('meta[name="description"]').get_attribute("content")
                canonical = page.locator('link[rel="canonical"]').get_attribute("href")
                assert urlsplit(canonical).hostname == "dunavryn.com"
                content = page.locator("main, article").first.inner_text()
                if origin == sandbox:
                    sandbox_docs, production_docs = config("dev").documentation, config("production").documentation
                    assert production_docs not in content
                    content = content.replace(sandbox_docs, production_docs)
                rendered.append((page.title(), content))
                assert page.locator("header a.brand").count() == 1
                if page.locator("header img").count():
                    assert page.locator("header img").first.evaluate("(image) => image.complete && image.naturalWidth > 0")
                for viewport in site_page.viewports:
                    page.set_viewport_size({"width": VIEWPORTS[viewport], "height": 900})
                    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), viewport
                if site_page.requires_registration:
                    assert page.locator('a[href*="/register/"], a[href*="/developer-register"], a[href*="/docs/access"]').count()
                language_switch = page.locator("header .lang-switch")
                if language_switch.count():
                    destination = urlsplit(language_switch.get_attribute("href"))
                    assert not destination.netloc or destination.netloc == urlsplit(origin).netloc
            assert rendered[0] == rendered[1]
        assert attempted == []
    finally:
        context.close()


@pytest.mark.parametrize("locale", ["en", "fr"])
@pytest.mark.parametrize("environment", ["production", "sandbox"])
def test_registration_uses_only_intended_origin(locale, environment, websites, browser):
    production, sandbox = websites
    origin = sandbox if environment == "sandbox" else production
    expected = origin
    context = browser.new_context(service_workers="block")
    attempted, locales = [], []

    def registration_route(route):
        if route.request.method == "POST" and urlsplit(route.request.url).path.endswith("/register"):
            locales.append(route.request.post_data_json["locale"])
        restrict_network(route, websites, attempted, registration_origin=expected)

    context.route("**/*", registration_route)
    try:
        page = context.new_page()
        page.goto(origin + "/register/?lang=" + locale)
        assert page.locator("#register-form").is_hidden()
        page.locator("#show-registration").click()
        for selector, value in (("first", "Synthetic"), ("last", "Customer"),
                                ("company", "R2 Test"), ("email", "customer@example.invalid")):
            page.locator("#" + selector).fill(value)
        page.locator("#register-submit").click()
        page.locator("#otp").fill("123456")
        page.locator("#verify-submit").click()
        page.locator("#verify-form").wait_for(state="hidden")
        assert attempted == [(expected, "/v1/customers/register"), (expected, "/v1/customers/verify-email")]
        assert locales == [locale]
    finally:
        context.close()


def test_developer_links_documentation_and_interactive_example(websites, browser):
    context = browser.new_context(service_workers="block")
    attempted = []
    context.route("**/*", lambda route: restrict_network(route, websites, attempted))
    try:
        page = context.new_page()
        for origin, expected_host in zip(websites, ("developers.dunavryn.com", urlsplit(config("dev").developers).hostname)):
            for path in ("/developers.html", "/developers-fr.html", "/docs/access.html", "/docs/access-fr.html"):
                page.goto(origin + path)
                for action in ("developer-login", "developer-register"):
                    links = page.locator(f'main a[href*="/{action}"], article a[href*="/{action}"]')
                    assert links.count()
                    assert all(urlsplit(href).hostname == expected_host for href in links.evaluate_all("a => a.map(x => x.href)"))
            page.goto(origin + "/developers.html")
            playground = page.locator("[data-playground]")
            playground.locator("button").click()
            assert "no_observed_indicators" in playground.locator("[data-example-response]").inner_text()
            response = page.goto(origin + "/docs/openapi-r2.json")
            assert "openapi" in response.json()
            for suffix in ("", "-fr"):
                requested = []
                def record_request(request):
                    requested.append(request)
                page.on("request", record_request)
                page.goto(origin + f"/docs/swagger{suffix}.html")
                assert page.locator("#swagger-load").is_visible()
                assert not any(SWAGGER_PATH in request.url or "/openapi.json" in request.url for request in requested)
                page.locator("#swagger-load").click()
                page.locator("#swagger-ui .opblock").first.wait_for()
                assert not page.get_by_role("button", name="Try it out").count()
                page.remove_listener("request", record_request)
        assert attempted == []
    finally:
        context.close()


def test_github_pages_registration_fallback_uses_only_the_current_public_endpoint(websites, browser):
    public_host = "https://dunavryn.com"
    registration_endpoint = "https://ats-customer-registration-l45uyg7y7a-ew.a.run.app"
    root = Path(__file__).resolve().parents[1]
    context = browser.new_context(service_workers="block")
    attempted = []

    def fixture_route(route):
        address = urlsplit(route.request.url)
        origin = f"{address.scheme}://{address.netloc}"
        if route.request.method == "POST":
            attempted.append((origin, address.path))
            if origin == registration_endpoint and address.path == "/v1/customers/register":
                route.fulfill(headers={"access-control-allow-origin": public_host},
                              json={"challenge": "a" * 64})
                return
        if origin == registration_endpoint and route.request.method == "OPTIONS":
            route.fulfill(status=204, headers={"access-control-allow-origin": public_host,
                          "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type"})
            return
        if origin == public_host:
            asset = root / address.path.lstrip("/")
            if asset.is_dir():
                asset /= "index.html"
            if asset.is_file():
                route.fulfill(path=asset)
                return
        route.abort()

    context.route("**/*", fixture_route)
    try:
        page = context.new_page()
        page.goto(public_host + "/register/")
        assert page.locator("#register-form").is_hidden()
        page.locator("#show-registration").click()
        for name, value in (("first", "Synthetic"), ("last", "Customer"), ("company", "Example"),
                            ("email", "test@example.invalid")):
            page.locator("#" + name).fill(value)
        page.locator("#register-submit").click()
        page.locator("#verify-form").wait_for(state="visible")
        assert attempted == [(registration_endpoint, "/v1/customers/register")]
    finally:
        context.close()


@pytest.mark.parametrize("language", ["en", "fr"])
@pytest.mark.parametrize("width", [390, 1440])
def test_r5_families_copy_and_single_primary_home_action(websites, browser, language, width):
    """Verify the actual bilingual R5 presentation with no live API requests."""
    import subprocess
    from playwright.sync_api import expect

    suffix = "-fr" if language == "fr" else ""
    origin = websites[1]
    attempted = []
    with browser.new_context(viewport={"width": width, "height": 900},
                             permissions=["clipboard-read", "clipboard-write"]) as context:
        context.route("**/*", lambda route: restrict_network(route, {origin}, attempted))
        page = context.new_page()
        page.goto(origin + f"/index{suffix}.html")
        expect(page.locator(".hero .actions > a")).to_have_count(1)
        expect(page.locator(".hero .actions > a")).to_have_attribute("href", f"free-scanner{suffix}.html")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2")
        page.goto(origin + f"/developers{suffix}.html")
        cards = page.locator(".r5-family-card")
        expect(cards).to_have_count(5)
        for card in cards.all():
            card.locator("summary").click()
            command = card.locator("pre code").inner_text()
            subprocess.run(["bash", "-n"], input=command, text=True, check=True)
            card.locator("[data-r5-copy]").click()
            expect(card.locator("[role=status]")).to_have_text("Copié." if suffix else "Copied.")
            assert page.evaluate("navigator.clipboard.readText()") == command
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2")
        assert not attempted
