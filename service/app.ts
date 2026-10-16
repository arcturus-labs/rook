import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyBaseLogger } from 'fastify';
import { existsSync, mkdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { createLogger } from './logging.js';
import { openDatabase } from './datastore/sqlite.js';
import { ArtifactRepository } from './repositories/artifacts.js';
import { SavedArtifacts } from './services/artifact/index.js';
import { MaterializedFiles, assertSafePath } from './services/environment/files.js';
import { Environments } from './services/environment/index.js';
import { InputError } from './services/environment/validation.js';
import { WebMcpGateway } from './services/webmcp/gateway.js';
import { environmentRoutes } from './api/environments/index.js';
import { webMcpRoutes } from './api/webmcp/index.js';
import { ensureSettings, projectRoot, resolveHome } from './config.js';

export interface AppOptions { home: string; port?: number; environmentActivationTtlSeconds?: number; environmentGcRunPeriodSeconds?: number; clientRoot?: string; logLevel?: string; stdout?: boolean; logSize?: string; logMaxFiles?: number }
export function buildApp(options: AppOptions) {
  const requestedHome = resolveHome(options.home);
  mkdirSync(requestedHome, { recursive: true, mode: 0o700 });
  const home = realpathSync(requestedHome);
  for (const name of ['capabilities', 'reminders', 'logs', 'rook.sqlite', 'rook.sqlite-wal', 'rook.sqlite-shm']) assertSafePath(home, join(home, name));
  ensureSettings(home);
  const files = new MaterializedFiles(home, `http://127.0.0.1:${options.port ?? 7665}`);
  const logging = createLogger(home, options.logLevel ?? 'info', options.stdout ?? false, options.logSize, options.logMaxFiles);
  const app = Fastify({ loggerInstance: logging.logger as FastifyBaseLogger, requestIdHeader: false, bodyLimit: 1024 * 1024 });
  const db = openDatabase(home);
  const environments = new Environments(new SavedArtifacts(new ArtifactRepository(db)), files);
  const webmcp = new WebMcpGateway(environments, logging.logger);
  app.addHook('onRequest', async (request, reply) => { reply.header('x-request-id', request.id); });
  environmentRoutes(app, environments);
  webMcpRoutes(app, webmcp, environments);
  const clientRoot = options.clientRoot ?? join(projectRoot, 'client/dist');
  if (existsSync(join(clientRoot, 'index.html'))) {
    app.register(fastifyStatic, { root: clientRoot, prefix: '/rook/client/', wildcard: false });
    app.get('/rook/client', async (_request, reply) => reply.redirect('/rook/client/'));
    app.get<{ Params: { '*': string } }>('/rook/client/*', async (request, reply) => {
      // Only browser routes receive the SPA fallback, never missing assets or APIs.
      // Match the encoded URL: single segments, environment IDs, and kind-namespaced
      // artifact routes. Environment IDs themselves may contain encoded slashes.
      const path = request.raw.url?.split('?')[0];
      if (path === '/rook/client/' || /^\/rook\/client\/environments(?:\/[^/]+(?:\/(?:skills\/[^/]+|webmcp|llms\.txt|agents\.md|applescript|reminders\/[^/]+|metadata))?)?\/?$/.test(path ?? '')) return reply.sendFile('index.html');
      // wildcard:false above only pre-globs routes for files present when the process
      // started, so a rebuilt client/dist (new content-hashed asset names) would 404
      // without a restart. sendFile reads the current file from disk on every request
      // and 404s through the normal not-found handler when there is no match.
      return reply.sendFile(request.params['*']);
    });
  }
  app.setNotFoundHandler((request, reply) => {
    request.log.warn({ operation: 'request', outcome: 'failure' }, 'Unknown route');
    reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Not found' } });
  });
  app.setErrorHandler((err, request, reply) => {
    const status = (err instanceof Error && 'statusCode' in err && typeof err.statusCode === 'number') ? err.statusCode : undefined;
    const invalid = err instanceof InputError || (status !== undefined && status >= 400 && status < 500);
    request.log[invalid ? 'warn' : 'error']({ err, operation: 'request', outcome: 'failure' }, 'Request failed');
    const code = invalid ? 'INVALID_INPUT' : 'INTERNAL_ERROR';
    reply.code(invalid ? (status ?? 400) : 500).send({ error: { code, message: invalid ? 'Invalid request' : 'Operation failed' } });
  });
  let gcTimer: ReturnType<typeof setInterval> | undefined;
  app.addHook('onReady', async () => {
    gcTimer = setInterval(() => {
      try { environments.collectGarbage(options.environmentActivationTtlSeconds ?? 600, app.log); }
      catch (err) { app.log.error({ err, operation: 'environment.gc', outcome: 'failure' }, 'Garbage collection failed'); }
    }, (options.environmentGcRunPeriodSeconds ?? 60) * 1000);
    gcTimer.unref();
  });
  app.addHook('onReady', async () => { app.log.info({ operation: 'startup', outcome: 'success' }, 'Service ready'); });
  app.addHook('preClose', async () => { webmcp.shutdown(); });
  app.addHook('onClose', async () => {
    clearInterval(gcTimer);
    webmcp.shutdown();
    db.close();
    app.log.info({ operation: 'shutdown', outcome: 'success' }, 'Service stopped');
    await logging.close();
  });
  return app;
}
