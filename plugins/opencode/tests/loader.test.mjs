import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {OpenCode} from '@opencode/client';

test('installed v2 loader registers canonical skill without a Rook request', {timeout:30000}, async t=>{
 const root=mkdtempSync(join(tmpdir(),'rook opencode loader '));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const cwd=join(root,'unrelated cwd');mkdirSync(cwd);
 writeFileSync(join(cwd,'opencode.json'),JSON.stringify({plugins:[fileURLToPath(new URL('..',import.meta.url))]}));
 mkdirSync(join(cwd,'.opencode/skills/other'),{recursive:true});
 writeFileSync(join(cwd,'.opencode/skills/other/SKILL.md'),'---\nname: other\ndescription: Other test skill\n---\nOther body.\n');
 let requests=0;
 const trap=createServer((req,res)=>{requests++;res.end('{}');});
 await new Promise(r=>trap.listen(0,'127.0.0.1',r));t.after(()=>trap.close());
 const socket=createServer();await new Promise(r=>socket.listen(0,'127.0.0.1',r));const port=socket.address().port;await new Promise(r=>socket.close(r));
 const password='owned-loader-test';
 const child=spawn('opencode',['serve','--port',String(port),'--hostname','127.0.0.1'],{cwd,env:{...process.env,OPENCODE_PASSWORD:password,ROOK_HOME:join(root,'rook home'),ROOK_PORT:String(trap.address().port)},stdio:'ignore'});
 t.after(async()=>{if(child.exitCode===null){child.kill('SIGTERM');await new Promise(r=>child.once('exit',r));}});
 const client=OpenCode.make({baseUrl:`http://127.0.0.1:${port}`,headers:{Authorization:`Basic ${Buffer.from(`opencode:${password}`).toString('base64')}`}});
 let skills;
 for(let i=0;i<200;i++){
  try {await client.location.get({location:{directory:cwd}});skills=await client.skill.list({location:{directory:cwd}});if(skills.data.some(s=>s.id==='rook'))break;}catch{}
  await new Promise(r=>setTimeout(r,100));
 }
 assert.ok(skills?.data.some(s=>s.id==='rook'));
 assert.ok(skills.data.some(s=>s.id==='other'));
 const plugins=await client.plugin.list({location:{directory:cwd}});
 assert.equal(plugins.data.find(p=>p.id==='rook').state.status,'active');
 assert.equal(requests,0);
});
