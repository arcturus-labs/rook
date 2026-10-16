import type { DatabaseSync } from 'node:sqlite';

export type ArtifactType = 'agents_md' | 'applescript' | 'skill' | 'llms_txt' | 'webmcp' | 'reminder' | 'metadata';
export interface Artifact { type: ArtifactType; name: string; personal: boolean; content: unknown }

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
  recordActivation(id: string, requestedAt: number, newSession: boolean) {
    this.db.prepare('UPDATE environments SET last_activation_requested_at=?, activation_session_count=activation_session_count+? WHERE environment_id=?').run(requestedAt, Number(newSession), id);
  }
  lastActivation(id: string): number | undefined {
    return this.db.prepare('SELECT last_activation_requested_at FROM environments WHERE environment_id=?').get(id)?.last_activation_requested_at as number | undefined;
  }
  ids(): string[] { return this.db.prepare('SELECT environment_id FROM environments ORDER BY environment_id').all().map(row => row.environment_id as string); }
  get(id: string): Artifact[] | undefined {
    if (!this.db.prepare('SELECT 1 FROM environments WHERE environment_id=?').get(id)) return undefined;
    return this.db.prepare('SELECT type,name,personal,content_json FROM artifacts WHERE environment_id=? ORDER BY type,name,personal').all(id).map(row => ({
      type: row.type as ArtifactType, name: row.name as string, personal: row.personal === 1, content: JSON.parse(row.content_json as string),
    }));
  }
}
