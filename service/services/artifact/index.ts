import type { FastifyBaseLogger } from 'fastify';
import { ArtifactRepository, type Artifact } from '../../repositories/artifacts.js';

import { artifactHandlers } from './handlers/index.js';
import type { UpsertMode } from './handlers/types.js';

export class SavedArtifacts {
  constructor(private repository: ArtifactRepository) {}
  save(id: string, artifacts: Artifact[], mode: UpsertMode, validate: (artifact: Artifact) => void, log: FastifyBaseLogger) {
    try {
      this.repository.upsert(id, artifacts, (incoming, previous) => {
        const artifact = artifactHandlers[incoming.type].upsert(incoming, previous, mode);
        validate(artifact);
        return artifact;
      });
      log.info({ operation: 'database.upsert', outcome: 'success', artifactCount: artifacts.length }, 'Saved artifacts');
    } catch (err) {
      log.error({ operation: 'database.upsert', outcome: 'failure', err }, 'Persistence failed');
      throw err;
    }
  }
  get(id: string) { return this.repository.get(id); }
  ensureKnown(id: string) { return this.repository.ensureKnown(id); }
  purgeWebMcpArtifacts() { return this.repository.purgeWebMcpArtifacts(); }
  recordActivation(id: string, activatedAt: number, sessionWindowMs: number) { return this.repository.recordActivation(id, activatedAt, sessionWindowMs); }
  lastActivatedAt(id: string) { return this.repository.lastActivatedAt(id); }
  activeSince(threshold: number) { return this.repository.activeSince(threshold); }
}
