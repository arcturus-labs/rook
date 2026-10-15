import { archiveFiles, maxArchiveEntries, maxUnpackedBytes } from './archive-files.js';
import { ArchiveError, expansionAllowance, inflate } from './archive-stream.js';
import { readTar } from './archive-tar.js';
import { readZip } from './archive-zip.js';

export { ArchiveError, type ArchiveCategory } from './archive-stream.js';
// A tar stream is the unpacked files plus one header block per entry, the end
// marker, and block padding.
const maxTarBytes = maxUnpackedBytes + 1024 * maxArchiveEntries + 1024;

export interface Extracted { files: Record<string, string>; size: number }
// Turns verified archive bytes into a skill's file map. The format is decided by
// the bytes themselves: the digest already proves they are what the index
// named, and a magic number cannot be mislabeled into a different parser. The
// result is all-or-nothing text; an ArchiveError names a category and nothing
// else, because paths and parser messages are the publisher's content.
export async function extractArchive(bytes: Uint8Array, signal?: AbortSignal): Promise<Extracted> {
  let entries;
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) entries = readTar(await inflate(bytes, 'gzip', Math.min(maxTarBytes, expansionAllowance(bytes.length)), signal));
  else if (bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05) && (bytes[3] === 0x04 || bytes[3] === 0x06)) entries = await readZip(bytes, signal);
  else throw new ArchiveError('unsupported');
  const files = archiveFiles(entries);
  return { files, size: entries.reduce((sum, entry) => sum + (entry.directory ? 0 : entry.bytes.length), 0) };
}
