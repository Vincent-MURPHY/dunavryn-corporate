#!/usr/bin/env bash
# Provision no infrastructure. Qualify an exact R5 commit on the existing DEV service only.
# Usage: bash scripts/r5-qualify-dev.sh <40-character candidate commit> --deploy|--preview-only|--qualify-existing
set -euo pipefail
umask 077
export PYTHONDONTWRITEBYTECODE=1
PROJECT=dunavryn-ats-dev
REGION=europe-west1
SERVICE=dunavryn-corporate-sandbox
REPO=Vincent-MURPHY/dunavryn-corporate
BRANCH=feature/r5-platform-dev
SHA=${1:-}
MODE=${2:-}
[[ "$SHA" =~ ^[0-9a-f]{40}$ && $# == 2 && ( "$MODE" == --deploy || "$MODE" == --preview-only || "$MODE" == --qualify-existing ) ]] || { echo 'Usage: r5-qualify-dev.sh <exact R5 commit> --deploy|--preview-only|--qualify-existing' >&2; exit 2; }
# The read-only finish mode uses evidence produced by this exact source/preview.
if [[ "$MODE" == --qualify-existing ]]; then
  PRIOR=${R5_PREVIEW_EVIDENCE:-}
  [[ "$PRIOR" =~ ^/tmp/dunavryn-r5-qualification\.[A-Za-z0-9]+/evidence$ && -d "$PRIOR" && -O "$PRIOR" ]] || { echo 'Set R5_PREVIEW_EVIDENCE to the previous successful preview evidence directory.' >&2; exit 2; }
  [[ "$(cat "$PRIOR/source-sha.txt")" == "$SHA" ]] && grep -Fxq 'WEBSITE_DEV_QUALIFICATION=PENDING_BROWSER_TESTS' "$PRIOR/result.txt" || { echo 'Previous preview evidence does not match the candidate.' >&2; exit 2; }
fi
TAG=r5q-${SHA:0:12}
STAGING=gs://dunavryn-ats-dev_cloudbuild
for bin in gh gcloud python3 curl tar timeout; do command -v "$bin" >/dev/null || { echo "Missing $bin" >&2; exit 2; }; done
if [[ "$MODE" != --preview-only ]]; then for bin in npm node; do command -v "$bin" >/dev/null || { echo "Missing $bin" >&2; exit 2; }; done; fi
[[ "$(gcloud config get-value project 2>/dev/null)" == "$PROJECT" ]] || { echo "Select the existing DEV project $PROJECT first. No changes made." >&2; exit 2; }
WORK=$(mktemp -d /tmp/dunavryn-r5-qualification.XXXXXX)
SRC=$WORK/source
EVIDENCE=$WORK/evidence
mkdir "$SRC" "$EVIDENCE"
# Do not retain or print service/IAM JSON (could contain confidential configuration).
PRIVATE=$WORK/private; mkdir "$PRIVATE"
SERVER_PID=''
cleanup() { if [[ -n "$SERVER_PID" ]]; then kill "$SERVER_PID" 2>/dev/null || true; fi; rm -rf "$PRIVATE"; }
trap cleanup EXIT
trap 'rc=$?; echo "STOP (exit $rc). No production action was attempted. Evidence: $EVIDENCE" >&2' ERR
printf '%s\n' "$SHA" > "$EVIDENCE/source-sha.txt"
echo "=== Exact source and DEV safety preflight: $SHA ==="
head=$(timeout 30s gh api "repos/$REPO/commits/$BRANCH" --jq '.sha')
[[ "$head" == "$SHA" ]] || { echo 'R5 branch advanced; review the new head before qualifying.' >&2; exit 2; }
tree=$(timeout 30s gh api "repos/$REPO/git/commits/$SHA" --jq '.tree.sha')
timeout 30s gh api "repos/$REPO/git/trees/$tree?recursive=1" > "$PRIVATE/tree.json"
timeout 120s gh api "repos/$REPO/tarball/$SHA" > "$PRIVATE/source.tar.gz"
# Reject archive links, special files and unsafe paths before extraction.
python3 - "$PRIVATE/source.tar.gz" "$PRIVATE/tree.json" "$SRC" <<'PY'
import hashlib,json, pathlib,sys,tarfile
archive,tree,root=sys.argv[1:];root=pathlib.Path(root)
t=json.load(open(tree));assert not t.get('truncated'), 'Incomplete Git tree'
expected={x['path']:x['sha'] for x in t['tree'] if x['type']=='blob'}
assert all(x['mode'] in ('100644','100755','040000') for x in t['tree']), 'Unsupported tree mode'
with tarfile.open(archive) as tf:
    members=tf.getmembers(); prefixes={pathlib.PurePosixPath(m.name).parts[0] for m in members}
    assert len(prefixes)==1, 'Unexpected archive roots'
    for m in members:
        p=pathlib.PurePosixPath(m.name)
        assert not p.is_absolute() and '..' not in p.parts and (m.isfile() or m.isdir()), 'Unsafe archive member'
        if m.isdir(): continue
        relative='/'.join(p.parts[1:]); assert relative in expected, f'Unexpected file {relative}'
        target=root/relative; assert not target.exists(), f'Duplicate archive member {relative}'
        data=tf.extractfile(m).read(); blob=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
        assert expected[relative]==blob, f'Blob mismatch {relative}'
        target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(data);target.chmod(0o755 if m.mode & 0o111 else 0o644)
    actual={str(f.relative_to(root)) for f in root.rglob('*') if f.is_file()}
    assert actual==set(expected), f'Archive omits {sorted(set(expected)-actual)}'
print(f'Verified {len(expected)} exact Git blobs')
PY
rm "$PRIVATE/source.tar.gz"
cd "$SRC"
# Validate the pre-existing DEV service and both its existing preview and active configuration.
gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format=json > "$PRIVATE/before.json"
gcloud run services get-iam-policy "$SERVICE" --project "$PROJECT" --region "$REGION" --format=json > "$PRIVATE/iam-before.json"
python3 - "$PRIVATE/before.json" "$TAG" "$PRIVATE/config.json" "$MODE" <<'PY'
import json,sys,re
from sandbox.serve import SiteConfig
service,tag,output,mode=sys.argv[1:];s=json.load(open(service));t=s['spec']['template']['spec'];traffic=s['status']['traffic']
assert s['metadata']['name']=='dunavryn-corporate-sandbox', 'Wrong service'
assert len(t['containers'])==1, 'Unexpected container topology'
assert any(x.get('tag')=='r5-preview' for x in traffic), 'Existing R5 preview tag not found; stop'
matches=[x for x in traffic if x.get('tag')==tag]
if mode=='--qualify-existing':
    assert len(matches)==1 and not matches[0].get('percent',0), 'Expected zero-traffic candidate not found'
else:
    assert not matches, 'Qualification tag already exists; use --qualify-existing with prior evidence, or stop' 
assert sum(x.get('percent',0) or 0 for x in traffic)==100, 'Existing traffic not stable'
container=t['containers'][0];env={x['name']:x['value'] for x in container.get('env',[]) if 'value' in x}
assert env.get('DUNAVRYN_SITE_ENVIRONMENT')=='dev', 'Not DEV environment'
rules=SiteConfig.load(env)  # Existing fail-closed environment policy, unchanged.
image=container['image'].split('@',1)[0].rsplit(':',1)[0]
assert re.fullmatch(r'europe-west1-docker\.pkg\.dev/dunavryn-ats-dev/[a-z0-9][a-z0-9_-]*/[a-z0-9][a-z0-9_./-]*',image), 'Existing image not in approved regional DEV registry'
repo=image.split('/')[2]
json.dump({'image':image,'registry':repo,'developer':rules.developers,'customer':rules.customers},open(output,'w'))
print('Existing DEV site configuration validated without printing its environment.')
PY
IMAGE_BASE=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["image"])' "$PRIVATE/config.json")
REGISTRY=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["registry"])' "$PRIVATE/config.json")
# Read-only checks: never create repositories/buckets or enable APIs.
gcloud artifacts repositories describe "$REGISTRY" --project "$PROJECT" --location "$REGION" --format='value(name)' >/dev/null
gcloud storage buckets describe "$STAGING" --project "$PROJECT" --format='value(name)' >/dev/null
# A web-only qualification copies the already published figures. Capture fresh operational metrics privately when available.
if command -v gti-metrics >/dev/null; then
  if timeout 45s gti-metrics > "$EVIDENCE/gti-metrics-private.txt" 2>&1; then echo 'Operational metrics captured privately; no public promotion.'; else echo 'Operational metrics unavailable; intelligence qualification remains OPEN.'; fi
