import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { deflateRawSync, gzipSync } from 'node:zlib';
import { ArchiveError, expansionAllowance, inflate, withExtractionSlot, maxConcurrentExtractions } from '../src/archive-stream.js';

const category = async (promise: Promise<unknown>) => {
  try { await promise; } catch (error) { assert.ok(error instanceof ArchiveError, String(error)); return error.category; }
  return 'none';
};

test('gzip and raw deflate return exactly the original bytes', async () => {
  const original = Buffer.from('Exact bytes — ✓ \u0000 and more.'.repeat(50));
  assert.deepEqual(Buffer.from(await inflate(gzipSync(original), 'gzip', 1 << 20)), original);
  assert.deepEqual(Buffer.from(await inflate(deflateRawSync(original), 'deflate-raw', 1 << 20)), original);
  assert.equal((await inflate(gzipSync(Buffer.alloc(0)), 'gzip', 10)).length, 0);
});
test('output past the cap cancels the stream with the bomb category instead of inflating it all', async () => {
  const bomb = gzipSync(Buffer.alloc(200 * 1024 * 1024));
  assert.ok(bomb.length < 1_000_000);
  const started = performance.now();
  assert.equal(await category(inflate(bomb, 'gzip', 64 * 1024)), 'bomb');
  assert.ok(performance.now() - started < 2000, 'cap must stop work early');
  // Exactly at the cap is allowed; one byte more is not.
  const exact = gzipSync(Buffer.alloc(1000));
  assert.equal((await inflate(exact, 'gzip', 1000)).length, 1000);
  assert.equal(await category(inflate(exact, 'gzip', 999)), 'bomb');
  assert.equal(await category(inflate(deflateRawSync(Buffer.alloc(10_000_000)), 'deflate-raw', 4096)), 'bomb');
});
test('the expansion allowance is 20 times the compressed size plus 64 KiB', () => {
  assert.equal(expansionAllowance(0), 65_536);
  assert.equal(expansionAllowance(1000), 20_000 + 65_536);
});
test('truncated, garbage and trailing-garbage streams are invalid, concatenated members are all counted', async () => {
  const good = gzipSync(Buffer.from('hello world'.repeat(100)));
  assert.equal(await category(inflate(good.subarray(0, good.length - 6), 'gzip', 1 << 20)), 'invalid');
  assert.equal(await category(inflate(Buffer.from('not gzip at all'), 'gzip', 1 << 20)), 'invalid');
  assert.equal(await category(inflate(Buffer.concat([good, Buffer.from('trailing junk')]), 'gzip', 1 << 20)), 'invalid');
  const members = Buffer.concat([gzipSync(Buffer.alloc(600)), gzipSync(Buffer.alloc(600))]);
  assert.equal((await inflate(members, 'gzip', 1200)).length, 1200);
  assert.equal(await category(inflate(members, 'gzip', 1100)), 'bomb');
  assert.equal(await category(inflate(Buffer.from([0x78, 0x9c, 0xff]), 'deflate-raw', 100)), 'invalid');
});
test('an aborted signal stops decompression with the aborted category', async () => {
  const controller = new AbortController();
  controller.abort();
  assert.equal(await category(inflate(gzipSync(Buffer.from('x'.repeat(100))), 'gzip', 1 << 20, controller.signal)), 'aborted');
});
test('extractions never run more than the global limit at once and always release their slot', async () => {
  assert.equal(maxConcurrentExtractions, 2);
  let active = 0;
  let peak = 0;
  const work = async (fail: boolean) => withExtractionSlot(async () => {
    active++; peak = Math.max(peak, active);
    await new Promise(resolve => setTimeout(resolve, 5));
    active--;
    if (fail) throw new Error('boom');
    return 1;
  });
  const results = await Promise.allSettled(Array.from({ length: 10 }, (_, index) => work(index % 3 === 0)));
  assert.equal(results.length, 10);
  assert.ok(peak <= maxConcurrentExtractions && peak > 0, `peak ${peak}`);
  assert.equal(active, 0);
  assert.equal(await work(false), 1);
});
