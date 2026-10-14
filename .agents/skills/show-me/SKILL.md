---
name: show-me
description: Walk John through a live Rook demo. Use when asked to show working product behavior with an isolated service, seeded data, and guided browser or API steps.
---

# Show me

Run a live, guided product demo of Rook. Never touch the production home (`~/.rook`) or port (7665).

## Setup

All demos run against an isolated home and nonproduction port:

```sh
cd /Users/johnberryman/projects/github/arcturus-labs/rook
 export ROOK_HOME="$PWD/.rook-demo" ROOK_PORT=17665
scripts/run.sh
scripts/seed.sh
```

Always `cd` to the checkout first: the isolated home resolves against the working directory, so running from elsewhere silently creates the demo home in the wrong place. Never rely on an inherited working directory.

`scripts/` is the source of all run/seed/QA commands; see `scripts/README.md`. Keep the same overrides for start, seed, and stop. Concurrent worktrees need distinct homes **and** ports. Stop with the same overrides: `scripts/run.sh stop`.

For observer demos, prefer a scripted Chromium instance with the extension auto-installed over manual Chrome steps (branded Chrome blocks CLI extension loading, so manual Load unpacked is the fallback). For stub-site demos, start the fixture site and give its URL.

### Scripted Chromium with auto-installed extension

Use Playwright's bundled Chromium (already a devDependency of `observers/chrome`; then a separate isolated profile per demo so instances never collide):

```sh
cd observers/chrome && npm run build && cd ../..
node --input-type=module -e "
import { chromium } from './observers/chrome/node_modules/@playwright/test/index.mjs';
import { resolve } from 'node:path';
const extension = resolve('observers/chrome');
const context = await chromium.launchPersistentContext(resolve('.rook-demo/chromium-profile'), {
  headless: false,
  args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension, '--window-size=1280,900'],
});
const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 20000 });
await worker.evaluate(async (port) => {
  await chrome.storage.local.set({ servicePort: port, observerReactivatePeriodSeconds: 60 });
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
}, Number(process.env.ROOK_PORT));
const page = await context.newPage();
await page.goto(process.env.ROOK_FIXTURE + '/project/no-file/doc');
await page.bringToFront();
console.log('ready');
await new Promise((resolve) => context.on('close', resolve));
"
```

Keep these distinct per concurrent demo: a different profile dir under the isolated home (e.g. `.rook-demo/chromium-profile`) and the same isolated `ROOK_PORT` the demo service runs on. Leave the instance open for the user; do not script their clicks. Kill any stale instance first if the profile reports already-in-use (`pkill` only processes whose user-data-dir matches). Never reuse John's real Chrome profile or data.

## Guiding

Lead step by step: what to click or open, what to expect at each step, and how to confirm it (client view, `curl`, log line). Correlate backend evidence with `grep '<requestId>' "$ROOK_HOME/logs/service.log"`. State expected results before the user acts, then confirm together.

For non-visual behavior (API-only changes), present `curl` commands against the isolated port with expected status codes and bodies instead of browser steps.

## Rules

- Production data and port are untouched, always.
- Seed data is repeat-safe; restart empties the active set, so reseed after restart.
- State what was shown and what remains unshown at the end.