else echo 'gti-metrics unavailable; intelligence qualification remains OPEN.'; fi

echo '=== Complete website static, local gateway and API compatibility gates ==='
for suite in test_site_regression.py test_sandbox_gateway.py test_r5_home_refinement.py test_r5_production_reconciliation.py test_anssi_surfaces.py; do
  python3 -m unittest discover -s tests -p "$suite" -v 2>&1 | tee "$EVIDENCE/$suite.log"
done
# These existing tests are pure assertions, so pytest installation is not required.
python3 - <<'PY' | tee "$EVIDENCE/developer-contract.log"
import sys
sys.path.insert(0,'tests');import test_developer_api_documentation as t
for name in sorted(n for n in dir(t) if n.startswith('test_')):
    getattr(t,name)();print('PASS',name)
PY
python3 scripts/render-global-metrics.py --check | tee "$EVIDENCE/metrics-render.log"

if [[ "$MODE" != --preview-only ]]; then
echo '=== Existing desktop/mobile browser regression (static, mocked registration) ==='
# Use transient /tmp only. Do not write dependencies or browser binaries to $HOME or the source.
export npm_config_cache=$WORK/npm-cache PLAYWRIGHT_BROWSERS_PATH=$WORK/browser-binaries
export npm_config_audit=false npm_config_fund=false
# Cloud Shell home is quota-limited. Keep the download, extraction and cache in /tmp.
export TMPDIR=$WORK/browser-tmp
PW=$WORK/pw; mkdir "$PW" "$TMPDIR"
df -h "$WORK"
timeout 180s npm install --prefix "$PW" --no-save --package-lock=false @playwright/test@1.58.2
export NODE_PATH=$PW/node_modules
PLAYWRIGHT=$PW/node_modules/.bin/playwright
# All regression specs use default headless Chromium. Avoid the unnecessary full Chrome
# download and allow time for extraction on Cloud Shell. Retain the installation trace.
echo '=== Install Chromium headless shell only (up to 15 minutes) ==='
PLAYWRIGHT_DOWNLOAD_CONNECTION_TIMEOUT=120000 DEBUG=pw:install \
  timeout --kill-after=20s 900s "$PLAYWRIGHT" install --only-shell chromium 2>&1 | tee "$EVIDENCE/browser-install.log"
