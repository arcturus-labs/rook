# Outcome: Chrome WebMCP discovery

Completed 2026-10-14 by Codex directly, without subagents.

## Cause and production evidence

The failing boundary was owner reconciliation and runtime message scheduling. In the user's branded Chrome profile, injection results stopped after tab 987324201. The next tab, 987324202, reported `status=complete`, `discarded=false`, `frozen=true`. A direct scripting probe of that frozen tab remained pending. PizzaMaker was already elected, but its Rook controller was absent. A direct probe of PizzaMaker returned native context and top-frame booleans as true.

`WebMcpOwners.reconcile()` awaited script injection sequentially while holding the same queue used by registration/snapshot messages. A frozen renderer therefore prevented later documents from being injected and earlier registration messages from completing. Chrome's documented frozen-tab behavior corroborates this observation: [frozen tabs cannot execute tasks](https://developer.chrome.com/docs/extensions/reference/api/tabs#property-Tab-frozen).

After moving injections and teardown outside the queue, production Chrome logged PizzaMaker `started`, `registered` and `snapshot_saved` with HTTP 204 and `toolCount=7`. The production environment detail response changed from an empty capabilities array to a WebMCP bundle containing `add_topping`, `manage_pizza`, `remove_topping`, `set_pizza_size`, `set_pizza_style`, `share_pizza` and `toggle_layer`. Materialized capability storage was under the production Rook home.

## Additional setup boundary

Saved definitions initially existed while a live call returned HTTP 503 `page_unavailable`. Chrome displayed the site's “Access other apps and services on this device” prompt. The user explicitly instructed Codex to click Allow. The page immediately logged `connected`. The console diagnostic then reported native support, seven top-level tools, host access, current ownership/registration/controller, two frozen tabs elsewhere, and local-network/loopback permission states `granted`.

The production server at `127.0.0.1:7665` successfully invoked `set_pizza_size` with `{}`: HTTP 200, `isError=false`, content “Could not determine a valid size. Please specify a size or number of guests.” The demo source verifies that this valid empty request makes no pizza change. A first attempted `share_pizza` call returned page_unavailable before dispatch; subsequent QA uses the no-change size request because sharing writes the clipboard and can show an alert.

After the final rebuild/reload and PizzaMaker refresh, the reusable live checker again returned:

```json
{"ok":true,"port":7665,"stage":"live_call","liveRequested":true,"toolCount":7,"httpStatus":200,"liveVerified":true}
```

Production Rook was not restarted or seeded. No third-party extension was installed.

## Changes and checks

- Injection and teardown no longer await renderers inside the serialized ownership/message queue. Pending startup injection is deduplicated per tab/document/port; current sender/owner/document validation remains authoritative for late callbacks.
- Existing task diagnostics report injection markers, sender rejection, registration and snapshot outcomes. Error payloads are omitted because Chrome/parser/network errors can contain private values.
- Added a regression with a never-resolving frozen injection and teardown, proving other injection, registration, snapshots, reconciliation and ownership transfer still progress; stale senders remain rejected.
- Added `observers/chrome/SETUP.md`, `check-setup.js`, and `scripts/check-chrome-webmcp.sh` with a small Node implementation. Updated the observer README, script index and architecture documentation.
- Observer suite: 33 tests passed; typecheck/build passed. The existing browser tests are supplemental automated coverage, not evidence about branded Chrome. After the final log-only adjustment, the six owner/worker tests and typecheck/build passed again.
- Checker paths passed against disposable loopback HTTP fixtures: success, missing environment/tools, invalid JSON, closed page, changed demo result, invalid/unknown arguments and stopped server. JavaScript and shell syntax checks passed.
- Actual production Chrome console diagnostic passed; actual production Rook detail and live call passed.

## Operational limits

Saved tools do not establish live availability. Use the checker with `--live` and keep the elected owner awake. A site's local access grant is separate from extension host access. Shell checks do not inspect the Chrome profile's permissions or flags; the bounded console diagnostic checks browser prerequisites without printing tokens or unrelated tab URLs. Permission query names can be unsupported. Public demo tool names and callback behavior can change, so update the expected contract when the demo changes.

Implementation used a task worktree from committed HEAD with the pre-existing task diagnostic changes carried forward. Unrelated main-checkout BACKLOG edits were preserved. The user authorized direct execution, so no worker was dispatched.
