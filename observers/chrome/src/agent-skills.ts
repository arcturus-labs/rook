import { probeUrl, type Capability } from './core.js';
import { agentSkillsPath, parseIndex, validSkillName, type SkillEntry } from './agent-skills-index.js';
import { ArchiveError, extractArchive } from './archive.js';
import { withExtractionSlot } from './archive-stream.js';
import { archiveDocument, boundedBytes, jsonDocument, probeTimeoutMs, textDocument, type ProbeContext, type ProbeModule } from './fetching.js';

// Bounds for one hierarchy level. The per-level total leaves room for metadata
// and llms.txt inside the environment API's 1 MiB body, and the level budget
// keeps a stalled publisher from delaying that level's report indefinitely.
export const maxIndexBytes = 262_144;
export const maxSkillBytes = 65_536;
export const maxSkillTotalBytes = 262_144;
// Archives are budgeted apart from single-file skills so neither can starve the
// other. The compressed cap sits far above the largest published archive seen
// (143 KB), and the unpacked total allows several of them per level.
export const maxArchiveBytes = 512 * 1024;
export const maxArchiveTotalBytes = 640 * 1024;
export const maxConcurrentDownloads = 4;
const digestPrefix = 'sha256:';

// Published skills for one level, as single files or archives. The index is a deliberate Rook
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
    if (parsed.omitted) context.log(this.event, 'budget_exhausted');
    const downloads = await download(parsed.entries, new URL(indexUrl).origin, context, deadline);
    const capabilities: Capability[] = [];
    let singleTotal = 0;
    let archiveTotal = 0;
    let singleFull = false;
    for (const skill of downloads) {
      if (!skill) continue;
      // Index order decides what fits, so a level's result is deterministic. An
      // archive that does not fit is skipped so smaller later ones may still
      // fit; single-file skills keep stopping at their first overflow.
      if (skill.archive) {
        if (archiveTotal + skill.size > maxArchiveTotalBytes) { context.log(this.event, 'budget_exhausted'); continue; }
        archiveTotal += skill.size;
      } else {
        if (singleFull || singleTotal + skill.size > maxSkillTotalBytes) { if (!singleFull) context.log(this.event, 'budget_exhausted'); singleFull = true; continue; }
        singleTotal += skill.size;
      }
      capabilities.push({ type: 'skill', files: skill.files });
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
interface Downloaded { files: Record<string, string>; size: number; archive: boolean }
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
    const signal = AbortSignal.timeout(timeout);
    const archive = entry.type === 'archive';
    const response = await context.fetcher(entry.url, { credentials: sameOrigin ? 'include' : 'omit', redirect: 'manual', signal });
    if (!(archive ? archiveDocument(response) : textDocument(response))) { context.log(agentSkillsProbe.event, 'artifact_rejected'); return null; }
    const bytes = await boundedBytes(response, archive ? maxArchiveBytes : maxSkillBytes);
    if (!bytes) { context.log(agentSkillsProbe.event, 'oversized'); return null; }
    // Verify the raw bytes before any decoding, decompression or parsing, so the
    // digest covers what the server actually sent and untrusted data reaches no
    // parser unless the index vouched for exactly these bytes.
    if (await sha256Hex(bytes) !== entry.digest.slice(digestPrefix.length)) { context.log(agentSkillsProbe.event, 'digest_mismatch'); return null; }
    if (archive) return await unpack(entry, bytes, context, signal);
    const text = decode(bytes);
    // The frontmatter name must agree with the index name, so a published entry
    // cannot quietly claim another skill's identity in the environment.
    if (text === null || skillFrontmatterName(text) !== entry.name) { context.log(agentSkillsProbe.event, 'artifact_rejected'); return null; }
    return { files: { 'SKILL.md': text }, size: bytes.byteLength, archive: false };
  } catch { context.log(agentSkillsProbe.event, 'error'); return null; }
}
const archiveOutcomes = { invalid: 'archive_invalid', unsafe: 'archive_unsafe', binary: 'archive_binary_unsupported', bomb: 'archive_bomb', unsupported: 'archive_unsupported', aborted: 'deadline' } as const;
// Extraction is bounded CPU work in a shared worker, so it takes a global slot.
// Any rejection drops this skill alone, with a category and nothing else.
async function unpack(entry: SkillEntry, bytes: Uint8Array, context: ProbeContext, signal: AbortSignal): Promise<Downloaded | null> {
  try {
    const { files, size } = await withExtractionSlot(() => extractArchive(bytes, signal));
    if (skillFrontmatterName(files['SKILL.md']!) !== entry.name) { context.log(agentSkillsProbe.event, 'archive_invalid'); return null; }
    context.log(agentSkillsProbe.event, 'archive_extracted');
    return { files, size, archive: true };
  } catch (error) {
    context.log(agentSkillsProbe.event, error instanceof ArchiveError ? archiveOutcomes[error.category] : 'error');
    return null;
  }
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
// completely: a map of single-line keys whose values are scalars, flow
// collections, block scalars, or nested block maps and lists of those. Anything
// it cannot resolve with certainty — inconsistent indentation, anchors, tags,
// directives, duplicate keys, unbalanced quotes or collections, list items that
// are themselves maps — refuses the whole document, because a header the
// service's YAML parser would reject or read differently would fail the entire
// level's activation rather than just this skill.
export function skillFrontmatterName(document: string): string | null {
  const match = frontmatter.exec(document);
  if (!match) return null;
  const header = match[1]!;
  if (/[^\n\r\x20-\x7e\u00a0-\uffff]/.test(header)) return null;
  const values = new Map<string, string | null>();
  const lines = header.split(/\r?\n/);
  if (readMapping(lines, 0, 0, values, 0) !== lines.length) return null;
  const name = values.get('name');
  return typeof name === 'string' && validSkillName(name) ? name : null;
}
// Published metadata and tool lists nest only a few levels; deeper is refused.
const maxNesting = 6;
const insignificant = (line: string) => /^ *$/.test(line) || /^ *#/.test(line);
const indentOf = (line: string) => line.length - line.trimStart().length;
// Reads the block mapping whose keys sit at `indent`, starting at `start`, and
// returns the index of the first line after it (a dedent or the end), or null
// when something in it is not understood. A line indented deeper than the map
// without belonging to a key's value is an error, as in YAML.
function readMapping(lines: string[], start: number, indent: number, values: Map<string, string | null>, depth: number): number | null {
  let index = start;
  while (index < lines.length) {
    const line = lines[index]!;
    if (insignificant(line)) { index++; continue; }
    const lead = indentOf(line);
    if (lead < indent) return index;
    if (lead > indent) return null;
    const entry = keyLine.exec(line.slice(lead));
    if (!entry) return null;
    const [, key, raw] = entry;
    if (values.has(key!)) return null;
    index++;
    if (raw === undefined) {
      values.set(key!, null);
      const end = readChild(lines, index, indent, depth);
      if (end === null) return null;
      index = end;
      continue;
    }
    // A block scalar's own lines belong to it, not to the map.
    if (blockScalar.test(raw.trimEnd())) {
      const consumed = consumeBlock(lines, index, indent);
      if (consumed === null) return null;
      index = consumed + 1;
      values.set(key!, null);
      continue;
    }
    const value = scalar(raw.trimEnd());
    if (value === undefined) return null;
    values.set(key!, value);
  }
  return index;
}
// The value of a key written with nothing after the colon: a nested map or list
// indented deeper, a list at the key's own indentation (which YAML allows for
// lists only), or nothing, which is null.
function readChild(lines: string[], start: number, parent: number, depth: number): number | null {
  let index = start;
  while (index < lines.length && insignificant(lines[index]!)) index++;
  if (index >= lines.length) return index;
  const line = lines[index]!;
  const lead = indentOf(line);
  const item = /^-(?: |$)/.test(line.slice(lead));
  if (lead < parent || lead === parent && !item) return start;
  if (depth + 1 >= maxNesting) return null;
  return item ? readSequence(lines, index, lead) : readMapping(lines, index, lead, new Map(), depth + 1);
}
// A block list of single-line scalars. An item that is a map, a nested list or
// a block scalar is not resolved here.
function readSequence(lines: string[], start: number, indent: number): number | null {
  let index = start;
  while (index < lines.length) {
    const line = lines[index]!;
    if (insignificant(line)) { index++; continue; }
    const lead = indentOf(line);
    if (lead < indent) return index;
    if (lead > indent) return null;
    const item = /^- +(\S.*)$/.exec(line.slice(lead));
    // At the key's own indentation a non-item line is the next key; deeper, it is an error the caller reports.
    if (!item) return /^-(?: |$)/.test(line.slice(lead)) ? null : index;
    if (scalar(item[1]!.trimEnd()) === undefined) return null;
    index++;
  }
  return index;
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
  // A comment may follow a closed collection, as it may follow a plain scalar.
  if (/^[[{]/.test(value)) return balanced(value.replace(/\s+#.*$/, '')) ? null : undefined;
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
// indentation decreases, which YAML rejects outright. The block is every
// following line indented deeper than the key that introduced it.
function consumeBlock(lines: string[], start: number, parent: number): number | null {
  let indent = 0;
  let last = start - 1;
  for (let index = start; index < lines.length; index++) {
    const line = lines[index]!;
    if (/^ *$/.test(line)) { last = index; continue; }
    const leading = line.length - line.trimStart().length;
    if (leading <= parent) break;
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
