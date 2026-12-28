"""Capture and compare the complete R2/R3 corporate website surface.

The baseline is deliberately persisted separately from the source tree.  A later
source deletion therefore cannot make a route disappear from qualification.
Only read-only GET requests are made; transactional endpoints are never called.
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import sys
from collections import Counter, deque
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urldefrag, urljoin, urlsplit, urlunsplit
from urllib.request import Request, urlopen


SCHEMA_VERSION = "r3-009.website-regression.v1"
MAX_BODY_BYTES = 2_000_000
MAX_DISCOVERED_ROUTES = 500
MANDATORY_ROUTES = (
    "/",
    "/index-fr.html",
    "/register/",
    "/docs/",
    "/docs/index-fr.html",
    "/docs/openapi.json",
    "/docs/openapi-r2.json",
    "/docs/swagger.html",
    "/console/",
    "/robots.txt",
    "/sitemap.xml",
)
R3_ADDED_ROUTES = ("/mcp-scanner.html", "/mcp-scanner-fr.html")
PRODUCTION_TRANSACTIONAL_HOSTS = {
    "developers.dunavryn.com",
    "customers.dunavryn.com",
    "developer-api.dunavryn.com",
    "ats-customer-registration-l45uyg7y7a-ew.a.run.app",
    "ats-customer-registration-567919253115.europe-west1.run.app",
}
DEV_TRANSACTIONAL_HOST_MARKERS = (
    "dunavryn-corporate-sandbox-308629595069",
    "ats-customer-registration-308629595069",
    "ats-developer-onboarding-308629595069",
    "ats-customer-portal-308629595069",
    "ats-developer-api-308629595069",
)
ASSET_SUFFIXES = (
    ".avif",
    ".css",
    ".gif",
    ".ico",
    ".jpeg",
    ".jpg",
    ".js",
    ".json",
    ".png",
    ".svg",
    ".txt",
    ".webp",
    ".xml",
)
IGNORED_EDGE_PREFIXES = ("/cdn-cgi/",)


def _normalise_text(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def _normalise_path(value: str) -> str:
    parsed = urlsplit(value)
    path = parsed.path or "/"
    if not path.startswith("/"):
        path = "/" + path
    return path


def _route_for_reference(value: str, origin: str, base_path: str = "/") -> str | None:
    parsed = urlsplit(value)
    if parsed.scheme and parsed.scheme not in {"http", "https"}:
        return None
    base = origin.rstrip("/") + (base_path if base_path.startswith("/") else "/" + base_path)
    resolved = urlsplit(urljoin(base, value))
    if resolved.netloc != urlsplit(origin).netloc:
        return None
    return _normalise_path(urlunsplit(("", "", resolved.path, resolved.query, "")))


class InventoryParser(HTMLParser):
    """Extract rendered-HTML-relevant surfaces without executing page code."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.tags = Counter()
        self.links: list[dict[str, Any]] = []
        self.anchors: list[dict[str, Any]] = []
        self.images: list[dict[str, Any]] = []
        self.stylesheets: list[dict[str, Any]] = []
        self.scripts: list[dict[str, Any]] = []
        self.forms: list[dict[str, Any]] = []
        self.interactive: list[dict[str, Any]] = []
        self.regions: dict[str, list[dict[str, Any]]] = {"header": [], "footer": [], "nav": []}
        self._text: list[str] = []
        self._stack: list[tuple[str, dict[str, Any], int]] = []
        self._nav_stack: list[dict[str, Any]] = []

    @staticmethod
    def _attrs(attrs: list[tuple[str, str | None]]) -> dict[str, str]:
        return {key: value or "" for key, value in attrs}

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag = tag.lower()
        self.tags[tag] += 1
        values = self._attrs(attrs)
        record = {"tag": tag, "attrs": values}
        self._stack.append((tag, record, len(self._text)))
        if values.get("id"):
            self.anchors.append({"id": values["id"], "tag": tag})
        if tag == "a" and values.get("href") is not None:
            record.update({"href": values["href"], "text": ""})
            self.links.append(record)
            if self._nav_stack:
                self._nav_stack[-1]["links"].append(record)
        elif tag == "img" and values.get("src") is not None:
            self.images.append({"src": values["src"], "alt": values.get("alt", "")})
        elif tag == "link" and "stylesheet" in values.get("rel", "").lower():
            self.stylesheets.append({"href": values.get("href", "")})
        elif tag == "script" and values.get("src") is not None:
            self.scripts.append({"src": values["src"]})
        elif tag == "form":
            self.forms.append({
                "action": values.get("action", ""),
                "method": values.get("method", "get").lower(),
                "name": values.get("name", ""),
            })
        if tag in {"button", "input", "select", "textarea", "details", "summary"} or values.get("role") in {
            "button",
            "menu",
            "menuitem",
            "tab",
        }:
            self.interactive.append({
                "tag": tag,
                "type": values.get("type", ""),
                "id": values.get("id", ""),
                "name": values.get("name", ""),
                "role": values.get("role", ""),
                "aria": {key: value for key, value in values.items() if key.startswith("aria-")},
            })
        if tag in self.regions:
            region = {"tag": tag, "links": []}
            self.regions[tag].append(region)
            if tag == "nav":
                self._nav_stack.append(region)

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_endtag(self, tag: str) -> None:
        tag = tag.lower()
        for index in range(len(self._stack) - 1, -1, -1):
            if self._stack[index][0] != tag:
                continue
            _, record, text_start = self._stack.pop(index)
            record["text"] = _normalise_text("".join(self._text[text_start:]))
            if tag == "a":
                for link in reversed(self.links):
                    if link is record:
                        link["text"] = record["text"]
                        break
            if tag == "nav" and self._nav_stack:
                self._nav_stack.pop()
            return

    def handle_data(self, data: str) -> None:
        self._text.append(data)

    def result(self) -> dict[str, Any]:
        return {
            "lang": next(
                (record["attrs"].get("lang", "") for record in self._stack if record[0] == "html"),
                "",
            ),
            "tag_counts": dict(sorted(self.tags.items())),
            "links": [
                {
                    "href": item["href"],
                    "text": item.get("text", ""),
                    "rel": item["attrs"].get("rel", ""),
                    "target": item["attrs"].get("target", ""),
                }
                for item in self.links
            ],
            "anchors": self.anchors,
            "images": self.images,
            "stylesheets": self.stylesheets,
            "scripts": self.scripts,
            "forms": self.forms,
            "interactive": self.interactive,
            "regions": self.regions,
        }


