import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../datastore/sqlite.js';

function version2(home: string) {
  const db = new DatabaseSync(join(home, 'rook.sqlite'));
  db.exec(`CREATE TABLE environments(environment_id TEXT PRIMARY KEY NOT NULL, last_activation_requested_at INTEGER, activation_session_count INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE artifacts(environment_id TEXT NOT NULL REFERENCES environments(environment_id), type TEXT NOT NULL CHECK(type IN ('skill','llms_txt','reminder','metadata')), name TEXT NOT NULL, personal INTEGER NOT NULL CHECK(personal IN (0,1)), content_json TEXT NOT NULL CHECK(json_valid(content_json)), PRIMARY KEY(environment_id,type,name,personal));
    PRAGMA user_version=2;
    INSERT INTO environments VALUES('web:a',123456,7),('empty',NULL,0);`);
  const insert = db.prepare('INSERT INTO artifacts VALUES(?,?,?,?,?)');
  for (const type of ['skill', 'llms_txt', 'reminder', 'metadata']) for (const personal of [0, 1]) insert.run('web:a', type, type, personal, JSON.stringify({ exact: '雪', personal, type }));
  return db;
}

test('v2→v4 migration preserves exact rows, bookkeeping, primary keys, checks and foreign keys', t => {
  const home = mkdtempSync(join(tmpdir(), 'rook-migration-')); t.after(() => rmSync(home, { recursive: true, force: true }));
  const old = version2(home);
  const environments = old.prepare('SELECT * FROM environments ORDER BY environment_id').all();
  const artifacts = old.prepare('SELECT * FROM artifacts ORDER BY type,personal').all();
  old.close();
  const db = openDatabase(home); t.after(() => db.close());
  assert.equal(db.prepare('PRAGMA user_version').get()!.user_version, 4);
  assert.deepEqual(db.prepare('SELECT * FROM environments ORDER BY environment_id').all(), environments);
  assert.deepEqual(db.prepare('SELECT * FROM artifacts ORDER BY type,personal').all(), artifacts);
  const insert = db.prepare('INSERT INTO artifacts VALUES(?,?,?,?,?)');
  insert.run('web:a', 'webmcp', 'webmcp', 0, '{"type":"webmcp","tools":[]}');
  assert.throws(() => insert.run('web:a', 'webmcp', 'webmcp', 0, '{}'));
  assert.throws(() => insert.run('missing', 'webmcp', 'webmcp', 0, '{}'));
  assert.throws(() => insert.run('web:a', 'unknown', 'x', 0, '{}'));
  assert.throws(() => insert.run('web:a', 'webmcp', 'x', 2, '{}'));
  assert.throws(() => insert.run('web:a', 'webmcp', 'x', 0, 'bad-json'));
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  assert.equal(db.prepare('PRAGMA integrity_check').get()!.integrity_check, 'ok');
});

test('failed v2 migration rolls back schema/version and leaves existing data intact', t => {
  const home = mkdtempSync(join(tmpdir(), 'rook-migration-fail-')); t.after(() => rmSync(home, { recursive: true, force: true }));
  const old = version2(home);
  // SQLite authorizer-style failure is unnecessary: an occupied migration table name forces DDL failure.
  old.exec('CREATE TABLE artifacts_v4(blocker TEXT)');
  const rows = old.prepare('SELECT * FROM artifacts ORDER BY type,personal').all();
  old.close();
  assert.throws(() => openDatabase(home));
  const db = new DatabaseSync(join(home, 'rook.sqlite')); t.after(() => db.close());
  assert.equal(db.prepare('PRAGMA user_version').get()!.user_version, 2);
  assert.deepEqual(db.prepare('SELECT * FROM artifacts ORDER BY type,personal').all(), rows);
  assert.throws(() => db.prepare('INSERT INTO artifacts VALUES(?,?,?,?,?)').run('web:a', 'webmcp', 'webmcp', 0, '{}'));
});

test('v1 and unknown versions still reject without resetting stored data', t => {
  for (const version of [1, 5, 999]) {
    const home = mkdtempSync(join(tmpdir(), 'rook-migration-reject-')); t.after(() => rmSync(home, { recursive: true, force: true }));
    const old = new DatabaseSync(join(home, 'rook.sqlite'));
    old.exec(`CREATE TABLE sentinel(value TEXT); INSERT INTO sentinel VALUES('keep'); PRAGMA user_version=${version};`); old.close();
    assert.throws(() => openDatabase(home), /Unsupported database schema version/);
    const db = new DatabaseSync(join(home, 'rook.sqlite'));
    assert.equal(db.prepare('PRAGMA user_version').get()!.user_version, version);
    assert.equal(db.prepare('SELECT value FROM sentinel').get()!.value, 'keep'); db.close();
  }
});

test('copy-time migration failure rolls back created tables as well as schema version', t => {
  const home = mkdtempSync(join(tmpdir(), 'rook-migration-copy-')); t.after(() => rmSync(home, { recursive: true, force: true }));
  const old = version2(home);
  old.exec("PRAGMA ignore_check_constraints=ON; UPDATE artifacts SET content_json='corrupt';");
  old.close();
  assert.throws(() => openDatabase(home));
  const db = new DatabaseSync(join(home, 'rook.sqlite')); t.after(() => db.close());
  assert.equal(db.prepare('PRAGMA user_version').get()!.user_version, 2);
  assert.equal(db.prepare('SELECT count(*) n FROM artifacts').get()!.n, 8);
  assert.equal(db.prepare('SELECT content_json FROM artifacts LIMIT 1').get()!.content_json, 'corrupt');
  assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE name='artifacts_v4'").get(), undefined);
});

test('v3→v4 migration retains raw WebMCP rows and permits both new native types', t => {
  const home = mkdtempSync(join(tmpdir(), 'rook-native-migration-')); t.after(() => rmSync(home, { recursive: true, force: true }));
  const old = version2(home);
  old.exec("ALTER TABLE artifacts RENAME TO old_artifacts; CREATE TABLE artifacts(environment_id TEXT NOT NULL REFERENCES environments(environment_id),type TEXT NOT NULL CHECK(type IN ('skill','llms_txt','webmcp','reminder','metadata')),name TEXT NOT NULL,personal INTEGER NOT NULL CHECK(personal IN (0,1)),content_json TEXT NOT NULL CHECK(json_valid(content_json)),PRIMARY KEY(environment_id,type,name,personal)); INSERT INTO artifacts SELECT * FROM old_artifacts; DROP TABLE old_artifacts; PRAGMA user_version=3;");
  old.prepare('INSERT INTO artifacts VALUES(?,?,?,?,?)').run('web:a', 'webmcp', 'webmcp', 1, '{"type":"webmcp","tools":[]}');
  const rows = old.prepare('SELECT * FROM artifacts ORDER BY type,personal').all(); old.close();
  const db = openDatabase(home); t.after(() => db.close());
  assert.equal(db.prepare('PRAGMA user_version').get()!.user_version, 4);
  assert.deepEqual(db.prepare('SELECT * FROM artifacts ORDER BY type,personal').all(), rows);
  for (const type of ['agents_md', 'applescript']) db.prepare('INSERT INTO artifacts VALUES(?,?,?,?,?)').run('web:a', type, type, 0, '{}');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
});
