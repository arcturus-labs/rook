import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { build } from '../../service/node_modules/esbuild/lib/main.js';
const checkout = resolve(import.meta.dirname, '../..');
const output = resolve(process.argv[2] ?? join(import.meta.dirname, 'dist'));
// Refuse overwriting arbitrary directories. Generated output is a local marketplace.
if (existsSync(output)) throw new Error('Output already exists; choose a new empty destination');
const plugin = join(output, 'plugin');
const json = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
for (const dir of ['.agents/plugins', 'plugin/.codex-plugin', 'plugin/hooks', 'plugin/scripts', 'plugin/skills/rook']) mkdirSync(join(output, dir), { recursive: true });
json(join(output, '.agents/plugins/marketplace.json'), { name: 'rook-local', plugins: [{ name: 'rook', source: { source: 'local', path: './plugin' }, policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' }, category: 'Productivity' }] });
json(join(plugin, '.codex-plugin/plugin.json'), { name: 'rook', version: '0.1.0', description: 'Discover user environments through the local Rook service', skills: './skills/', hooks: './hooks/hooks.json' });
json(join(plugin, 'hooks/hooks.json'), { hooks: { SessionStart: [{ matcher: 'startup|resume|clear|compact|fork', hooks: [{ type: 'command', command: 'node "$PLUGIN_ROOT/scripts/session-start.mjs"', timeout: 10, statusMessage: 'Loading Rook environment guidance', additionalContextLimit: 12000 }] }] } });
for (const [source, target] of [['plugins/skills/rook/SKILL.md', 'skills/rook/SKILL.md'], ['plugins/rook-instructions.md', 'instructions.md']]) writeFileSync(join(plugin, target), readFileSync(join(checkout, source)));
// Bundle the canonical parser and locked dependencies, never an independently maintained parser.
// Preserve checkout-relative .env semantics after Codex copies the package into its cache.
await build({ stdin: { contents: `export { configuration } from ${JSON.stringify(join(checkout, 'service/config.ts'))};`, resolveDir: checkout }, bundle: true, platform: 'node', format: 'esm', banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" }, target: 'node24', outfile: join(plugin, 'scripts/config.mjs') });
json(join(plugin, 'checkout.json'), { root: checkout });
writeFileSync(join(plugin, 'scripts/session-start.mjs'), readFileSync(join(import.meta.dirname, 'session-start.mjs')));
console.log(output);
