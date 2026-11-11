import type { FastifyBaseLogger } from 'fastify';
import { SavedArtifacts } from '../artifact/index.js';
import type { ArtifactStores } from '../artifact/stores.js';
import type { Artifact } from '../../repositories/artifacts.js';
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
  // Presence is derived from persisted activation times, so nothing expires in memory
  // and a restart keeps whatever is still inside the window.
  constructor(private saved: SavedArtifacts, private files: MaterializedFiles, private stores: ArtifactStores,
    private activationTtlSeconds: number, private now: () => number = Date.now) {}
  // All validation, transactions and replacement writes are synchronous: conflicting
  // requests cannot interleave within this single local service process.
  // Returns the artifact-store packages bound to the activated identity, so an
  // observer learns what to inject from the activation it just reported.
  activate(input: unknown, log: FastifyBaseLogger, mode: UpsertMode = 'replace') {
    const activatedAt = this.now();
    const { id, artifacts } = activation(input);
    // Check retained artifacts too: generated skills must never overwrite authored ones.
    const incomingKeys = new Set(artifacts.map(a => JSON.stringify([a.type, a.name, a.personal])));
    const retained = (this.saved.get(id) ?? []).filter(a => !incomingKeys.has(JSON.stringify([a.type, a.name, a.personal])));
    this.files.validate(id, [...retained, ...artifacts]);
    this.saved.save(id, artifacts, mode, artifact => this.files.validate(id, [artifact]), log);
    this.files.materialize(id, this.saved.get(id)!, log);
    // A failed bookkeeping write must not advertise presence it did not record.
    // Log the failure with operation/outcome so it is diagnosable, then propagate.
    let newSession: boolean;
    try { newSession = this.saved.recordActivation(id, activatedAt, this.activationTtlSeconds * 1000); }
    catch (error) {
      log.error({ err: error, operation: 'environment.activate', outcome: 'failure' }, 'Activation bookkeeping failed');
      throw error;
    }
    const injections = this.stores.injections(id, log);
    log.info({ operation: 'environment.activate', outcome: 'success', environmentId: diagnosticId(id), presence: newSession ? 'session_start' : 'refresh',
      injectionCount: injections.length }, 'Environment activated');
    return { injections };
  }
  // An environment is active while its latest activation is no older than the window.
  list(activeWithinSeconds: number | undefined, hasArtifacts: boolean) {
    const threshold = this.now() - (activeWithinSeconds ?? this.activationTtlSeconds) * 1000;
    return this.saved.activeSince(threshold).flatMap(({ id, lastActivatedAt }) => {
      const capabilities = this.capabilities(id, this.saved.get(id)!, false);
      // Having artifacts means listing at least one capability; reminders and metadata do not count.
      if (hasArtifacts && capabilities.length === 0) return [];
      return [{ environment_id: id, last_activated_at: lastActivatedAt, capabilities }];
    });
  }
  detail(id: string) {
    const artifacts = this.saved.get(id);
    if (!artifacts) return undefined;
    const reminders = artifacts.filter(a => a.type === 'reminder').map(artifact => ({ name: artifact.name, personal: artifact.personal, text: artifact.content as string, path: this.files.path(id, artifact) }));
    return { environment_id: id, last_activated_at: this.saved.lastActivatedAt(id) ?? null, capabilities: this.capabilities(id, artifacts, true),
      reminders, metadata: artifacts.find(a => a.type === 'metadata' && !a.personal)?.content ?? {} };
  }
  private capabilities(id: string, artifacts: Artifact[], detailed: boolean) {
    return artifacts.flatMap(artifact => {
      const capability = this.files.capability(id, artifact, detailed);
      return capability ? [capability] : [];
    });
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
    const newSession = this.saved.recordActivation(id, this.now(), this.activationTtlSeconds * 1000);
    log.info({ operation: 'environment.presence', outcome: 'success', environmentId: diagnosticId(id), presence: newSession ? 'session_start' : 'refresh' }, 'Environment presence refreshed by tool call');
  }
}
