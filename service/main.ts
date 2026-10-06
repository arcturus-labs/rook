import { buildApp } from './app.js';
import { configuration, projectRoot } from './config.js';

const options = configuration();
const token = process.argv.find(arg => arg.startsWith('--rook-managed='))?.slice('--rook-managed='.length);
const app = buildApp({ ...options, stdout: !token });
if (token) app.get('/rook/managed-instance', async (request, reply) => {
  if (request.headers['x-rook-instance'] !== token) return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Not found' } });
  return { pid: process.pid, root: projectRoot, home: options.home, port: options.port };
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => {
  app.close().catch(err => { app.log.error({ err, operation: 'shutdown', outcome: 'failure' }, 'Shutdown failed'); process.exitCode = 1; });
});
try { await app.listen({ host: '127.0.0.1', port: options.port }); }
catch (err) {
  app.log.error({ err, operation: 'startup', outcome: 'failure' }, 'Startup failed');
  await app.close();
  process.exitCode = 1;
}
