import { probeUrl, type Capability } from './core.js';
import { probeTimeoutMs, textDocument, type ProbeContext, type ProbeModule } from './fetching.js';

export const llmsTxtPath = 'llms.txt';
// One published document per hierarchy level, fetched with credentials so a
// logged-in user discovers what they can actually see. Only a direct,
// non-redirected, non-HTML text response counts, so sign-in pages and soft 404s
// are not mistaken for a capability.
export const llmsTxtProbe: ProbeModule = {
  event: 'probe.llms_txt',
  async run(level: string, context: ProbeContext): Promise<Capability[]> {
    const url = probeUrl(level, llmsTxtPath);
    context.log(this.event, 'attempt');
    try {
      const response = await context.fetcher(url, { credentials: 'include', redirect: 'manual', signal: AbortSignal.timeout(probeTimeoutMs) });
      if (!textDocument(response)) { context.log(this.event, 'miss'); return []; }
      const capability: Capability = { type: 'llms_txt', text: await response.text() };
      context.log(this.event, 'hit');
      return [capability];
    } catch { context.log(this.event, 'error'); return []; }
  },
};
