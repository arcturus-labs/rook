# Chrome WebMCP setup

Use the Google Chrome profile where Rook is installed. A successful check in a separate Chromium profile does not verify that Chrome profile.

## Setup

1. Build the observer with Node >=24: `npm ci --prefix observers/chrome`, then `npm run build --prefix observers/chrome` from the repository root.
2. In `chrome://extensions`, enable Developer mode, load the unpacked `observers/chrome/` directory, and keep Rook enabled. For an existing installation, click **Reload** after rebuilding. Compiled files on disk do not update the running worker until reload. Do not install another WebMCP extension.
3. In `chrome://flags/#enable-webmcp-testing`, enable **WebMCP for testing** and relaunch Chrome if it was changed. Verify the actual native API below; version alone does not prove support. This is Chrome's documented [local WebMCP setup](https://developer.chrome.com/docs/ai/webmcp#local-webmcp).
4. Start the intended Rook server separately. In Rook's extension options, set the matching service port. Production defaults to `7665`; demos and automated QA must use a separate home and port. Checking the existing production server does not require restarting or seeding it.
5. Open [PizzaMaker](https://googlechromelabs.github.io/webmcp-tools/demos/pizza-maker/) in a normal tab. Grant Rook extension access to that site through Chrome's extension site access controls, then refresh the page.
6. Do not grant the website **Access other apps and services on this device** for Rook. All Rook loopback requests run in the extension worker, including the incoming SSE connection. The site's local/loopback permission may remain denied; Rook's extension host permission is separate and still required. If Rook causes a site-local-access prompt, rebuild/reload the intended extension and refresh the website tab to replace an older page-held transport.
7. Keep the owner page open and awake for live calls. A duplicate tab may not be the elected owner. Frozen/discarded pages cannot guarantee availability; Chrome [unfreezes a frozen tab on activation](https://developer.chrome.com/docs/extensions/reference/api/tabs#property-Tab-frozen). Other frozen tabs should not prevent discovery or registration.

Rook first checks for native top-level tools without contacting the local server. Only tool-bearing pages start persistent extension-owned transport; no page-origin Rook connection or local access grant is needed. Ordinary pages, unsupported APIs, library polyfills and iframe-only tools should not cause a Rook local access prompt. Tools registered later are discovered on subsequent refresh; removing the final tool clears the snapshot and closes the connection.

## Checks from scripts

From any directory, invoke the repository script by path:

```sh
scripts/check-chrome-webmcp.sh
scripts/check-chrome-webmcp.sh --port 7665 --live
```

The default port is `ROOK_PORT`, otherwise `7665`. Use `--port` for a service configured through `.env` or YAML; this checker does not resolve those files or inspect Chrome profile files.

Output is one JSON object. Exit `0` means the requested checks passed, `1` means a failed check, and `2` means invalid arguments. The script never starts/seeds a server, launches a browser, changes browser settings or retries calls.

The basic check requires all seven expected PizzaMaker tools in the environment detail response. Saved definitions can survive a closed page, so it reports `liveVerified: false`.

`--live` additionally calls `set_pizza_size` with `{}`. In the current [demo implementation](https://github.com/GoogleChromeLabs/webmcp-tools/blob/main/demos/pizza-maker/script.js), those valid empty arguments return “Could not determine a valid size. Please specify a size or number of guests.” without changing the pizza. A successful check requires HTTP 200, `isError: false`, and that exact result. It proves the path from Rook through SSE, native execution in the owner page and result submission. Successful execution refreshes environment presence. The checker reports counts/status, without printing definitions, credentials or page results. If the public demo changes this callback or tool set, review and update the check before using it. `share_pizza` is unsuitable for this check because it writes the clipboard and may display an alert.

Example success:

```json
{"ok":true,"port":7665,"stage":"live_call","liveRequested":true,"toolCount":7,"httpStatus":200,"liveVerified":true}
```

## Checks inside Chrome

Open `chrome://extensions` and click Rook's **service worker** inspection link. Paste the complete contents of [check-setup.js](check-setup.js) into that worker's Console. It is an asynchronous inspection script that can also run in an extension debugging harness with access to the same Chrome APIs.

It reports the selected port, Rook host access, frozen tab count, elected PizzaMaker owner, registration/snapshot state, native API availability, top-level tool count, Rook controller presence, and local/loopback permission states when Chrome exposes them. It inspects only the elected PizzaMaker document, with a five-second timeout. A timed-out injection may finish later, but does not alter the page. No tool is invoked, permission requested or changed, token printed, or other tab's URL/title collected in the output.

There is no supported general shell API for the live Chrome profile's extension/permission state. The shell check verifies what the service can see; the console check diagnoses browser prerequisites. `not_exposed` means a permission query name is unsupported by that Chrome build, not that the permission was denied. Neither a successful console check nor a saved snapshot proves a live connection: use `--live` for that.

For a quick native check in PizzaMaker's own Console:

```js
const context = document.modelContext;
console.log({
  native: !!context && !('__isWebMCPPolyfill' in context),
  toolCount: context ? (await context.getTools()).filter(t => t.window === window).length : 0
});
```

A visible library polyfill does not prove native support in Rook's isolated world.

## Diagnosing failures

- Missing native context: check the WebMCP flag in this profile, relaunch if changed, and refresh the page.
- Missing host access: enable Rook site access for the demo and refresh.
- No controller on an empty-tool page: expected. Verify the native top-level tool count before investigating transport.
- Missing owner/controller: rebuild and reload the intended unpacked extension; inspect `webmcp.inject` in the worker Console.
- Injection starts but no registration completes: inspect `webmcp.message`. Older Rook builds awaited frozen renderers while holding the registration queue. Current builds keep injection/teardown independent and deduplicate pending injections.
- Missing live tools or `page_unavailable` on a live call: activate the elected owner and inspect the page Console's `webmcp.connection` events and worker stream diagnostics. Rebuild/reload the extension and refresh the website tab. Definitions expire with their connection; the website's local/loopback permission is not a prerequisite.
- To verify network ownership, inspect the extension worker's Network panel for `/rook/webmcp/events` and `/rook/webmcp/result`. The website's Network panel must show neither. Use a fresh page capture; old requests from before reload can remain in DevTools.
- After extension reload, reopen the service-worker inspector if its Console stops showing new output. This was necessary during production diagnosis.

Application diagnostics use operation/outcome, counts and booleans. Do not copy browser network URLs containing document tokens into logs or reports.

## Ephemeral tools and exact invocation

WebMCP definitions are live, not saved artifacts. Keep the elected page awake. Closing/navigating/disconnecting removes its tools and generated skill; reopening/resynchronizing creates new registration IDs. Read the current generated `webmcp/SKILL.md` and preserve `registration_id` in each request. A stale-handle 404 requires refreshing definitions, not retrying the old action. Native Tool.source is preferred (legacy window is accepted); page-provided polyfills use a main-world bridge. The observer never installs a polyfill.

Isolated reproducible product QA (from `observers/chrome`, after observer and client builds):

```sh
WEBMCP_QA_MODE=native node --import tsx tests/webmcp-product-qa.ts
WEBMCP_QA_MODE=polyfill node --import tsx tests/webmcp-product-qa.ts
WEBMCP_QA_MODE=combined node --import tsx tests/webmcp-product-qa.ts
```

These journeys use port 17765 and homes/profiles/evidence under the worktree's ignored `IGNORED/webmcp-qa/`; they stop their service/browser in `finally`. Polyfill modes currently read the sibling `injectable-webmcp-polyfill` worktree; combined mode stages only its built injector/fallback modules alongside this observer without changing either source tree. No production home/port is used.
