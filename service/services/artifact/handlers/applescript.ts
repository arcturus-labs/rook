import { appleScriptBundle, renderAppleScriptSkill } from '../applescript.js';
import { skillData } from '../validation.js';
import { replaceArtifact, type ArtifactHandler } from './types.js';

export const appleScriptHandler: ArtifactHandler = {
  directoryName: 'applescript',
  parse(value) { return { type: 'applescript', name: 'applescript', personal: false, content: appleScriptBundle(value) }; },
  upsert: replaceArtifact,
  render(content, context) {
    const files = renderAppleScriptSkill(appleScriptBundle(content), context.environmentId);
    return { kind: 'tree', files, header: skillData(files).header };
  },
  detail(content, rendered) {
    const { application_name, sources } = appleScriptBundle(content);
    return { application_name, sources, files: rendered.kind === 'tree' ? rendered.files : {} };
  },
  isEmpty(content) { return appleScriptBundle(content).sources.length === 0; },
};
