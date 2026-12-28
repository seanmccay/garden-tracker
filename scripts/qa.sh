#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export PATH="${HOME}/.blood/bin:${PATH}"

if ! command -v blood >/dev/null 2>&1; then
  echo "blood is not on PATH; install Blood 0.0.19" >&2
  exit 1
fi

ARTIFACTS="${QA_ARTIFACTS:-}"
if [[ -z "$ARTIFACTS" ]]; then
  if [[ -d /opt/cursor/artifacts ]]; then
    ARTIFACTS=/opt/cursor/artifacts
  else
    ARTIFACTS="$ROOT/qa-artifacts"
  fi
fi
mkdir -p "$ARTIFACTS"

echo "== blood check =="
blood check
echo "== blood test =="
blood test
echo "== blood build =="
blood build -o "$ROOT/garden"

WORKDIR="$(mktemp -d "${TMPDIR:-/tmp}/garden-qa.XXXXXX")"
cleanup() {
  if [[ -n "${OPEN_PID:-}" ]]; then kill "$OPEN_PID" >/dev/null 2>&1 || true; fi
  if [[ -n "${AUTH_PID:-}" ]]; then kill "$AUTH_PID" >/dev/null 2>&1 || true; fi
  rm -rf "$WORKDIR"
}
trap cleanup EXIT

wait_health() {
  local url="$1"
  local i
  for i in $(seq 1 50); do
    if curl -fsS "$url/health" >/dev/null 2>&1; then
      return 0
    fi
    sleep 0.1
  done
  echo "server at $url did not become healthy" >&2
  return 1
}

OPEN_PORT="${QA_PORT:-18080}"
AUTH_PORT="${QA_AUTH_PORT:-18081}"
TOKEN="qa-sprout-token"

echo "== start open server =="
GARDEN_DB_PATH="$WORKDIR/open.db" \
GARDEN_SEED_DIR="$ROOT/seed" \
PORT="$OPEN_PORT" \
  "$ROOT/garden" >"$WORKDIR/open.log" 2>&1 &
OPEN_PID=$!
wait_health "http://127.0.0.1:${OPEN_PORT}"

echo "== start token server =="
GARDEN_DB_PATH="$WORKDIR/auth.db" \
GARDEN_SEED_DIR="$ROOT/seed" \
PORT="$AUTH_PORT" \
SPROUT_API_TOKEN="$TOKEN" \
  "$ROOT/garden" >"$WORKDIR/auth.log" 2>&1 &
AUTH_PID=$!
wait_health "http://127.0.0.1:${AUTH_PORT}"

echo "== browser screenshots =="
QA_TOOLS="${QA_TOOLS:-${HOME}/.cache/garden-qa-pw}"
if [[ ! -d "$QA_TOOLS/node_modules/playwright" ]]; then
  mkdir -p "$QA_TOOLS"
  npm install --prefix "$QA_TOOLS" playwright@1.49.1 >/dev/null
fi
cp "$ROOT/scripts/qa-browser.mjs" "$QA_TOOLS/qa-browser.mjs"
QA_BASE="http://127.0.0.1:${OPEN_PORT}" \
QA_ARTIFACTS="$ARTIFACTS" \
QA_PHASE=shots \
  node "$QA_TOOLS/qa-browser.mjs"

echo "== api smoke =="
QA_BASE="http://127.0.0.1:${OPEN_PORT}" python3 "$ROOT/scripts/qa-api.py"
QA_BASE="http://127.0.0.1:${AUTH_PORT}" QA_TOKEN="$TOKEN" QA_AUTH_ONLY=1 python3 "$ROOT/scripts/qa-api.py"

echo "== browser interactions =="
QA_BASE="http://127.0.0.1:${OPEN_PORT}" \
QA_ARTIFACTS="$ARTIFACTS" \
QA_PHASE=exercise \
  node "$QA_TOOLS/qa-browser.mjs"

echo "QA passed. Screenshots in $ARTIFACTS"
