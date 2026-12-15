#!/usr/bin/env bash
set -euo pipefail

# Deploy 唇语心声 (LipVoice CN) to Google Cloud Run
# Usage:
#   PROJECT_ID=my-gcp-project REGION=us-central1 GEMINI_API_KEY=... ./deploy.sh
# Or using Vertex AI on Cloud Run (no API key needed, uses Cloud Run service account IAM):
#   PROJECT_ID=my-gcp-project REGION=us-central1 USE_VERTEX_AI=true ./deploy.sh

PROJECT_ID="${PROJECT_ID:-$(gcloud config get-value project 2>/dev/null || true)}"
REGION="${REGION:-us-central1}"
SERVICE_NAME="${SERVICE_NAME:-chinese-lip-reader}"
GEMINI_MODEL="${GEMINI_MODEL:-gemini-2.5-flash}"
USE_VERTEX_AI="${USE_VERTEX_AI:-false}"

if [[ -z "$PROJECT_ID" ]]; then
  echo "Error: Please set PROJECT_ID or run 'gcloud config set project YOUR_PROJECT_ID'."
  exit 1
fi

echo "Deploying ${SERVICE_NAME} to Google Cloud Run (project=${PROJECT_ID}, region=${REGION})..."

gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  --project "$PROJECT_ID"

ENV_VARS="GEMINI_MODEL=${GEMINI_MODEL}"
if [[ "$USE_VERTEX_AI" == "true" ]]; then
  gcloud services enable aiplatform.googleapis.com --project "$PROJECT_ID"
  ENV_VARS="${ENV_VARS},GOOGLE_GENAI_USE_VERTEXAI=true,GOOGLE_CLOUD_PROJECT=${PROJECT_ID},GOOGLE_CLOUD_LOCATION=${REGION}"
elif [[ -n "${GEMINI_API_KEY:-}" ]]; then
  ENV_VARS="${ENV_VARS},GEMINI_API_KEY=${GEMINI_API_KEY}"
else
  echo "Note: Neither GEMINI_API_KEY nor USE_VERTEX_AI=true was set."
  echo "      The app will deploy and users can enter a session Gemini API key in Settings or use Demo Mode."
fi

gcloud run deploy "$SERVICE_NAME" \
  --project "$PROJECT_ID" \
  --region "$REGION" \
  --source . \
  --allow-unauthenticated \
  --memory 1Gi \
  --cpu 1 \
  --timeout 120 \
  --set-env-vars "$ENV_VARS"

echo "Done! Open the HTTPS Service URL printed above to use the webcam on desktop, iOS, or Android."
