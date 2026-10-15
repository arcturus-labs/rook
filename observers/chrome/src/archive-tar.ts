import { ArchiveError } from './archive-stream.js';
import { decodeName, maxArchiveEntries, maxFileBytes, maxUnpackedBytes, type ArchiveEntry } from './archive-files.js';

const block = 512;
// Pax and GNU long-name records are metadata for the next entry; a legitimate
// one is a path or a few attributes, so a large one is not a header.
const maxMetadataBytes = 65_536;

// Reads an uncompressed tar stream into entries without interpreting them as
// paths or text; `archiveFiles` applies that policy. Every case the reader
// cannot represent exactly — links, devices, sparse files, base-256 sizes, bad
// checksums, missing or garbled end markers — rejects the whole archive,
// because a partially read archive would hand an agent a different skill than
// the publisher shipped. Sizes are bounded from the header before data is read.
export function readTar(bytes: Uint8Array): ArchiveEntry[] {
  const entries: ArchiveEntry[] = [];
  let position = 0;
  let headers = 0;
  let total = 0;
  let pendingPath: string | null = null;
  let pendingSize: number | null = null;
  for (;;) {
    if (position + block > bytes.length) throw new ArchiveError('invalid');
    const head = bytes.subarray(position, position + block);
    if (head.every(byte => byte === 0)) return finish(bytes, position + block, pendingPath !== null || pendingSize !== null, entries);
    if (++headers > maxArchiveEntries) throw new ArchiveError('bomb');
    if (!validChecksum(head) || !knownMagic(head)) throw new ArchiveError('invalid');
    const type = String.fromCharCode(head[156]!);
    const headerSize = octal(head.subarray(124, 136));
    const gnu = matches(head, 257, 'ustar  \0');
    position += block;
    const metadata = type === 'x' || type === 'g' || type === 'L';
    const size = !metadata && pendingSize !== null ? pendingSize : headerSize;
    if (metadata ? size > maxMetadataBytes : size > maxFileBytes) throw new ArchiveError(metadata ? 'invalid' : 'bomb');
    if (position + size > bytes.length) throw new ArchiveError('invalid');
    const data = bytes.subarray(position, position + size);
    position += Math.ceil(size / block) * block;
    if (metadata) {
      if (type === 'L') { if (pendingPath !== null) throw new ArchiveError('invalid'); pendingPath = decodeName(data.subarray(0, indexOfNul(data))); }
      else {
        const records = paxRecords(data);
        if (type === 'g') { if (['path', 'size', 'linkpath'].some(key => records.has(key))) throw new ArchiveError('invalid'); continue; }
        if (pendingPath !== null || pendingSize !== null) throw new ArchiveError('invalid');
        if (records.has('path')) pendingPath = records.get('path')!;
        if (records.has('size')) pendingSize = decimal(records.get('size')!);
      }
      continue;
    }
    if (type === '1' || type === '2' || type === '3' || type === '4' || type === '6' || type === '7') throw new ArchiveError('unsafe');
    const directory = type === '5';
    if (!directory && type !== '0' && type !== '\0') throw new ArchiveError('invalid');
    if (directory && size) throw new ArchiveError('invalid');
    // Ustar `prefix` extends the name; GNU headers use those bytes for other fields.
    const prefix = gnu ? '' : decodeName(head.subarray(345, 345 + indexOfNul(head.subarray(345, 500))));
    const name = decodeName(head.subarray(0, indexOfNul(head.subarray(0, 100))));
    const path = pendingPath ?? (prefix ? `${prefix}/${name}` : name);
    pendingPath = null;
    pendingSize = null;
    if (!directory) {
      total += size;
      if (total > maxUnpackedBytes) throw new ArchiveError('bomb');
    }
    entries.push({ path, directory, bytes: new Uint8Array(data) });
  }
}
// The end marker is two zero blocks; nothing but zeros may follow, so extra
// content cannot hide after what a lenient reader would stop at.
function finish(bytes: Uint8Array, position: number, dangling: boolean, entries: ArchiveEntry[]): ArchiveEntry[] {
  if (dangling || position + block > bytes.length || !bytes.subarray(position).every(byte => byte === 0)) throw new ArchiveError('invalid');
  return entries;
}
function validChecksum(head: Uint8Array): boolean {
  let sum = 0;
  for (let index = 0; index < block; index++) sum += index >= 148 && index < 156 ? 0x20 : head[index]!;
  return octal(head.subarray(148, 156)) === sum;
}
function knownMagic(head: Uint8Array): boolean { return matches(head, 257, 'ustar\0') || matches(head, 257, 'ustar  \0'); }
function matches(head: Uint8Array, offset: number, text: string): boolean {
  return [...text].every((character, index) => head[offset + index] === character.charCodeAt(0));
}
function indexOfNul(field: Uint8Array): number {
  const index = field.indexOf(0);
  return index < 0 ? field.length : index;
}
// Plain octal digits only. A high bit marks GNU base-256, which is for sizes far
// beyond anything accepted here, and any other character is not a number.
function octal(field: Uint8Array): number {
  let text = '';
  for (const byte of field) {
    if (byte === 0 || byte === 0x20) { if (text) break; continue; }
    if (byte < 0x30 || byte > 0x37) throw new ArchiveError('invalid');
    text += String.fromCharCode(byte);
  }
  if (!text) throw new ArchiveError('invalid');
  return parseInt(text, 8);
}
function decimal(text: string): number {
  if (!/^[0-9]{1,15}$/.test(text)) throw new ArchiveError('invalid');
  return Number(text);
}
// "<length> key=value\n" records; the length counts the whole record.
function paxRecords(data: Uint8Array): Map<string, string> {
  const records = new Map<string, string>();
  let position = 0;
  while (position < data.length) {
    const space = data.indexOf(0x20, position);
    const length = space < 0 ? NaN : Number(new TextDecoder().decode(data.subarray(position, space)));
    if (!Number.isInteger(length) || length <= space - position + 1 || position + length > data.length || data[position + length - 1] !== 0x0a) throw new ArchiveError('invalid');
    const record = decodeName(data.subarray(space + 1, position + length - 1));
    const equals = record.indexOf('=');
    if (equals <= 0) throw new ArchiveError('invalid');
    records.set(record.slice(0, equals), record.slice(equals + 1));
    position += length;
  }
  return records;
}