# A successful download is not sufficient: prove the browser actually starts before any build.
timeout --kill-after=10s 60s node - <<'JS' 2>&1 | tee "$EVIDENCE/browser-smoke.log"
const { chromium } = require('playwright');
(async () => {
    const browser = await chromium.launch({headless:true,timeout:30000});
    try {
        const page = await browser.newPage();
        await page.setContent('<title>R5 browser smoke</title>');
        if (await page.title() !== 'R5 browser smoke') throw new Error('Browser smoke check failed');
        console.log('PASS: headless Chromium launches and renders locally');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
JS
python3 -m http.server 8000 --bind 127.0.0.1 > "$EVIDENCE/static-http.log" 2>&1 & SERVER_PID=$!
for n in {1..20}; do curl -fsS --max-time 2 http://127.0.0.1:8000/ >/dev/null && break; sleep 1; done
kill -0 "$SERVER_PID"; curl -fsS --max-time 5 http://127.0.0.1:8000/ >/dev/null
BASE_URL=http://127.0.0.1:8000 timeout 1200s "$PLAYWRIGHT" test tests/site-navigation.spec.js tests/european-observatory-navigation.spec.js --workers=2 --reporter=list --output="$EVIDENCE/browser-static" 2>&1 | tee "$EVIDENCE/browser-static.log"
kill "$SERVER_PID"; wait "$SERVER_PID" 2>/dev/null || true; SERVER_PID=''
else
  echo 'Preview-only: browser regression deferred; never a release PASS.'
fi

if [[ "$MODE" == --qualify-existing ]]; then
  IMMUTABLE_IMAGE=$(cat "$PRIOR/image-digest.txt")
  DIGEST=${IMMUTABLE_IMAGE##*@}
  [[ "$DIGEST" =~ ^sha256:[a-f0-9]{64}$ && "$IMMUTABLE_IMAGE" == "$IMAGE_BASE@$DIGEST" ]]
  printf '%s\n' "$IMMUTABLE_IMAGE" > "$EVIDENCE/image-digest.txt"
  # Re-read the service and policy; the finish mode performs no cloud writes.
  gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format=json > "$PRIVATE/after.json"
  gcloud run services get-iam-policy "$SERVICE" --project "$PROJECT" --region "$REGION" --format=json > "$PRIVATE/iam-after.json"
else
echo '=== Build exact candidate into the existing DEV Artifact Registry ==='
# Recheck branch head and existing service state before any write.
[[ "$(timeout 30s gh api "repos/$REPO/commits/$BRANCH" --jq '.sha')" == "$SHA" ]]
gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format=json > "$PRIVATE/recheck.json"
python3 - "$PRIVATE/before.json" "$PRIVATE/recheck.json" <<'PY'
import json,sys
a,b=(json.load(open(p)) for p in sys.argv[1:]);assert a['spec']==b['spec'] and a['status']['traffic']==b['status']['traffic'], 'DEV changed during preflight; stop'
PY
IMAGE_TAG=$IMAGE_BASE:$TAG
python3 - "$SHA" "$IMAGE_TAG" "$PRIVATE/cloudbuild.json" <<'PY'
import json,sys
sha,image,out=sys.argv[1:]
json.dump({'steps':[{'name':'gcr.io/cloud-builders/docker','args':['build','--label','org.opencontainers.image.revision='+sha,'-t',image,'.']}], 'images':[image], 'timeout':'720s'},open(out,'w'))
PY
gcloud builds submit "$SRC" --project "$PROJECT" --region "$REGION" --config "$PRIVATE/cloudbuild.json" \
  --gcs-source-staging-dir "$STAGING/source" --gcs-log-dir "$STAGING/logs" --timeout=720s --suppress-logs --format=json > "$PRIVATE/build.json"
DIGEST=$(python3 - "$PRIVATE/build.json" "$IMAGE_TAG" <<'PY'
import json,sys,re
b=json.load(open(sys.argv[1]));assert b['status']=='SUCCESS';images=[x['digest'] for x in b['results']['images'] if x['name']==sys.argv[2]];assert len(images)==1 and re.fullmatch(r'sha256:[a-f0-9]{64}',images[0]);print(images[0])
PY
)
IMMUTABLE_IMAGE=$IMAGE_BASE@$DIGEST
printf '%s\n' "$IMMUTABLE_IMAGE" > "$EVIDENCE/image-digest.txt"
# A build takes time; reject any concurrent change immediately before the revision is created.
gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format=json > "$PRIVATE/recheck.json"
python3 - "$PRIVATE/before.json" "$PRIVATE/recheck.json" <<'PY'
import json,sys
a,b=(json.load(open(p)) for p in sys.argv[1:]);assert a['spec']==b['spec'] and a['status']['traffic']==b['status']['traffic'], 'DEV changed during build; stop'
PY
[[ "$(timeout 30s gh api "repos/$REPO/commits/$BRANCH" --jq '.sha')" == "$SHA" ]]

echo '=== Deploy zero-traffic candidate; do not change IAM, environment or existing tags ==='
gcloud run deploy "$SERVICE" --image "$IMMUTABLE_IMAGE" --project "$PROJECT" --region "$REGION" --no-traffic --tag "$TAG" --revision-suffix "$TAG" --quiet
gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format=json > "$PRIVATE/after.json"
gcloud run services get-iam-policy "$SERVICE" --project "$PROJECT" --region "$REGION" --format=json > "$PRIVATE/iam-after.json"
fi
python3 - "$PRIVATE/before.json" "$PRIVATE/after.json" "$PRIVATE/iam-before.json" "$PRIVATE/iam-after.json" "$TAG" "$EVIDENCE/preview.json" <<'PY'
from copy import deepcopy
from urllib.parse import urlsplit
import json,sys
before,after,iam1,iam2,tag,out=sys.argv[1:];a,b,i,j=(json.load(open(p)) for p in (before,after,iam1,iam2))
def traffic(s):
    return sorted((x['revisionName'],x.get('percent',0)) for x in s['status']['traffic'] if x.get('percent',0))
def tags(s):
    return {x['tag']:(x['revisionName'],x.get('url')) for x in s['status']['traffic'] if x.get('tag')}
def settings(s):
    spec=deepcopy(s['spec']['template']['spec']); spec['containers'][0].pop('image');return spec
assert traffic(a)==traffic(b), 'Existing default traffic changed! STOP'
assert all(tags(b).get(k)==v for k,v in tags(a).items()), 'Existing tag changed! STOP'
assert i.get('bindings')==j.get('bindings'), 'IAM bindings changed! STOP'
assert settings(a)==settings(b), 'Runtime configuration changed! STOP'
rev,url=tags(b)[tag];assert url and urlsplit(url).scheme=='https' and urlsplit(url).hostname.startswith(tag+'---dunavryn-corporate-sandbox-') and urlsplit(url).hostname.endswith('.a.run.app')
assert not any(x.get('revisionName')==rev and x.get('percent',0) for x in b['status']['traffic']), 'Candidate received default traffic'
json.dump({'revision':rev,'preview_url':url,'default_traffic_unchanged':True,'existing_tags_unchanged':True,'iam_unchanged':True,'runtime_configuration_unchanged':True},open(out,'w'),indent=2)
print('Default traffic, existing tags, IAM and runtime configuration unchanged.')
PY
URL=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["preview_url"])' "$EVIDENCE/preview.json")
REV=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["revision"])' "$EVIDENCE/preview.json")
gcloud run revisions describe "$REV" --project "$PROJECT" --region "$REGION" --format=json > "$PRIVATE/revision.json"
python3 - "$PRIVATE/revision.json" "$DIGEST" <<'PY'
import json,sys
r=json.load(open(sys.argv[1]));assert any(c['type']=='Ready' and c['status']=='True' for c in r['status']['conditions']);assert r['status']['imageDigest'].endswith(sys.argv[2]), 'Running digest mismatch'
PY

echo '=== Hosted DEV HTTP and security gate ==='
curl -fsS --retry 5 --retry-all-errors --retry-delay 2 --max-time 15 "$URL/health" | tee "$EVIDENCE/health.json" | python3 -c 'import sys,json;assert json.load(sys.stdin)=={"status":"ok","environment":"dev"}'
for loc in index.html index-fr.html; do
  curl -fsS --max-time 20 -D "$EVIDENCE/$loc.headers" "$URL/$loc" -o "$EVIDENCE/$loc"
  grep -Fiq 'X-Robots-Tag: noindex, nofollow' "$EVIDENCE/$loc.headers"
  grep -Fiq 'X-Frame-Options: DENY' "$EVIDENCE/$loc.headers"
  grep -Fq 'data-r5-home' "$EVIDENCE/$loc"
done
for f in assets/r5-home-shield.webp assets/r5-home-evaluation.webp assets/r5-home-evaluation-fr.webp assets/r5-home-global-intelligence.webp assets/data/global-metrics.json; do
  curl -fsS --max-time 20 "$URL/$f" -o "$PRIVATE/asset"
  cmp -s "$SRC/$f" "$PRIVATE/asset"
done
curl -fsS --max-time 15 "$URL/robots.txt" | grep -Fxq 'Disallow: /'
[[ "$(curl -sS -o /dev/null -w '%{http_code}' --max-time 15 "$URL/sitemap.xml")" == 404 ]]

if [[ "$MODE" == --preview-only ]]; then
  printf 'WEBSITE_DEV_QUALIFICATION=PENDING_BROWSER_TESTS\nPRODUCTION_PROMOTION=BLOCKED_PENDING_GOLDEN_L3_AND_FOUNDER_APPROVAL\nINTEGRATED_INTELLIGENCE_API_QUALIFICATION=OPEN\nPREVIEW=%s\nSOURCE=%s\nEVIDENCE=%s\n' "$URL" "$SHA" "$EVIDENCE" | tee "$EVIDENCE/result.txt"
  echo "To finish browser qualification without rebuilding: R5_PREVIEW_EVIDENCE=$EVIDENCE bash <script> $SHA --qualify-existing"
  exit 0
fi

echo '=== Hosted desktop/mobile visual and navigation qualification ==='
export R5_PREVIEW_URL=$URL
export R5_PREVIEW_PORTAL_DEVELOPER=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["developer"])' "$PRIVATE/config.json")
export R5_PREVIEW_PORTAL_CUSTOMER=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["customer"])' "$PRIVATE/config.json")
timeout 240s "$PLAYWRIGHT" test tests/r5-hosted-preview.spec.js --workers=2 --reporter=list --output="$EVIDENCE/browser-hosted" 2>&1 | tee "$EVIDENCE/browser-hosted.log"
printf 'WEBSITE_DEV_QUALIFICATION=PASS\nPRODUCTION_PROMOTION=BLOCKED_PENDING_GOLDEN_L3_AND_FOUNDER_APPROVAL\nINTEGRATED_INTELLIGENCE_API_QUALIFICATION=OPEN\nPREVIEW=%s\nSOURCE=%s\nEVIDENCE=%s\n' "$URL" "$SHA" "$EVIDENCE" | tee "$EVIDENCE/result.txt"
