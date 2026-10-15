import { probeUrl, type Capability } from './core.js';
import { agentSkillsPath, parseIndex, validSkillName, type SkillEntry } from './agent-skills-index.js';
import { boundedBytes, jsonDocument, probeTimeoutMs, textDocument, type ProbeContext, type ProbeModule } from './fetching.js';

// Bounds for one hierarchy level. The per-level total leaves room for metadata
// and llms.txt inside the environment API's 1 MiB body, and the level budget
// keeps a stalled publisher from delaying that level's report indefinitely.
export const maxIndexBytes = 262_144;
export const maxSkillBytes = 65_536;
export const maxSkillTotalBytes = 262_144;
export const maxConcurrentDownloads = 4;
const digestPrefix = 'sha256:';

// Published single-file skills for one level. The index is a deliberate Rook
// extension of the RFC's root endpoint to every hierarchy level, exactly as
// llms.txt is probed. Integrity is verified, never trusted: a matching digest
// proves the bytes are the ones the index named, not that the instructions are
// approved. Nothing discovered here is executed.
export const agentSkillsProbe: ProbeModule = {
  event: 'probe.agent_skills',
  async run(level: string, context: ProbeContext): Promise<Capability[]> {
    const indexUrl = probeUrl(level, agentSkillsPath);
    const deadline = Date.now() + context.budgetMs;
    context.log(this.event, 'attempt');
    const parsed = await fetchIndex(indexUrl, context, deadline);
    if (!parsed) { context.log(this.event, 'miss'); return []; }
    if (parsed.rejected) context.log(this.event, 'entry_rejected');
    if (parsed.archives) context.log(this.event, 'archive_skipped');
    const downloads = await download(parsed.entries, new URL(indexUrl).origin, context, deadline);
    const capabilities: Capability[] = [];
    let total = 0;
    for (const skill of downloads) {
      if (!skill) continue;
      // Index order decides what fits, so a level's result is deterministic.
      if (total + skill.size > maxSkillTotalBytes) { context.log(this.event, 'budget_exhausted'); break; }
      total += skill.size;
      capabilities.push({ type: 'skill', files: { 'SKILL.md': skill.text } });
    }
    context.log(this.event, capabilities.length ? 'hit' : 'miss');
    return capabilities;
  },
};
async function fetchIndex(indexUrl: string, context: ProbeContext, deadline: number) {
  try {
    const response = await context.fetcher(indexUrl, { credentials: 'include', redirect: 'manual', signal: AbortSignal.timeout(remaining(deadline)) });
    if (!jsonDocument(response)) return null;
    const bytes = await boundedBytes(response, maxIndexBytes);
    if (!bytes) { context.log(agentSkillsProbe.event, 'oversized'); return null; }
    return parseIndex(decode(bytes) ?? '', indexUrl);
  } catch { context.log(agentSkillsProbe.event, 'error'); return null; }
}
interface Downloaded { text: string; size: number }
// A bounded worker pool: results stay in index order regardless of completion
// order, and no level ever opens more than a few connections at once.
async function download(entries: SkillEntry[], indexOrigin: string, context: ProbeContext, deadline: number) {
  const results: (Downloaded | null)[] = entries.map(() => null);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(maxConcurrentDownloads, entries.length) }, async () => {
    for (;;) {
      const index = next++;
      if (index >= entries.length) return;
      results[index] = await fetchSkill(entries[index]!, indexOrigin, context, deadline);
    }
  }));
  return results;
}
async function fetchSkill(entry: SkillEntry, indexOrigin: string, context: ProbeContext, deadline: number): Promise<Downloaded | null> {
  const origin = new URL(entry.url).origin;
  // Rook's own service is never a discovery target, however a publisher links it.
  if (origin === `http://127.0.0.1:${context.servicePort}`) { context.log(agentSkillsProbe.event, 'artifact_blocked'); return null; }
  // A granted observed origin is not blanket reach: another origin needs its own
  // Chrome grant, and the user's cookies for it are never sent.
  const sameOrigin = origin === indexOrigin;
  if (!sameOrigin && !await context.permitted(origin).catch(() => false)) { context.log(agentSkillsProbe.event, 'artifact_blocked'); return null; }
  const timeout = remaining(deadline);
  if (timeout <= 0) { context.log(agentSkillsProbe.event, 'deadline'); return null; }
  try {
    const response = await context.fetcher(entry.url, { credentials: sameOrigin ? 'include' : 'omit', redirect: 'manual', signal: AbortSignal.timeout(timeout) });
    if (!textDocument(response)) { context.log(agentSkillsProbe.event, 'artifact_rejected'); return null; }
    const bytes = await boundedBytes(response, maxSkillBytes);
    if (!bytes) { context.log(agentSkillsProbe.event, 'oversized'); return null; }
    // Verify the raw bytes before any decoding or BOM removal, so the digest
    // covers what the server actually sent.
    if (await sha256Hex(bytes) !== entry.digest.slice(digestPrefix.length)) { context.log(agentSkillsProbe.event, 'digest_mismatch'); return null; }
    const text = decode(bytes);
    // The frontmatter name must agree with the index name, so a published entry
    // cannot quietly claim another skill's identity in the environment.
    if (text === null || skillFrontmatterName(text) !== entry.name) { context.log(agentSkillsProbe.event, 'artifact_rejected'); return null; }
    return { text, size: bytes.byteLength };
  } catch { context.log(agentSkillsProbe.event, 'error'); return null; }
}
function remaining(deadline: number) { return Math.min(probeTimeoutMs, deadline - Date.now()); }
async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as unknown as ArrayBuffer);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}
// Strict UTF-8 only, with a byte-order mark removed after verification.
function decode(bytes: Uint8Array): string | null {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  } catch { return null; }
}
// The exact frontmatter block the environment API requires.
const frontmatter = /^---\r?\n([\s\S]*?\r?\n)---(?:\r?\n|$)/;
const keyLine = /^([A-Za-z0-9_-]+):(?:[ ]+(\S.*))?$/;
// Plain scalars YAML 1.2 core resolves as something other than a string: a name
// the service would then reject as a non-string, so it is refused here instead.
const nonStringScalar = /^(?:true|false|null|~|[-+]?(?:[0-9]+|0x[0-9a-fA-F]+|0o[0-7]+)|[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)(?:[eE][-+]?[0-9]+)?|\.(?:inf|nan))$/i;
// Returns the declared skill name only for a frontmatter block this recognizes
// completely: a flat map of single-line keys. Anything it cannot resolve with
// certainty — indentation, block scalars, anchors, tags, directives, duplicate
// keys, unbalanced quotes or collections — refuses the whole document, because a
// header the service's YAML parser would reject or read differently would fail
// the entire level's activation rather than just this skill.
export function skillFrontmatterName(document: string): string | null {
  const match = frontmatter.exec(document);
  if (!match) return null;
  const header = match[1]!;
  if (/[^\n\r\x20-\x7e\u00a0-\uffff]/.test(header)) return null;
  const values = new Map<string, string | null>();
  const lines = header.split(/\r?\n/);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!;
    if (/^ *$/.test(line) || line.startsWith('#')) continue;
    const entry = keyLine.exec(line);
    if (!entry) return null;
    const [, key, raw] = entry;
    if (values.has(key!)) return null;
    if (raw === undefined) { values.set(key!, null); continue; }
    // A block scalar's own lines belong to it, not to the map.
    if (blockScalar.test(raw.trimEnd())) {
      const consumed = consumeBlock(lines, index + 1);
      if (consumed === null) return null;
      index = consumed;
      values.set(key!, null);
      continue;
    }
    const value = scalar(raw.trimEnd());
    if (value === undefined) return null;
    values.set(key!, value);
  }
  const name = values.get('name');
  return typeof name === 'string' && validSkillName(name) ? name : null;
}
// A recognized single-line value. `undefined` means the line is not understood
// at all, which refuses the whole document; `null` means it is well-formed YAML
// whose text this does not read, which is fine for every key except `name`.
// Plain scalars are block-context scalars: punctuation such as apostrophes,
// commas and brackets is ordinary text there, and a value ends at a spaced `#`
// comment exactly as YAML ends it.
function scalar(value: string): string | null | undefined {
  if (value.startsWith('"')) {
    const exact = /^"([^"\\]*)"$/.exec(value);
    if (exact) return exact[1]!;
    return /^"(?:[^"\\]|\\.)*"$/.test(value) ? null : undefined;
  }
  if (value.startsWith("'")) {
    const exact = /^'((?:[^']|'')*)'$/.exec(value);
    return exact ? exact[1]!.replaceAll("''", "'") : undefined;
  }
  if (/^[[{]/.test(value)) return balanced(value) ? null : undefined;
  if (/^[-?:,\]}#&*!|>%@`]/.test(value)) return undefined;
  const plain = value.replace(/\s+#.*$/, '').trimEnd();
  // A `: ` inside a plain scalar is a mapping, which this does not resolve.
  if (!plain || /:(?: |$)/.test(plain)) return undefined;
  return nonStringScalar.test(plain) ? null : plain;
}
// Folded and literal block scalars, without an explicit indentation indicator:
// their text is never read, so a name declared this way is refused.
const blockScalar = /^[|>][+-]?$/;
// Returns the index of the block's last line, or null when the block's
// indentation decreases, which YAML rejects outright.
function consumeBlock(lines: string[], start: number): number | null {
  let indent = 0;
  let last = start - 1;
  for (let index = start; index < lines.length; index++) {
    const line = lines[index]!;
    if (/^ *$/.test(line)) { last = index; continue; }
    const leading = line.length - line.trimStart().length;
    if (leading === 0) break;
    if (!indent) indent = leading;
    if (leading < indent) return null;
    last = index;
  }
  return last;
}
function balanced(value: string): boolean {
  if (!/^[[{][A-Za-z0-9 ,.:_/[\]{}-]*[\]}]$/.test(value)) return false;
  const open: string[] = [];
  for (const character of value) {
    if (character === '[' || character === '{') open.push(character);
    if (character === ']' && open.pop() !== '[') return false;
    if (character === '}' && open.pop() !== '{') return false;
  }
  return open.length === 0;
}
