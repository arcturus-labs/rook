import { parseDocument } from 'yaml';
import type { Artifact } from '../../repositories/artifacts.js';
import { FIXED_NAMES } from '../repository/index.js';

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
// Escape uppercase too: IDs differing only in case must survive macOS's default filesystem.
export function encodeId(id: string): string {
  return encodeURIComponent(id).replace(/%[0-9A-F]{2}|[A-Z.!'()*]/g, token =>
    token.startsWith('%') ? token : `%${token.charCodeAt(0).toString(16).toUpperCase()}`);
}
export function environmentId(value: unknown): string {
  if (!text(value) || !value.trim() || /[\x00-\x1f\x7f]/.test(value)) throw new InputError('Invalid environment_id');
  if (Buffer.byteLength(encodeId(value)) > 255) throw new InputError('environment_id is too long');
  return value;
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
export function activation(value: unknown): { id: string; artifacts: Artifact[] } {
  if (!object(value)) throw new InputError('Expected an object');
  keys(value, ['environment_id', 'capabilities', 'reminders', 'metadata']);
  const id = environmentId(value.environment_id);
  const artifacts: Artifact[] = [];
  if (value.capabilities !== undefined) {
    if (!Array.isArray(value.capabilities)) throw new InputError('capabilities must be an array');
    const identities = new Set<string>();
    for (const capability of value.capabilities) {
      if (!object(capability)) throw new InputError('Invalid capability');
      let artifact: Artifact;
      if (capability.type === 'skill') {
        keys(capability, ['type', 'files']);
        const { name, files } = skillData(capability.files);
        artifact = { type: 'skill', name, personal: false, content: files };
      } else if (capability.type === 'llms_txt' && text(capability.text)) {
        keys(capability, ['type', 'text']);
        artifact = { type: 'llms_txt', name: FIXED_NAMES.llms_txt, personal: false, content: capability.text };
      } else throw new InputError('Unsupported capability');
      const identity = `${artifact.type}:${artifact.name}`;
      if (identities.has(identity)) throw new InputError('Duplicate capability');
      identities.add(identity);
      artifacts.push(artifact);
    }
  }
  if (value.reminders !== undefined) {
    if (!text(value.reminders)) throw new InputError('reminders must be text');
    if (value.reminders !== '') artifacts.push({ type: 'reminder', name: FIXED_NAMES.reminder, personal: false, content: value.reminders });
  }
  if (value.metadata !== undefined) {
    if (!object(value.metadata)) throw new InputError('metadata must be an object');
    artifacts.push({ type: 'metadata', name: FIXED_NAMES.metadata, personal: false, content: value.metadata });
  }
  return { id, artifacts };
}
