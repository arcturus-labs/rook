import { ArchiveError, expansionAllowance, inflate } from './archive-stream.js';
import { decodeName, maxArchiveEntries, maxFileBytes, maxUnpackedBytes, type ArchiveEntry } from './archive-files.js';

const endSignature = 0x06054b50;
const centralSignature = 0x02014b50;
const localSignature = 0x04034b50;
const zip64LocatorSignature = 0x07064b50;
const endSize = 22;
const centralSize = 46;
const localSize = 30;
const maxComment = 0xffff;

interface Member { name: string; method: number; crc: number; compressed: number; size: number; offset: number; nameBytes: Uint8Array }

// Reads a ZIP archive into entries. The central directory is the authority; a
// local header that disagrees with it, ranges that overlap or leave the archive,
// encryption, ZIP64, multi-disk archives, links recorded in Unix mode bits and
// any size or CRC that the actual inflated output contradicts reject the whole
// archive. Declared sizes are only early hints: output is counted while it is
// produced and cut off at the declared size.
export async function readZip(bytes: Uint8Array, signal?: AbortSignal): Promise<ArchiveEntry[]> {
  if (signal?.aborted) throw new ArchiveError('aborted');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = findEnd(bytes, view);
  const members = readDirectory(bytes, view, end);
  checkRanges(bytes, view, members, end.directoryOffset);
  const allowance = expansionAllowance(bytes.length);
  const entries: ArchiveEntry[] = [];
  let total = 0;
  for (const member of members) {
    const directory = member.name.endsWith('/');
    if (directory && member.size) throw new ArchiveError('invalid');
    if (member.size > maxFileBytes) throw new ArchiveError('bomb');
    total += member.size;
    if (total > maxUnpackedBytes || total > allowance) throw new ArchiveError('bomb');
    const start = member.offset + localSize + view.getUint16(member.offset + 26, true) + view.getUint16(member.offset + 28, true);
    const stored = bytes.subarray(start, start + member.compressed);
    let data: Uint8Array;
    if (member.method === 0) {
      if (member.compressed !== member.size) throw new ArchiveError('invalid');
      data = new Uint8Array(stored);
    } else {
      try { data = await inflate(stored, 'deflate-raw', member.size, signal); }
      // Output past the declared size is a lying header, not a size limit.
      catch (error) { throw error instanceof ArchiveError && error.category === 'bomb' ? new ArchiveError('invalid') : error; }
    }
    if (signal?.aborted) throw new ArchiveError('aborted');
    if (data.length !== member.size || crc32(data) !== member.crc) throw new ArchiveError('invalid');
    entries.push({ path: member.name, directory, bytes: data });
  }
  return entries;
}
interface End { entries: number; directorySize: number; directoryOffset: number }
function findEnd(bytes: Uint8Array, view: DataView): End {
  const lowest = Math.max(0, bytes.length - endSize - maxComment);
  for (let position = bytes.length - endSize; position >= lowest; position--) {
    if (view.getUint32(position, true) !== endSignature || position + endSize + view.getUint16(position + 20, true) !== bytes.length) continue;
    const disk = view.getUint16(position + 4, true);
    const directoryDisk = view.getUint16(position + 6, true);
    const onDisk = view.getUint16(position + 8, true);
    const entries = view.getUint16(position + 10, true);
    const directorySize = view.getUint32(position + 12, true);
    const directoryOffset = view.getUint32(position + 16, true);
    if (entries === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff || (position >= 20 && view.getUint32(position - 20, true) === zip64LocatorSignature)) throw new ArchiveError('unsupported');
    if (disk || directoryDisk) throw new ArchiveError('unsupported');
    if (onDisk !== entries || directoryOffset + directorySize > position) throw new ArchiveError('invalid');
    if (entries > maxArchiveEntries) throw new ArchiveError('bomb');
    return { entries, directorySize, directoryOffset };
  }
  throw new ArchiveError('invalid');
}
function readDirectory(bytes: Uint8Array, view: DataView, end: End): Member[] {
  const members: Member[] = [];
  let position = end.directoryOffset;
  const limit = end.directoryOffset + end.directorySize;
  for (let index = 0; index < end.entries; index++) {
    if (position + centralSize > limit || view.getUint32(position, true) !== centralSignature) throw new ArchiveError('invalid');
    const madeBy = view.getUint16(position + 4, true);
    const flags = view.getUint16(position + 8, true);
    const method = view.getUint16(position + 10, true);
    const compressed = view.getUint32(position + 20, true);
    const size = view.getUint32(position + 24, true);
    const nameLength = view.getUint16(position + 28, true);
    const extraLength = view.getUint16(position + 30, true);
    const commentLength = view.getUint16(position + 32, true);
    const disk = view.getUint16(position + 34, true);
    const attributes = view.getUint32(position + 38, true);
    const offset = view.getUint32(position + 42, true);
    if (compressed === 0xffffffff || size === 0xffffffff || offset === 0xffffffff) throw new ArchiveError('unsupported');
    if (flags & (0x1 | 0x40 | 0x2000)) throw new ArchiveError('unsupported');
    if (disk) throw new ArchiveError('unsupported');
    if (method !== 0 && method !== 8) throw new ArchiveError('unsupported');
    const next = position + centralSize + nameLength + extraLength + commentLength;
    if (next > limit) throw new ArchiveError('invalid');
    // Only regular files and directories are representable; a link, device or
    // FIFO recorded by a Unix archiver is refused rather than stored as text.
    const type = madeBy >> 8 === 3 ? (attributes >>> 16) & 0o170000 : 0;
    if (type !== 0 && type !== 0o100000 && type !== 0o040000) throw new ArchiveError('unsafe');
    const nameBytes = bytes.subarray(position + centralSize, position + centralSize + nameLength);
    members.push({ name: decodeName(nameBytes), method, crc: view.getUint32(position + 16, true), compressed, size, offset, nameBytes });
    position = next;
  }
  if (position !== limit) throw new ArchiveError('invalid');
  return members;
}
// Each entry must have a local header that agrees with the directory, and its
// header-plus-data range must sit before the central directory and not overlap
// any other entry, which rules out a quine-style archive that reuses bytes.
function checkRanges(bytes: Uint8Array, view: DataView, members: Member[], directoryOffset: number) {
  const ranges: [number, number][] = [];
  for (const member of members) {
    if (member.offset + localSize > directoryOffset || view.getUint32(member.offset, true) !== localSignature) throw new ArchiveError('invalid');
    const nameLength = view.getUint16(member.offset + 26, true);
    const extraLength = view.getUint16(member.offset + 28, true);
    const nameStart = member.offset + localSize;
    const start = nameStart + nameLength + extraLength;
    const finish = start + member.compressed;
    if (finish > directoryOffset || view.getUint16(member.offset + 8, true) !== member.method) throw new ArchiveError('invalid');
    const localName = bytes.subarray(nameStart, nameStart + nameLength);
    if (localName.length !== member.nameBytes.length || localName.some((byte, index) => byte !== member.nameBytes[index])) throw new ArchiveError('invalid');
    ranges.push([member.offset, finish]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  for (let index = 1; index < ranges.length; index++) if (ranges[index]![0] < ranges[index - 1]![1]) throw new ArchiveError('invalid');
}
let table: Uint32Array | undefined;
function crc32(data: Uint8Array): number {
  table ??= Uint32Array.from({ length: 256 }, (_, index) => { let c = index; for (let bit = 0; bit < 8; bit++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  let crc = 0xffffffff;
  for (const byte of data) crc = table[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
