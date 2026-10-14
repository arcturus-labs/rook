import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const docs = '# Fixture API\n\nVersion: v9.3.1-quokka\n\nGET /api/quokka-status returns the fictional quokka status. This endpoint is documentation only.\n\nWebMCP tools: query_fixture, set_status, fail_deliberately (and dynamic_echo when its toggle is enabled).\n';

const distDir = fileURLToPath(new URL('./dist', import.meta.url));
const fallbackHtml = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Fixture API documentation</title></head><body><div id="root"><h1>Fixture API documentation</h1><p>Build the fixture (<code>npm run build</code>) to serve the WebMCP React app.</p><a href="/llms.txt">Agent documentation</a></div></body></html>';
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

function serveFile(path, response) {
  if (!existsSync(path) || !statSync(path).isFile()) return false;
  response.writeHead(200, { 'content-type': contentTypes[extname(path)] ?? 'application/octet-stream' });
  createReadStream(path).pipe(response);
  return true;
}

export async function startFixture(port = 17666) {
  const server = createServer((request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    const pathname = url.pathname;
    if (pathname === '/llms.txt') {
      response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
      response.end(docs);
      return;
    }
    // Only the SPA entry and its built asset bundle are served. All paths are
    // normalized and confined to distDir so no traversal escapes the bundle.
    if (pathname === '/' || pathname.startsWith('/assets/')) {
      const relative = pathname === '/' ? 'index.html' : normalize(pathname).replace(/^([/\\])+/, '');
      const candidate = join(distDir, relative);
      if (candidate.startsWith(distDir) && serveFile(candidate, response)) return;
      if (pathname === '/' && !existsSync(join(distDir, 'index.html'))) {
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        response.end(fallbackHtml);
        return;
      }
    }
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('Not found\n');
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
