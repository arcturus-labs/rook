import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const docs = '# Fixture API\n\nVersion: v9.3.1-quokka\n\nGET /api/quokka-status returns the fictional quokka status. This endpoint is documentation only.\n';

export async function startFixture(port = 17666) {
  const server = createServer((request, response) => {
    const path = new URL(request.url, 'http://127.0.0.1').pathname;
    if (path === '/') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end('<!doctype html><html lang="en"><meta charset="utf-8"><title>Fixture API documentation</title><h1>Fixture API documentation</h1><p>Ask your assistant which version this site documents.</p><a href="/llms.txt">Agent documentation</a></html>');
    } else if (path === '/llms.txt') {
      response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
      response.end(docs);
    } else {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      response.end('Not found\n');
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2] ?? 17666);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid fixture port');
  const site = await startFixture(port);
  console.info(site.base);
  let closing = false;
  const stop = async () => { if (!closing) { closing = true; await site.close(); } };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
