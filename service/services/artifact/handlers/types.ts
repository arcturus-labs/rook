import type { Artifact } from '../../../repositories/artifacts.js';
import type { WebMcpRenderContext } from '../webmcp.js';

export type UpsertMode = 'replace' | 'merge';
export type RenderedArtifact = { kind: 'tree'; files: Record<string, string>; header: string } | { kind: 'text'; text: string } | { kind: 'none' };

export interface ArtifactHandler {
  parse(value: unknown): Artifact | undefined;
  upsert(incoming: Artifact, previous: Artifact | undefined, mode: UpsertMode): Artifact;
  render(content: unknown, context: WebMcpRenderContext): RenderedArtifact;
  /** Present only for agent capabilities; supplies detail fields. Derived output is rendered on read, never persisted. */
  detail?(content: unknown, rendered: RenderedArtifact): Record<string, unknown>;
  /** An empty capability (for example a WebMCP bundle with no tools) is neither listed nor materialized. */
  isEmpty?(content: unknown): boolean;
  /** Reserved segment outside the ordinary skill-name grammar, when necessary. */
  directoryName?: string;
}

export const replaceArtifact: ArtifactHandler['upsert'] = incoming => incoming;