def _parse_html(body: bytes) -> dict[str, Any]:
    parser = InventoryParser()
    parser.feed(body.decode("utf-8", errors="replace"))
    result = parser.result()
    # HTMLParser does not retain the html element after it closes.
    match = re.search(r"<html\b[^>]*\blang=[\"']([^\"']+)", body.decode("utf-8", errors="ignore"), re.I)
    if match:
        result["lang"] = match.group(1)
    return result


def _fetch(origin: str, path: str) -> dict[str, Any]:
    url = urljoin(origin.rstrip("/") + "/", path.lstrip("/"))
    request = Request(url, headers={"User-Agent": "DUNAVRYN-R3-009-read-only/1"})
    started = datetime.now(timezone.utc)
    try:
        with urlopen(request, timeout=20) as response:
            body = response.read(MAX_BODY_BYTES + 1)
            status = response.status
            headers = dict(response.headers.items())
            final_url = response.geturl()
    except HTTPError as error:
        body = error.read(MAX_BODY_BYTES + 1)
        status = error.code
        headers = dict(error.headers.items())
        final_url = error.geturl()
    except (OSError, URLError) as error:
        return {
            "path": path,
            "status": None,
            "final_url": url,
            "content_type": "",
            "bytes": 0,
            "sha256": "",
            "headers": {},
            "error": str(error),
            "duration_ms": round((datetime.now(timezone.utc) - started).total_seconds() * 1000, 2),
        }
    truncated = len(body) > MAX_BODY_BYTES
    body = body[:MAX_BODY_BYTES]
    content_type = headers.get("Content-Type", "").split(";", 1)[0].strip().lower()
    result: dict[str, Any] = {
        "path": path,
        "status": status,
        "final_url": final_url,
        "content_type": content_type,
        "bytes": len(body),
        "sha256": hashlib.sha256(body).hexdigest(),
        "headers": {
            key.lower(): value
            for key, value in headers.items()
            if key.lower() in {
                "cache-control",
                "content-security-policy",
                "content-type",
                "location",
                "referrer-policy",
                "strict-transport-security",
                "x-content-type-options",
                "x-frame-options",
                "x-robots-tag",
            }
        },
        "error": "response exceeds capture limit" if truncated else "",
        "duration_ms": round((datetime.now(timezone.utc) - started).total_seconds() * 1000, 2),
    }
    if "html" in content_type or path.endswith((".html", "/")):
        result["inventory"] = _parse_html(body)
    elif content_type in {"application/javascript", "text/javascript", "application/json", "text/plain"}:
        result["text_sha256"] = hashlib.sha256(body).hexdigest()
        if path.endswith("runtime-config.js"):
            result["runtime_config"] = body.decode("utf-8", errors="replace")
    return result


