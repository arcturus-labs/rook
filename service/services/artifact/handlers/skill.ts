import { InputError, keys, object, skillData } from '../validation.js';
import { replaceArtifact, type ArtifactHandler } from './types.js';

export const skillHandler: ArtifactHandler = {
  parse(value) {
    if (!object(value)) throw new InputError('Invalid skill');
    keys(value, ['type', 'files']);
    const { name, files } = skillData(value.files);
    return { type: 'skill', name, personal: false, content: files };
  },
  upsert: replaceArtifact,
  render(content) { const { files, header } = skillData(content); return { kind: 'tree', files, header }; },
  detail(content) { return { files: skillData(content).files }; },
};
