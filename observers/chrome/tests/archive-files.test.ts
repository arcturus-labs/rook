import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { ArchiveError } from '../src/archive-stream.js';
import { archiveFiles, decodeName, maxArchiveEntries, maxFileBytes, maxPathBytes, maxUnpackedBytes, type ArchiveEntry } from '../src/archive-files.js';
import { skillData } from '../../../service/services/artifact/validation.js';
import { skillDocument } from './skills.js';

const encode = (text: string | Uint8Array) => typeof text === 'string' ? new TextEncoder().encode(text) : text;
const file = (path: string, data: string | Uint8Array = 'text'): ArchiveEntry => ({ path, directory: false, bytes: encode(data) });
const directory = (path: string): ArchiveEntry => ({ path, directory: true, bytes: new Uint8Array() });
const skill = file('SKILL.md', skillDocument('alpha'));
const category = (entries: ArchiveEntry[]) => {
  try { archiveFiles(entries); } catch (error) { assert.ok(error instanceof ArchiveError); return error.category; }
  return 'none';
};

test('bounds are the documented constants', () => {
  assert.equal(maxUnpackedBytes, 512 * 1024);
  assert.equal(maxFileBytes, 256 * 1024);
  assert.equal(maxArchiveEntries, 256);
  assert.equal(maxPathBytes, 512);
});
test('a skill directory becomes a path-preserving text file map and directories are dropped', () => {
  const files = archiveFiles([directory('references/'), skill, file('references/guide.md', '# Guide — ✓\n'), file('scripts/run.sh', '#!/bin/sh\necho hi\n'), file('./assets/a.txt', 'a'), directory('./')]);
  assert.deepEqual(Object.keys(files).sort(), ['SKILL.md', 'assets/a.txt', 'references/guide.md', 'scripts/run.sh']);
  assert.equal(files['scripts/run.sh'], '#!/bin/sh\necho hi\n');
  assert.equal(files['references/guide.md'], '# Guide — ✓\n');
  // Everything accepted passes the environment API's own validation.
  assert.equal(skillData(files).name, 'alpha');
});
test('file bytes are kept exactly, including a byte-order mark and CRLF', () => {
  const bom = new Uint8Array([0xef, 0xbb, 0xbf, 0x61, 0x0d, 0x0a]);
  assert.equal(archiveFiles([skill, file('notes.txt', bom)])['notes.txt'], '\ufeffa\r\n');
});
test('unsafe paths reject the whole skill', () => {
  const unsafe = ['../escape.md', 'a/../../escape.md', 'a/../b.md', '/abs.md', '//abs.md', 'a//b.md', 'a/./b.md', '././a.md', 'a\\b.md', 'C:/x.md', 'c:x.md', 'a:b.md',
    'bell\x07.md', 'nul\x00.md', 'del\x7f.md', 'tab\t.md', 'trailing-dot./x.md', 'x/trailing-space /a.md', 'x/dot.', '', '.', '..', 'a/', ' ', 'a'.repeat(256) + '.md',
    'dir/' + 'é'.repeat(128), 'lone\ud800.md', ('a/'.repeat(260) + 'b.md')];
  for (const path of unsafe) {
    assert.equal(category([skill, file(path)]), 'unsafe', JSON.stringify(path));
  }
  // The same limits hold for directories, whose names could otherwise smuggle a traversal.
  assert.equal(category([skill, directory('../x/')]), 'unsafe');
  assert.equal(category([skill, directory('/x/')]), 'unsafe');
  assert.equal(category([skill, directory('/')]), 'unsafe');
});
test('exactly one leading ./ is normalized and a 255-byte segment is the longest allowed', () => {
  assert.deepEqual(Object.keys(archiveFiles([file('./SKILL.md', skillDocument('alpha'))])), ['SKILL.md']);
  assert.equal(category([skill, file('././a.md')]), 'unsafe');
  assert.deepEqual(Object.keys(archiveFiles([skill, file('a'.repeat(255))])).length, 2);
  assert.equal(category([skill, file('é'.repeat(128))]), 'unsafe');
});
test('duplicates, case and Unicode collisions, and file/directory conflicts are rejected', () => {
  assert.equal(category([skill, file('a.md', '1'), file('a.md', '2')]), 'unsafe');
  assert.equal(category([skill, file('A.md'), file('a.md')]), 'unsafe');
  assert.equal(category([skill, file('caf\u00e9.md'), file('cafe\u0301.md')]), 'unsafe');
  assert.equal(category([skill, file('docs'), file('docs/a.md')]), 'unsafe');
  assert.equal(category([skill, file('docs/a.md'), file('Docs')]), 'unsafe');
  assert.equal(category([skill, directory('refs/'), file('refs')]), 'unsafe');
  // A repeated directory entry is harmless.
  assert.equal(Object.keys(archiveFiles([skill, directory('refs/'), directory('refs/'), file('refs/a.md')])).length, 2);
  // Case-folding the root file name still leaves a missing SKILL.md.
  assert.equal(category([file('skill.md', skillDocument('alpha'))]), 'invalid');
});
test('SKILL.md must exist exactly at the root, without a wrapper directory', () => {
  assert.equal(category([]), 'invalid');
  assert.equal(category([file('a.md')]), 'invalid');
  assert.equal(category([file('Skill.md', skillDocument('alpha'))]), 'invalid');
  assert.equal(category([file('alpha/SKILL.md', skillDocument('alpha')), file('alpha/references/a.md')]), 'invalid');
});
test('non-UTF-8 and NUL-containing files reject the skill with the binary category', () => {
  for (const bytes of [new Uint8Array([0xff, 0xfe, 0x00]), new Uint8Array([0x89, 0x50, 0x4e, 0x47]), encode('has\u0000nul'), new Uint8Array([0xc0, 0xaf]), new Uint8Array([0xed, 0xa0, 0x80])]) {
    assert.equal(category([skill, file('assets/logo.bin', bytes)]), 'binary');
  }
  assert.equal(category([file('SKILL.md', new Uint8Array([0xff]))]), 'binary');
  // Invalid text is binary even when its path would also be unsafe elsewhere; either way the skill is gone.
  assert.notEqual(category([skill, file('../x', new Uint8Array([0xff]))]), 'none');
});
test('file, total and entry-count caps reject oversized skills', () => {
  assert.equal(category([skill, file('big.txt', 'a'.repeat(maxFileBytes + 1))]), 'bomb');
  assert.equal(Object.keys(archiveFiles([skill, file('big.txt', 'a'.repeat(maxFileBytes))])).length, 2);
  const chunk = 'a'.repeat(maxFileBytes);
  assert.equal(category([skill, file('one.txt', chunk), file('two.txt', chunk), file('three.txt', 'b')]), 'bomb');
  assert.equal(category([skill, ...Array.from({ length: maxArchiveEntries }, (_, index) => file(`f${index}.txt`, ''))]), 'bomb');
  assert.equal(category([skill, ...Array.from({ length: maxArchiveEntries }, (_, index) => directory(`d${index}/`))]), 'bomb');
});
test('names decode as strict UTF-8 only', () => {
  assert.equal(decodeName(new TextEncoder().encode('références/é.md')), 'références/é.md');
  for (const bytes of [new Uint8Array([0xff]), new Uint8Array([0xc3]), new Uint8Array([0xed, 0xa0, 0x80])]) {
    assert.throws(() => decodeName(bytes), (error: unknown) => error instanceof ArchiveError && error.category === 'unsafe');
  }
});
test('error objects expose a category only, never paths or content', () => {
  try { archiveFiles([skill, file('secret-marker/../x')]); assert.fail('expected rejection'); }
  catch (error) { assert.doesNotMatch(JSON.stringify(error) + String((error as Error).message) + (error as Error).stack?.split('\n')[0], /secret-marker/); }
});
test('oracle: any file map accepted here is accepted by the service validator', () => {
  const alphabet = ['a', 'B', 'é', 'e\u0301', '.', '..', '/', '/', ' ', '\\', ':', '\0', '\u007f', '-', 'x'.repeat(3), '\ud800'];
  let seed = 12345;
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff);
  let accepted = 0;
  for (let round = 0; round < 3000; round++) {
    const entries = [skill];
    for (let count = next() % 4; count >= 0; count--) {
      let path = '';
      for (let length = 1 + next() % 6; length > 0; length--) path += alphabet[next() % alphabet.length];
      entries.push(next() % 5 === 0 ? directory(path + '/') : file(path, next() % 7 === 0 ? new Uint8Array([0xff]) : 'x'));
    }
    let files: Record<string, string>;
    try { files = archiveFiles(entries); } catch (error) { assert.ok(error instanceof ArchiveError); continue; }
    accepted++;
    assert.doesNotThrow(() => skillData(files), JSON.stringify(Object.keys(files)));
  }
  assert.ok(accepted > 100, `only ${accepted} random skills were accepted`);
});
