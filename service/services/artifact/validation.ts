import { parseDocument } from 'yaml';

export class InputError extends Error {}
export function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
export function keys(value: Record<string, unknown>, allowed: string[]) {
  if (Object.keys(value).some(key => !allowed.includes(key))) throw new InputError('Unsupported field');
}
export function text(value: unknown): value is string {
  return typeof value === 'string' && value.isWellFormed();
}
export function relativeFile(path: string) {
  if (!path || !path.isWellFormed() || /[\\:\x00-\x1f\x7f]/.test(path)) throw new InputError('Unsafe file path');
  if (path.split('/').some(part => !part || part === '.' || part === '..' || part.endsWith('.') || part.endsWith(' ') || Buffer.byteLength(part) > 255)) throw new InputError('Unsafe file path');
}
export function skillData(value: unknown): { files: Record<string, string>; name: string; header: string } {
  if (!object(value) || !text(value['SKILL.md'])) throw new InputError('Skill requires SKILL.md');
  const files = value as Record<string, string>;
  const paths = Object.keys(files);
  const canonical = new Set<string>();
  for (const path of paths) {
    relativeFile(path);
    if (!text(files[path])) throw new InputError('Files must contain UTF-8 text');
    const folded = path.normalize('NFC').toLowerCase();
    if (canonical.has(folded)) throw new InputError('Colliding file paths');
    canonical.add(folded);
  }
  for (const path of canonical) {
    const parts = path.split('/');
    for (let i = 1; i < parts.length; i++) if (canonical.has(parts.slice(0, i).join('/'))) throw new InputError('File/directory conflict');
  }
  const match = /^---\r?\n([\s\S]*?\r?\n)---(?:\r?\n|$)/.exec(files['SKILL.md']!);
  if (!match) throw new InputError('Skill requires YAML frontmatter');
  const header = match[1]!;
  let parsed: unknown;
  try {
    const document = parseDocument(header, { uniqueKeys: true });
    if (document.errors.length || document.warnings.length) throw new Error('Invalid YAML');
    parsed = document.toJS({ maxAliasCount: 0 });
  } catch { throw new InputError('Invalid YAML frontmatter'); }
  if (!object(parsed) || typeof parsed.name !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(parsed.name) || parsed.name.length > 64 || parsed.name === 'personal') throw new InputError('Invalid skill name');
  return { files, name: parsed.name, header };
}
