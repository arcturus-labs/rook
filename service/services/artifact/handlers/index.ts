import type { ArtifactType } from '../../../repositories/artifacts.js';
import { InputError } from '../validation.js';
import type { ArtifactHandler } from './types.js';
import { skillHandler } from './skill.js';
import { llmsTxtHandler } from './llms-txt.js';
import { webMcpHandler } from './webmcp.js';
import { reminderHandler } from './reminder.js';
import { metadataHandler } from './metadata.js';

import { agentsMdHandler } from './agents-md.js';
import { appleScriptHandler } from './applescript.js';

export const artifactHandlers: Record<ArtifactType, ArtifactHandler> = {
  agents_md: agentsMdHandler, applescript: appleScriptHandler, skill: skillHandler, llms_txt: llmsTxtHandler, webmcp: webMcpHandler,
  reminder: reminderHandler, metadata: metadataHandler,
};

// WebMCP tools never arrive through activation; they are reported live over
// /rook/webmcp/* and merged in from the in-memory gateway catalog instead.
export function capabilityHandler(type: unknown): ArtifactHandler {
  if (typeof type !== 'string' || type === 'webmcp' || !Object.hasOwn(artifactHandlers, type)) throw new InputError('Unsupported capability');
  const handler = artifactHandlers[type as ArtifactType];
  if (!handler.detail) throw new InputError('Unsupported capability');
  return handler;
}
