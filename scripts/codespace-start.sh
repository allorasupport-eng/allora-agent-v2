#!/usr/bin/env bash
# Starts the ALLORA server stack inside a GitHub Codespace and makes port 5173 public.
# The stack includes the built-in free model, so a new account can chat without adding a key.
# Set ALLORA_BUILD_FROM_SOURCE=0 in the Codespace to keep the prebuilt upstream app image
# instead of building this checkout's server code.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Port visibility. The app (web + API, which the web server proxies at /api) is all on 5173, so
# that is the one public app port; 8791 serves APK downloads and social sign-in redirects. The
# FreeLLMAPI dashboard (3001) and the dev tools MCP port (8790) stay private. Runs on every exit,
# success or failure, and retries because gh and the port forwarder can lag right after a wake.
set_port_visibility() {
  [ -n "${CODESPACE_NAME:-}" ] || return 0
  local attempt
  for attempt in 1 2 3 4 5 6; do
    if gh codespace ports visibility 5173:public 8791:public -c "$CODESPACE_NAME" >/dev/null 2>&1; then
      gh codespace ports visibility 3001:private -c "$CODESPACE_NAME" >/dev/null 2>&1 || true
      echo "Port 5173 is public."
      return 0
    fi
    sleep 10
  done
  # One port at a time, in case a port that is not forwarded yet failed the combined call.
  gh codespace ports visibility 5173:public -c "$CODESPACE_NAME" || true
  gh codespace ports visibility 8791:public -c "$CODESPACE_NAME" >/dev/null 2>&1 || true
}
trap set_port_visibility EXIT
for i in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 2; done
DIR="$HOME/allora-server"
mkdir -p "$DIR" && cd "$DIR"
ORIGIN="https://${CODESPACE_NAME}-5173.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}"
HOST="${CODESPACE_NAME}-5173.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}"
# This repo's own installer and Compose files (never the upstream ones it would download), so
# the stack is the one this branch defines.
for f in install-images.sh docker-compose.images.yml .env.images.example restrict-computer-egress.sh; do
  cp "$REPO/infra/compose/$f" "$f"
done
if [ ! -f .env ]; then bash install-images.sh --local --prepare-only; fi
setenv() { if grep -q "^$1=" .env; then sed -i "s|^$1=.*|$1=$2|" .env; else echo "$1=$2" >> .env; fi; }
# Server images built from THIS repo by .github/workflows/build-server-images.yml. Override with
# ALLORA_IMAGE / ALLORA_COMPUTER_IMAGE / ALLORA_IMAGE_TAG (e.g. a commit sha, or
# ALLORA_IMAGE=ghcr.io/elie222/rakazo/app to go back to upstream).
OWNER="$(echo "${GITHUB_REPOSITORY:-surendrarongal74-jpg/allora-agent}" | cut -d/ -f1 | tr '[:upper:]' '[:lower:]')"
APP_IMAGE="${ALLORA_IMAGE:-ghcr.io/$OWNER/allora-app}"
COMPUTER_IMAGE="${ALLORA_COMPUTER_IMAGE:-ghcr.io/$OWNER/allora-computer}"
IMAGE_TAG="${ALLORA_IMAGE_TAG:-latest}"
setenv RAKAZO_IMAGE "$APP_IMAGE"
setenv RAKAZO_IMAGE_TAG "$IMAGE_TAG"
setenv RAKAZO_COMPUTER_IMAGE "$COMPUTER_IMAGE"
setenv RAKAZO_COMPUTER_IMAGE_TAG "${ALLORA_COMPUTER_IMAGE_TAG:-$IMAGE_TAG}"
# Only this repo's images know the "freellmapi" media provider (images and video).
case "$APP_IMAGE" in
  *elie222*) ;;
  *) grep -q "^FREELLMAPI_MEDIA_PROVIDER=" .env || setenv FREELLMAPI_MEDIA_PROVIDER freellmapi ;;
esac
for key in FREELLMAPI_UNIFIED_KEY FREELLMAPI_ENCRYPTION_KEY; do
  grep -Eq "^$key=[^[:space:]]" .env || setenv "$key" "$(openssl rand -hex 32)"