def _sitemap_routes(site: dict[str, Any]) -> list[str]:
    sitemap = site["routes"].get("/sitemap.xml", {})
    if not sitemap.get("status") or sitemap.get("status") >= 400:
        return []
    fetched = _fetch(site["origin"], "/sitemap.xml")
    if not fetched.get("status") or fetched["status"] >= 400:
        return []
    # The route inventory is independent of source discovery and is read from
    # the production sitemap itself.
    body = fetched.get("runtime_config", "")
    if not body:
        request = Request(
            urljoin(site["origin"].rstrip("/") + "/", "sitemap.xml"),
            headers={"User-Agent": "DUNAVRYN-R3-009-read-only/1"},
        )
        try:
            with urlopen(request, timeout=20) as response:
                body = response.read(MAX_BODY_BYTES).decode("utf-8", errors="replace")
        except (OSError, URLError):
            body = ""
    return sorted({
        _normalise_path(urlsplit(match).path)
        for match in re.findall(r"<loc>\s*(https?://[^<\s]+)\s*</loc>", body, re.I)
        if urlsplit(match).netloc == urlsplit(site["origin"]).netloc
    })


def _inventory_site(origin: str, seed_routes: list[str]) -> dict[str, Any]:
    routes: dict[str, dict[str, Any]] = {}
    queue = deque(sorted(set(seed_routes) | set(MANDATORY_ROUTES)))
    while queue and len(routes) < MAX_DISCOVERED_ROUTES:
        path = _normalise_path(queue.popleft())
        if path in routes:
            continue
        result = _fetch(origin, path)
        routes[path] = result
        inventory = result.get("inventory", {})
        for link in inventory.get("links", []) + inventory.get("images", []) + inventory.get("stylesheets", []) + inventory.get("scripts", []):
            reference = link.get("href") or link.get("src") or ""
            route = _route_for_reference(reference, origin, path)
            if (
                route
                and route not in routes
                and not route.startswith(IGNORED_EDGE_PREFIXES)
                and not route.lower().endswith(ASSET_SUFFIXES)
            ):
                queue.append(route)
    return {
        "origin": origin,
        "routes": routes,
        "route_count": len(routes),
        "truncated": bool(queue),
    }


def _reference_sets(page: dict[str, Any], origin: str) -> tuple[set[str], set[str]]:
    inventory = page.get("inventory", {})
    links = set()
    assets = set()
    page_path = page.get("path", "/")
    for entry in inventory.get("links", []):
        route = _route_for_reference(entry.get("href", ""), origin, page_path)
        if route:
            links.add(route)
    for entries, field in (
        (inventory.get("images", []), "src"),
        (inventory.get("stylesheets", []), "href"),
        (inventory.get("scripts", []), "src"),
    ):
        for entry in entries:
            route = _route_for_reference(entry.get(field, ""), origin, page_path)
            if route:
                assets.add(route)
    return links, assets


