// Checks the existing service; never starts/seeds it or launches a browser.
const environmentId = 'web:googlechromelabs.github.io/webmcp-tools/demos/pizza-maker';
const expected = ['add_topping', 'manage_pizza', 'remove_topping', 'set_pizza_size', 'set_pizza_style', 'share_pizza', 'toggle_layer'];
let port = process.env.ROOK_PORT ?? '7665', live = false;
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--port') port = args[++i];
  else if (args[i] === '--live') live = true;
  else if (args[i] === '--help') {
    console.log('Usage: scripts/check-chrome-webmcp.sh [--port PORT] [--live]\nDefault port: ROOK_PORT or 7665. Checks live PizzaMaker tools.\n--live also calls set_pizza_size with {} (no change in the current demo).\nKeep PizzaMaker open with Rook extension site access; website local access is not required. JSON output; exit 0 passes, 1 fails, 2 invalid arguments.');
    process.exit(0);
  } else {
    console.error('Unknown argument. Use --help.'); process.exit(2);
  }
}
if (!/^\d+$/.test(port ?? '') || Number(port) < 1 || Number(port) > 65535) {
  console.error('Port must be a whole number from 1 to 65535.'); process.exit(2);
}
const origin = `http://127.0.0.1:${Number(port)}`;
const report = { ok: false, port: Number(port), stage: 'service', liveRequested: live };
function finish(ok, detail = {}) {
  console.log(JSON.stringify({ ...report, ...detail, ok }));
  process.exitCode = ok ? 0 : 1;
}
try {
  const response = await fetch(`${origin}/rook/environments/detail?environment_id=${encodeURIComponent(environmentId)}`, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) finish(false, { httpStatus: response.status, nextAction: 'Open PizzaMaker with Rook enabled and check the selected service port.' });
  else {
    report.stage = 'live_tools';
    const detail = await response.json();
    const tools = detail.capabilities?.filter(c => c.type === 'webmcp').flatMap(c => c.tools ?? []);
    const names = new Set(tools?.map(t => t.name));
    const missing = expected.filter(name => !names.has(name));
    if (missing.length) finish(false, { toolCount: names.size, missingTools: missing, nextAction: 'Rebuild/reload Rook, refresh PizzaMaker, and run the Chrome console diagnostic in SETUP.md.' });
    else if (!live) finish(true, { toolCount: names.size, liveVerified: false, nextAction: 'Use --live to verify page invocation; live definitions alone do not prove a live connection.' });
    else {
      report.stage = 'live_call';
      // Empty args are valid and cause no state change in this demo's callback.
      // Do not use share_pizza: it writes the clipboard and may open an alert.
      const call = await fetch(`${origin}/rook/webmcp/call-tool`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ environment_id: environmentId, tool_name: 'set_pizza_size', registration_id: tools.find(tool => tool.name === 'set_pizza_size')?.registration_id, args: {} }),
        signal: AbortSignal.timeout(20000),
      });
      const result = await call.json();
      const ok = call.ok && result.isError === false && result.content === 'Could not determine a valid size. Please specify a size or number of guests.';
      finish(ok, { toolCount: names.size, httpStatus: call.status, liveVerified: ok,
        ...(ok ? {} : { errorCode: typeof result.content?.code === 'string' ? result.content.code : 'unexpected_demo_result', nextAction: 'Keep the owner page awake; rebuild/reload Rook, refresh the page and inspect webmcp.connection/worker stream logs. Calls are not retried.' }) });
    }
  }
} catch (error) {
  finish(false, { errorCode: error?.name === 'TimeoutError' ? 'timeout' : 'request_failed', nextAction: 'Check the selected service port and Chrome setup. No calls were retried.' });
}