done
# Default AI: FreeLLMAPI beside the server, so chat works with no API key. install-images.sh
# layers docker-compose.override.yml on its own; the keys above must exist first.
cp "$REPO/infra/compose/docker-compose.freellmapi.yml" docker-compose.override.yml
# The agent's build machine: the dev tools MCP server runs on the Codespace itself, where the
# toolchain from infra/devtools/install-toolchain.sh lives and preview ports can be made public.
cp "$REPO/infra/compose/docker-compose.codespace-devtools.yml" docker-compose.extra.yml
setenv BETTER_AUTH_URL "$ORIGIN"
setenv WEB_ORIGIN "$ORIGIN"
setenv API_URL "$ORIGIN"
setenv RAKAZO_HOST "$HOST"
setenv RAKAZO_ALLOWED_HOSTS "$HOST,localhost,127.0.0.1"
setenv RAKAZO_COMPUTER_MEMORY "2g"
# Codespaces cannot install the host egress rules, so restricted computers never boot.
setenv SANDBOX_COMPUTER_EGRESS open

# Built-in free model: the router runs beside the stack and is the default model for everyone
# without a model of their own (an admin can still pick another in Settings). Provider keys
# (FREE_MODEL_*_API_KEY) are optional.
cp "$REPO/infra/compose/docker-compose.free-model.yml" docker-compose.override.yml
# The failover gateway in front of the three free routers (mounted read-only by ai-gateway).
rm -rf ai-gateway && cp -r "$REPO/infra/ai-gateway" ai-gateway
setdefault RAKAZO_LOCAL_MODELS_API_KEY "fllm-$(openssl rand -hex 24)"
setenv PI_DEFAULT_PROVIDER local
setenv PI_DEFAULT_MODEL "auto:coding"
setenv PI_DEFAULT_CREDENTIALS host
setenv RAKAZO_LOCAL_MODELS "auto:coding"
setenv RAKAZO_LOCAL_MODELS_URL "http://ai-gateway:4100/v1"
setdefault RAKAZO_LOCAL_CONTEXT_WINDOW 65536
setdefault RAKAZO_LOCAL_MAX_TOKENS 8192
setdefault RAKAZO_LOCAL_MODELS_NAME "ALLORA Free"
setdefault RAKAZO_FREE_USAGE_LIMITS 1
# The free model router image is built here, not pulled from a registry.
docker compose --env-file .env -f docker-compose.images.yml -f docker-compose.override.yml build free-llm freellm || true

# Build this checkout's server code (prompts, limits, usage, free images) first, so the stack
# never starts an image that does not know these settings. If the build fails, the upstream
# image runs without free images.
BUILT=0
if [ "${ALLORA_BUILD_FROM_SOURCE:-1}" = "1" ]; then
  if docker build -f "$REPO/infra/compose/Dockerfile" -t allora/app:local "$REPO"; then
    BUILT=1
    setenv RAKAZO_IMAGE allora/app
    setenv RAKAZO_IMAGE_TAG local
  else
    echo "Building ALLORA from source failed; starting the prebuilt server." >&2
  fi
fi
# The computer service only pulls when missing; refresh it explicitly so a new build lands.
docker pull "$COMPUTER_IMAGE:$(grep "^RAKAZO_COMPUTER_IMAGE_TAG=" .env | cut -d= -f2)" >/dev/null 2>&1 || true
# Everything is local now: start (or recreate on new images) without pulling again.
# --wait fails when any one service is slow to report healthy; that must not stop the rest.
bash install-images.sh --local --pull-never || echo "install-images.sh reported a problem; starting every service anyway." >&2
# Start every service, whatever the step above did (a no-op for ones already running).
compose up -d --pull never --remove-orphans || compose up -d
echo "Running app image built from commit: $(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$APP_IMAGE:$IMAGE_TAG" 2>/dev/null || echo unknown)"
echo "ALLORA server URL: $ORIGIN"
echo "Dev tools: connect an MCP server at http://host.docker.internal:8790/mcp (any long random token)."
