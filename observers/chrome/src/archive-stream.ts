// Bounded decompression for published skill archives. Declared sizes inside an
// archive are attacker-controlled, so output is counted as it is produced and
// the stream is cancelled at the cap rather than inflated and then measured.
export type ArchiveCategory = 'invalid' | 'unsafe' | 'binary' | 'bomb' | 'unsupported' | 'aborted';
// Carries only a category: archive paths, names and parser messages are
// attacker-controlled content and never reach diagnostics.
export class ArchiveError extends Error {
  constructor(readonly category: ArchiveCategory) { super('Archive rejected'); }
}
// Real skill archives expand about 3:1, so anything past 20:1 plus a small
// allowance for tiny archives is treated as a bomb whatever its absolute size.
export const expansionRatio = 20;
export const expansionSlackBytes = 65_536;
export const expansionAllowance = (compressedBytes: number) => expansionRatio * compressedBytes + expansionSlackBytes;

export async function inflate(bytes: Uint8Array, format: 'gzip' | 'deflate-raw', maxOutput: number, signal?: AbortSignal): Promise<Uint8Array> {
  if (signal?.aborted) throw new ArchiveError('aborted');
  const stream = new DecompressionStream(format);
  const writer = stream.writable.getWriter();
  // Corrupt input rejects the write side as well as the read side; the read
  // loop reports it, so the write side's rejection must not go unhandled.
  const written = writer.write(bytes as unknown as Uint8Array<ArrayBuffer>).then(() => writer.close()).catch(() => {});
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      if (signal?.aborted) throw new ArchiveError('aborted');
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxOutput) throw new ArchiveError('bomb');
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    await writer.abort().catch(() => {});
    throw error instanceof ArchiveError ? error : new ArchiveError('invalid');
  } finally { await written; }
  const output = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.byteLength; }
  return output;
}

// Decompression and parsing are CPU work in a shared service worker, and every
// hierarchy level runs its own download pool, so extraction is limited across
// all levels at once. Nothing is retained between extractions.
export const maxConcurrentExtractions = 2;
let running = 0;
const waiting: (() => void)[] = [];
export async function withExtractionSlot<T>(work: () => Promise<T>): Promise<T> {
  if (running >= maxConcurrentExtractions) await new Promise<void>(resolve => waiting.push(resolve));
  else running++;
  try { return await work(); }
  finally {
    const next = waiting.shift();
    if (next) next(); else running--;
  }
}
