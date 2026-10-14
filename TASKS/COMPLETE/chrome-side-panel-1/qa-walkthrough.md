# Chrome side panel — QA walkthrough

A step-by-step walkthrough of the Chrome side panel, with a screenshot for each
visual step. Evidence is from the real-Chromium panel QA run
(`observers/chrome/tests/panel-qa.ts`) against an isolated service on
`http://127.0.0.1:52885` with the local fixture site on `http://127.0.0.1:53010`
(see the QA run's `qa-note.txt`).

The panel is the Rook Chrome extension's native side panel. One click on the
toolbar icon opens Rook beside the current page in the same window. The panel
has two tabs:

- **Environments** — the existing Rook client, hosted unchanged in an iframe.
- **Observer settings** — the existing extension options page, reused unchanged.

No client or settings logic is duplicated; the panel only adds the embedding
shell and narrow-width layout rules.

## Prerequisites

- Node >= 24 and installed dependencies (`observers/chrome` and `client`).
- An isolated Rook home and a nonproduction port. Never use `~/.rook` or port
  `7665`.
- Chrome 114+ (the Side Panel API). The QA harness uses Playwright's bundled
  Chromium because branded Chrome does not surface `--load-extension` service
  workers under this harness; the Side Panel API surface is identical.

## Setup

```sh
# 1. Build the extension (compiles panel.ts/worker.ts/options.ts into dist/).
cd observers/chrome && npm run build && cd ../..

# 2. Start the isolated service and seed example environments.
ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811 scripts/run.sh
ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811 scripts/seed.sh

# 3. Load the extension: chrome://extensions -> Developer mode -> Load unpacked
#    -> select observers/chrome/. Then reload after source changes.
```

For a manual walkthrough, open `chrome://extensions` → **Details → Extension
options** to set the same isolated port, then browse a page and click the Rook
toolbar icon.

## Step 1 — Open the panel and confirm the hosted client

![Panel Environments tab](images/01-environments.png)

Click the Rook toolbar icon. The native side panel opens beside the focused
page. The **Environments** tab is selected (the two tab buttons; the tab bar
carries no logo of its own because the native side panel already shows the
extension icon) and the hosted Rook client renders inside the panel, showing
the active environments list (`web:` rows with capability chips such as
`agent skill · 1`, `llms.txt · 1` and `webmcp · 1`; a row with none shows
`No capabilities`). The `webmcp · 1` chip is on the document the observer
elected as WebMCP owner (the plain fixture page exposes no native tools in
this harness, so that bundle is empty — the chip counts bundles, not tools).

What this confirms:

- The toolbar behavior contract is set — `chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })` returns `openPanelOnActionClick: true`.
- The panel hosts the unchanged client (`http://127.0.0.1:<port>/rook/client/?embed=panel`) rather than a fork. The `embed=panel` flag only hides the client's own brand header, which the panel would otherwise duplicate; the standalone client at `/rook/client/` is byte-for-byte unaffected.
- The page behind the panel is untouched (the QA run asserts the original URL and title are unchanged after the panel opens).

## Step 2 — Narrow-width legibility

![Narrow 360px panel](images/02-narrow.png)

Resize the panel to a narrow width (~360px). Environment rows stack their
columns instead of clipping, capability chips wrap, and long IDs/paths ellipsize
with full text on hover. The QA run asserts the panel shell has no horizontal
overflow (`scrollWidth - clientWidth <= 1px`) at 360px.

This is the only panel-specific styling: the client's existing narrow-media
rules in `client/src/style.css`. No routes, API calls, polling, or diagnostics
are forked.

## Step 3 — Observer settings tab

![Observer settings tab](images/03-settings.png)

Click the **Observer settings** tab. The existing options page renders inside the
panel with the same storage schema and validation:

- **Reactivation period (seconds)** — the observer re-observation period.
- **Rook service port** — the loopback service port.

The same `embed=panel` flag hides the options page's duplicated brand header in
the panel; the flag is set from `dist/options.js` because the MV3 extension CSP
(`script-src 'self'`) blocks inline scripts. The QA run asserts the embedded
header is hidden and the standalone header still shown, that the port field
shows the isolated port, that an invalid period (`0`) triggers the "whole
number" validation alert, and that a valid save reports "Settings saved." The
standalone options entry point (`chrome://extensions` → **Extension options**)
remains available.

## Step 4 — Offline / outage and recovery

![Offline outage card](images/04-offline.png)

When the local Rook service is unavailable, the **Environments** tab surfaces an
explicit outage card instead of a blank frame:

- Heading: **Rook service unavailable**
- Status text naming the configured `127.0.0.1:<port>` and noting that settings
  keep working offline.
- **Retry connection** button and an **Open settings in a tab** link.

The **Observer settings** tab stays editable offline (the QA run saves settings
while offline and asserts the saved status). Recovery re-probes on **Retry
connection**, on panel visibility, and when the worker's service-unreachable
flag or the configured port changes — no extension reload is needed. The QA run
returns the context online, clicks **Retry connection**, and re-confirms the
client list renders.

## Also verified programmatically (no dedicated screenshot)

These are asserted by the QA script rather than captured as screenshots:

- **Toolbar opens the panel** — `getPanelBehavior().openPanelOnActionClick === true`.
- **Page behind the panel untouched** — same URL and document title after the panel opens.
- **Observation is unchanged** — the worker's post-focus probe-and-report
  pipeline activates a fixture hierarchy end to end while the panel is open
  (root + artifact-bearing ancestor + leaf), twice.
- **WebMCP discovery is unchanged** — the fixture page still reports its
  `webmcp` capability with the panel open (visible in step 1), and the
  observer's WebMCP ownership and dispatch tests pass on the synced branch.
- **Standalone options entry point preserved** — `options.html` still loads
  directly.
- **Panel owns no observation state** — focus changes, navigation, and panel
  open/close keep reporting through the background worker.

## Reproduce the automated QA

```sh
cd observers/chrome && npm run build && cd ../..
ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811 scripts/run.sh
ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811 scripts/seed.sh
ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811 observers/chrome/node_modules/.bin/tsx observers/chrome/tests/panel-qa.ts
ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811 scripts/run.sh stop
```

Evidence screenshots land in `$ROOK_HOME/panel-evidence/`. The images in this
document correspond to `panel-environments.png`, `panel-narrow.png`,
`panel-settings.png`, and `panel-offline.png` from that run.

## Evidence provenance

- Source QA run (landing pass, after de-branding and the `embed=panel` CSP fix):
  `ROOK_HOME=<worktree>/.rook-panel-qa ROOK_PORT=55966`.
- `qa-note.txt`: `panel QA against http://127.0.0.1:55966 with fixture http://127.0.0.1:55974`.
  The QA home holds runtime service data and was deleted after the images were
  harvested; the command above regenerates it.
- Screenshots (renamed for step ordering):
  - `images/01-environments.png` ← `panel-environments.png` (1280×720)
  - `images/02-narrow.png` ← `panel-narrow.png` (360×700)
  - `images/03-settings.png` ← `panel-settings.png` (500×700)
  - `images/04-offline.png` ← `panel-offline.png` (500×700)

All four images come from this one run. They were all stale before it: the
earlier captures showed the dropped tab-bar logo on every step, and step 3 also
showed the settings brand header that the blocked inline `embed` flag failed to
hide.
