import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

function artifactsTable(name: 'artifacts' | 'artifacts_v3') {
  return `CREATE TABLE ${name}(
    environment_id TEXT NOT NULL REFERENCES environments(environment_id),
    type TEXT NOT NULL CHECK(type IN ('skill','llms_txt','webmcp','reminder','metadata')),
    name TEXT NOT NULL,
    personal INTEGER NOT NULL CHECK(personal IN (0,1)),
    content_json TEXT NOT NULL CHECK(json_valid(content_json)),
    PRIMARY KEY(environment_id,type,name,personal)
  );`;
}

export function openDatabase(home: string): DatabaseSync {
  const db = new DatabaseSync(join(home, 'rook.sqlite'));
  try {
    db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
    db.exec('BEGIN IMMEDIATE');
    try {
      const version = db.prepare('PRAGMA user_version').get()!.user_version as number;
      if (![0, 2, 3].includes(version)) throw new Error('Unsupported database schema version; stop Rook and reset rook.sqlite, rook.sqlite-wal and rook.sqlite-shm, then reload observers/seeds');
      if (version === 0) {
        db.exec('CREATE TABLE environments(environment_id TEXT PRIMARY KEY NOT NULL, last_activation_requested_at INTEGER, activation_session_count INTEGER NOT NULL DEFAULT 0);');
        db.exec(artifactsTable('artifacts'));
      } else if (version === 2) {
        // The only supported upgrade: widen the artifact-type CHECK, retaining exact raw rows.
        // v2 has no secondary indexes/triggers; its composite PK and FK are recreated above.
        db.exec(artifactsTable('artifacts_v3'));
        db.exec(`INSERT INTO artifacts_v3 SELECT environment_id,type,name,personal,content_json FROM artifacts;
          DROP TABLE artifacts;
          ALTER TABLE artifacts_v3 RENAME TO artifacts;`);
      }
      db.exec('PRAGMA user_version=3; COMMIT;');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    return db;
  } catch (error) { db.close(); throw error; }
}
