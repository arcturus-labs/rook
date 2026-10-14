import { readFileSync } from 'node:fs';
import { configuration } from '../../service/config.ts';

// Native OMP 18.10.4 before_agent_start array and session.compacting context contracts.
export default function rook(omp) {
  let port;
  try { ({ port } = configuration()); }
  catch { throw new Error('Rook configuration invalid; check service settings'); }
  const guidance = `Rook environment service base URL: http://127.0.0.1:${port}\n\n${readFileSync(new URL('../rook-instructions.md', import.meta.url), 'utf8')}`;
  omp.on('before_agent_start', event => ({
    systemPrompt: [...event.systemPrompt.filter(section => section !== guidance), guidance],
  }));
  // Add context, never replace another extension's summary prompt or messages.
  omp.on('session.compacting', () => ({ context: [guidance] }));
}
