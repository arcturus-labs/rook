import { InputError, object } from '../validation.js';
import { replaceArtifact, type ArtifactHandler } from './types.js';

export const metadataHandler: ArtifactHandler = {
  parse(value) {
    if (!object(value)) throw new InputError('metadata must be an object');
    return { type: 'metadata', name: 'metadata', personal: false, content: value };
  },
  upsert: replaceArtifact,
  render() { return { kind: 'none' }; },
};
