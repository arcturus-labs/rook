import type { FastifyBaseLogger } from 'fastify';
import { SavedArtifacts } from '../artifact/index.js';
import type { ArtifactStores } from '../artifact/stores.js';
import type { Artifact } from '../../repositories/artifacts.js';
import { activation } from './validation.js';
import type { UpsertMode } from '../artifact/handlers/types.js';
import { MaterializedFiles } from './files.js';

// Satisfied by WebMcpGateway; kept separate so Environments never depends on
// the gateway's registration/session internals, only a read-only live capability.
export interface LiveWebMcp { capability(id: string, detailed: boolean): Record<string, unknown> | undefined }

// Diagnostic-only sanitization: preserve paths, never URL credentials/query/fragment.
function diagnosticId(id: string) {
  const clean = id.split(/[?#]/, 1)[0]!;
  return clean.replace(/(\/\/)[^/]*@/g, '$1').replace(/^([^:]+:)?[^/]*@/, '$1');
}

export class Environments {
  // Presence is derived from persisted activation times, so nothing expires in memory
  // and a restart keeps whatever is still inside the window.
  private webmcp: LiveWebMcp | undefined;
  constructor(private saved: SavedArtifacts, private files: MaterializedFiles, private stores: ArtifactStores,
    private activationTtlSeconds: number, private now: () => number = Date.now) {}
  // Late-bound: the gateway itself depends on Environments (to refresh presence
  // on successful calls), so it cannot be a constructor argument here.
  attachWebMcp(webmcp: LiveWebMcp) { this.webmcp = webmcp; }
  // Lets a live-only WebMCP registration later refresh presence on a successful
  // call, the same as any other known capability's identity; never an artifact
  // write and never an activation timestamp by itself.
  ensureKnown(id: string) { this.saved.ensureKnown(id); }
  // One-time startup cleanup: drop any WebMCP rows/files saved by an older
  // install so they cannot reappear as live capabilities after this upgrade.
  purgeLegacyWebMcp(log: FastifyBaseLogger) {
    const ids = this.saved.purgeWebMcpArtifacts();
    for (const id of ids) this.files.removeWebMcp(id);
    if (ids.length) log.info({ operation: 'environment.webmcp_purge', outcome: 'success', count: ids.length }, 'Removed legacy WebMCP artifacts');
  }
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
    const live = this.webmcp?.capability(id, true);
    if (!artifacts && !live) return undefined;
    const reminders = (artifacts ?? []).filter(a => a.type === 'reminder').map(artifact => ({ name: artifact.name, personal: artifact.personal, text: artifact.content as string, path: this.files.path(id, artifact) }));
    return { environment_id: id, last_activated_at: (artifacts ? this.saved.lastActivatedAt(id) : undefined) ?? null,
      capabilities: this.capabilities(id, artifacts ?? [], true),
      reminders, metadata: artifacts?.find(a => a.type === 'metadata' && !a.personal)?.content ?? {} };
  }
  // WebMCP is never persisted: a stale SQLite row from before this capability moved
  // to the live in-memory gateway must never be rendered here, even defensively.
  private capabilities(id: string, artifacts: Artifact[], detailed: boolean) {
    const live = this.webmcp?.capability(id, detailed);
    return [...artifacts.flatMap(artifact => {
      if (artifact.type === 'webmcp') return [];
      const capability = this.files.capability(id, artifact, detailed);
      return capability ? [capability] : [];
    }), ...(live ? [live] : [])];
  }

  // Successful tool execution refreshes environment presence through the existing
  // lifecycle bookkeeping. Unknown environments (no saved artifacts) are ignored.
  refreshPresence(id: string, log: FastifyBaseLogger) {
    if (this.saved.get(id) === undefined) return;
    const newSession = this.saved.recordActivation(id, this.now(), this.activationTtlSeconds * 1000);
    log.info({ operation: 'environment.presence', outcome: 'success', environmentId: diagnosticId(id), presence: newSession ? 'session_start' : 'refresh' }, 'Environment presence refreshed by tool call');
  }
}
