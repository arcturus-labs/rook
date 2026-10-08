import { createServer } from 'node:http';
export async function fixture() {
  const server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://fixture').pathname;
    if (path === '/llms.txt') {
      res.setHeader('content-type', 'text/plain'); res.end('# Root fixture capability\n'); return;
    }
    if (path === '/project/no-file/llms.txt') { res.setHeader('content-type', 'text/plain'); res.end('# Project fixture capability\n'); return; }
    if (path === '/html/llms.txt') { res.setHeader('content-type', 'text/html'); res.end('<h1>Not a capability</h1>'); return; }
    if (path === '/redirect/llms.txt') { res.writeHead(302, { location: '/llms.txt' }); res.end(); return; }
    if (path === '/project/no-file/notes.txt') { res.setHeader('content-type', 'text/plain'); res.end('Visible plain-text fixture, not an HTML page.\n'); return; }
    if (path === '/project/no-file/file.pdf') { res.setHeader('content-type', 'application/pdf'); res.end('%PDF-1.4 fixture'); return; }
    if (path === '/project/no-file/missing') { res.setHeader('content-type', 'text/html'); res.writeHead(404); res.end('<h1>Not found</h1>'); return; }
    if (path === '/project/no-file/doc' || path === '/project/no-file/other' || path === '/html/doc' || path === '/redirect/doc') {
      res.setHeader('content-type', 'text/html'); res.end('<!doctype html><title>Nested fixture page</title><h1>Fixture</h1>'); return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Fixture address unavailable');
  return { base: `http://127.0.0.1:${address.port}`, close: () => new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve())) };
}
