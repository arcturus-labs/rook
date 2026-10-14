import { readFileSync, existsSync } from 'node:fs';
try {
  if (Number(process.versions.node.split('.')[0]) < 24) throw new Error();
  const { configuration } = await import('./config.mjs');
  const { root } = JSON.parse(readFileSync(new URL('../checkout.json', import.meta.url), 'utf8'));
  if (!existsSync(root)) throw new Error();
  const { port } = configuration(process.env, root);
  const guidance = readFileSync(new URL('../instructions.md', import.meta.url), 'utf8');
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: `Rook environment service base URL: http://127.0.0.1:${port}\n\n${guidance}` } }));
} catch {
  // Parser/filesystem messages can contain private configuration. Never echo them.
  console.error('Rook configuration unavailable; check Node >=24, checkout location and Rook settings, then restart the session.');
  process.exitCode = 1;
}
