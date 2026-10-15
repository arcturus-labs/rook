import { serveStub } from './stub-site.js';
// Serves the shared stub site and prints its base URL as the last stdout line.
// An optional first argument fixes the port; `scripts/stub-site.sh` uses that.
const site = await serveStub(process.argv[2] ? Number(process.argv[2]) : 0);
console.log(site.base);
process.on('SIGINT', () => { void site.close().then(() => process.exit()); });
process.on('SIGTERM', () => { void site.close().then(() => process.exit()); });
