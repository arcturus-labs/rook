// Real headless browser observation, not seeded API data. Keep this browser open
// while running Codex separately. SIGTERM closes only this owned browser.
import { chromium } from '../../observers/chrome/node_modules/@playwright/test/index.mjs';
import { resolve, join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
const home = process.env.ROOK_HOME;
const port = Number(process.env.ROOK_PORT);
const fixture = process.env.ROOK_FIXTURE_URL;
if (!home || resolve(home).toLowerCase() === join(homedir(), '.rook').toLowerCase() || !Number.isInteger(port) || port < 1 || port > 65535 || port === 7665 || !fixture?.startsWith('http://127.0.0.1:')) throw new Error('Require isolated home, nonproduction port and loopback fixture');
mkdirSync(join(home, 'browser'), { recursive: true });
const extension = resolve(import.meta.dirname, '../../observers/chrome');
const browser = await chromium.launchPersistentContext(join(home, 'browser'), { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
let closing = false;
async function close() { if (closing) return; closing = true; await browser.close(); process.exit(0); }
process.on('SIGTERM', close); process.on('SIGINT', close);
try {
 const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent('serviceworker');
 await worker.evaluate(async port => chrome.storage.local.set({ servicePort: port }), port);
 const page = await browser.newPage(); await page.goto(fixture);
 for (let i = 0; i < 120; i++) {
  const active = await (await fetch(`http://127.0.0.1:${port}/rook/environments`)).json();
  const id = 'web:' + new URL(fixture).host;
  const observed = active.find(entry => entry.environment_id === id);
  if (observed?.capabilities.some(item => item.type === 'llms_txt')) {
   console.log(JSON.stringify({ browser: browser.browser()?.version(), observed: id, capabilityTypes: observed.capabilities.map(item => item.type), seeded: false }));
   await new Promise(() => {});
  }
  await new Promise(resolve => setTimeout(resolve, 100));
 }
 throw new Error('Browser observer did not discover fixture llms.txt');
} catch (error) { await browser.close(); throw error; }
