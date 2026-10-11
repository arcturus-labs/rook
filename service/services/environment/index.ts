import type { FastifyBaseLogger } from 'fastify';
import { SavedArtifacts } from '../artifact/index.js';
import { activation, skillData } from './validation.js';
import { MaterializedFiles } from './files.js';

type Capability = { type: 'skill'; name: string; files: Record<string, string>; path: string } | { type: 'llms_txt'; name: string; text: string; path: string };

// Diagnostic-only sanitization: preserve paths, never URL credentials/query/fragment.
function diagnosticId(id: string) {
  const clean = id.split(/[?#]/, 1)[0]!;
  return clean.replace(/(\/\/)[^/]*@/g, '$1').replace(/^([^:]+:)?[^/]*@/, '$1');
}

export class Environments {
  private active = new Set<string>();
  constructor(private saved: SavedArtifacts, private files: MaterializedFiles) {}
  // All validation, transactions and replacement writes are synchronous: conflicting
  // requests cannot interleave within this single local service process.
  activate(input: unknown, log: FastifyBaseLogger) {
    const requestedAt = Date.now();
    const { id, artifacts } = activation(input);
    // A failed re-activation must not hide the last-good env: only clear
    // active presence on failure when this call did not start from active.
    const wasActive = this.active.has(id);
    this.files.validate(id, artifacts);
    this.saved.save(id, artifacts, log);
    try { this.files.materialize(id, this.saved.get(id)!, log); }
    catch (error) { if (!wasActive) this.active.delete(id); throw error; }
    // A failed bookkeeping write must not advertise presence it did not record.
    // Log the failure with operation/outcome so it is diagnosable, then propagate.
    try { this.saved.recordActivation(id, requestedAt, !wasActive); }
    catch (error) {
      if (!wasActive) this.active.delete(id);
      log.error({ err: error, operation: 'environment.activate', outcome: 'failure' }, 'Activation bookkeeping failed');
      throw error;
    }
    this.active.add(id);
    log.info({ operation: 'environment.activate', outcome: 'success', environmentId: diagnosticId(id), presence: wasActive ? 'refresh' : 'session_start' }, 'Environment activated');
  }
  collectGarbage(ttlSeconds: number, log: FastifyBaseLogger) {
    const now = Date.now();
    for (const id of this.active) {
      const requestedAt = this.saved.lastActivation(id);
      if (requestedAt !== undefined && now - requestedAt > ttlSeconds * 1000) {
        this.active.delete(id);
        log.info({ operation: 'environment.expire', outcome: 'success', environmentId: diagnosticId(id) }, 'Environment expired');
      }
    }
  }
  list(active: boolean, inactive: boolean) {
    return Object.fromEntries(this.saved.ids().filter(id => this.active.has(id) ? active : inactive).map(id => {
      const capabilities = this.saved.get(id)!.flatMap(artifact => {
        const path = this.files.path(id, artifact);
        if (artifact.type === 'skill') return [{ type: 'skill', name: artifact.name, path, header: skillData(artifact.content).header }];
        if (artifact.type === 'llms_txt') return [{ type: 'llms_txt', name: artifact.name, path }];
        return [];
      });
      return [id, capabilities];
    }));
  }
  detail(id: string) {
    const artifacts = this.saved.get(id);
    if (!artifacts) return undefined;
    const capabilities = artifacts.flatMap<Capability>(artifact => {
      const path = this.files.path(id, artifact);
      if (artifact.type === 'skill') return [{ type: 'skill', name: artifact.name, files: skillData(artifact.content).files, path }];
      if (artifact.type === 'llms_txt') return [{ type: 'llms_txt', name: artifact.name, text: artifact.content as string, path }];
      return [];
    });
    const reminders = artifacts.filter(a => a.type === 'reminder').map(artifact => ({ name: artifact.name, personal: artifact.personal, text: artifact.content as string, path: this.files.path(id, artifact) }));
    return { environment_id: id, capabilities, reminders, metadata: artifacts.find(a => a.type === 'metadata' && !a.personal)?.content ?? {} };
  }
}
