import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { fileURLToPath } from 'node:url';
import { configuration } from '../../service/config.ts';

const skillPath = fileURLToPath(new URL('../skills/rook/SKILL.md', import.meta.url));

export default function rook(pi: ExtensionAPI) {
  // Reuse service parsing and validation, including its repository-relative .env.
  // Resolve once per load; /reload picks up configuration changes. No network probe.
  const { port } = configuration();
  const baseUrl = `http://127.0.0.1:${port}`;

  pi.on('resources_discover', () => ({ skillPaths: [skillPath] }));
  pi.on('before_agent_start', event => {
    event.systemPromptOptions.sections.rook = `Rook environment service base URL: ${baseUrl}`;
  });
}
