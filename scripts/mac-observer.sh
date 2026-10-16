#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
if [[ ! -x service/node_modules/.bin/tsx ]]; then (cd service && npm ci); fi
exec service/node_modules/.bin/tsx scripts/lib/mac-observer.ts "${1:-start}"
