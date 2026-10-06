import { buildApp } from './app.js';
import { configuration } from './config.js';

const options = configuration();
const app = buildApp({ ...options, stdout: true });
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => {
  app.close().catch(err => { app.log.error({ err, operation: 'shutdown', outcome: 'failure' }, 'Shutdown failed'); process.exitCode = 1; });
});
try { await app.listen({ host: '127.0.0.1', port: options.port }); }
catch (err) {
  app.log.error({ err, operation: 'startup', outcome: 'failure' }, 'Startup failed');
  await app.close();
  process.exitCode = 1;
}
