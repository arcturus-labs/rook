import { config as loadEnv } from 'dotenv';
import { homedir } from 'node:os';
import { resolve } from 'node:path';

export function resolveHome(value = '~/.rook'): string {
  if (value === '~') return homedir();
  if (value.startsWith('~/')) return resolve(homedir(), value.slice(2));
  if (!value || value.startsWith('~')) throw new Error('Invalid ROOK_HOME');
  return resolve(value);
}

export function configuration() {
  loadEnv({ quiet: true });
  const port = Number(process.env.ROOK_PORT ?? 7340);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid ROOK_PORT');
  return { home: resolveHome(process.env.ROOK_HOME), port, logLevel: process.env.LOG_LEVEL ?? 'info' };
}
