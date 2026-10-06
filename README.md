# Rook

Local environment service and read-only environment explorer. Node >=24 required.

```sh
export ROOK_HOME="$PWD/.rook-demo" ROOK_PORT=17665
scripts/run.sh
scripts/seed.sh
open http://127.0.0.1:17665/rook/client/
# Later, with the same environment:
scripts/run.sh stop
```

[Scripts](scripts/README.md) · [Product](PRODUCT/README.md) · [Architecture](ARCHITECTURE/README.md)

Checks: `cd service && npm ci && npm test && npm run typecheck && npm run build`;
`cd client && npm ci && npm run typecheck && npm run build`.
Browser QA: `cd client && npx playwright install chromium`, then root `scripts/qa.sh`.
Use isolated homes and nonproduction ports for all tests/demos. Production defaults are `~/.rook`, port `7665`.
