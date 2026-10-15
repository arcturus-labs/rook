import { deflateRawSync, gzipSync } from 'node:zlib';

// Test-only tar and ZIP writers that can emit hostile structures the production
// readers must refuse. Compression is real zlib and sizes/checksums are computed
// here, independently of the code under test, so a reader that trusted a lying
// header or skipped a check fails against these bytes.
type Data = string | Uint8Array;
const bytesOf = (data: Data = '') => typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data);

export interface TarEntry {
  path: string;
  data?: Data;
  // Typeflag character; defaults to '0' for files and '5' for paths ending in '/'.
  type?: string;
  link?: string;
  // Size written into the header when it should differ from the data length.
  size?: number;
  // `gnu` writes the `ustar  ` magic Evil Martians' archives use, `ustar` the POSIX one.
  format?: 'ustar' | 'gnu';
  prefix?: string;
  badChecksum?: boolean;
  // Written verbatim as the name field (bypassing UTF-8 encoding of `path`).
  rawName?: Uint8Array;
}
export interface TarOptions { terminate?: boolean; trailing?: Uint8Array; blockPad?: number }

function octal(value: number, width: number) { return value.toString(8).padStart(width - 1, '0') + '\0'; }
function header(entry: TarEntry): Buffer {
  const block = Buffer.alloc(512);
  const data = bytesOf(entry.data);
  const type = entry.type ?? (entry.path.endsWith('/') ? '5' : '0');
  const name = entry.rawName ? Buffer.from(entry.rawName) : Buffer.from(entry.path, 'utf8');
  name.copy(block, 0, 0, Math.min(100, name.length));
  block.write(octal(type === '5' ? 0o755 : 0o644, 8), 100, 'latin1');
  block.write(octal(0, 8), 108, 'latin1');
  block.write(octal(0, 8), 116, 'latin1');
  block.write(octal(entry.size ?? data.length, 12), 124, 'latin1');
  block.write(octal(0, 12), 136, 'latin1');
  block.fill(0x20, 148, 156);
  block.write(type, 156, 'latin1');
  if (entry.link) block.write(entry.link, 157, 'latin1');
  block.write(entry.format === 'gnu' ? 'ustar  \0' : 'ustar\x0000', 257, 'latin1');
  if (entry.prefix) block.write(entry.prefix, 345, 'utf8');
  let sum = 0;
  for (const byte of block) sum += byte;
  block.write(octal(entry.badChecksum ? sum + 1 : sum, 7).slice(0, 6) + '\0 ', 148, 'latin1');
  return block;
}
export function tar(entries: TarEntry[], options: TarOptions = {}): Buffer {
  const parts: Buffer[] = [];
  for (const entry of entries) {
    const data = bytesOf(entry.data);
    parts.push(header(entry), data, Buffer.alloc((512 - data.length % 512) % 512));
  }
  if (options.terminate !== false) parts.push(Buffer.alloc(1024));
  if (options.trailing) parts.push(Buffer.from(options.trailing));
  const whole = Buffer.concat(parts);
  const pad = options.blockPad ?? 0;
  return pad ? Buffer.concat([whole, Buffer.alloc((pad - whole.length % pad) % pad)]) : whole;
}
// Pax extended header payload: "<length> key=value\n" records.
export function paxRecords(records: Record<string, string>): Buffer {
  return Buffer.concat(Object.entries(records).map(([key, value]) => {
    const body = Buffer.from(` ${key}=${value}\n`, 'utf8');
    let length = body.length + 1;
    while (String(length).length + body.length !== length) length = String(length).length + body.length;
    return Buffer.concat([Buffer.from(String(length)), body]);
  }));
}
export const targz = (entries: TarEntry[], options?: TarOptions) => gzipSync(tar(entries, options));
export function skillTar(files: Record<string, Data>, options?: TarOptions) {
  return tar(Object.entries(files).map(([path, data]) => ({ path, data })), options);
}
export function skillTargz(files: Record<string, Data>, options?: TarOptions) { return gzipSync(skillTar(files, options)); }

