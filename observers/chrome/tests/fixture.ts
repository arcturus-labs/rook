import { createServer } from 'node:http';
import { agentSkillsPath } from '../src/agent-skills-index.js';
import { digestOf, indexDocument, skillDocument, skillEntry } from './skills.js';

// Published single-file skills for the browser fixture. Digests are taken over
// the exact bytes served, except `tampered`, whose index digest deliberately
// describes different bytes so discovery must reject it.
export const fixtureSkills = {
  root: skillDocument('root-skill', 'Fixture root skill body.'),
  project: skillDocument('project-skill', 'Fixture project skill body.'),
  tampered: skillDocument('tampered-skill', 'Body the index misdescribes.'),
};
const rootIndex = indexDocument([
  skillEntry('root-skill', 'root-skill.md', fixtureSkills.root),
  { ...skillEntry('tampered-skill', 'tampered-skill.md', fixtureSkills.tampered), digest: digestOf('different bytes entirely') },
  skillEntry('zipped-skill', 'zipped.zip', 'pretend archive bytes', 'archive'),
]);
const projectIndex = indexDocument([skillEntry('project-skill', '/project/no-file/skills/project-skill.md', fixtureSkills.project)]);

export async function fixture() {
  const requests: string[] = [];
  const server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://fixture').pathname;
    requests.push(path);
    const json = (body: string) => { res.setHeader('content-type', 'application/json'); res.end(body); };
    const markdown = (body: string) => { res.setHeader('content-type', 'text/markdown'); res.end(body); };
    if (path === '/llms.txt') {
      res.setHeader('content-type', 'text/plain'); res.end('# Root fixture capability\n'); return;
    }
    if (path === '/project/no-file/llms.txt') { res.setHeader('content-type', 'text/plain'); res.end('# Project fixture capability\n'); return; }
    if (path === '/' + agentSkillsPath) { json(rootIndex); return; }
    if (path === '/project/no-file/' + agentSkillsPath) { json(projectIndex); return; }
    if (path === '/.well-known/agent-skills/root-skill.md') { markdown(fixtureSkills.root); return; }
    if (path === '/.well-known/agent-skills/tampered-skill.md') { markdown(fixtureSkills.tampered); return; }
    if (path === '/.well-known/agent-skills/zipped.zip') { res.setHeader('content-type', 'application/zip'); res.end('pretend archive bytes'); return; }
    if (path === '/project/no-file/skills/project-skill.md') { markdown(fixtureSkills.project); return; }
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
  return { base: `http://127.0.0.1:${address.port}`, requests, close: () => new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve())) };
}
