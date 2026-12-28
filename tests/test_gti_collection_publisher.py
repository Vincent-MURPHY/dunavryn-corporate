from datetime import datetime, timezone
import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch


SCRIPT = Path(__file__).resolve().parents[1] / "scripts/publish-gti-collection-status.py"
SPEC = importlib.util.spec_from_file_location("collection_publisher", SCRIPT)
publisher = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(publisher)
NOW = datetime(2026, 12, 23, 16, 40, tzinfo=timezone.utc)
WHEN = "2026-12-23T16:07:18.348492Z"
CHECKPOINT = {"policy": "dunavryn-gti-cloud-state/1", "lease_until": 0,
              "last_successful_collection_at": WHEN, "last_slot": int(NOW.timestamp()) // publisher.INTERVAL,
              "state_generation": 1, "state_sha256": "a" * 64}


class CollectionPublisherTest(unittest.TestCase):
    def test_only_committed_collection_timestamps_are_eligible(self):
        self.assertEqual(publisher.committed_observation(CHECKPOINT, NOW), WHEN)
        for change in ({"lease_until": 1}, {"state_generation": 0}, {"state_sha256": "bad"},
                       {"last_slot": 0}, {"last_successful_collection_at": "2026-12-23T18:17:44Z"}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                publisher.committed_observation(CHECKPOINT | change, NOW)

    def test_duplicate_checkpoint_does_not_invoke_kms(self):
        with patch.object(publisher, "request", return_value=CHECKPOINT) as request, patch.object(
                publisher, "existing", return_value=("a" * 40, datetime.fromisoformat(WHEN))):
            publisher.sign("test-gh", "test-cloud", NOW)
        request.assert_called_once_with(publisher.CHECKPOINT, "test-cloud")

    def test_signature_is_bound_to_the_collection_only_document(self):
        with tempfile.TemporaryDirectory() as working:
            folder = Path(working)
            private, body = folder / "key.pem", folder / "body.json"
            subprocess.run(["openssl", "genpkey", "-algorithm", "ED25519", "-out", str(private)], check=True)
            public = subprocess.check_output(["openssl", "pkey", "-in", str(private), "-pubout"], text=True)
            collection = {"policy": publisher.POLICY, "observed_at": WHEN}
            body.write_bytes(publisher.canonical(collection))
            signature = subprocess.check_output(["openssl", "pkeyutl", "-sign", "-inkey", str(private),
                                                 "-rawin", "-in", str(body)]).hex()
            envelope = {"collection": collection, "signature": signature}
            with patch.object(publisher, "PUBLIC_KEY", public):
                self.assertEqual(publisher.verified(envelope, NOW), datetime.fromisoformat(WHEN))
                with self.assertRaises(subprocess.CalledProcessError):
                    publisher.verified(envelope | {"collection": collection | {"observed_at": "2026-12-23T16:08:00Z"}}, NOW)
                with self.assertRaises(ValueError):
                    publisher.verified(envelope | {"collection": collection | {"generation_sha256": "a" * 64}}, NOW)

    def test_public_writer_skips_older_observations(self):
        encoded = publisher.base64.b64encode(json.dumps({}).encode()).decode()
        with patch.object(publisher, "verified", return_value=datetime.fromisoformat(WHEN)), patch.object(
             publisher, "existing", return_value=("a" * 40, NOW)), patch.object(publisher, "request") as request:
            publisher.publish("test-gh", encoded, NOW)
        request.assert_not_called()
