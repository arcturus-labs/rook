import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('canonical configuration, additive native hooks, reentry, and no network', async t => {
 const home = mkdtempSync(join(tmpdir(), 'rook-omp-'));
 const previous = { ROOK_HOME: process.env.ROOK_HOME, ROOK_PORT: process.env.ROOK_PORT };
 process.env.ROOK_HOME = home; process.env.ROOK_PORT = '17961';
 t.after(() => { rmSync(home, { recursive: true, force: true }); for (const [k,v] of Object.entries(previous)) { if(v === undefined) delete process.env[k]; else process.env[k]=v; } });
 const fetch = globalThis.fetch;
 globalThis.fetch = () => { throw Error('startup network'); };
 t.after(() => { globalThis.fetch = fetch; });
 const { default: rook } = await import('../index.js');
 const handlers = new Map(); rook({ on: (name, handler) => handlers.set(name, handler) });
 assert.deepEqual([...handlers.keys()], ['before_agent_start', 'session.compacting']);
 const guidance = readFileSync(new URL('../../rook-instructions.md', import.meta.url), 'utf8');
 assert.equal(readFileSync(new URL('../skills/rook/SKILL.md', import.meta.url), 'utf8'), readFileSync(new URL('../../skills/rook/SKILL.md', import.meta.url), 'utf8'));
 let systemPrompt = ['base', 'unrelated skill context'];
 for (let i=0;i<3;i++) systemPrompt = handlers.get('before_agent_start')({ systemPrompt }).systemPrompt;
 assert.deepEqual(systemPrompt.slice(0,2), ['base', 'unrelated skill context']);
 assert.equal(systemPrompt.length, 3);
 assert.equal(systemPrompt[2], `Rook environment service base URL: http://127.0.0.1:17961\n\n${guidance}`);
 assert.deepEqual(handlers.get('session.compacting')({ messages: [] }), { context: [systemPrompt[2]] });
 writeFileSync(join(home, 'config/settings.yml'), 'ROOK_PORT: 17963\n');
 delete process.env.ROOK_PORT;
 const reloaded = new Map(); rook({ on: (name, handler) => reloaded.set(name, handler) });
 assert.match(reloaded.get('before_agent_start')({ systemPrompt: [] }).systemPrompt[0], /17963/);
 for (const value of ['invalid', '0', '65536', '1.5']) {
  process.env.ROOK_PORT = value;
  assert.throws(() => rook({ on() {} }), /Rook configuration invalid/);
 }
 process.env.ROOK_PORT = '17961';
 writeFileSync(join(home, 'config/settings.yml'), 'private-parser-marker: invalid\n');
 assert.throws(() => rook({ on() {} }), error => error.message === 'Rook configuration invalid; check service settings');
});
