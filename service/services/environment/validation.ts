import type { Artifact } from '../../repositories/artifacts.js';
import { artifactHandlers, capabilityHandler } from '../artifact/handlers/index.js';
import { InputError, keys, object, text } from '../artifact/validation.js';
export { InputError, keys, object, text, relativeFile, skillData } from '../artifact/validation.js';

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
      const artifact = capabilityHandler(capability.type).parse(capability)!;
      const identity = `${artifact.type}:${artifact.name}:${artifact.personal}`;
      if (identities.has(identity)) throw new InputError('Duplicate capability');
      identities.add(identity);
      artifacts.push(artifact);
    }
  }
  for (const [field, type] of [['reminders', 'reminder'], ['metadata', 'metadata']] as const) {
    if (value[field] !== undefined) {
      const artifact = artifactHandlers[type].parse(value[field]);
      if (artifact) artifacts.push(artifact);
    }
  }
  return { id, artifacts };
}