export interface ZipEntry {
  path: string;
  data?: Data;
  method?: 0 | 8;
  flags?: number;
  // Overrides for lies: header CRC, declared uncompressed size, name in the local header.
  crc?: number;
  declaredSize?: number;
  localName?: string;
  // Unix st_mode (type and permission bits) recorded in the external attributes.
  unixMode?: number;
  localOffset?: number;
  // Raw bytes to store instead of the (de)compressed data, for bombs and corruption.
  raw?: Uint8Array;
  dataDescriptor?: boolean;
}
export interface ZipOptions { comment?: string; disk?: number; centralDisk?: number; total?: number; zip64Marker?: boolean; centralOffset?: number }
let table: number[] | undefined;
export function crc32(data: Uint8Array): number {
  table ??= Array.from({ length: 256 }, (_, index) => { let c = index; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  let crc = 0xffffffff;
  for (const byte of data) crc = table[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
export function zip(entries: ZipEntry[], options: ZipOptions = {}): Buffer {
  const local: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const entry of entries) {
    const dir = entry.path.endsWith('/');
    const data = bytesOf(entry.data);
    const method = entry.method ?? (dir ? 0 : 8);
    const stored = entry.raw ? Buffer.from(entry.raw) : method === 8 ? deflateRawSync(data) : data;
    const crc = entry.crc ?? crc32(data);
    const size = entry.declaredSize ?? data.length;
    const name = Buffer.from(entry.path, 'utf8');
    const localName = Buffer.from(entry.localName ?? entry.path, 'utf8');
    const flags = (entry.flags ?? 0) | 0x800 | (entry.dataDescriptor ? 0x8 : 0);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(flags, 6); head.writeUInt16LE(method, 8);
    head.writeUInt32LE(entry.dataDescriptor ? 0 : crc, 14); head.writeUInt32LE(entry.dataDescriptor ? 0 : stored.length, 18); head.writeUInt32LE(entry.dataDescriptor ? 0 : size, 22);
    head.writeUInt16LE(localName.length, 26);
    const descriptor = Buffer.alloc(entry.dataDescriptor ? 16 : 0);
    if (entry.dataDescriptor) { descriptor.writeUInt32LE(0x08074b50, 0); descriptor.writeUInt32LE(crc, 4); descriptor.writeUInt32LE(stored.length, 8); descriptor.writeUInt32LE(size, 12); }
    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50, 0); record.writeUInt16LE(entry.unixMode === undefined ? 20 : 0x0314, 4); record.writeUInt16LE(20, 6);
    record.writeUInt16LE(flags, 8); record.writeUInt16LE(method, 10);
    record.writeUInt32LE(crc, 16); record.writeUInt32LE(options.zip64Marker ? 0xffffffff : stored.length, 20); record.writeUInt32LE(size, 24);
    record.writeUInt16LE(name.length, 28);
    record.writeUInt32LE(((entry.unixMode ?? 0) << 16) >>> 0, 38);
    record.writeUInt32LE(entry.localOffset ?? offset, 42);
    central.push(Buffer.concat([record, name]));
    const piece = Buffer.concat([head, localName, stored, descriptor]);
    local.push(piece);
    offset += piece.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(options.disk ?? 0, 4); end.writeUInt16LE(options.centralDisk ?? 0, 6);
  end.writeUInt16LE(options.total ?? entries.length, 8); end.writeUInt16LE(options.total ?? entries.length, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(options.centralOffset ?? offset, 16);
  const comment = Buffer.from(options.comment ?? '');
  end.writeUInt16LE(comment.length, 20);
  return Buffer.concat([...local, directory, end, comment]);
}
export function skillZip(files: Record<string, Data>, options?: ZipOptions) {
  return zip(Object.entries(files).map(([path, data]) => ({ path, data })), options);
}
