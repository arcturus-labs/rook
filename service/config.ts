import { parse as parseEnv } from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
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

export function configuration(env: NodeJS.ProcessEnv = process.env, root = projectRoot) {
  const envPath = join(root, '.env');
  const fileEnv = existsSync(envPath) ? parseEnv(readFileSync(envPath)) : {};
  const home = resolveHome(env.ROOK_HOME ?? fileEnv.ROOK_HOME);
  const settingsPath = join(home, 'config/settings.yml');
  let settings: Record<string, unknown> = {};
  if (existsSync(settingsPath)) {
    try {
      const parsed: unknown = parseYaml(readFileSync(settingsPath, 'utf8'));
      if (parsed !== null && (typeof parsed !== 'object' || Array.isArray(parsed))) throw new Error();
      settings = (parsed ?? {}) as Record<string, unknown>;
      if (Object.keys(settings).some(key => !['ROOK_PORT', 'LOG_LEVEL'].includes(key))) throw new Error();
    } catch { throw new Error('Invalid settings.yml'); }
  }
  const rawPort = env.ROOK_PORT ?? fileEnv.ROOK_PORT ?? settings.ROOK_PORT ?? 7665;
  const port = Number(rawPort);
  if (!['string', 'number'].includes(typeof rawPort) || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid ROOK_PORT');
  const logLevel = env.LOG_LEVEL ?? fileEnv.LOG_LEVEL ?? settings.LOG_LEVEL ?? 'info';
  if (typeof logLevel !== 'string' || !['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'].includes(logLevel)) throw new Error('Invalid LOG_LEVEL');
  return { home, port, logLevel };
}
