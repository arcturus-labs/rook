import type { FastifyBaseLogger } from 'fastify';
import { ArtifactRepository, type Artifact } from '../../repositories/artifacts.js';

export const FIXED_NAMES = { llms_txt: 'llms.txt', reminder: 'AGENTS.md', metadata: 'metadata' } as const;

export class SavedArtifacts {
  constructor(private repository: ArtifactRepository) {}
  save(id: string, artifacts: Artifact[], log: FastifyBaseLogger) {
    try {
      this.repository.upsert(id, artifacts);
      log.info({ operation: 'database.upsert', outcome: 'success', artifactCount: artifacts.length }, 'Saved artifacts');
    } catch (err) {
      log.error({ operation: 'database.upsert', outcome: 'failure', err }, 'Persistence failed');
      throw err;
    }
  }
  get(id: string) { return this.repository.get(id); }
  recordActivation(id: string, requestedAt: number, newSession: boolean) { this.repository.recordActivation(id, requestedAt, newSession); }
  lastActivation(id: string) { return this.repository.lastActivation(id); }
  ids() { return this.repository.ids(); }
}
