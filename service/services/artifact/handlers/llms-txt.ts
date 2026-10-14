import { InputError, keys, object, text } from '../validation.js';
import { replaceArtifact, type ArtifactHandler } from './types.js';

export const llmsTxtHandler: ArtifactHandler = {
  parse(value) {
    if (!object(value)) throw new InputError('Invalid llms.txt');
    keys(value, ['type', 'text']);
    if (!text(value.text)) throw new InputError('Invalid llms.txt');
    return { type: 'llms_txt', name: 'llms.txt', personal: false, content: value.text };
  },
  upsert: replaceArtifact,
  render(content) { return { kind: 'text', text: content as string }; },
  detail(content) { return { text: content }; },
};
