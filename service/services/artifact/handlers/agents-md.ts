import { InputError, keys, object, text } from '../validation.js';
import { replaceArtifact, type ArtifactHandler } from './types.js';

export const agentsMdHandler: ArtifactHandler = {
  parse(value) {
    if (!object(value)) throw new InputError('Invalid agents.md');
    keys(value, ['type', 'text']);
    if (!text(value.text) || Buffer.byteLength(value.text) > 256 * 1024 || value.text.includes('\0')) throw new InputError('Invalid agents.md');
    return { type: 'agents_md', name: 'agents.md', personal: false, content: value.text };
  },
  upsert: replaceArtifact,
  render(content) { return { kind: 'text', text: content as string }; },
  detail(content) { return { text: content }; },
};
