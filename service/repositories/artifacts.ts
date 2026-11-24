import type { DatabaseSync } from 'node:sqlite';

export type ArtifactType = 'agents_md' | 'applescript' | 'skill' | 'llms_txt' | 'webmcp' | 'reminder' | 'metadata';
export interface Artifact { type: ArtifactType; name: string; personal: boolean; content: unknown }
export interface ActiveEnvironment { id: string; lastActivatedAt: number }

export class ArtifactRepository {
  constructor(private db: DatabaseSync) {}
  upsert(id: string, artifacts: Artifact[], resolve: (incoming: Artifact, previous: Artifact | undefined) => Artifact = incoming => incoming) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare('INSERT INTO environments(environment_id) VALUES(?) ON CONFLICT DO NOTHING').run(id);
      const insert = this.db.prepare(`INSERT INTO artifacts(environment_id,type,name,personal,content_json)
        VALUES(?,?,?,?,?) ON CONFLICT(environment_id,type,name,personal) DO UPDATE SET content_json=excluded.content_json`);
      const select = this.db.prepare('SELECT content_json FROM artifacts WHERE environment_id=? AND type=? AND name=? AND personal=?');
      for (const incoming of artifacts) {
        const row = select.get(id, incoming.type, incoming.name, Number(incoming.personal));
        const previous = row ? { ...incoming, content: JSON.parse(row.content_json as string) } : undefined;
        // Resolve under the write transaction so concurrent connections cannot lose merged definitions.
        const artifact = resolve(incoming, previous);
        insert.run(id, artifact.type, artifact.name, Number(artifact.personal), JSON.stringify(artifact.content));
      }
      this.db.exec('COMMIT');
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  // One transaction decides and records both the activity timestamp and the session rule:
  // a session starts when the environment has never been activated or its previous
  // activation is strictly older than the session window. Returns true for a new session.
  recordActivation(id: string, activatedAt: number, sessionWindowMs: number): boolean {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare('INSERT INTO environments(environment_id) VALUES(?) ON CONFLICT DO NOTHING').run(id);
      const previous = this.db.prepare('SELECT last_activated_at FROM environments WHERE environment_id=?').get(id)!.last_activated_at as number | null;
      const newSession = previous === null || activatedAt - previous > sessionWindowMs;
      this.db.prepare('UPDATE environments SET last_activated_at=?, activation_session_count=activation_session_count+? WHERE environment_id=?').run(activatedAt, Number(newSession), id);
      this.db.exec('COMMIT');
      return newSession;
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  lastActivatedAt(id: string): number | null | undefined {
    return this.db.prepare('SELECT last_activated_at FROM environments WHERE environment_id=?').get(id)?.last_activated_at as number | null | undefined;
  }
  activeSince(threshold: number): ActiveEnvironment[] {
    return this.db.prepare('SELECT environment_id,last_activated_at FROM environments WHERE last_activated_at >= ? ORDER BY last_activated_at DESC, environment_id').all(threshold)
      .map(row => ({ id: row.environment_id as string, lastActivatedAt: row.last_activated_at as number }));
  }
  get(id: string): Artifact[] | undefined {
    if (!this.db.prepare('SELECT 1 FROM environments WHERE environment_id=?').get(id)) return undefined;
    return this.db.prepare('SELECT type,name,personal,content_json FROM artifacts WHERE environment_id=? ORDER BY type,name,personal').all(id).map(row => ({
      type: row.type as ArtifactType, name: row.name as string, personal: row.personal === 1, content: JSON.parse(row.content_json as string),
    }));
  }
  // Bare identity only, no artifacts and no activation timestamp: lets a live-only
  // (e.g. WebMCP) environment later refresh presence on a successful call, exactly
  // like any other capability's identity record, without persisting its content.
  ensureKnown(id: string): void {
    this.db.prepare('INSERT INTO environments(environment_id) VALUES(?) ON CONFLICT DO NOTHING').run(id);
  }
  // One-time startup cleanup: WebMCP is no longer persisted, so earlier-saved rows
  // (and whatever they materialized) must not reappear as live after an upgrade.
  purgeWebMcpArtifacts(): string[] {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const ids = this.db.prepare("SELECT DISTINCT environment_id FROM artifacts WHERE type='webmcp'").all().map(row => row.environment_id as string);
      this.db.prepare("DELETE FROM artifacts WHERE type='webmcp'").run();
      this.db.exec('COMMIT');
      return ids;
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
}
