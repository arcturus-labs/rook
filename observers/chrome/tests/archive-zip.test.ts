import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { deflateRawSync } from 'node:zlib';
import { ArchiveError } from '../src/archive-stream.js';
import { readZip } from '../src/archive-zip.js';
import { maxArchiveEntries } from '../src/archive-files.js';
import { crc32, zip, type ZipEntry } from './archives.js';

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
const category = async (bytes: Uint8Array) => {
  try { await readZip(bytes); } catch (error) { assert.ok(error instanceof ArchiveError, String(error)); return error.category; }
  return 'none';
};

test('stored and deflated multi-file archives with directories and UTF-8 names', async () => {
  const archive = zip([
    { path: 'SKILL.md', data: 'skill — ✓' }, { path: 'references/', method: 0 }, { path: 'references/guide.md', data: 'guide '.repeat(100), method: 8 },
    { path: 'scripts/run.sh', data: '#!/bin/sh\n', method: 0 }, { path: 'références/é.md', data: 'accent' }, { path: 'empty.txt', data: '' },
  ]);
  const entries = await readZip(archive);
  assert.deepEqual(entries.map(entry => entry.path), ['SKILL.md', 'references/', 'references/guide.md', 'scripts/run.sh', 'références/é.md', 'empty.txt']);
  assert.equal(text(entries[0]!.bytes), 'skill — ✓');
  assert.equal(entries[1]!.directory, true);
  assert.equal(text(entries[2]!.bytes), 'guide '.repeat(100));
  assert.equal(entries[5]!.bytes.length, 0);
});
test('data descriptors and an archive comment are supported', async () => {
  const entries = await readZip(zip([{ path: 'SKILL.md', data: 'with descriptor', dataDescriptor: true }, { path: 'a.txt', data: 'a', method: 0, dataDescriptor: true }], { comment: 'built by a test' }));
  assert.deepEqual(entries.map(entry => text(entry.bytes)), ['with descriptor', 'a']);
});
test('unsupported or encrypted variants are rejected', async () => {
  const base: ZipEntry = { path: 'SKILL.md', data: 'x' };
  assert.equal(await category(zip([{ ...base, flags: 0x1 }])), 'unsupported');
  assert.equal(await category(zip([{ ...base, flags: 0x40 }])), 'unsupported');
  assert.equal(await category(zip([{ ...base, flags: 0x2000 }])), 'unsupported');
  assert.equal(await category(zip([base], { zip64Marker: true })), 'unsupported');
  assert.equal(await category(zip([base], { total: 0xffff })), 'unsupported');
  assert.equal(await category(zip([base], { disk: 1 })), 'unsupported');
  assert.equal(await category(zip([base], { centralDisk: 1 })), 'unsupported');
  // Compression methods other than stored and deflate (for example bzip2, 12).
  const bzip = Buffer.from(zip([base]));
  bzip.writeUInt16LE(12, bzip.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02])) + 10);
  assert.equal(await category(bzip), 'unsupported');
});
test('structural inconsistencies are invalid', async () => {
  const good = zip([{ path: 'SKILL.md', data: 'x' }, { path: 'a.md', data: 'y' }]);
  assert.equal(await category(good.subarray(0, good.length - 10)), 'invalid');
  assert.equal(await category(new Uint8Array(0)), 'invalid');
  assert.equal(await category(Buffer.from('PK\x03\x04 not really a zip')), 'invalid');
  assert.equal(await category(zip([{ path: 'SKILL.md', data: 'x' }], { total: 2 })), 'invalid');
  assert.equal(await category(zip([{ path: 'SKILL.md', data: 'x' }], { centralOffset: 100000 })), 'invalid');
  assert.equal(await category(zip([{ path: 'SKILL.md', data: 'x', localOffset: 99999 }])), 'invalid');
  assert.equal(await category(zip([{ path: 'SKILL.md', data: 'x', localName: 'OTHER.md' }])), 'invalid');
  // Bytes after the end-of-central-directory record that are not its comment.
  assert.equal(await category(Buffer.concat([good, Buffer.from('trailing')])), 'invalid');
});
test('overlapping entries (two central records over one local entry) are rejected', async () => {
  const one = zip([{ path: 'SKILL.md', data: 'x' }]);
  const overlap = zip([{ path: 'SKILL.md', data: 'x' }, { path: 'copy.md', data: 'x', localOffset: 0 }]);
  assert.equal(await category(one), 'none');
  assert.equal(await category(overlap), 'invalid');
});
test('CRC and size lies are detected from the actual inflated output', async () => {
  assert.equal(await category(zip([{ path: 'SKILL.md', data: 'real contents', crc: 123 }])), 'invalid');
  assert.equal(await category(zip([{ path: 'SKILL.md', data: 'real contents', declaredSize: 3 }])), 'invalid');
  assert.equal(await category(zip([{ path: 'SKILL.md', data: 'real contents', declaredSize: 400 }])), 'invalid');
  assert.equal(await category(zip([{ path: 'SKILL.md', data: 'real contents', method: 0, declaredSize: 3 }])), 'invalid');
  // Declared small but really huge: cut off at the declared size, never fully inflated.
  // The lie is the problem, so it is invalid rather than a bomb.
  const huge = Buffer.alloc(50 * 1024 * 1024);
  const started = performance.now();
  assert.equal(await category(zip([{ path: 'SKILL.md', raw: deflateRawSync(huge), declaredSize: 10, crc: crc32(huge.subarray(0, 10)) }])), 'invalid');
  assert.ok(performance.now() - started < 2000);
});
test('bombs are cut off by declared sizes, caps and the expansion ratio', async () => {
  const huge = Buffer.alloc(100 * 1024 * 1024);
  assert.equal(await category(zip([{ path: 'big.txt', data: huge }])), 'bomb');
  assert.equal(await category(zip(Array.from({ length: maxArchiveEntries + 1 }, (_, index) => ({ path: `f${index}.txt`, data: 'x' })))), 'bomb');
  // Many files that each fit but together exceed the unpacked or ratio allowance.
  const slab = Buffer.alloc(200 * 1024, 0x61);
  assert.equal(await category(zip(Array.from({ length: 4 }, (_, index) => ({ path: `slab${index}.txt`, data: slab })))), 'bomb');
  // A stored entry's declared size cannot exceed what the archive holds.
  assert.equal(await category(zip([{ path: 'SKILL.md', data: 'abc', method: 0, declaredSize: 60000 }])), 'invalid');
});
test('names must be strict UTF-8 and the central name must match the local one', async () => {
  const bad = Buffer.from(zip([{ path: 'SKILL.md', data: 'x' }]));
  const index = bad.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02])) + 46;
  bad[index] = 0xff;
  assert.equal(await category(bad), 'unsafe');
});
test('Unix links, devices and FIFOs recorded in the mode bits are rejected, regular files and directories are not', async () => {
  for (const mode of [0o120777, 0o020644, 0o060644, 0o010644, 0o140755]) {
    assert.equal(await category(zip([{ path: 'SKILL.md', data: 'x' }, { path: 'odd', data: 'SKILL.md', unixMode: mode }])), 'unsafe', mode.toString(8));
  }
  assert.equal(await category(zip([{ path: 'SKILL.md', data: 'x', unixMode: 0o100644 }, { path: 'bin/', unixMode: 0o040755 }, { path: 'bin/run.sh', data: 'x', unixMode: 0o100755 }])), 'none');
});
test('the aborted category is reported for a cancelled extraction', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(readZip(zip([{ path: 'SKILL.md', data: 'x' }]), controller.signal), (error: unknown) => error instanceof ArchiveError && error.category === 'aborted');
});
