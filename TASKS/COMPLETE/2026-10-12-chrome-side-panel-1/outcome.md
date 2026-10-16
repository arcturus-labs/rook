# Outcome: Chrome side panel — 1

Task: [chrome-side-panel-1.md](chrome-side-panel-1.md)
Completed: 2026-10-14
Worker/session: `worker` slices across the task (panel shell, client reuse,
offline settings, real-Chromium QA, de-branding wrap-up) plus this landing pass
in the same orchestrator-provisioned worktree.

Archived planning directory (`TASKS/COMPLETE/2026-10-12-chrome-side-panel-1/`):
[execution checklist](todos.md) and [QA walkthrough](qa-walkthrough.md) with
[images/](images/). No brainstorm document — the user skipped brainstorming and
authorized worker start.

## Result

One click on the Rook extension toolbar icon opens the native Chrome side panel
beside the current page, in the same window, with two tabs:

- **Environments** — the unchanged Rook client, hosted in an iframe from
  `http://127.0.0.1:<port>/rook/client/?embed=panel`.
- **Observer settings** — the unchanged extension options page, reused in a
  second iframe (`options.html?embed=panel`), editable with the service down.

- The panel is a shell only: `panel.html` + `src/panel.ts` own tab navigation,
  reachability probing, and the outage card. No observation, probing, or
  activation state lives there, and no client or settings logic is forked.
- `manifest.json` declares the `sidePanel` permission and
  `side_panel.default_path`, and the worker sets
  `chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })` so the
  toolbar icon summons the panel without injecting UI into pages.
- The client iframe is pointed at the service only while a cheap
  `GET /rook/environments` probe succeeds, so an offline panel shows an explicit
  **Rook service unavailable** card with **Retry connection** and **Open
  settings in a tab** instead of a broken frame. Recovery re-probes on retry, on
  panel visibility, and on worker `serviceUnreachable`/port storage changes —
  never by reloading the extension.
- Narrow widths reuse the shared client build: ~360px media rules in
  `client/src/style.css` only (rows wrap, tables stack, long IDs ellipsize).
  The standalone client at `/rook/client/` is unchanged by the `embed=panel`
  flag, which only hides the brand header the panel would otherwise duplicate.

## Decisions

- **Reuse, not fork.** The client and the options page are hosted as built; all
  panel-specific work is the embedding shell plus narrow-width CSS, so client
  routes, polling, diagnostics, and settings validation have a single
  implementation.
- **Reachability gate with an outage card.** The panel probes the service before
  pointing the client iframe at it, so outage and recovery are explicit states
  rather than a blank or cached failed frame. Settings stay local-only
  (`chrome-extension://options.html`), which is why they work offline.
- **`?embed=panel` instead of duplicated views.** The panel already shows the
  extension icon and product name, so the hosted views' own brand headers are
  hidden by the flag. The flag is set from `dist/options.js` because the MV3
  extension CSP (`script-src 'self'`) blocks inline scripts; the earlier inline
  version silently failed and left the settings header visible.
- **Bundled Chromium for QA.** Branded Chrome does not surface
  `--load-extension` service workers under the Playwright harness, so the panel
  QA runs on Playwright's bundled Chromium; the `chrome.sidePanel` API surface
  is identical, and toolbar-click behavior is asserted through the
  `openPanelOnActionClick` contract it sets.
- **No observation coupling.** Panel behavior registers no observation
  listeners; the worker's existing focus/alarm pipeline is untouched, which the
  panel QA exercises end to end with the panel open.

## Commits

On branch `chrome-side-panel-1`, based at `0b502a2` (planning commit):

- `82a9948` side-panel manifest/worker behavior, `panel.html` + `panel.ts` shell,
  narrow-width client CSS, observer README and architecture docs, real-Chromium
  panel QA
- `85314b1` panel QA walkthrough with evidence screenshots
- `0171f16` de-brand the embedded panel views and fix the CSP-blocked embed flag
  (operator-initiated de-branding edit, landed by the wrap-up worker)
- `b359ac0` merge of `main` into `chrome-side-panel-1` (two conflicts, both
  sides preserved; see the sync record below)
- closeout commit: outcome record, card state, regenerated walkthrough images

## Sync record (main → chrome-side-panel-1)

`main` brought WebMCP (`b2c51dd`, archive `8d2adc1`); this branch brought the
panel. Two files conflicted; both were resolved by keeping both features, and no
resolution dropped a side.

- `observers/chrome/manifest.json` — combined manifest keeps main's `scripting`
  permission (WebMCP owner injection) and this branch's `sidePanel` permission
  plus `side_panel.default_path`.
- `ARCHITECTURE/rook-client.md` — the client overview keeps main's WebMCP
  "separate token-protected CORS routes" parenthetical and this branch's
  sentence about the same build being hosted in the side panel with narrow-width
  rules.

Auto-merged seam files were inspected to confirm both behaviors survive:
`observers/chrome/src/worker.ts` (panel toolbar behavior alongside WebMCP owner
reconciliation), `ARCHITECTURE/external-observers.md` and
`observers/chrome/README.md` (WebMCP sections alongside the side-panel sections).
`client/src/App.tsx` and `client/src/api.ts` changed only on `main` (WebMCP
rendering); nothing in this branch touched them, so the panel hosts them
unchanged.

## Validation

All suites re-run on the synced branch on Node `v26.4.0`. Every service,
observer, and QA run used a temporary/isolated home and an ephemeral
nonproduction port; production `~/.rook` and port `7665` were never touched.

