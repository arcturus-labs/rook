import pino from 'pino';
import { createStream } from 'rotating-file-stream';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

// Parser, YAML, SQL and filesystem errors may embed private input in messages.
export function safeError(error: unknown) {
  const err = error instanceof Error ? error : new Error('Unknown failure');
  const code = (err as NodeJS.ErrnoException).code;
  return {
    type: err.name,
    code: typeof code === 'string' && /^[A-Z_0-9]+$/.test(code) ? code : undefined,
    message: 'Operation failed; inspect operation and error code',
    stack: err.stack?.split('\n').filter(line => /^\s+at /.test(line)).join('\n'),
  };
}

export function createLogger(home: string, level: string, stdout: boolean, size = '10M', maxFiles = 5) {
  const directory = join(home, 'logs');
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const stream = createStream('service.log', { path: directory, size, interval: '1d', maxFiles, mode: 0o600 });
  // Stream errors must not become an unhandled event; stderr never includes paths or payloads.
  stream.on('error', () => { process.stderr.write('Rook log file write failed\n'); });
  const logger = pino({
    level,
    base: { component: 'environment-service' },
    serializers: {
      req: req => ({ method: req.method }),
      res: res => ({ statusCode: res.statusCode }),
      err: safeError,
    },
    redact: { paths: ['req.headers', 'req.body', 'req.url', 'body', 'metadata', 'capabilities', 'reminders'], censor: '[redacted]' },
  }, pino.multistream([{ stream }, ...(stdout ? [{ stream: process.stdout }] : [])]));
  return { logger, close: () => new Promise<void>(resolve => { stream.end(resolve); }) };
}
