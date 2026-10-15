import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { ArchiveError } from '../src/archive-stream.js';
import { readTar } from '../src/archive-tar.js';
import { maxArchiveEntries } from '../src/archive-files.js';
import { paxRecords, tar, type TarEntry } from './archives.js';

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
const category = (bytes: Uint8Array) => {
  try { readTar(bytes); } catch (error) { assert.ok(error instanceof ArchiveError); return error.category; }
  return 'none';
};
const names = (bytes: Uint8Array) => readTar(bytes).map(entry => entry.path);

test('GNU-style archives with directory entries and block padding (Evil Martians shape)', () => {
  const archive = tar([
    { path: 'SKILL.md', data: 'skill', format: 'gnu' }, { path: 'assets/', format: 'gnu' }, { path: 'assets/a.txt', data: 'A', format: 'gnu' },
    { path: 'reference/', format: 'gnu' }, { path: 'reference/guide.md', data: 'guide', format: 'gnu' },
  ], { blockPad: 10240 });
  assert.equal(archive.length % 10240, 0);
  const entries = readTar(archive);
  assert.deepEqual(names(archive), ['SKILL.md', 'assets/', 'assets/a.txt', 'reference/', 'reference/guide.md']);
  assert.equal(text(entries[2]!.bytes), 'A');
  assert.equal(entries[1]!.directory, true);
});
test('POSIX ustar archives without directory entries and with deep paths (Cloudflare shape)', () => {
  const deep = 'references/a/b/c/d/e/f/g/h/i/j/k/l/m/n/o/p/q/r/s/t/u/v/w/x/y/z/long-file-name.md';
  assert.ok(deep.length < 100);
  assert.deepEqual(names(tar([{ path: 'SKILL.md', data: 's' }, { path: deep, data: 'deep' }])), ['SKILL.md', deep]);
});
test('a ustar prefix is joined to the name and an unsafe composition is still caught downstream', () => {
  const entries = readTar(tar([{ path: 'file.md', prefix: 'long/dir', data: 'p' }]));
  assert.equal(entries[0]!.path, 'long/dir/file.md');
  // GNU headers keep other data where ustar keeps the prefix, so those bytes are never a path.
  assert.equal(readTar(tar([{ path: 'file.md', prefix: 'x', format: 'gnu', data: 'p' }]))[0]!.path, 'file.md');
});
test('leading ./ names and the ./ root directory entry pass through for path policy', () => {
  assert.deepEqual(names(tar([{ path: './' }, { path: './SKILL.md', data: 's' }])), ['./', './SKILL.md']);
});
test('pax extended headers supply a long path and size for the next entry only', () => {
  const long = 'references/' + 'x'.repeat(150) + '.md';
  const archive = tar([
    { path: 'PaxHeader', type: 'x', data: paxRecords({ path: long, mtime: '1.5', 'SCHILY.xattr.user.a': 'b' }) },
    { path: 'short', data: 'first' }, { path: 'second.md', data: 'second' },
  ]);
  assert.deepEqual(names(archive), [long, 'second.md']);
  const sized = tar([{ path: 'PaxHeader', type: 'x', data: paxRecords({ size: '5' }) }, { path: 'a.md', data: 'hello', size: 0 }]);
  assert.equal(text(readTar(sized)[0]!.bytes), 'hello');
  // A pax size that disagrees with the data would desynchronize the stream.
  assert.equal(category(tar([{ path: 'PaxHeader', type: 'x', data: paxRecords({ size: '9999' }) }, { path: 'a.md', data: 'hello' }])), 'invalid');
  assert.equal(category(tar([{ path: 'PaxHeader', type: 'x', data: Buffer.from('99 path=oops\n') }, { path: 'a', data: 'x' }])), 'invalid');
  assert.equal(category(tar([{ path: 'PaxHeader', type: 'x', data: Buffer.from('5 pathmissing-separator\n') }, { path: 'a', data: 'x' }])), 'invalid');
  assert.equal(category(tar([{ path: 'PaxHeader', type: 'x', data: paxRecords({ path: 'a.md' }) }])), 'invalid');
});
test('a pax global header is tolerated unless it carries path, size or linkpath', () => {
  const global = (records: Record<string, string>) => tar([{ path: 'pax_global_header', type: 'g', data: paxRecords(records) }, { path: 'SKILL.md', data: 's' }]);
  assert.deepEqual(names(global({ comment: '52c5a7b5f2d1' })), ['SKILL.md']);
  for (const key of ['path', 'size', 'linkpath']) assert.equal(category(global({ [key]: 'x' })), 'invalid', key);
});
test('GNU long names apply to the next entry only', () => {
  const long = 'references/' + 'y'.repeat(200) + '.md';
  const archive = tar([{ path: '././@LongLink', type: 'L', data: long + '\0' }, { path: 'truncated', data: 'a' }, { path: 'next.md', data: 'b' }]);
  assert.deepEqual(names(archive), [long, 'next.md']);
  assert.equal(category(tar([{ path: '././@LongLink', type: 'L', data: 'a\0' }, { path: '././@LongLink', type: 'L', data: 'b\0' }, { path: 'x', data: 'x' }])), 'invalid');
  assert.equal(category(tar([{ path: '././@LongLink', type: 'L', data: 'dangling\0' }])), 'invalid');
});
test('links, devices, fifos, sparse and exotic types reject the whole archive', () => {
  for (const [type, expected] of [['1', 'unsafe'], ['2', 'unsafe'], ['3', 'unsafe'], ['4', 'unsafe'], ['6', 'unsafe'], ['7', 'unsafe'], ['S', 'invalid'], ['K', 'invalid'], ['D', 'invalid'], ['M', 'invalid'], ['V', 'invalid'], ['Z', 'invalid']] as const) {
    assert.equal(category(tar([{ path: 'SKILL.md', data: 's' }, { path: 'odd', type, link: 'SKILL.md' }])), expected, type);
  }
  // Links pointing outside or inside the skill are equally refused.
  assert.equal(category(tar([{ path: 'out', type: '2', link: '../../etc/passwd' }])), 'unsafe');
  assert.equal(category(tar([{ path: 'in', type: '1', link: 'SKILL.md' }])), 'unsafe');
});
test('malformed structure is rejected: checksum, magic, size, termination, trailing data, base-256 sizes', () => {
  const good = tar([{ path: 'SKILL.md', data: 's' }]);
  assert.deepEqual(names(good), ['SKILL.md']);
  assert.equal(category(tar([{ path: 'SKILL.md', data: 's', badChecksum: true }])), 'invalid');
  assert.equal(category(tar([{ path: 'SKILL.md', data: 's' }], { terminate: false })), 'invalid');
  assert.equal(category(tar([{ path: 'SKILL.md', data: 's' }], { trailing: Buffer.from('junk') })), 'invalid');
  assert.equal(category(good.subarray(0, 600)), 'invalid');
  assert.equal(category(good.subarray(0, 100)), 'invalid');
  assert.equal(category(new Uint8Array(0)), 'invalid');
  assert.equal(category(tar([{ path: 'a', data: 'hello', size: 5000 }])), 'invalid');
  const magic = Buffer.from(good);
  magic.write('nonsense', 257, 'latin1');
  assert.equal(category(magic), 'invalid');
  const base256 = Buffer.from(good);
  base256[124] = 0x80;
  assert.equal(category(base256), 'invalid');
  // A zero block followed by a non-zero block is not an end marker.
  const split = Buffer.concat([good.subarray(0, 1024), Buffer.alloc(512), good.subarray(0, 512)]);
  assert.equal(category(split), 'invalid');
});
test('declared sizes are bounded before data is touched and entry counts are capped', () => {
  assert.equal(category(tar([{ path: 'big', size: 1 << 30 }])), 'bomb');
  const many = tar(Array.from({ length: maxArchiveEntries + 1 }, (_, index) => ({ path: `d${index}/` })));
  assert.equal(category(many), 'bomb');
  const small: TarEntry[] = Array.from({ length: maxArchiveEntries }, (_, index) => ({ path: `f${index}.txt`, data: 'x' }));
  assert.equal(readTar(tar(small)).length, maxArchiveEntries);
  assert.equal(category(tar([...small, { path: 'one-more.txt' }])), 'bomb');
});
test('non-UTF-8 names are unsafe', () => {
  assert.equal(category(tar([{ path: 'x', rawName: new Uint8Array([0xff, 0xfe]) }])), 'unsafe');
});
test('a file path is returned with its bytes untouched', () => {
  const bytes = new Uint8Array([0, 1, 2, 255]);
  assert.deepEqual(readTar(tar([{ path: 'b.bin', data: bytes }]))[0]!.bytes, bytes);
});