def _transactional_targets(site: dict[str, Any], *, candidate: bool) -> list[dict[str, str]]:
    findings = []
    for path, page in site["routes"].items():
        inventory = page.get("inventory", {})
        values = []
        values.extend(entry.get("href", "") for entry in inventory.get("links", []))
        values.extend(entry.get("action", "") for entry in inventory.get("forms", []))
        values.extend(entry.get("src", "") for entry in inventory.get("scripts", []))
        for value in values:
            parsed = urlsplit(value)
            host = (parsed.hostname or "").lower()
            if not host:
                continue
            if candidate and host in PRODUCTION_TRANSACTIONAL_HOSTS:
                findings.append({"page": path, "target": value, "reason": "production transactional host"})
            if not candidate and host in DEV_TRANSACTIONAL_HOST_MARKERS:
                findings.append({"page": path, "target": value, "reason": "DEV target in R2 baseline"})
    runtime = _fetch(site["origin"], "/assets/runtime-config.js")
    if candidate and runtime.get("runtime_config"):
        registration = re.search(r"registrationOrigin\s*:\s*['\"]([^'\"]*)", runtime["runtime_config"])
        if registration and registration.group(1):
            findings.append({
                "page": "/assets/runtime-config.js",
                "target": registration.group(1),
                "reason": "candidate runtime registration origin is not empty",
            })
    return findings


def _compare(baseline: dict[str, Any], candidate: dict[str, Any]) -> dict[str, Any]:
    baseline_routes = baseline["routes"]
    candidate_routes = candidate["routes"]
    differences = []
    blocking = []
    for path in sorted(baseline_routes):
        old = baseline_routes[path]
        new = candidate_routes.get(path) or _fetch(candidate["origin"], path)
        candidate_routes[path] = new
        old_status = old.get("status") or 0
        new_status = new.get("status") or 0
        if path == "/sitemap.xml" and new_status == 404:
            classification = "intentionally_modified"
        elif new_status == 404 and old_status < 400:
            classification = "missing"
            blocking.append({"path": path, "classification": classification, "reason": "approved R2 route returned 404 in R3"})
        elif new_status < 200 or new_status >= 400:
            classification = "broken"
            blocking.append({"path": path, "classification": classification, "reason": f"R3 returned HTTP {new_status}"})
        elif old.get("sha256") == new.get("sha256"):
            classification = "preserved"
        else:
            old_links, _ = _reference_sets(old, baseline["origin"])
            new_links, _ = _reference_sets(new, candidate["origin"])
            removed = sorted(
                reference
                for reference in old_links - new_links
                if not reference.startswith(IGNORED_EDGE_PREFIXES)
            )
            if removed:
                classification = "missing"
                blocking.append({
                    "path": path,
                    "classification": classification,
                    "reason": "R2 internal links are absent from R3",
                    "references": removed,
                })
            else:
                classification = "intentionally_modified"
        differences.append({
            "path": path,
            "classification": classification,
            "r2_status": old_status,
            "r3_status": new_status,
            "r2_sha256": old.get("sha256", ""),
            "r3_sha256": new.get("sha256", ""),
        })
    added = sorted(set(candidate_routes) - set(baseline_routes))
    for path in added:
        differences.append({
            "path": path,
            "classification": "added",
            "r2_status": None,
            "r3_status": candidate_routes[path].get("status"),
            "r2_sha256": "",
            "r3_sha256": candidate_routes[path].get("sha256", ""),
        })
    return {"differences": differences, "blocking_findings": blocking}


