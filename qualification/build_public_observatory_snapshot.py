"""Build the public read-only Observatory snapshot from a qualified API receipt."""

from __future__ import annotations

import argparse
import copy
import hashlib
import json
import re
from pathlib import Path


IRISH_SOURCE_ID = "ncsc_ie"
IRISH_RIGHTS_STATUS = "feed_specific_grant_unresolved"
PUBLIC_ASSET = "assets/european-observatory-data.json"
PUBLIC_VERSION = "assets/european-observatory-version.json"
PUBLIC_LOADER = "assets/european-observatory.js"
PAGES = ("european-intelligence.html", "european-intelligence-fr.html")


def _digest(payload: dict) -> str:
    encoded = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode()
    return hashlib.sha256(encoded).hexdigest()


def build(source: dict) -> dict:
    result = copy.deepcopy(source)
    ireland = next(
        (publisher for publisher in result["publishers"] if publisher["id"] == IRISH_SOURCE_ID),
        None,
    )
    if ireland is None:
        raise ValueError("qualified source payload does not contain ncsc_ie")
    if ireland["commercial_reuse"]["status"] != IRISH_RIGHTS_STATUS:
        raise ValueError("Irish feed rights status changed; review the publication policy")

    ireland["publication_scope"] = "publisher_link_only"
    ireland["verified_acquisition_status"] = "rights_restricted"
    ireland["interfaces"] = []
    ireland.pop("archive", None)

    interfaces = [
        feed
        for publisher in result["publishers"]
        for feed in publisher.get("interfaces", [])
    ]
    national_feeds = [
        feed for feed in interfaces if feed["id"] in {"ncsc_ie", "ncsc_uk"}
    ]
    national_records = [
        record
        for feed in national_feeds
        for record in feed.get("records", [])
    ]
    active_national_records = [
        record for record in national_records if record["source"] != IRISH_SOURCE_ID
    ]
    identifier_groups = {
        identifier
        for record in active_national_records
        for identifier in record.get("identifiers", {}).get("cve", [])
    }

    result["totals"].update(
        current_window_interfaces=len(interfaces),
        fresh_acquisitions=sum(
            feed.get("acquisition_freshness") == "fresh"
            for feed in interfaces
        ),
        national_advisory_records=len(active_national_records),
        national_advisory_identifier_groups=len(identifier_groups),
    )
    result["provenance"]["publication_filter"] = {
        "policy": "Irish advisory content withheld until feed-specific commercial rights are confirmed.",
        "publisher_link_preserved": "https://www.ncsc.gov.ie/news/",
        "source_status": IRISH_RIGHTS_STATUS,
    }
    result["provenance"]["public_snapshot_sha256"] = ""
    result["provenance"]["public_snapshot_sha256"] = _digest(result)
    return result


def page_references(root: Path, version: str) -> dict[Path, str]:
    """Prepare both Pages references using the exact bytes that will be served."""
    loader_version = hashlib.sha256((root / PUBLIC_LOADER).read_bytes()).hexdigest()
    updates = {}
    for name in PAGES:
        page = root / name
        html, snapshot_count = re.subn(
            rf'(name="observatory-static-data" content="){re.escape(PUBLIC_ASSET)}(?:\?v=[0-9a-f]{{64}})?"',
            rf'\g<1>{PUBLIC_ASSET}?v={version}"', page.read_text(encoding="utf-8"),
        )
        html, loader_count = re.subn(
            rf'(src="){re.escape(PUBLIC_LOADER)}(?:\?v=[0-9a-f]{{64}})?"',
            rf'\g<1>{PUBLIC_LOADER}?v={loader_version}"', html,
        )
        if snapshot_count != 1 or loader_count != 1:
            raise ValueError(f"Expected exactly one snapshot and loader reference in {name}")
        updates[page] = html
    return updates


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--pages-root", type=Path, help="Update the EN/FR references in the publication tree")
    args = parser.parse_args()
    if args.pages_root and args.output.resolve() != (args.pages_root / PUBLIC_ASSET).resolve():
        parser.error("--pages-root requires the production snapshot path inside that tree")
    source = json.loads(args.input.read_text())
    output = build(source)
    data = (json.dumps(output, indent=2, sort_keys=True) + "\n").encode("utf-8")
    version = hashlib.sha256(data).hexdigest()
    pages = page_references(args.pages_root, version) if args.pages_root else {}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(data)
    for path, html in pages.items():
        path.write_text(html, encoding="utf-8")
    if args.pages_root:
        (args.pages_root / PUBLIC_VERSION).write_text(json.dumps({"sha256": version}) + "\n", encoding="utf-8")
    print(json.dumps({
        "output": str(args.output),
        "snapshot_version_sha256": version,
        "public_snapshot_sha256": output["provenance"]["public_snapshot_sha256"],
        "publishers": output["totals"]["publishers"],
        "current_window_interfaces": output["totals"]["current_window_interfaces"],
        "national_advisory_records": output["totals"]["national_advisory_records"],
    }, sort_keys=True))


if __name__ == "__main__":
    main()
