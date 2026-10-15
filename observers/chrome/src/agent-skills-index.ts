// Parsing for the Agent Skills discovery index (Cloudflare Agent Skills
// Discovery RFC, draft 0.2.0). Pure: it turns one response body into the
// single-file entries worth fetching. Fetching, integrity and frontmatter
// validation belong to the probe. Nothing from a remote index is ever quoted
// back to a caller, so a hostile index cannot push content into diagnostics.
export const agentSkillsPath = '.well-known/agent-skills/index.json';
// `$schema` is an opaque identifier, so it is matched exactly: a different
// version is a different contract and is skipped rather than guessed at.
export const discoverySchema = 'https://schemas.agentskills.io/discovery/0.2.0/schema.json';
// Bounds on what one level may contribute, independent of response size.
// Published indexes are mostly archives, which are costly to download and
// unpack, so they have a smaller bound inside the general one; archives past it
// are left out without using up the general bound. Scanning is bounded
// separately from what is taken.
export const maxIndexEntries = 20;
export const maxIndexArchives = 10;
export const maxListedSkills = 200;
export const maxEntryUrlLength = 2048;
const maxDescriptionLength = 1024;
const maxNameLength = 64;
const namePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const digestPattern = /^sha256:[0-9a-f]{64}$/;

export interface SkillEntry { name: string; type: 'skill-md' | 'archive'; url: string; digest: string }
// `rejected` counts listed skills discarded as unusable, including repeated
// names; `omitted` counts usable archives left out past the archive bound.
export interface IndexParse { entries: SkillEntry[]; rejected: number; omitted: number }

// The same names the environment API accepts for a skill, including its
// reserved `personal` name: an entry the service would refuse is not worth
// fetching, because a refused activation would discard the whole level.
export function validSkillName(name: unknown): name is string {
  return typeof name === 'string' && name.length <= maxNameLength && namePattern.test(name) && name !== 'personal';
}
// Returns null when the body is not a recognized discovery index at all, and
// otherwise the usable entries in index order, first-wins on
// duplicate names, with counts of what was rejected or deliberately skipped.
export function parseIndex(body: string, indexUrl: string): IndexParse | null {
  let document: unknown;
  try { document = JSON.parse(body); } catch { return null; }
  if (!record(document) || document.$schema !== discoverySchema || !Array.isArray(document.skills)) return null;
  const entries: SkillEntry[] = [];
  const names = new Set<string>();
  let rejected = 0;
  let archives = 0;
  let omitted = 0;
  for (const listed of document.skills.slice(0, maxListedSkills)) {
    if (entries.length >= maxIndexEntries) break;
    if (!record(listed) || !validSkillName(listed.name) || typeof listed.description !== 'string' || listed.description.length > maxDescriptionLength) { rejected++; continue; }
    if (listed.type !== 'skill-md' && listed.type !== 'archive') { rejected++; continue; }
    const url = entryUrl(listed.url, indexUrl);
    if (!url || typeof listed.digest !== 'string' || !digestPattern.test(listed.digest)) { rejected++; continue; }
    if (names.has(listed.name)) { rejected++; continue; }
    names.add(listed.name);
    if (listed.type === 'archive' && archives >= maxIndexArchives) { omitted++; continue; }
    if (listed.type === 'archive') archives++;
    entries.push({ name: listed.name, type: listed.type, url, digest: listed.digest });
  }
  return { entries, rejected, omitted };
}
// Entry locations are only knowable against the index they were listed in, and
// only a resolved URL that is safe to fetch is returned: an https index cannot
// be talked down to plaintext, credentials are never fetched with or stored,
// and non-web schemes are not addressable by discovery.
function entryUrl(raw: unknown, indexUrl: string): string | null {
  if (typeof raw !== 'string' || !raw || raw.length > maxEntryUrlLength || /[\s\x00-\x1f\x7f]/.test(raw)) return null;
  let resolved: URL;
  try { resolved = new URL(raw, indexUrl); } catch { return null; }
  if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') return null;
  if (resolved.protocol !== 'https:' && new URL(indexUrl).protocol === 'https:') return null;
  if (resolved.username || resolved.password) return null;
  return resolved.href.length > maxEntryUrlLength ? null : resolved.href;
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
