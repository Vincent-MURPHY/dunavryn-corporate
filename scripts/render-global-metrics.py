#!/usr/bin/env python3
"""Render the approved public discovery snapshot into existing bilingual callouts."""
import argparse
from datetime import date
from decimal import Decimal, ROUND_DOWN, ROUND_HALF_UP
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "assets/data/global-metrics.json"
PAGES = tuple(f"{name}{suffix}.html" for name in
              ("index", "global-trust-index", "observatory", "ats-signal", "company")
              for suffix in ("", "-fr"))
KEYS = frozenset(["web_records_processed","mcp_declarations","mcp_server_listings","mcp_tool_listings","python_candidates","python_metadata","python_release_versions"])
HTML = re.compile(r"<!--metric:([a-z_]+):([a-z_]+)-->([^<]*)<!--/metric-->")
MONTHS_FR = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split()
MONTHS_EN = "January February March April May June July August September October November December".split()


def read_public_snapshot(path=DATA):
    data = json.loads(path.read_text(encoding="utf-8"))
    if set(data) != {"schema_version", "checkpoint_date", "server_listings_checkpoint_date", "metrics"} or data["schema_version"] != 1:
        raise ValueError("Invalid public metrics schema")
    day = date.fromisoformat(data["checkpoint_date"])
    server_day = date.fromisoformat(data["server_listings_checkpoint_date"])
    if day > date.today() or server_day > day:
        raise ValueError("Future checkpoint date")
    metrics = data["metrics"]
    if not isinstance(metrics, dict) or set(metrics) != KEYS:
        raise ValueError("Unexpected or missing public metric keys")
    if any(type(n) is not int or n < 0 or n > 10**15 for n in metrics.values()):
        raise ValueError("Invalid public metric count")
    return day, server_day, metrics


def render_number(n, kind, fr):
    def group(value):
        return f"{value:,}".replace(",", " " if fr else ",")
    def scaled(divisor, places, rounding=ROUND_HALF_UP):
        value = (Decimal(n) / divisor).quantize(Decimal(1).scaleb(-places), rounding=rounding)
        return f"{value:.{places}f}".replace(".", "," if fr else ".")
    if kind == "integer":
        return group(n)
    if kind == "billion":
        return scaled(10**9, 3).rstrip("0").rstrip(".,") + (" Md" if fr else "B")
    if kind == "billion_floor":
        return group(n // 10**9)
    if kind == "billion_long":
        return scaled(10**9, 3).rstrip("0").rstrip(".,") + (" milliards" if fr else " Billion")
    if kind == "million_floor":
        return scaled(10**6, 1, ROUND_DOWN) + (" M+" if fr else "M+")
    if kind == "million_floor_compact":
        return scaled(10**6, 1, ROUND_DOWN) + "M+"
    if kind == "thousand_floor":
        return str(n // 1000) + "K+"
    if kind == "approx_thousand":
        return "~" + group(int((Decimal(n) / 1000).quantize(Decimal(1), rounding=ROUND_HALF_UP)) * 1000)
    if kind == "target":
        return scaled(10**9, 0) + (" Mds" if fr else "B")
    raise ValueError(f"Unknown metric format: {kind}")


def render_page(source, day, server_day, metrics, fr):
    def replace(match):
        key, kind = match.group(1, 2)
        if key in ("checkpoint_date", "server_listings_checkpoint_date") and kind == "date":
            checkpoint = server_day if key == "server_listings_checkpoint_date" else day
            month = (MONTHS_FR if fr else MONTHS_EN)[checkpoint.month - 1]
            value = f"{checkpoint.day} {month} {checkpoint.year}"
        else:
            value = render_number(metrics[key], kind, fr)
        return f"<!--metric:{key}:{kind}-->{value}<!--/metric-->"
    rendered, n = HTML.subn(replace, source)
    if n == 0 or rendered.count("<!--metric:") != n or rendered.count("<!--/metric-->") != n:
        raise ValueError("Missing or malformed HTML metric markers")
    return re.sub(r'(<time datetime=")\d{4}-\d{2}-\d{2}(">\s*<!--metric:checkpoint_date:date-->)',
                  lambda m: m[1]+day.isoformat()+m[2], rendered)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Reject stale generated HTML")
    args = parser.parse_args()
    day, server_day, metrics = read_public_snapshot()
    changes = {}
    for name in PAGES:
        path = ROOT / name
        before = path.read_text(encoding="utf-8")
        after = render_page(before, day, server_day, metrics, name.endswith("-fr.html"))
        if before != after:
            changes[path] = after
    if args.check:
        if changes:
            print("Stale public discovery callouts:", *(p.name for p in changes), file=sys.stderr)
            return 1
        print("All bilingual public discovery callouts match the approved snapshot.")
        return 0
    for path, content in changes.items():
        path.write_text(content, encoding="utf-8")
    print(f"Rendered {len(changes)} changed public discovery surfaces.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
