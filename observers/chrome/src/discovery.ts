import { type Capability } from './core.js';
import { probeContext, type ProbeLog, type ProbeModule, type ProbeOptions } from './fetching.js';
import { llmsTxtProbe } from './llms-txt.js';
import { agentSkillsProbe } from './agent-skills.js';

export { probeTimeoutMs, textDocument } from './fetching.js';
// Each probe module owns one published artifact convention and returns ordinary
// capabilities; this module owns only hierarchy coordination. Live WebMCP is not
// a probe: it reads an owner document rather than a URL.
export const probes: ProbeModule[] = [llmsTxtProbe, agentSkillsProbe];
// Probe one hierarchy level independently: no cache, no sharing between levels.
// Modules run concurrently and are isolated from each other, so one failing or
// empty convention never discards another's capabilities. Results keep registry
// order, so a level's capabilities are deterministic.
export async function probeLevel(level: string, fetcher: typeof fetch = fetch, log: ProbeLog = () => {}, options: ProbeOptions = {}) {
  const context = probeContext(fetcher, log, options);
  const found = await Promise.all(probes.map(async probe => {
    try { return await probe.run(level, context); }
    catch { log(probe.event, 'error'); return [] as Capability[]; }
  }));
  return found.flat();
}
// Probe every level concurrently; one level never blocks another.
export async function probe(levels: string[], fetcher: typeof fetch = fetch, log: ProbeLog = () => {}, options: ProbeOptions = {}) {
  const found = new Map<string, Capability[]>();
  await Promise.all(levels.map(async level => {
    const capabilities = await probeLevel(level, fetcher, log, options);
    if (capabilities.length) found.set(level, capabilities);
  }));
  return found;
}
