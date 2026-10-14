import { settingsFrom } from './core.js';
// The panel embeds this page as options.html?embed=panel; the native side panel
// already shows the extension icon and product name, so hide the duplicated
// brand header. The MV3 extension CSP (script-src 'self') blocks inline
// scripts, so the flag is set from this module instead of an inline script.
if (new URLSearchParams(location.search).get('embed') === 'panel') document.body.dataset.embed = 'panel';
const form = document.querySelector<HTMLFormElement>('#settings')!;
const error = document.querySelector<HTMLElement>('#error')!;
const status = document.querySelector<HTMLElement>('#status')!;
async function render() {
  const stored = await chrome.storage.local.get(null);
  const settings = settingsFrom(stored);
  // Show the raw stored value when present (even if below the alarm minimum),
  // so the user sees what they saved; the effective value is clamped at use.
  // Fall back to the effective default only when nothing is stored yet.
  (form.elements.namedItem('observerReactivatePeriodSeconds') as HTMLInputElement).value = String(stored.observerReactivatePeriodSeconds ?? settings.reactivatePeriod);
  (form.elements.namedItem('servicePort') as HTMLInputElement).value = String(settings.servicePort);
  status.textContent = stored.serviceUnreachable ? 'Rook service unreachable. Observations are dropped until the next browsing event.' : '';
}
form.addEventListener('submit', event => {
  event.preventDefault();
  const periodInput = form.elements.namedItem('observerReactivatePeriodSeconds') as HTMLInputElement;
  const portInput = form.elements.namedItem('servicePort') as HTMLInputElement;
  const period = Number(periodInput.value);
  const port = Number(portInput.value);
  if (!Number.isInteger(period) || period <= 0) {
    error.textContent = 'Reactivation period must be a positive whole number of seconds (Chrome alarms fire at most every 30 seconds; smaller values use 30).';
    return;
  }
  if (!Number.isInteger(port) || port < Number(portInput.min) || port > Number(portInput.max)) {
    error.textContent = 'Invalid servicePort.';
    return;
  }
  error.textContent = '';
  void chrome.storage.local.set({ observerReactivatePeriodSeconds: period, servicePort: port }).then(() => { status.textContent = 'Settings saved.'; });
});
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.serviceUnreachable) void render(); });
void render();
