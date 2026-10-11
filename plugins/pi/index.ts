import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { configuration } from '../../service/config.ts';

const skillPath = fileURLToPath(new URL('../skills/rook/SKILL.md', import.meta.url));
// One shared persistent instruction source across current and future hosts.
// The lifecycle file is the authority; this module only loads it.
const lifecyclePath = fileURLToPath(new URL('../environment-lifecycle.md', import.meta.url));
export function lifecycleGuidance() { return readFileSync(lifecyclePath, 'utf8'); }

export default function rook(pi: ExtensionAPI) {
  // Reuse service parsing and validation, including its repository-relative .env.
  // Resolve once per load; /reload picks up configuration changes. No network probe.
  const { port } = configuration();
  const baseUrl = `http://127.0.0.1:${port}`;
  const guidance = lifecycleGuidance();

  pi.on('resources_discover', () => ({ skillPaths: [skillPath] }));
  // Structured system-prompt sections are compaction-persistent: Pi snapshots the
  // current sections into each compaction entry's system message and replays them
  // after compaction, so this guidance survives where conversation messages do not.
  // No heartbeat or read reactivation: presence expires server-side only.
  pi.on('before_agent_start', event => {
    event.systemPromptOptions.sections.rook = `Rook environment service base URL: ${baseUrl}\n\n${guidance}`;
  });
}
