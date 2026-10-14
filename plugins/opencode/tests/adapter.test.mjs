import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { configuration } from '../../../service/config.ts';

function isolateConfiguration(t, port) {
 const home = mkdtempSync(join(tmpdir(), 'rook-opencode-component-'));
 const previous = { ROOK_HOME: process.env.ROOK_HOME, ROOK_PORT: process.env.ROOK_PORT };
 t.after(() => {
  try {
   for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
   }
  } finally { rmSync(home, { recursive: true, force: true }); }
 });
 process.env.ROOK_HOME = home;
 process.env.ROOK_PORT = port;
 assert.equal(existsSync(join(home, 'config/settings.yml')), false);
 return home;
}

function assertOwnedConfiguration(home, port) {
 assert.equal(existsSync(join(home, 'config/settings.yml')), true);
 const resolved = configuration();
 assert.equal(resolved.home, home);
 assert.equal(resolved.port, Number(port));
}

test('v2 skill and context/compaction contributions preserve native state', async t => {
 const home = isolateConfiguration(t, '17974');
 const {default: plugin} = await import('../index.js');
 const hooks = new Map(); const skills = new Map([['other', {id:'other'}]]); let disposed = 0;
 const registration = () => ({dispose: async () => {disposed++;}});
 const cleanup = await plugin.setup({skill:{transform:async fn => {fn({get:id=>skills.get(id),add:s=>skills.set(s.id,s)}); return registration();}},session:{hook:async (kind, fn)=>{hooks.set(kind,fn);return registration();}}});
 assertOwnedConfiguration(home, '17974');
 assert.equal(skills.size,2);
 assert.equal(skills.get('rook').content,readFileSync(new URL('../../skills/rook/SKILL.md',import.meta.url),'utf8'));
 assert.deepEqual([...hooks.keys()],['context','compaction']);
 for(const hook of hooks.values()) {
  const event={system:[{type:'text',text:'Other instructions'}],messages:[],tools:{other:{}}};
  hook(event); hook(event);
  assert.equal(event.system.length,2); assert.equal(event.system[0].text,'Other instructions');
  assert.ok(event.system[1].text.endsWith(readFileSync(new URL('../../rook-instructions.md',import.meta.url),'utf8')));
  assert.deepEqual(event.tools,{other:{}});
 }
 await cleanup(); assert.equal(disposed,3);
});

test('resolved URL refreshes on setup and configuration failures stay generic', async t => {
 const home = isolateConfiguration(t, '17974');
 const {default: plugin}=await import('../index.js');

 for(const port of ['17974','17975']) {
  process.env.ROOK_PORT=port;
  let hook;
  const cleanup=await plugin.setup({skill:{transform:async()=>({dispose:async()=>{}})},session:{hook:async(kind,fn)=>{if(kind==='context')hook=fn;return {dispose:async()=>{}};}}});
  assertOwnedConfiguration(home, port);
  const event={system:[]};hook(event);
  assert.ok(event.system[0].text.startsWith(`Rook environment service base URL: http://127.0.0.1:${port}\n\n`));await cleanup();
 }
 process.env.ROOK_PORT='private-invalid-config-value';
 await assert.rejects(plugin.setup({}),{message:'Rook configuration invalid; check service settings'});
 process.env.ROOK_PORT='17974';
 writeFileSync(join(home, 'config/settings.yml'), 'private-invalid-setting: secret-marker\n');
 await assert.rejects(plugin.setup({}),{message:'Rook configuration invalid; check service settings'});
 process.env.ROOK_HOME='~invalid-owned-home';
 await assert.rejects(plugin.setup({}),{message:'Rook configuration invalid; check service settings'});
});
