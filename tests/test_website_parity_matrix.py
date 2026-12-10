"""Execute the website matrix against all corporate serving modes."""
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

import pytest

from qualification.website_parity_matrix import CorporateWebsiteMatrix, PageStatus
from sandbox import serve


ROOT = Path(__file__).resolve().parents[1]
VIEWPORTS = {"mobile": 390, "tablet": 768, "desktop": 1440}
SANDBOX_CONFIG = serve.RuntimeConfig.from_environment({
    "DUNAVRYN_ENVIRONMENT": "sandbox",
    "DUNAVRYN_SITE_ORIGIN": "https://sandbox.example.invalid",
    "DUNAVRYN_REGISTRATION_ORIGIN": "https://registration.sandbox.example.invalid",
    "DUNAVRYN_DEVELOPER_ORIGIN": "https://developers.sandbox.example.invalid",
    "DUNAVRYN_API_ORIGIN": "https://api.sandbox.example.invalid",
})
PRIVATE_CONFIG = serve.RuntimeConfig.from_environment({
    "DUNAVRYN_ENVIRONMENT": "private-production",
    "DUNAVRYN_SITE_ORIGIN": "https://private.example.invalid",
    "DUNAVRYN_REGISTRATION_ORIGIN": "https://registration.private.example.invalid",
    "DUNAVRYN_DEVELOPER_ORIGIN": "https://developers.private.example.invalid",
    "DUNAVRYN_API_ORIGIN": "https://api.private.example.invalid",
})
PUBLIC_CONFIG = serve.RuntimeConfig.from_environment({
    "DUNAVRYN_ENVIRONMENT": "public-production",
    "DUNAVRYN_SITE_ORIGIN": "https://dunavryn.com",
    "DUNAVRYN_REGISTRATION_ORIGIN": "https://registration.example.invalid",
    "DUNAVRYN_DEVELOPER_ORIGIN": "https://developers.dunavryn.com",
    "DUNAVRYN_API_ORIGIN": "https://developer-api.dunavryn.com",
})
APPROVED = tuple(page for page in CorporateWebsiteMatrix.APPROVED_PAGES
                 if page.status == PageStatus.APPROVED)
SWAGGER_PATH = "/npm/swagger-ui-dist@5.17.14/"


@pytest.fixture(scope="module")
def websites():
    servers = [
        ThreadingHTTPServer(
            ("127.0.0.1", 0),
            partial(serve.SandboxHandler, directory=ROOT, runtime_config=config),
        )
        for config in (PUBLIC_CONFIG, PRIVATE_CONFIG, SANDBOX_CONFIG)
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
        route.fulfill(path=Path(os.environ["ATS_BROWSER_SITE_DIR"]) / "assets" / asset)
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


def normalize_runtime_text(text):
    for config in (PRIVATE_CONFIG, SANDBOX_CONFIG):
        text = text.replace(config.api_origin, PUBLIC_CONFIG.api_origin)
    return text


@pytest.mark.parametrize("site_page", APPROVED, ids=[page.path for page in APPROVED])
def test_approved_pages(site_page, websites, browser):
    production, private, sandbox = websites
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
                if origin in (private, sandbox):
                    assert response.headers["x-robots-tag"] == "noindex, nofollow"
                if lang is None:
                    rendered.append(response.body())
                    continue
                assert page.locator("html").get_attribute("lang") == lang
                assert page.title()
                assert page.locator('meta[name="description"]').get_attribute("content")
                canonical = page.locator('link[rel="canonical"]').get_attribute("href")
                assert urlsplit(canonical).hostname == "dunavryn.com"
                rendered.append((
                    page.title(),
                    normalize_runtime_text(page.locator("main, article").first.inner_text()),
                ))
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
            assert rendered[0] == rendered[1] == rendered[2]
        assert attempted == []
    finally:
        context.close()


@pytest.mark.parametrize("locale", ["en", "fr"])
@pytest.mark.parametrize("environment", ["production", "private-production", "sandbox"])
def test_registration_uses_only_intended_origin(locale, environment, websites, browser):
    production, private, sandbox = websites
    origins = {
        "production": (production, PUBLIC_CONFIG.registration_origin),
        "private-production": (private, PRIVATE_CONFIG.registration_origin),
        "sandbox": (sandbox, sandbox),
    }
    origin, expected = origins[environment]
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
        for origin, expected_host, expected_api in zip(
            websites,
            (
                urlsplit(PUBLIC_CONFIG.developer_origin).hostname,
                urlsplit(PRIVATE_CONFIG.developer_origin).hostname,
                urlsplit(SANDBOX_CONFIG.developer_origin).hostname,
            ),
            (
                PUBLIC_CONFIG.api_origin,
                PRIVATE_CONFIG.api_origin,
                SANDBOX_CONFIG.api_origin,
            ),
        ):
            for path in ("/developers.html", "/developers-fr.html", "/docs/access.html", "/docs/access-fr.html"):
                page.goto(origin + path)
                for action in ("developer-login", "developer-register"):
                    links = page.locator(f'main a[href*="/{action}"], article a[href*="/{action}"]')
                    assert links.count()
                    assert all(urlsplit(href).hostname == expected_host for href in links.evaluate_all("a => a.map(x => x.href)"))
            page.goto(origin + "/developers.html")
            assert expected_api in page.locator("main").inner_text()
            playground = page.locator("[data-playground]")
            playground.locator("button").click()
            assert "no_observed_indicators" in playground.locator("[data-example-response]").inner_text()
            response = page.goto(origin + "/docs/openapi-r2.json")
            assert "openapi" in response.json()
            page.goto(origin + "/docs/swagger.html")
            page.locator("#swagger-ui .opblock").first.wait_for()
            assert not page.get_by_role("button", name="Try it out").count()
        assert attempted == []
    finally:
        context.close()
