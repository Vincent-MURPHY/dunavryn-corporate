#!/usr/bin/env bash
set -euo pipefail
PROJECT="${PROJECT:-dunavryn-ats-prod}"
REGION="${REGION:-europe-west1}"
SERVICE="dunavryn-console-preview"
DOMAIN="console.dunavryn.com"
cd "$(dirname "$0")"
echo "Deploying static frontend only to $PROJECT/$REGION"
gcloud run deploy "$SERVICE" --source . --project "$PROJECT" --region "$REGION" --allow-unauthenticated --port 8080 --quiet
URL="$(gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format='value(status.url)')"
echo "Service URL: $URL"
curl --fail --show-error --silent --max-time 25 "$URL/health"
echo
curl --fail --show-error --silent --head --max-time 25 "$URL/"
echo "Creating mapping if absent..."
if ! gcloud beta run domain-mappings describe --domain "$DOMAIN" --project "$PROJECT" --region "$REGION" >/dev/null 2>&1; then
  gcloud beta run domain-mappings create --service "$SERVICE" --domain "$DOMAIN" --project "$PROJECT" --region "$REGION" --quiet
fi
echo "Mapping conditions (TLS issuance may take time):"
gcloud beta run domain-mappings describe --domain "$DOMAIN" --project "$PROJECT" --region "$REGION" --format='yaml(status.conditions,status.resourceRecords)'
echo "IMPORTANT: Verify Ready=True and CertificateProvisioned=True before declaring HTTPS live."
