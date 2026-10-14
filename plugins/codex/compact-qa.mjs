// Explicit installed-host QA for an owned thread only; no shared daemon.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
const threadId = process.argv[2];
const pluginId = process.env.ROOK_QA_PLUGIN_ID ?? 'rook@rook-local';
if (!threadId || !process.env.ROOK_HOME || !process.env.ROOK_PORT || process.env.ROOK_PORT === '7665') throw new Error('Require owned thread and isolated Rook configuration');
const child = spawn('codex', ['--dangerously-bypass-hook-trust', 'app-server', '--stdio', '-c', `plugins={_default={enabled=false},${JSON.stringify(pluginId)}={enabled=true}}`], { stdio: ['pipe', 'pipe', 'pipe'] });
const pending = new Map(); let id = 0;
let done;
const compacted = new Promise(resolve => { done = resolve; });
const lines = createInterface({ input: child.stdout });
lines.on('line', line => {
 const msg = JSON.parse(line);
 if (msg.id !== undefined && pending.has(msg.id)) { const { resolve, reject } = pending.get(msg.id); pending.delete(msg.id); msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result); }
 if (msg.method === 'thread/compacted' || msg.method === 'thread/contextCompacted' || (msg.method === 'item/completed' && msg.params?.item?.type === 'contextCompaction')) { console.log(JSON.stringify({ event: msg.method, itemType: msg.params?.item?.type })); done(); }
});
child.stderr.resume();
function request(method, params) { return new Promise((resolve, reject) => { const current = ++id; pending.set(current, { resolve, reject }); child.stdin.write(JSON.stringify({ id: current, method, params }) + '\n'); }); }
const timeout = setTimeout(() => { child.kill('SIGTERM'); console.error('Compaction QA timeout'); process.exitCode = 1; }, 120000);
try {
 await request('initialize', { clientInfo: { name: 'rook-qa', version: '0.1.0' }, capabilities: { experimentalApi: true } });
 child.stdin.write(JSON.stringify({ method: 'initialized' }) + '\n');
 await request('thread/resume', { threadId, excludeTurns: true });
 console.log('Owned thread resumed');
 await request('thread/compact/start', { threadId });
 await compacted;
 console.log('Installed host compaction completed');
} finally { clearTimeout(timeout); child.stdin.end(); child.kill('SIGTERM'); }