- Service (`cd service`): `npm ci`, `npm test` **52/52**, `npm run typecheck`,
  `npm run build` — passed (`main` added an `ajv` dependency, so the lock was
  re-materialized).
- Observer (`cd observers/chrome`): `npm run typecheck`, `npm run build`,
  `npm test` **32/32** — passed (32 includes main's WebMCP owner, page, and
  transport suites alongside the panel behavior assertions).
- Client (`cd client`): `npm run typecheck`, `npm run build` — passed (build
  includes main's WebMCP bundle rendering).
- Client Playwright (`scripts/qa.sh`): **16/16** in an isolated home
  (`/tmp/rook-client-qa-BP87yp`), four of those being main's WebMCP rendering
  regressions.
- Real-Chromium panel QA (`observers/chrome/tests/panel-qa.ts`) against
  `ROOK_HOME=<worktree>/.rook-panel-qa ROOK_PORT=55966` with the
  observer fixture on `127.0.0.1:55974` — passed, 7 environments observed.

Product QA and its images are recorded in [qa-walkthrough.md](qa-walkthrough.md);
the four screenshots were recaptured from the post-de-branding run.

## Hands-on walkthrough

Reproduce the product behavior from the repository root with an isolated home and
a nonproduction port (never `~/.rook` or `7665`):

```sh
cd observers/chrome && npm run build && cd ../..
export ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811
scripts/run.sh
scripts/seed.sh
```

1. Open a dedicated Chrome profile (Chrome 114+, the Side Panel API; Playwright's
   bundled Chromium works with
   `--disable-extensions-except="$PWD/observers/chrome" --load-extension="$PWD/observers/chrome"`).
   Load `observers/chrome/` via `chrome://extensions` → Developer mode →
   **Load unpacked** if not launching with those flags, then set its service port
   to 17811 on the options page.
2. Click the Rook toolbar icon. The native side panel opens beside the focused
   page; **Environments** renders the hosted client with the seeded
   `mac:example-notes`, `web:docs.example.test`, and `web:empty.example.test`
   rows. The page behind the panel keeps its URL and title.
3. Browse `http://127.0.0.1:<fixture port>/project/no-file/doc` (the observer
   fixture server, or any page you grant access to) and reopen/refresh the panel:
   the observed hierarchy rows appear with their capability chips, including
   `webmcp · 1` on the WebMCP owner document.
4. Drag the panel narrow (~360px): rows stack, chips wrap, long IDs ellipsize
   with full text on hover, and nothing scrolls horizontally.
5. Switch to **Observer settings**: the same options page loads in the panel with
   the port field and reactivation period; saving reports "Settings saved."
6. `scripts/run.sh stop` with the same exported home/port, reopen the
   **Environments** tab: the **Rook service unavailable** card appears with the
   configured port, settings stay editable, and **Retry connection** restores the
   client after `scripts/run.sh` restarts it — no extension reload.
7. Stop only the processes you started:
   `ROOK_HOME="$PWD/.rook-panel-qa" ROOK_PORT=17811 scripts/run.sh stop`.

## Landing record

- `main` (WebMCP at `b2c51dd`, archive `8d2adc1`) was synced into
  `chrome-side-panel-1` as `b359ac0`; the two conflicts and their resolutions are
  in the sync record above.
- The branch was merged into local `main` as merge commit
  `4679a578d221741cc98ca58eb32b864da0134756` with `--no-ff`; nothing was pushed.
  The operator's uncommitted `BACKLOG/GENERAL.md` and `BACKLOG/environment-service.md`
  notes were byte-identical (sha256 compared) before and after the merge and are
  still uncommitted.
- Merged `main` was re-validated before archiving: service `npm test` **52/52**,
  `npm run typecheck`, `npm run build`; observer `npm run typecheck`,
  `npm run build`, `npm test` **32/32**; client `npm run typecheck`,
  `npm run build`; `scripts/qa.sh` Playwright **16/16** in an isolated home
  (`/tmp/rook-client-qa-OaTHy3`).
- The official card, the outcome record, the execution checklist, the QA
  walkthrough, and `images/` were archived flat into
  `TASKS/COMPLETE/2026-10-12-chrome-side-panel-1/`; the card's status is `done` and its
  planning links were repointed at the archived locations. Nothing on the live
  board referenced this card or walkthrough, so no board links needed changing.
  The flat layout keeps the artifacts' relative links valid.
- The worktree `.worktrees/chrome-side-panel-1` and branch `chrome-side-panel-1`
  are intentionally retained for the parent's cross-task audit and cleanup.

## Residual risks

- The toolbar-click affordance itself is a Chrome UI behavior that the QA
  harness cannot synthesize; it is verified through the
  `setPanelBehavior({ openPanelOnActionClick: true })` contract plus real
  rendering of `panel.html`.
- QA runs on bundled Chromium rather than branded Chrome: the `sidePanel` API
  surface is identical, but a branded-Chrome spot check remains the manual
  fallback (steps in `observers/chrome/README.md`).
- The panel is bound to loopback (`http://127.0.0.1:<port>`), so a future
  non-loopback service origin would need a manifest/host-permission change; no
  such configuration exists today.
- Panel width, icon, and tab styling are bounded implementation choices; the
  narrow layout is tuned for ~360px and was not exercised below that.
- WebMCP interplay is limited to sharing the worker and the client build:
  panel QA observes the fixture hierarchy (including the WebMCP owner document)
  with the panel open, but it does not exercise native tool invocation.
