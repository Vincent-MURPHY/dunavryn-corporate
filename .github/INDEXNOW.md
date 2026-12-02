# IndexNow: verified post-deployment notifications

After a push to main, GitHub Actions waits for the matching GitHub Pages deployment, verifies the live website and ownership key, then notifies IndexNow about changed public URLs. Pull requests run only unit tests. Neither DNS nor Cloudflare configuration is changed.

Automatic verification:
- Confirm main still matches the expected commit SHA.
- Wait for a successful "pages build and deployment" workflow for that SHA.
- Verify the EN and FR homepages and affected HTML against source, checking standard and cache-busted responses while excluding Cloudflare email obfuscation.
- Verify modified assets, sitemap, public Markdown and llms resources byte-for-byte.
- Submit affected canonical URLs. Changes to shared assets notify all sitemap URLs.
- Record HTTP status, retry 429 and transient 5xx/network errors. Fail closed on permanent errors.

First full resubmission: GitHub Actions -> "IndexNow verified post-deployment" -> Run workflow -> full_refresh.

Local non-mutating check:
    python3 -m unittest discover -s tests -p test_indexnow.py -v
    python3 scripts/indexnow.py plan --full

Ownership URL: https://dunavryn.com/0ea455c5f14047e69c354e82145985f3.txt

Protocol: https://www.indexnow.org/documentation

Receipt (HTTP 200 or 202) does not guarantee indexing or that an AI system can retrieve the page.
