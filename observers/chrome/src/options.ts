import { settingsFrom } from './core.js';
const form = document.querySelector<HTMLFormElement>('#settings')!;
const error = document.querySelector<HTMLElement>('#error')!;
const status = document.querySelector<HTMLElement>('#status')!;
const names = ['activationDwell', 'attentionThreshold', 'servicePort', 'capabilityCacheTtl'] as const;
async function render() {
  const stored = await chrome.storage.local.get(null);
  const settings = settingsFrom(stored);
  for (const name of names) (form.elements.namedItem(name) as HTMLInputElement).value = String(settings[name]);
  (form.elements.namedItem('credentials') as HTMLInputElement).checked = settings.credentials;
  (form.elements.namedItem('denylist') as HTMLTextAreaElement).value = settings.denylist.join('\n');
  status.textContent = stored.serviceUnreachable ? 'Rook service unreachable. Observations are dropped until the next browsing event.' : '';
}
form.addEventListener('submit', event => {
  event.preventDefault();
  const values: Record<string, number | boolean | string[]> = {};
  for (const name of names) {
    const input = form.elements.namedItem(name) as HTMLInputElement;
    const number = Number(input.value);
    const max = (name === 'activationDwell' || name === 'attentionThreshold') ? 30 : Number(input.max);
    if (!Number.isFinite(number) || number < Number(input.min) || number > max || (input.step === '1' && !Number.isInteger(number))) {
      error.textContent = (name === 'activationDwell' || name === 'attentionThreshold') ? 'Dwell/attention threshold must be between 0 and 30 seconds: Chrome may stop the background worker after 30 seconds.' : `Invalid ${name}.`;
      return;
    }
    values[name] = number;
  }
  values.credentials = (form.elements.namedItem('credentials') as HTMLInputElement).checked;
  values.denylist = (form.elements.namedItem('denylist') as HTMLTextAreaElement).value.split('\n').map(line => line.trim()).filter(Boolean);
  error.textContent = '';
  void chrome.storage.local.set(values).then(() => { status.textContent = 'Settings saved.'; });
});
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.serviceUnreachable) void render(); });
void render();
