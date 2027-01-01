#!/usr/bin/env bash
set -euo pipefail

# BibleAwake AWS Serverless deploy script.
# Automatically reads Google OAuth Client ID/Secret from .key/client_secret_*.json
# (never printed to stdout) and deploys backend (SAM) and/or frontend (S3 + CloudFront).
#
# Usage:
#   ./scripts/deploy-aws.sh                 # Deploy backend + frontend
#   ./scripts/deploy-aws.sh --backend-only  # Deploy only SAM / Lambda / CloudFormation
#   ./scripts/deploy-aws.sh --frontend-only # Build + sync dist/ + invalidate CloudFront
#   ./scripts/deploy-aws.sh --confirm       # Prompt before applying CloudFormation changeset

AWS_PROFILE="${AWS_PROFILE:-bible-awake}"
AWS_REGION="${AWS_REGION:-ap-southeast-1}"
STACK_NAME="${STACK_NAME:-bible-awake-prod}"
ENVIRONMENT="${ENVIRONMENT:-prod}"
INITIAL_ADMIN_EMAIL="${INITIAL_ADMIN_EMAIL:-bibleawake.tanphu@gmail.com}"
COGNITO_DOMAIN_PREFIX="${COGNITO_DOMAIN_PREFIX:-bible-awake-auth}"

WEB_BUCKET="${WEB_BUCKET:-}"
SUBTITLES_BUCKET="${SUBTITLES_BUCKET:-}"
DISTRIBUTION_ID="${DISTRIBUTION_ID:-}"

DEPLOY_BACKEND=true
DEPLOY_FRONTEND=true
CONFIRM_FLAG="--no-confirm-changeset"

for arg in "$@"; do
  case "$arg" in
    --backend-only) DEPLOY_FRONTEND=false ;;
    --frontend-only) DEPLOY_BACKEND=false ;;
    --confirm) CONFIRM_FLAG="--confirm-changeset" ;;
    *)
      echo "Unknown flag: $arg" >&2
      exit 1
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

if [ "$DEPLOY_BACKEND" = true ]; then
  GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID:-}"
  GOOGLE_CLIENT_SECRET="${GOOGLE_CLIENT_SECRET:-}"

  if [ -z "$GOOGLE_CLIENT_ID" ] || [ -z "$GOOGLE_CLIENT_SECRET" ]; then
    SECRET_JSON="$(ls -1 .key/client_secret_*.json 2>/dev/null | head -n 1 || true)"
    if [ -z "$SECRET_JSON" ]; then
      echo "Missing .key/client_secret_*.json (and GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET not set)." >&2
      exit 1
    fi
    GOOGLE_CLIENT_ID="$(python3 -c "import json,sys; d=json.load(open(sys.argv[1])); print((d.get('web') or d.get('installed') or {})['client_id'])" "$SECRET_JSON")"
    GOOGLE_CLIENT_SECRET="$(python3 -c "import json,sys; d=json.load(open(sys.argv[1])); print((d.get('web') or d.get('installed') or {})['client_secret'])" "$SECRET_JSON")"
    echo "Loaded Google OAuth credentials from $SECRET_JSON (secret redacted)."
  fi

  echo "==> sam build"
  sam build

  echo "==> sam deploy ($STACK_NAME / $AWS_REGION)"
  sam deploy \
    --profile "$AWS_PROFILE" \
    --stack-name "$STACK_NAME" \
    --region "$AWS_REGION" \
    --capabilities CAPABILITY_IAM \
    --resolve-s3 \
    --no-fail-on-empty-changeset \
    "$CONFIRM_FLAG" \
    --parameter-overrides \
      "Environment=$ENVIRONMENT" \
      "InitialAdminEmail=$INITIAL_ADMIN_EMAIL" \
      "CognitoDomainPrefix=$COGNITO_DOMAIN_PREFIX" \
      "GoogleClientId=$GOOGLE_CLIENT_ID" \
      "GoogleClientSecret=$GOOGLE_CLIENT_SECRET"
fi

if [ "$DEPLOY_FRONTEND" = true ]; then
  if [ -z "$WEB_BUCKET" ] || [ -z "$SUBTITLES_BUCKET" ] || [ -z "$DISTRIBUTION_ID" ]; then
    echo "==> Resolving stack outputs for $STACK_NAME ($AWS_REGION)"
    STACK_OUTPUTS="$(aws cloudformation describe-stacks \
      --profile "$AWS_PROFILE" \
      --region "$AWS_REGION" \
      --stack-name "$STACK_NAME" \
      --query "Stacks[0].Outputs" \
      --output json)"
    get_output() {
      python3 -c "import json,sys; outs=json.load(sys.stdin); print(next((o['OutputValue'] for o in outs if o['OutputKey']==sys.argv[1]), ''))" "$1" <<< "$STACK_OUTPUTS"
    }
    WEB_BUCKET="${WEB_BUCKET:-$(get_output WebBucketName)}"
    SUBTITLES_BUCKET="${SUBTITLES_BUCKET:-$(get_output SubtitlesBucketName)}"
    DISTRIBUTION_ID="${DISTRIBUTION_ID:-$(get_output DistributionId)}"
  fi

  if [ -z "$WEB_BUCKET" ] || [ -z "$SUBTITLES_BUCKET" ] || [ -z "$DISTRIBUTION_ID" ]; then
    echo "Failed to resolve WebBucketName / SubtitlesBucketName / DistributionId from stack $STACK_NAME." >&2
    exit 1
  fi

  echo "==> npm run build"
  npm run build

  echo "==> sync dist/ -> s3://$WEB_BUCKET/"
  aws s3 sync dist/ "s3://$WEB_BUCKET/" \
    --profile "$AWS_PROFILE" \
    --region "$AWS_REGION" \
    --exclude ".tmp-*" \
    --exclude "data/subtitles/.tmp-*" \
    --delete

  if [ -d public/data/subtitles ]; then
    echo "==> sync public/data/subtitles/ -> s3://$SUBTITLES_BUCKET/data/subtitles/"
    aws s3 sync public/data/subtitles/ "s3://$SUBTITLES_BUCKET/data/subtitles/" \
      --profile "$AWS_PROFILE" \
      --region "$AWS_REGION" \
      --exclude ".tmp-*"
  fi

  echo "==> invalidate CloudFront ($DISTRIBUTION_ID)"
  aws cloudfront create-invalidation \
    --profile "$AWS_PROFILE" \
    --distribution-id "$DISTRIBUTION_ID" \
    --paths "/*"
fi

echo "==> Done."
