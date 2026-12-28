"""Sign and publish only the timestamp from the committed production collection checkpoint."""

import argparse
import base64
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import build_opener, HTTPRedirectHandler, Request


POLICY = "dunavryn-gti-collection-status/1"
CHECKPOINT = (
    "https://storage.googleapis.com/storage/v1/b/dunavryn-ats-prod-intelligence-567919253115/"
    "o/gti-cloud%2Fcontrol.json?alt=media"
)
KEY = (
    "projects/dunavryn-ats-prod/locations/europe-west1/keyRings/ats-gti-publication/"
    "cryptoKeys/verified-generation/cryptoKeyVersions/1"
)
PUBLIC_KEY = """-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAv5/YdvCG8IzW+67Nxm8ENNemt2sHshOKG2NDKaMpms0=
-----END PUBLIC KEY-----
"""
REF = "operations/european-freshness-data"
DATA = "https://api.github.com/repos/Vincent-MURPHY/dunavryn-corporate/contents/assets/gti-collection-status.json"
INTERVAL = 4 * 60 * 60
MAX_BYTES = 16 * 1024


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def request(url, token, body=None, method=None, *, missing=False):
    headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
    if body is not None:
        headers["Content-Type"] = "application/json"
    outgoing = Request(url, data=body and canonical(body), headers=headers, method=method)
    try:
        with build_opener(NoRedirect()).open(outgoing, timeout=15) as result:
            data = result.read(MAX_BYTES + 1)
    except HTTPError as error:
        if missing and error.code == 404:
            return None
        raise
    if len(data) > MAX_BYTES:
        raise ValueError("Collection status response exceeded its byte limit")
    return json.loads(data)


def canonical(data):
    return json.dumps(data, sort_keys=True, separators=(",", ":")).encode("ascii")


def timestamp(value, now):
    if not isinstance(value, str) or not re.fullmatch(
        r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z", value
    ):
        raise ValueError("Invalid collection timestamp format")
    observed = datetime.fromisoformat(value)
    if observed > now:
        raise ValueError("Future collection timestamp")
    return observed


def committed_observation(checkpoint, now):
    if checkpoint.get("policy") != "dunavryn-gti-cloud-state/1" or checkpoint.get("lease_until") != 0:
        raise ValueError("Collection checkpoint is unrecognized or has an open lease")
    value = checkpoint.get("last_successful_collection_at")
    if value is None:
        return None
    observation = timestamp(value, now)
    last_slot = checkpoint.get("last_slot")
    generation = checkpoint.get("state_generation")
    if (type(last_slot) is not int or not observation.timestamp() // INTERVAL <= last_slot <= now.timestamp() // INTERVAL
            or type(generation) is not int or generation <= 0
            or not re.fullmatch(r"[a-f0-9]{64}", checkpoint.get("state_sha256", ""))):
        raise ValueError("Collection checkpoint is missing committed state metadata")
    return value


def verified(envelope, now):
    if not isinstance(envelope, dict) or set(envelope) != {"collection", "signature"}:
        raise ValueError("Invalid collection envelope")
    payload = envelope["collection"]
    signature = envelope["signature"]
    if (not isinstance(payload, dict) or set(payload) != {"observed_at", "policy"}
            or payload["policy"] != POLICY or not isinstance(signature, str)
            or not re.fullmatch(r"[a-f0-9]{128}", signature)):
        raise ValueError("Invalid collection receipt")
    observed = timestamp(payload["observed_at"], now)
    with tempfile.TemporaryDirectory() as working:
        directory = Path(working)
        public_key, body, proof = (directory / name for name in ("key.pem", "body", "signature"))
        public_key.write_text(PUBLIC_KEY)
        body.write_bytes(canonical(payload))
        proof.write_bytes(bytes.fromhex(signature))
        subprocess.run(["openssl", "pkeyutl", "-verify", "-pubin", "-inkey", str(public_key),
                        "-rawin", "-in", str(body), "-sigfile", str(proof)],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return observed


def existing(github_token, now):
    result = request(f"{DATA}?ref={quote(REF, safe='')}", github_token, missing=True)
    if result is None:
        return None, None
    if result.get("encoding") != "base64" or not re.fullmatch(r"[a-f0-9]{40}", result["sha"]):
        raise ValueError("Invalid GitHub collection data response")
    decoded = base64.b64decode("".join(result["content"].split()), validate=True)
    return result["sha"], verified(json.loads(decoded), now)


def sign(github_token, cloud_token, now):
    checkpoint = request(CHECKPOINT, cloud_token)
    if checkpoint.get("policy") == "dunavryn-gti-cloud-state/1" and checkpoint.get("lease_until", 0) > now.timestamp():
        print("Collection is in progress. The previous signed timestamp remains public.")
        return
    observation = committed_observation(checkpoint, now)
    _, prior = existing(github_token, now)
    if observation is None or (prior is not None and timestamp(observation, now) <= prior):
        print("No newer committed collection timestamp.")
        return
    collection = {"policy": POLICY, "observed_at": observation}
    response = request(f"https://cloudkms.googleapis.com/v1/{KEY}:asymmetricSign", cloud_token,
                       {"data": base64.b64encode(canonical(collection)).decode("ascii")})
    path = KEY.replace("/dunavryn-ats-prod/", "/567919253115/")
    if response.get("name") not in {KEY, path}:
        raise ValueError("Unexpected collection signing key version")
    proof = base64.b64decode(response["signature"], validate=True).hex()
    envelope = {"collection": collection, "signature": proof}
    verified(envelope, now)
    output = base64.b64encode(canonical(envelope)).decode("ascii")
    with Path(os.environ["GITHUB_OUTPUT"]).open("a") as destination:
        destination.write(f"envelope={output}\n")
    print(f"Signed validated Registry collection {observation}.")


def publish(github_token, encoded, now):
    if len(encoded) > MAX_BYTES:
        raise ValueError("Collection envelope exceeded its byte limit")
    envelope = json.loads(base64.b64decode(encoded, validate=True))
    observation = verified(envelope, now)
    for attempt in range(2):
        prior_sha, prior = existing(github_token, now)
        if prior is not None and observation <= prior:
            print("A current or newer collection timestamp is already public.")
            return
        payload = {"message": f"Publish validated GTI collection {observation.isoformat()}",
                   "content": base64.b64encode(canonical(envelope) + b"\n").decode("ascii"), "branch": REF}
        if prior_sha is not None:
            payload["sha"] = prior_sha
        try:
            result = request(DATA, github_token, payload, "PUT")
        except HTTPError as error:
            if attempt == 0 and error.code == 409:
                continue
            raise
        print(f"Published {observation.isoformat()} in {result['commit']['sha']}.")
        return


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("sign", "publish"))
    action = parser.parse_args().action
    now = datetime.now(timezone.utc)
    if action == "sign":
        sign(os.environ["GH_TOKEN"], os.environ["GTI_CLOUD_TOKEN"], now)
    else:
        publish(os.environ["GH_TOKEN"], os.environ["GTI_COLLECTION_ENVELOPE"], now)


if __name__ == "__main__":
    main()
