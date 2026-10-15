import { ArchiveError } from './archive-stream.js';

// Per-skill bounds on what an archive may unpack to. Real published archives
// stay well under all of them (the largest seen unpack to 456 KB in 165 files);
// anything past them is dropped whole, never truncated.
export const maxUnpackedBytes = 512 * 1024;
export const maxFileBytes = 256 * 1024;
export const maxArchiveEntries = 256;
export const maxPathBytes = 512;
const maxSegmentBytes = 255;

// One archive member as a format reader saw it, before any policy is applied.
export interface ArchiveEntry { path: string; directory: boolean; bytes: Uint8Array }

// Names are attacker-controlled, so only strict UTF-8 is accepted: a lenient
// decode could turn distinct raw bytes into one safe-looking path.
export function decodeName(bytes: Uint8Array): string {
  try { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); }
  catch { throw new ArchiveError('unsafe'); }
}
// Mirrors the environment API's `relativeFile` so that the service can never
// refuse a whole activation because of one archive, plus Rook's own length cap.
// Exactly one leading `./` (what bsdtar and GNU tar emit) is tolerated.
function safePath(raw: string): string {
  const path = raw.startsWith('./') ? raw.slice(2) : raw;
  if (!path || !path.isWellFormed() || /[\\:\x00-\x1f\x7f]/.test(path) || new TextEncoder().encode(path).length > maxPathBytes) throw new ArchiveError('unsafe');
  const encoder = new TextEncoder();
  if (path.split('/').some(part => !part || part === '.' || part === '..' || part.endsWith('.') || part.endsWith(' ') || encoder.encode(part).length > maxSegmentBytes)) throw new ArchiveError('unsafe');
  return path;
}
function directoryPath(raw: string): string | null {
  const trimmed = raw.endsWith('/') ? raw.slice(0, -1) : raw;
  // The archive root itself (`./`, `.`) carries no file.
  return trimmed === '.' ? null : safePath(trimmed);
}
const folded = (path: string) => path.normalize('NFC').toLowerCase();

// Applies the whole-skill policy common to every format: a skill with any
// unsafe, colliding, binary or oversized member is rejected entirely, because a
// skill missing files it refers to is worse than an absent one. Directories are
// validated and then dropped, since a file map cannot represent them.
export function archiveFiles(entries: ArchiveEntry[]): Record<string, string> {
  if (entries.length > maxArchiveEntries) throw new ArchiveError('bomb');
  const files: Record<string, string> = {};
  const fileKeys = new Set<string>();
  const directoryKeys = new Set<string>();
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  let total = 0;
  for (const entry of entries) {
    if (entry.directory) {
      const path = directoryPath(entry.path);
      if (path !== null) directoryKeys.add(folded(path));
      continue;
    }
    const path = safePath(entry.path);
    if (entry.bytes.length > maxFileBytes) throw new ArchiveError('bomb');
    total += entry.bytes.length;
    if (total > maxUnpackedBytes) throw new ArchiveError('bomb');
    // Text means strict UTF-8 without NUL: the service stores and materializes
    // files as text, and NUL-bearing data is binary even when it decodes.
    let text: string;
    try { text = decoder.decode(entry.bytes); } catch { throw new ArchiveError('binary'); }
    if (text.includes('\0')) throw new ArchiveError('binary');
    const key = folded(path);
    if (fileKeys.has(key)) throw new ArchiveError('unsafe');
    fileKeys.add(key);
    files[path] = text;
  }
  // Every ancestor of a file is a directory, so no file may share its name.
  for (const key of fileKeys) {
    const parts = key.split('/');
    for (let index = 1; index < parts.length; index++) if (fileKeys.has(parts.slice(0, index).join('/'))) throw new ArchiveError('unsafe');
    if (directoryKeys.has(key)) throw new ArchiveError('unsafe');
  }
  if (!Object.hasOwn(files, 'SKILL.md')) throw new ArchiveError('invalid');
  return files;
}