def _validate_references(candidate: dict[str, Any]) -> list[dict[str, Any]]:
    broken = []
    cache: dict[str, dict[str, Any]] = {}
    for path, page in candidate["routes"].items():
        links, assets = _reference_sets(page, candidate["origin"])
        for reference in sorted(links | assets):
            if reference.startswith(IGNORED_EDGE_PREFIXES):
                continue
            if reference not in cache:
                cache[reference] = _fetch(candidate["origin"], reference)
            status = cache[reference].get("status") or 0
            if status < 200 or status >= 400:
                broken.append({
                    "page": path,
                    "reference": reference,
                    "status": status,
                    "classification": "broken",
                })
    return broken


def _html_report(report: dict[str, Any]) -> str:
    summary = report["summary"]
    rows = []
    for item in report["differences"]:
        css = "blocking" if item["classification"] in {"missing", "broken", "incorrectly_routed"} else ""
        rows.append(
            "<tr class=\"{css}\"><td><code>{path}</code></td><td>{classification}</td>"
            "<td>{r2}</td><td>{r3}</td></tr>".format(
                css=css,
                path=html.escape(item["path"]),
                classification=html.escape(item["classification"]),
                r2=item["r2_status"],
                r3=item["r3_status"],
            )
        )
    findings = "".join(
        f"<li><code>{html.escape(item.get('path', ''))}</code>: {html.escape(item.get('reason', ''))}</li>"
        for item in report["blocking_findings"]
    ) or "<li>None</li>"
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>R3-009 website regression</title>
<style>
body{{font:16px system-ui,sans-serif;max-width:1200px;margin:2rem auto;padding:0 1rem;color:#172b2b}}
table{{border-collapse:collapse;width:100%}}th,td{{border:1px solid #ccd5d0;padding:.45rem;text-align:left}}
th{{background:#edf3ef}}.blocking{{background:#ffe5e5}}.decision{{font-size:1.4rem;font-weight:700}}
code{{overflow-wrap:anywhere}}.pass{{color:#075b42}}.fail{{color:#9e1b1b}}
</style></head><body>
<h1>R3-009 corporate website regression</h1>
<p>Read-only comparison of <code>{html.escape(report['baseline']['origin'])}</code>
against <code>{html.escape(report['candidate']['origin'])}</code>.</p>
<p class="decision {'pass' if report['release_decision'] == 'PASS' else 'fail'}">
Release decision: {html.escape(report['release_decision'])}</p>
<dl><dt>R2 routes</dt><dd>{summary['r2_routes']}</dd>
<dt>R3 routes</dt><dd>{summary['r3_routes']}</dd>
<dt>Differences</dt><dd>{summary['differences']}</dd>
<dt>Blocking findings</dt><dd>{summary['blocking_findings']}</dd>
<dt>Broken references</dt><dd>{summary['broken_references']}</dd></dl>
<h2>Blocking findings</h2><ul>{findings}</ul>
<h2>Page-by-page classification</h2>
<table><thead><tr><th>Path</th><th>Classification</th><th>R2</th><th>R3</th></tr></thead>
<tbody>{''.join(rows)}</tbody></table>
<h2>Qualification evidence</h2>
<pre>{html.escape(json.dumps(report.get('browser_qualification', {}), indent=2, ensure_ascii=False))}</pre>
</body></html>"""


def run(args: argparse.Namespace) -> int:
    baseline_path = Path(args.baseline)
    if baseline_path.exists() and not args.refresh_baseline:
        baseline = json.loads(baseline_path.read_text(encoding="utf-8"))
    else:
        baseline = _inventory_site(args.r2_url.rstrip("/"), MANDATORY_ROUTES)
        sitemap = _fetch(args.r2_url.rstrip("/"), "/sitemap.xml")
        baseline["sitemap"] = sitemap
        routes = sorted(set(_sitemap_routes(baseline) + list(baseline["routes"])))
        baseline = _inventory_site(args.r2_url.rstrip("/"), routes)
        baseline["schema_version"] = SCHEMA_VERSION
        baseline["captured_at"] = datetime.now(timezone.utc).isoformat()
        baseline["approved_routes"] = sorted(baseline["routes"])
        baseline_path.parent.mkdir(parents=True, exist_ok=True)
        baseline_path.write_text(json.dumps(baseline, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    if baseline.get("schema_version") != SCHEMA_VERSION:
        raise ValueError(f"Unsupported baseline schema: {baseline.get('schema_version')}")
    candidate = _inventory_site(
        args.r3_url.rstrip("/"),
        baseline["approved_routes"] + list(R3_ADDED_ROUTES),
    )
    comparison = _compare(baseline, candidate)
    broken_references = _validate_references(candidate)
    blocking = comparison["blocking_findings"] + broken_references
    transactional = _transactional_targets(candidate, candidate=True)
    for item in transactional:
        blocking.append({
            "path": item["page"],
            "classification": "incorrectly_routed",
            "reason": item["reason"],
            "target": item["target"],
        })
    browser = {}
    if args.browser_evidence:
        browser = json.loads(Path(args.browser_evidence).read_text(encoding="utf-8"))
        if browser.get("mandatory") is not True or browser.get("status") != "passed":
            blocking.append({"classification": "broken", "reason": "mandatory browser evidence did not pass"})
    else:
        blocking.append({"classification": "broken", "reason": "mandatory browser evidence was not supplied"})
        browser = {"mandatory": True, "status": "not_run"}
    report = {
        "schema_version": SCHEMA_VERSION,
        "captured_at": datetime.now(timezone.utc).isoformat(),
        "baseline": {
            "origin": baseline["origin"],
            "captured_at": baseline.get("captured_at", ""),
            "approved_routes": baseline["approved_routes"],
            "source": "live R2 read-only sitemap and GET crawl",
        },
        "candidate": {
            "origin": candidate["origin"],
            "route_count": candidate["route_count"],
            "source_sha": args.source_sha,
            "image_digest": args.image_digest,
            "revision": args.revision,
        },
        "summary": {
            "r2_routes": len(baseline["approved_routes"]),
            "r3_routes": candidate["route_count"],
            "differences": len(comparison["differences"]),
            "blocking_findings": len(blocking),
            "broken_references": len(broken_references),
        },
        "differences": comparison["differences"],
        "blocking_findings": blocking,
        "transactional_routing": {
            "candidate_production_targets": transactional,
            "r2_dev_targets": _transactional_targets(baseline, candidate=False),
        },
        "browser_qualification": browser,
        "routes": {
            "r2": baseline["routes"],
            "r3": candidate["routes"],
        },
        "security_headers": {
            path: candidate["routes"].get(path, {}).get("headers", {})
            for path in ("/", "/register/", "/docs/")
        },
        "release_decision": "PASS" if not blocking else "NO-GO",
    }
    output = Path(args.report_json)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    html_output = Path(args.report_html)
    html_output.parent.mkdir(parents=True, exist_ok=True)
    html_output.write_text(_html_report(report), encoding="utf-8")
    print(json.dumps({
        "release_decision": report["release_decision"],
        "r2_routes": report["summary"]["r2_routes"],
        "r3_routes": report["summary"]["r3_routes"],
        "blocking_findings": report["summary"]["blocking_findings"],
        "report_json": str(output),
        "report_html": str(html_output),
    }, indent=2))
    return 0 if report["release_decision"] == "PASS" else 2


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--r2-url", default="https://dunavryn.com")
    parser.add_argument("--r3-url", required=True)
    parser.add_argument("--baseline", default="qualification/r2-production-baseline.json")
    parser.add_argument("--refresh-baseline", action="store_true")
    parser.add_argument("--report-json", default="evidence/r3-009/website-regression.json")
    parser.add_argument("--report-html", default="evidence/r3-009/website-regression.html")
    parser.add_argument("--browser-evidence")
    parser.add_argument("--source-sha", default="")
    parser.add_argument("--image-digest", default="")
    parser.add_argument("--revision", default="")
    return run(parser.parse_args())


if __name__ == "__main__":
    sys.exit(main())
