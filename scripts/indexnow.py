#!/usr/bin/env python3
"""Verify the deployed GitHub Pages revision before notifying IndexNow."""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from html.parser import HTMLParser
import html
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from urllib import error, parse, request
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
HOST = "dunavryn.com"
SITE = "https://" + HOST
KEY = "0ea455c5f14047e69c354e82145985f3"
KEY_FILE = KEY + ".txt"
API = "https://api.indexnow.org/indexnow"


def cmd(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def url_for(path):
    if path == "index.html":
        return SITE + "/"
    if path.endswith("/index.html"):
        return SITE + "/" + path[:-len("index.html")]
    return SITE + "/" + path.lstrip("/")


def sitemap_urls(xml):
    document = ET.fromstring(xml)
    urls = {e.text.strip() for e in document.findall(".//{*}loc") if e.text}
    for url in urls:
        parts = parse.urlsplit(url)
        if parts.scheme != "https" or parts.netloc != HOST or parts.query or parts.fragment:
            raise ValueError("Non-canonical/foreign sitemap URL: " + url)
    return urls


def changed_files(before):
    if not before or before == "0" * 40:
        return [("A", x) for x in cmd("ls-files").splitlines()]
    result = []
    for line in cmd("diff", "--name-status", "--find-renames", before, "HEAD").splitlines():
        bits = line.split("\t")
        kind = bits[0][:1]
        if kind in {"R", "C"}:
            result.extend([("D", bits[1]), ("A", bits[2])])
        else:
            result.append((kind, bits[-1]))
    return result


def build_plan(before="", full=False):
    urls = sitemap_urls((ROOT / "sitemap.xml").read_text(encoding="utf-8"))
    old = set()
    if before and before != "0" * 40:
        try:
            old = sitemap_urls(cmd("show", before + ":sitemap.xml"))
        except (subprocess.CalledProcessError, ET.ParseError):
            pass
    notice = set(urls) if full else set()
    files = set()
    assets = set()
    changes = [] if full else changed_files(before)
    for status, path in changes:
        if path.startswith("assets/") or path.endswith((".css", ".js")):
            if status != "D":
                assets.add(path)
            notice.update(urls)
        elif path == KEY_FILE:
            # The first publication of the ownership proof announces every existing page.
            if status != "D":
                notice.update(urls)
        elif path == "sitemap.xml":
            files.add(path)
            notice.update(urls.symmetric_difference(old))
        elif path.endswith((".html", ".htm")):
            notice.add(url_for(path))
            if status != "D":
                files.add(path)
        elif path in ("llms.txt", "llms-full.txt", "evidence/latest.json") or (
            path.startswith("docs/") and path.endswith(".md")
        ):
            if status != "D":
                files.add(path)
                notice.add(url_for(path))
    if full:
        files.add("sitemap.xml")
        files.update(p for p in ("llms.txt", "llms-full.txt") if (ROOT / p).exists())
    files.update(("index.html", "index-fr.html", KEY_FILE))
    return {"urls": sorted(notice), "files": sorted(files), "assets": sorted(assets),
            "changes": changes, "full": full}


class HTMLSignature(HTMLParser):
    """Stable HTML comparison despite Cloudflare's email-link obfuscation."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.body = False
        self.hidden = []
        self.in_title = False
        self.title = []
        self.text = []
        self.links = []
        self.meta = {}
        self.lang = ""

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "html":
            self.lang = d.get("lang", "")
        if tag == "title":
            self.in_title = True
        if tag == "meta" and d.get("name") in ("description", "robots"):
            self.meta[d["name"]] = d.get("content", "")
        if tag == "link" and d.get("rel") == "canonical":
            self.meta["canonical"] = d.get("href", "")
        if tag == "body":
            self.body = True
        if tag in ("script", "style", "svg", "noscript"):
            self.hidden.append(tag)
        elif tag == "a" and (d.get("href", "").startswith("mailto:") or
                              d.get("href", "").startswith("/cdn-cgi/l/email-protection")):
            self.hidden.append("a")
        elif tag == "a" and self.body and not self.hidden:
            self.links.append(d.get("href", ""))

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if self.hidden and self.hidden[-1] == tag:
            self.hidden.pop()
        if tag == "body":
            self.body = False

    def handle_data(self, data):
        if self.in_title:
            self.title.append(data)
        if self.body and not self.hidden:
            self.text.append(data)

    def signature(self):
        def normal(s):
            return " ".join(html.unescape(s).split())
        return (self.lang, normal(" ".join(self.title)),
                tuple(sorted(self.meta.items())), normal(" ".join(self.text)),
                tuple(self.links))


def signature(data):
    parser = HTMLSignature()
    parser.feed(data.decode("utf-8"))
    return parser.signature()


def fetch(url, timeout=25):
    req = request.Request(url, headers={
        "User-Agent": "DUNAVRYN-DeploymentVerifier/1.0", "Accept": "*/*",
    })
    with request.urlopen(req, timeout=timeout) as response:
        if response.status != 200:
            raise RuntimeError("Unexpected HTTP " + str(response.status) + " at " + url)
        return response.read()


def verify_file(path, sha):
    source = ROOT / path
    if not source.is_file():
        raise FileNotFoundError("Missing source file " + path)
    expected = source.read_bytes()
    target = url_for(path)
    checks = [target]
    if path.endswith((".html", ".htm")):
        checks.append(target + "?ats_release=" + sha[:16])
    for url in checks:
        received = fetch(url)
        if path.endswith((".html", ".htm")):
            if signature(expected) != signature(received):
                raise RuntimeError("Deployment mismatch: " + url)
        elif received != expected:
            raise RuntimeError("Deployment mismatch: " + url)
    return target


def verify_live(data, sha):
    if (ROOT / KEY_FILE).read_text(encoding="utf-8").strip() != KEY:
        raise ValueError("Invalid IndexNow ownership key file")
    paths = sorted(set(data["files"] + data["assets"]))
    with ThreadPoolExecutor(max_workers=5) as pool:
        futures = {pool.submit(verify_file, p, sha): p for p in paths}
        for fut in as_completed(futures):
            print("LIVE OK", futures[fut], fut.result(), flush=True)


def wait_pages(sha):
    token = os.environ.get("GH_TOKEN")
    repository = os.environ.get("GITHUB_REPOSITORY")
    if not token or not repository:
        raise RuntimeError("Missing GitHub API token/repository")
    endpoint = ("https://api.github.com/repos/" + repository
                + "/actions/runs?per_page=100&head_sha=" + sha)
    deadline = time.monotonic() + 660
    while time.monotonic() < deadline:
        current = cmd("ls-remote", "origin", "refs/heads/main").split()[0]
        if current != sha:
            raise RuntimeError("main has moved: stale release cannot notify IndexNow")
        req = request.Request(endpoint, headers={
            "Authorization": "Bearer " + token,
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "DUNAVRYN-DeploymentVerifier/1.0",
        })
        try:
            with request.urlopen(req, timeout=25) as response:
                runs = json.load(response)["workflow_runs"]
        except (error.URLError, KeyError, ValueError) as exc:
            print("GitHub API transient failure:", exc, flush=True)
            time.sleep(12)
            continue
        pages = [r for r in runs if r.get("name") == "pages build and deployment"]
        if pages:
            run = max(pages, key=lambda x: x["id"])
            print("Pages run", run["id"], run["status"], run.get("conclusion"), flush=True)
            if run["status"] == "completed":
                if run.get("conclusion") != "success":
                    raise RuntimeError("GitHub Pages build did not succeed")
                return
        time.sleep(12)
    raise RuntimeError("Timed out waiting for matching GitHub Pages deployment")


def submit(urls):
    if not urls:
        print("No changed public URLs to submit.", flush=True)
        return
    if len(urls) > 10000:
        raise ValueError("Too many URLs in IndexNow batch")
    print("IndexNow submission:", json.dumps(urls), flush=True)
    data = json.dumps({
        "host": HOST, "key": KEY, "keyLocation": SITE + "/" + KEY_FILE,
        "urlList": urls,
    }, separators=(",", ":")).encode("utf-8")
    for attempt in range(1, 6):
        req = request.Request(API, data=data, method="POST", headers={
            "Content-Type": "application/json; charset=utf-8",
            "User-Agent": "DUNAVRYN-IndexNow/1.0",
        })
        try:
            with request.urlopen(req, timeout=35) as res:
                print("IndexNow HTTP", res.status, "attempt", attempt, flush=True)
                if res.status in (200, 202):
                    print("Notification received; indexing is not guaranteed.", flush=True)
                    return
                raise RuntimeError("Unexpected IndexNow status")
        except error.HTTPError as exc:
            print("IndexNow HTTP", exc.code, "attempt", attempt, flush=True)
            if exc.code not in (429, 500, 502, 503, 504) or attempt == 5:
                raise
            delay = exc.headers.get("Retry-After", "")
            seconds = min(int(delay), 90) if delay.isdecimal() else min(60, 2 ** attempt)
        except error.URLError as exc:
            print("IndexNow transport error:", repr(exc), flush=True)
            if attempt == 5:
                raise
            seconds = min(60, 2 ** attempt)
        print("Retry in", seconds, "seconds", flush=True)
        time.sleep(seconds)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=("plan", "run", "wait-pages"))
    parser.add_argument("--before", default="")
    parser.add_argument("--sha", default=os.environ.get("GITHUB_SHA", ""))
    parser.add_argument("--full", action="store_true")
    args = parser.parse_args()
    if args.command == "wait-pages":
        wait_pages(args.sha)
        return
    result = build_plan(args.before, args.full)
    print(json.dumps(result, indent=2), flush=True)
    if args.command == "run":
        if len(args.sha) != 40:
            raise RuntimeError("40-character Git SHA required")
        verify_live(result, args.sha)
        submit(result["urls"])


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print("INDEXNOW ERROR:", repr(exc), file=sys.stderr, flush=True)
        sys.exit(1)
