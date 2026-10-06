#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
export ROOK_HOME="$(mktemp -d /tmp/rook-client-qa-XXXXXX)"
export ROOK_PORT="$(node --input-type=module -e 'import net from "node:net"; const s=net.createServer(); s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')"
trap '"$ROOT/scripts/run.sh" stop; echo "QA evidence home: $ROOK_HOME"' EXIT
scripts/run.sh
scripts/seed.sh
cd client
npx playwright test "$@"
