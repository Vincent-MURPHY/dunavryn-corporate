"""R5 gate: changes must not silently alter the existing production API contract.

Baseline: published corporate OpenAPI, source commit
0415d0498d1c488ca3d5c6590f09cf0a4df5d692, observed 2026-12-28.
A new intentional API contract change requires separate qualification and a
reviewed update of the baseline. This test never grants access or invokes APIs.
"""
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
BASELINE = "0a46411f13a33e5cee51861ce43755546f6e9a6773559d8d6aa907a1558f7da3"
METHODS = {"get", "post", "put", "patch", "delete", "head", "options", "trace"}
FAMILIES = {"Data Explorer", "ATS Signal", "ATS Semantic Engine", "ATS Intelligence", "Vulnerability & Exploitation"}
# Public /v1/capabilities observed 2026-12-28; only protected operations are advertised.
LIVE_PROTECTED = {
    ("POST", "/v1/assessments/mcp/tools"): "ats.signal.assessment.write",
    ("POST", "/v1/assessments/package"): "atsi.package.assess",
    ("GET", "/v1/intelligence/cve/{cve}"): "atsi.cve.read",
    ("POST", "/v1/semantic/analyze"): "ase.assessment",
    ("GET", "/v1/gti/servers"): "gti.registry.read",
    ("GET", "/v1/gti/server"): "gti.registry.read",
    ("GET", "/v1/european-intelligence/advisories"): "eui.advisory.read",
    ("GET", "/v1/european-intelligence/cve"): "eui.advisory.read",
    ("POST", "/v1/european-intelligence/package"): "eui.package.assess",
    ("GET", "/v1/european-intelligence/sources"): "eui.advisory.read",
    ("GET", "/v1/trust/lookup"): "tee.evidence.read",
    ("POST", "/v1/trust/check"): "tee.assessment.write",
    ("POST", "/v1/mcp/scanner/discover"): "ats.signal.assessment.write",
    ("POST", "/v1/mcp/scanner/discover-public"): "ats.signal.assessment.write",
}

def operations(spec):
    return {(method.upper(), path): operation
            for path, methods in spec["paths"].items()
            for method, operation in methods.items() if method in METHODS}

def contract_digest(spec):
    normalized = deepcopy(spec)
    normalized.pop("tags", None)
    for op in operations(normalized).values():
        op.pop("tags", None)
        op.pop("x-api-family", None)
    return hashlib.sha256(json.dumps(normalized, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()

class ProductionReconciliationTests(unittest.TestCase):
    def test_api_contract_is_unchanged_except_grouping(self):
        for name in ("openapi.json", "openapi-commercial-candidate.json"):
            with self.subTest(name=name):
                spec=json.loads((ROOT/"docs"/name).read_text())
                self.assertEqual(contract_digest(spec), BASELINE)
                ops=operations(spec)
                self.assertEqual(len(ops),17)
                self.assertEqual({key:o["x-required-scope"] for key,o in ops.items() if o.get("x-required-scope")},LIVE_PROTECTED)
                self.assertEqual(set(ops)-set(LIVE_PROTECTED), {("GET","/health"),("GET","/v1/capabilities"),("POST","/v1/mcp/scanner/free")})
                self.assertEqual(len(set(LIVE_PROTECTED.values())),9)
                self.assertEqual({op["tags"][0] for op in ops.values() if op.get("x-api-family")},FAMILIES)
                for key in LIVE_PROTECTED:
                    self.assertEqual(ops[key]["security"],[{"developerKey":[]}])

    def test_published_metrics_render_across_ten_surfaces(self):
        subprocess.run([sys.executable,str(ROOT/"scripts/render-global-metrics.py"),"--check"],cwd=ROOT,check=True)
        for suffix in ("","-fr"):
            for stem in ("index","observatory","global-trust-index","ats-signal","company"):
                self.assertIn("<!--metric:web_records_processed:",(ROOT/f"{stem}{suffix}.html").read_text())
            for stem in ("index","observatory","global-trust-index"):
                page=(ROOT/f"{stem}{suffix}.html").read_text()
                self.assertIn("Compteur web actualisé le" if suffix else "Web count updated:",page)
            obs=(ROOT/f"observatory{suffix}.html").read_text()
            self.assertIn('id="cyber-intelligence-collector"',obs)
            self.assertIn("https://attack.mitre.org/",obs)
            self.assertIn("NVD",obs)
            docs=(ROOT/"docs"/f"commercial-apis{suffix}.html").read_text()
            self.assertIn("GET /v1/gti/server?name=",docs)
            self.assertIn("404",docs)

if __name__ == "__main__":
    unittest.main()
