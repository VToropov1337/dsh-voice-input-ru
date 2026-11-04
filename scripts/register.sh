#!/usr/bin/env bash
# Build the plugin and register it in the `web` profile of a local dsh install.
# Restart the GUI afterwards (dsh web / your launcher) so the new bundle is
# picked up: client bundles are scanned when the host starts.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! command -v dsh >/dev/null 2>&1; then
  echo "error: 'dsh' is not on PATH (npm install -g @deepseek-ai/dsh)" >&2
  exit 1
fi

if [[ ! -d node_modules ]]; then
  npm install --no-audit --no-fund --cache .npm-cache
fi
npm run build

# Removal fails when the plugin is not installed yet — that is expected.
dsh plugin --profile web remove dsh-voice-input-ru || true
dsh plugin --profile web add "$ROOT"

echo
echo "dsh-voice-input-ru is registered in the web profile."
echo "Restart the web interface to load the new client bundle."
