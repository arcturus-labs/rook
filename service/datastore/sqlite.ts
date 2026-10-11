import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

export function openDatabase(home: string): DatabaseSync {
  const db = new DatabaseSync(join(home, 'rook.sqlite'));
  try {
    db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
    const version = db.prepare('PRAGMA user_version').get()!.user_version as number;
    if (version !== 0 && version !== 2) throw new Error('Unsupported database schema version; stop Rook and reset rook.sqlite, rook.sqlite-wal and rook.sqlite-shm, then reload observers/seeds');
    if (version === 0) db.exec(`
      BEGIN IMMEDIATE;
      CREATE TABLE environments(environment_id TEXT PRIMARY KEY NOT NULL, last_activation_requested_at INTEGER, activation_session_count INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE artifacts(
        environment_id TEXT NOT NULL REFERENCES environments(environment_id),
        type TEXT NOT NULL CHECK(type IN ('skill','llms_txt','reminder','metadata')),
        name TEXT NOT NULL,
        personal INTEGER NOT NULL CHECK(personal IN (0,1)),
        content_json TEXT NOT NULL CHECK(json_valid(content_json)),
        PRIMARY KEY(environment_id,type,name,personal)
      );
      PRAGMA user_version=2;
      COMMIT;
    `);
    return db;
  } catch (error) { db.close(); throw error; }
}
