import type { FastifyBaseLogger } from 'fastify';
import { SavedArtifacts } from '../artifact/index.js';
import { activation, InputError } from './validation.js';
import type { UpsertMode } from '../artifact/handlers/types.js';
import { artifactHandlers } from '../artifact/handlers/index.js';
import { MaterializedFiles } from './files.js';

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
  activate(input: unknown, log: FastifyBaseLogger, mode: UpsertMode = 'replace') {
    const requestedAt = Date.now();
    const { id, artifacts } = activation(input);
    // A failed re-activation must not hide the last-good env: only clear
    // active presence on failure when this call did not start from active.
    const wasActive = this.active.has(id);
    // Check retained artifacts too: generated skills must never overwrite authored ones.
    const incomingKeys = new Set(artifacts.map(a => JSON.stringify([a.type, a.name, a.personal])));
    const retained = (this.saved.get(id) ?? []).filter(a => !incomingKeys.has(JSON.stringify([a.type, a.name, a.personal])));
    this.files.validate(id, [...retained, ...artifacts]);
    this.saved.save(id, artifacts, mode, artifact => this.files.validate(id, [artifact]), log);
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
        const capability = this.files.capability(id, artifact, false);
        return capability ? [capability] : [];
      });
      return [id, capabilities];
    }));
  }
  detail(id: string) {
    const artifacts = this.saved.get(id);
    if (!artifacts) return undefined;
    const capabilities = artifacts.flatMap(artifact => {
      const capability = this.files.capability(id, artifact, true);
      return capability ? [capability] : [];
    });
    const reminders = artifacts.filter(a => a.type === 'reminder').map(artifact => ({ name: artifact.name, personal: artifact.personal, text: artifact.content as string, path: this.files.path(id, artifact) }));
    return { environment_id: id, capabilities, reminders, metadata: artifacts.find(a => a.type === 'metadata' && !a.personal)?.content ?? {} };
  }

  // Persist and materialize a complete raw WebMCP bundle without changing active
  // presence. Content scripts call this for definition sync (init/toolchange/
  // reconnect); it is not an activation and never refreshes presence.
  syncWebMcpTools(id: string, bundle: unknown, log: FastifyBaseLogger) {
    const artifact = artifactHandlers.webmcp.parse(bundle);
    if (!artifact) throw new InputError('Invalid WebMCP bundle');
    this.files.validate(id, [artifact]);
    this.saved.save(id, [artifact], 'replace', a => this.files.validate(id, [a]), log);
    this.files.materialize(id, this.saved.get(id)!, log);
  }

  // Successful tool execution refreshes environment presence through the existing
  // lifecycle bookkeeping. Unknown environments (no saved artifacts) are ignored.
  refreshPresence(id: string, log: FastifyBaseLogger) {
    if (this.saved.get(id) === undefined) return;
    const wasActive = this.active.has(id);
    this.saved.recordActivation(id, Date.now(), !wasActive);
    this.active.add(id);
    log.info({ operation: 'environment.presence', outcome: 'success', environmentId: diagnosticId(id), presence: wasActive ? 'refresh' : 'session_start' }, 'Environment presence refreshed by tool call');
  }
}
