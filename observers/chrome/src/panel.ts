import { settingsFrom, type Settings } from './core.js';

// Side-panel shell: tab navigation between the hosted Rook client and the
// reused observer settings page. No observation, probing, or activation logic
// lives here; the background worker owns that unchanged. Panel-specific work
// stays in this shell and the narrow layout rules, never in client or
// settings logic.

// The settings iframe stays local-only (chrome-extension://options.html), so
// it renders identically offline. Only the client iframe needs the service.
const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.tabs [role="tab"]'));
const frames = {
  environments: document.querySelector<HTMLIFrameElement>('#frame-environments')!,
  settings: document.querySelector<HTMLIFrameElement>('#frame-settings')!,
};
const offline = document.querySelector<HTMLElement>('#offline')!;
const offlineStatus = document.querySelector<HTMLElement>('#offline-status')!;
const retry = document.querySelector<HTMLButtonElement>('#offline-retry')!;
let active: keyof typeof frames = 'environments';
let reachable = false;

// Visibility derives from both the selected tab and service reachability, so
// the environments iframe is never shown as a broken frame while offline and
// the outage card stays scoped to the view that needs the service.
function applyVisibility() {
  frames.environments.hidden = active !== 'environments' || !reachable;
  frames.settings.hidden = active !== 'settings';
  offline.hidden = active !== 'environments' || reachable;
}

function select(next: keyof typeof frames) {
  active = next;
  for (const tab of tabs) {
    const selected = tab.id === `tab-${next}`;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  applyVisibility();
  if (next === 'settings') frames.settings.focus();
}
for (const tab of tabs) {
  tab.addEventListener('click', () => select(tab.id === 'tab-settings' ? 'settings' : 'environments'));
}
document.querySelector('.tabs')!.addEventListener('keydown', event => {
  const key = (event as KeyboardEvent).key;
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return;
  event.preventDefault();
  select(active === 'environments' ? 'settings' : 'environments');
  document.querySelector<HTMLButtonElement>(`#tab-${active}`)!.focus();
});

function clientUrl(config: Settings): string {
  // ?embed=panel hides the redundant Rook brand header; the native side
  // panel already shows the extension icon and product name.
  return `http://127.0.0.1:${config.servicePort}/rook/client/?embed=panel`;
}

async function currentSettings(): Promise<Settings> {
  return settingsFrom(await chrome.storage.local.get(null));
}

// Probe the service with a cheap read before pointing the client iframe at it,
// so outage and recovery states are explicit instead of a blank frame. The
// client itself keeps its own polling/recovery behavior once loaded.
async function refreshClient(port: number): Promise<boolean> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/rook/environments?active=true&inactive=false`,
      { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`http_${response.status}`);
    return true;
  } catch {
    return false;
  }
}

async function render() {
  const config = await currentSettings();
  reachable = await refreshClient(config.servicePort);
  const target = clientUrl(config);
  // Point the iframe at the client only while reachable, so an offline panel
  // never caches a failed frame load; recovery loads the client fresh.
  if (reachable && frames.environments.src !== target) frames.environments.src = target;
  applyVisibility();
  offlineStatus.textContent = reachable
    ? ''
    : `The Environments view needs the local Rook service at 127.0.0.1:${config.servicePort}. Observer settings keep working while offline; the panel retries automatically.`;
}

retry.addEventListener('click', () => { void render(); });
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && ('servicePort' in changes || 'serviceUnreachable' in changes)) void render();
});
// Service restarts surface through the worker's serviceUnreachable flag and the
// next browsing event; re-render on panel visibility too, without reloading.
document.addEventListener('visibilitychange', () => { if (!document.hidden) void render(); });
// Deep-link support: #settings opens the settings tab directly (honored once).
if (location.hash === '#settings') select('settings');
void render();
