"""Build the public read-only Observatory snapshot from a qualified API receipt."""

from __future__ import annotations

import argparse
import copy
import hashlib
import json
from pathlib import Path


IRISH_SOURCE_ID = "ncsc_ie"
IRISH_RIGHTS_STATUS = "feed_specific_grant_unresolved"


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
            publisher.get("verified_acquisition_status") in {
                "acquired",
                "not_modified",
                "acquired_current_only",
            }
            and publisher["id"] != IRISH_SOURCE_ID
            for publisher in result["publishers"]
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


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    source = json.loads(args.input.read_text())
    output = build(source)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(output, indent=2, sort_keys=True) + "\n")
    print(json.dumps({
        "output": str(args.output),
        "public_snapshot_sha256": output["provenance"]["public_snapshot_sha256"],
        "publishers": output["totals"]["publishers"],
        "current_window_interfaces": output["totals"]["current_window_interfaces"],
        "national_advisory_records": output["totals"]["national_advisory_records"],
    }, sort_keys=True))


if __name__ == "__main__":
    main()
