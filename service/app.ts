import Fastify, { type FastifyBaseLogger } from 'fastify';
import { mkdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { createLogger } from './logging.js';
import { openDatabase } from './datastore/sqlite.js';
import { ArtifactRepository } from './repositories/artifacts.js';
import { SavedArtifacts } from './services/repository/index.js';
import { MaterializedFiles, assertSafePath } from './services/environment/files.js';
import { Environments } from './services/environment/index.js';
import { InputError } from './services/environment/validation.js';
import { environmentRoutes } from './api/environments/index.js';
import { resolveHome } from './config.js';

export interface AppOptions { home: string; logLevel?: string; stdout?: boolean; logSize?: string; logMaxFiles?: number }
export function buildApp(options: AppOptions) {
  const requestedHome = resolveHome(options.home);
  mkdirSync(requestedHome, { recursive: true, mode: 0o700 });
  const home = realpathSync(requestedHome);
  for (const name of ['capabilities', 'reminders', 'logs', 'rook.sqlite', 'rook.sqlite-wal', 'rook.sqlite-shm']) assertSafePath(home, join(home, name));
  for (const directory of ['capabilities', 'reminders']) mkdirSync(join(home, directory), { recursive: true, mode: 0o700 });
  const logging = createLogger(home, options.logLevel ?? 'info', options.stdout ?? false, options.logSize, options.logMaxFiles);
  const app = Fastify({ loggerInstance: logging.logger as FastifyBaseLogger, requestIdHeader: false, bodyLimit: 1024 * 1024 });
  const db = openDatabase(home);
  const environments = new Environments(new SavedArtifacts(new ArtifactRepository(db)), new MaterializedFiles(home));
  environmentRoutes(app, environments);
  app.setNotFoundHandler((request, reply) => {
    request.log.warn({ operation: 'request', outcome: 'failure' }, 'Unknown route');
    reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Environment not found' } });
  });
  app.setErrorHandler((err, request, reply) => {
    const status = (err instanceof Error && 'statusCode' in err && typeof err.statusCode === 'number') ? err.statusCode : undefined;
    const invalid = err instanceof InputError || (status !== undefined && status >= 400 && status < 500);
    request.log[invalid ? 'warn' : 'error']({ err, operation: 'request', outcome: 'failure' }, 'Request failed');
    const code = invalid ? 'INVALID_INPUT' : 'INTERNAL_ERROR';
    reply.code(invalid ? (status ?? 400) : 500).send({ error: { code, message: invalid ? 'Invalid request' : 'Operation failed' } });
  });
  app.addHook('onReady', async () => { app.log.info({ operation: 'startup', outcome: 'success' }, 'Service ready'); });
  app.addHook('onClose', async () => {
    db.close();
    app.log.info({ operation: 'shutdown', outcome: 'success' }, 'Service stopped');
    await logging.close();
  });
  return app;
}
