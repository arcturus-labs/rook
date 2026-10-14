import { InputError, text } from '../validation.js';
import { replaceArtifact, type ArtifactHandler } from './types.js';

export const reminderHandler: ArtifactHandler = {
  parse(value) {
    if (!text(value)) throw new InputError('reminders must be text');
    return value === '' ? undefined : { type: 'reminder', name: 'AGENTS.md', personal: false, content: value };
  },
  upsert: replaceArtifact,
  render(content) { return { kind: 'text', text: content as string }; },
};
