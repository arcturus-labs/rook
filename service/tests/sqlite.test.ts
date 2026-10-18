import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../datastore/sqlite.js';

test('a fresh database gets the v5 schema, its activity index and every column constraint', t => {
  const home = mkdtempSync(join(tmpdir(), 'rook-schema-')); t.after(() => rmSync(home, { recursive: true, force: true }));
  const db = openDatabase(home); t.after(() => db.close());
  assert.equal(db.prepare('PRAGMA user_version').get()!.user_version, 5);
  assert.deepEqual(db.prepare('SELECT name FROM pragma_table_info(?)').all('environments').map(row => row.name),
    ['environment_id', 'last_activated_at', 'activation_session_count']);
  // Listing filters and orders by activation time on every poll.
  assert.deepEqual(db.prepare('SELECT name FROM pragma_index_info(?)').all('environments_activity').map(column => column.name), ['last_activated_at']);
  db.prepare('INSERT INTO environments(environment_id,last_activated_at) VALUES(?,?)').run('web:a', 123456);
  const insert = db.prepare('INSERT INTO artifacts VALUES(?,?,?,?,?)');
  for (const type of ['skill', 'llms_txt', 'webmcp', 'agents_md', 'applescript', 'reminder', 'metadata']) insert.run('web:a', type, type, 0, '{}');
  assert.throws(() => insert.run('web:a', 'unknown', 'x', 0, '{}'));
  assert.throws(() => insert.run('web:a', 'skill', 'x', 2, '{}'));
  assert.throws(() => insert.run('web:a', 'skill', 'x', 0, 'bad-json'));
  assert.throws(() => insert.run('missing', 'skill', 'x', 0, '{}'));
  assert.throws(() => insert.run('web:a', 'skill', 'skill', 0, '{}'));
  assert.throws(() => db.prepare('INSERT INTO environments(environment_id) VALUES(?)').run('web:a'));
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  assert.equal(db.prepare('PRAGMA integrity_check').get()!.integrity_check, 'ok');
});

test('reopening a v5 database keeps its rows; every other version fails with reset guidance', t => {
  const home = mkdtempSync(join(tmpdir(), 'rook-schema-reopen-')); t.after(() => rmSync(home, { recursive: true, force: true }));
  const created = openDatabase(home);
  created.prepare('INSERT INTO environments(environment_id,last_activated_at,activation_session_count) VALUES(?,?,?)').run('web:a', 123456, 7);
  created.close();
  const reopened = openDatabase(home); t.after(() => reopened.close());
  assert.deepEqual(reopened.prepare('SELECT * FROM environments').all().map(row => ({ ...row })), [{ environment_id: 'web:a', last_activated_at: 123456, activation_session_count: 7 }]);
  // Earlier schemas are not migrated: the database is reset by hand.
  for (const version of [1, 2, 3, 4, 6, 999]) {
    const older = mkdtempSync(join(tmpdir(), 'rook-schema-reject-')); t.after(() => rmSync(older, { recursive: true, force: true }));
    const db = new DatabaseSync(join(older, 'rook.sqlite'));
    db.exec(`CREATE TABLE sentinel(value TEXT); INSERT INTO sentinel VALUES('keep'); PRAGMA user_version=${version};`); db.close();
    assert.throws(() => openDatabase(older), /Unsupported database schema version; stop Rook and reset rook\.sqlite/);
    const kept = new DatabaseSync(join(older, 'rook.sqlite'));
    assert.equal(kept.prepare('PRAGMA user_version').get()!.user_version, version);
    assert.equal(kept.prepare('SELECT value FROM sentinel').get()!.value, 'keep'); kept.close();
  }
});
