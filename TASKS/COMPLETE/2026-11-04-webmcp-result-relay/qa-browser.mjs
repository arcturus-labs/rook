// Hands-on QA driver for the WebMCP result relay: launches real Chrome with the
// built unpacked observer, configures it through its own options page, and then
// accepts typed commands so the tester can drive invocations from a shell.
// Not part of any test suite. Usage:
//   node TASKS/WIP/2026-11-04-webmcp-result-relay/qa-browser.mjs <service-port> <page-url>
// Commands on stdin: perf | console | duplicate | close-owner | goto <url> | screenshot <path> | quit
import { chromium } from '../../../observers/chrome/node_modules/@playwright/test/index.mjs';
import { pageIdentity } from '../../../observers/chrome/dist/webmcp-owner.js';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline';

const port = Number(process.argv[2] ?? 17771);
const target = process.argv[3] ?? 'http://127.0.0.1:17772/';
const extension = fileURLToPath(new URL('../../../observers/chrome/', import.meta.url));
const profile = await mkdtemp(join(tmpdir(), 'rook-relay-qa-profile-'));
const browser = await chromium.launchPersistentContext(profile, {
  headless: false, channel: process.env.QA_CHROME_CHANNEL ?? 'chromium',
  args: ['--enable-features=WebMCP', `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
});
const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent('serviceworker');
const extensionId = new URL(worker.url()).host;
// Configure the port through the shipped options page, as a person would.
const options = await browser.newPage();
await options.goto(`chrome-extension://${extensionId}/options.html`);
await options.getByLabel(/port/i).fill(String(port));
await options.getByRole('button', { name: /save/i }).click();
await options.waitForTimeout(500);
const storedPort = await worker.evaluate(async () => (await chrome.storage.local.get('servicePort')).servicePort);
await options.close();
let page = await browser.newPage();
const consoleLines = [];
page.on('console', message => consoleLines.push(message.text()));
// Browser-level attribution: what the page target itself puts on the wire.
const pageRequests = [];
const watchNetwork = async target => {
  const session = await browser.newCDPSession(target);
  await session.send('Network.enable');
  session.on('Network.requestWillBeSent', event => { if (event.request.url.includes('/rook/webmcp/')) pageRequests.push(`${event.request.method} ${event.request.url.split('?')[0]} from ${event.documentURL}`); });
};
await watchNetwork(page);
// Observation hook only: records which loopback submissions the worker performs.
await worker.evaluate(() => {
  globalThis.__qaWorkerRequests = [];
  const original = globalThis.fetch;
  globalThis.fetch = (resource, init) => { globalThis.__qaWorkerRequests.push(`${init?.method ?? 'GET'} ${String(resource).split('?')[0]}`); return original(resource, init); };
});
await page.goto(target);
console.log(JSON.stringify({ ready: true, extensionId, storedPort, url: page.url(), profile }));

const resourceEntries = async () => {
  const fromPage = await page.evaluate(origin => performance.getEntriesByType('resource').map(entry => entry.name).filter(name => name.startsWith(origin)), `http://127.0.0.1:${port}`);
  // Same observation from the extension's isolated world, where the transport runs.
  const fromIsolated = await worker.evaluate(async ({ origin }) => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const results = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [0] },
      func: prefix => performance.getEntriesByType('resource').map(entry => entry.name).filter(name => name.startsWith(prefix)), args: [origin] });
    return results[0]?.result ?? null;
  }, { origin: `http://127.0.0.1:${port}` });
  return { fromPage, fromIsolated };
};

const rl = readline.createInterface({ input: process.stdin });
for await (const line of rl) {
  const [command, ...rest] = line.trim().split(' ');
  try {
    if (command === 'perf') console.log(JSON.stringify(await resourceEntries()));
    else if (command === 'net') console.log(JSON.stringify({ pageRequests, workerRequests: await worker.evaluate(() => globalThis.__qaWorkerRequests) }));
    else if (command === 'console') console.log(JSON.stringify(consoleLines));
    else if (command === 'duplicate') { const extra = await browser.newPage(); await watchNetwork(extra); await extra.goto(rest[0] ?? target); console.log(JSON.stringify({ duplicate: extra.url() })); }
    else if (command === 'close-owner') { await page.close(); page = browser.pages().at(-1); console.log(JSON.stringify({ closed: true, remaining: browser.pages().map(open => open.url()) })); }
    else if (command === 'goto') { page = await browser.newPage(); page.on('console', message => consoleLines.push(message.text())); await watchNetwork(page); await page.goto(rest[0]); console.log(JSON.stringify({ url: page.url(), title: await page.title() })); }
    else if (command === 'title') console.log(JSON.stringify({ title: await page.title(), url: page.url() }));
    // Stands in for the person answering Chrome's local network access prompt.
    else if (command === 'grant') { await browser.grantPermissions(['local-network-access'], { origin: rest[0] }); console.log(JSON.stringify({ granted: rest[0] })); }
    else if (command === 'reload') { await page.reload(); console.log(JSON.stringify({ reloaded: page.url() })); }
    else if (command === 'text') console.log(JSON.stringify({ text: (await page.locator('body').innerText()).slice(0, 600) }));
    else if (command === 'screenshot') { await page.screenshot({ path: rest[0] }); console.log(JSON.stringify({ screenshot: rest[0] })); }
    // Registers a real native WebMCP tool via document.modelContext, exactly as a site would.
    else if (command === 'install') { const label = rest[0] ?? 'owner'; const fails = rest[1] === 'fail'; await page.evaluate(`(async () => {
      const model = document.modelContext; if (!model) throw new Error('native WebMCP unavailable');
      if (window.registration) window.registration.abort();
      window.registration = new AbortController();
      await model.registerTool({ name: 'set_label', description: 'Set visible label', inputSchema: { type: 'object', properties: { value: { type: 'string' } }, required: ['value'] },
        execute: ({ value }) => { if (${fails}) throw new Error('boom'); document.title = value; return { owner: ${JSON.stringify(label)}, value }; } }, { signal: window.registration.signal });
    })()`); console.log(JSON.stringify({ installed: label, fails })); }
    // Calls the registered tool through the real agent HTTP API, never through the page.
    else if (command === 'call') { const value = rest.join(' ') || 'changed'; const response = await fetch(`http://127.0.0.1:${port}/rook/webmcp/call-tool`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ environment_id: pageIdentity(page.url()), tool_name: 'set_label', args: { value } }) });
      console.log(JSON.stringify({ status: response.status, body: await response.json() })); }
    else if (command === 'tools') { const response = await fetch(`http://127.0.0.1:${port}/rook/environments/detail?environment_id=${encodeURIComponent(pageIdentity(page.url()))}`);
      console.log(JSON.stringify(response.ok ? (await response.json()).capabilities.find(c => c.type === 'webmcp') : { status: response.status })); }
    else if (command === 'sleep') await new Promise(resolve => setTimeout(resolve, Number(rest[0] ?? 500)));
    else if (command === 'quit') break;
    else console.log(JSON.stringify({ unknown: command }));
  } catch (error) { console.log(JSON.stringify({ error: String(error).split('\n')[0] })); }
}
await browser.close();
