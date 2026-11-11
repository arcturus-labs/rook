import { parse as parseEnv } from 'dotenv';
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

// The same module runs from service/ in development and service/dist/ after build.
export const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), existsSync(new URL('./package.json', import.meta.url)) ? '..' : '../..');
export function resolveHome(value = '~/.rook'): string {
  if (value === '~') return homedir();
  if (value.startsWith('~/')) return resolve(homedir(), value.slice(2));
  if (!value || value.startsWith('~')) throw new Error('Invalid ROOK_HOME');
  return resolve(value);
}

// Artifact-store entries are filesystem locations: absolute, `~/`-relative, or a
// `file://` URL. Other schemes are rejected until remote stores are implemented.
function artifactStore(entry: string, home: string): string {
  if (entry.startsWith('file://')) {
    try { return fileURLToPath(entry); } catch { throw new Error('Invalid ARTIFACT_STORES'); }
  }
  if (entry.startsWith('~/') || entry === '~') return resolveHome(entry);
  // Relative paths and every other scheme (http, s3, …) wait for remote stores.
  if (!entry.startsWith('/')) throw new Error('Invalid ARTIFACT_STORES');
  return resolve(entry);
}
function artifactStores(raw: unknown, home: string, root: string): string[] {
  if (raw === undefined) return [join(root, 'demo-artifact-store'), join(home, 'artifact-store')];
  // Environment and `.env` carry a comma-separated list; YAML carries a real list.
  const entries = typeof raw === 'string' ? raw.split(',').map(entry => entry.trim()).filter(Boolean)
    : Array.isArray(raw) && raw.every(entry => typeof entry === 'string') ? raw.map(entry => entry.trim()).filter(Boolean)
    : undefined;
  if (!entries) throw new Error('Invalid ARTIFACT_STORES');
  return entries.map(entry => artifactStore(entry, home));
}

export function ensureSettings(home: string) {
  mkdirSync(join(home, 'config'), { recursive: true, mode: 0o700 });
  try {
    writeFileSync(join(home, 'config/settings.yml'), `# Loopback HTTP port.
# ROOK_PORT: 7665
# Diagnostic verbosity.
# LOG_LEVEL: info
# Mac observer focused-app refresh seconds (no Chrome alarm floor).
# OBSERVER_REACTIVATE_PERIOD_SECONDS: 60
# Default activity window: an environment is active while its latest activation is no older than this.
# ENVIRONMENT_ACTIVATION_TTL_SECONDS: 1800
# Artifact-store directories Rook reads (absolute, ~/ or file:// paths). A list here
# replaces the defaults below: this checkout's demo store and your own store.
# ARTIFACT_STORES:
#   - ${projectRoot}/demo-artifact-store
#   - ${home}/artifact-store
`, { flag: 'wx', mode: 0o600 });
  } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; }
}

function resolvedSettings(env: NodeJS.ProcessEnv, root: string) {
  const envPath = join(root, '.env');
  const fileEnv = existsSync(envPath) ? parseEnv(readFileSync(envPath)) : {};
  const home = resolveHome(env.ROOK_HOME ?? fileEnv.ROOK_HOME);
  ensureSettings(home);
  const settingsPath = join(home, 'config/settings.yml');
  let settings: Record<string, unknown> = {};
  if (existsSync(settingsPath)) {
    try {
      const parsed: unknown = parseYaml(readFileSync(settingsPath, 'utf8'));
      if (parsed !== null && (typeof parsed !== 'object' || Array.isArray(parsed))) throw new Error();
      settings = (parsed ?? {}) as Record<string, unknown>;
      if (Object.keys(settings).some(key => !['ROOK_PORT', 'LOG_LEVEL', 'ENVIRONMENT_ACTIVATION_TTL_SECONDS', 'OBSERVER_REACTIVATE_PERIOD_SECONDS', 'ARTIFACT_STORES'].includes(key))) throw new Error();
    } catch { throw new Error('Invalid settings.yml'); }
  }
  return { home, fileEnv, settings, root };
}

export function observerConfiguration(env: NodeJS.ProcessEnv = process.env, root = projectRoot) {
  const resolved = resolvedSettings(env, root);
  const { fileEnv, settings } = resolved;
  const raw = env.OBSERVER_REACTIVATE_PERIOD_SECONDS ?? fileEnv.OBSERVER_REACTIVATE_PERIOD_SECONDS ?? settings.OBSERVER_REACTIVATE_PERIOD_SECONDS ?? 60;
  const value = Number(raw);
  if (!['string', 'number'].includes(typeof raw) || !/^\d+$/.test(String(raw)) || !Number.isSafeInteger(value) || value < 1 || value > 2147483) throw new Error('Invalid OBSERVER_REACTIVATE_PERIOD_SECONDS');
  return { ...configuredValues(env, resolved), observerReactivatePeriodSeconds: value };
}

export function configuration(env: NodeJS.ProcessEnv = process.env, root = projectRoot) {
  return configuredValues(env, resolvedSettings(env, root));
}

function configuredValues(env: NodeJS.ProcessEnv, { home, fileEnv, settings, root }: ReturnType<typeof resolvedSettings>) {
  const rawPort = env.ROOK_PORT ?? fileEnv.ROOK_PORT ?? settings.ROOK_PORT ?? 7665;
  const port = Number(rawPort);
  if (!['string', 'number'].includes(typeof rawPort) || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid ROOK_PORT');
  const logLevel = env.LOG_LEVEL ?? fileEnv.LOG_LEVEL ?? settings.LOG_LEVEL ?? 'info';
  if (typeof logLevel !== 'string' || !['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'].includes(logLevel)) throw new Error('Invalid LOG_LEVEL');
  // Keep documented timing settings inside the Node timer range (2^31-1 ms, ~24.8 days)
  // so an absurd value fails fast at startup instead of behaving oddly at runtime.
  const maxSeconds = Math.floor(2147483647 / 1000);
  const seconds = (key: string, fallback: number) => {
    const raw = env[key] ?? fileEnv[key] ?? settings[key] ?? fallback;
    const value = Number(raw);
    if (!['string', 'number'].includes(typeof raw) || !Number.isSafeInteger(value) || value <= 0 || value > maxSeconds) throw new Error(`Invalid ${key}`);
    return value;
  };
  return { home, port, logLevel, environmentActivationTtlSeconds: seconds('ENVIRONMENT_ACTIVATION_TTL_SECONDS', 1800),
    artifactStores: artifactStores(env.ARTIFACT_STORES ?? fileEnv.ARTIFACT_STORES ?? settings.ARTIFACT_STORES, home, root) };
}
