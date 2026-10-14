import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('v2 skill and context/compaction contributions preserve native state', async () => {
 const {default: plugin} = await import('../index.js');
 const hooks = new Map(); const skills = new Map([['other', {id:'other'}]]); let disposed = 0;
 const registration = () => ({dispose: async () => {disposed++;}});
 const cleanup = await plugin.setup({skill:{transform:async fn => {fn({get:id=>skills.get(id),add:s=>skills.set(s.id,s)}); return registration();}},session:{hook:async (kind, fn)=>{hooks.set(kind,fn);return registration();}}});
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

test('resolved URL refreshes on setup and configuration failures stay generic', async () => {
 const {default: plugin}=await import('../index.js');
 const original=process.env.ROOK_PORT;
 try {
  for(const port of ['17974','17975']) {
   process.env.ROOK_PORT=port;
   let hook;
   const cleanup=await plugin.setup({skill:{transform:async()=>({dispose:async()=>{}})},session:{hook:async(kind,fn)=>{if(kind==='context')hook=fn;return {dispose:async()=>{}};}}});
   const event={system:[]};hook(event);
   assert.ok(event.system[0].text.startsWith(`Rook environment service base URL: http://127.0.0.1:${port}\n\n`));await cleanup();
  }
  process.env.ROOK_PORT='private-invalid-config-value';
  await assert.rejects(plugin.setup({}),{message:'Rook configuration invalid; check service settings'});
 } finally {if(original===undefined)delete process.env.ROOK_PORT;else process.env.ROOK_PORT=original;}
});
