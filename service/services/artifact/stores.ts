import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { FastifyBaseLogger } from 'fastify';
import { environmentPattern } from './matching.js';
import { object, text } from './validation.js';

// Artifact stores are plain filesystem directories Rook reads; nothing is
// imported into SQLite. Each store has an `index.json` listing its artifacts
// with the environments they bind to:
//
//   {"name": "demo-artifact-store", "artifacts": [
//     {"name": "chimera", "type": "webmcp", "match": ["web:host", "web:host/**"], "path": "chimera"}]}
//
// The type decides what the entry's directory must contain; a `webmcp` entry is
// an injectable package whose `tools.js` runs in the page. Stores are read on
// every activation, so editing a package takes effect on the next page load.
export interface Injection { name: string; store: string; type: string; hash: string; script: string }

export const injectableScriptName = 'tools.js';
// A package is page-injected script text, not a bulk artifact: the same ceiling
// as other text artifacts keeps one oversized file out of every activation.
export const maxInjectableScriptBytes = 256 * 1024;
const maxIndexBytes = 256 * 1024;
const injectableTypes = ['webmcp'];

interface Entry { name: string; type: string; patterns: RegExp[]; path: string }

function safeRelativePath(value: unknown): value is string {
  return text(value) && !/^[/\\]|[\\:\x00-\x1f\x7f]/.test(value) &&
    value.split('/').every(part => !!part && part !== '.' && part !== '..' && !part.endsWith('.') && !part.endsWith(' ') && Buffer.byteLength(part) <= 255);
}
function storeName(value: unknown): value is string {
  return text(value) && !!value && value.length <= 128 && !/[\x00-\x1f\x7f/]/.test(value);
}
function readEntry(value: unknown): Entry | undefined {
  if (!object(value) || !storeName(value.name) || !text(value.type) || !safeRelativePath(value.path)) return undefined;
  if (!Array.isArray(value.match) || !value.match.length) return undefined;
  const patterns = value.match.map(pattern => (text(pattern) ? environmentPattern(pattern) : undefined));
  if (patterns.some(pattern => !pattern)) return undefined;
  return { name: value.name, type: value.type, patterns: patterns as RegExp[], path: value.path };
}

export class ArtifactStores {
  // Roots are resolved absolute directories from ARTIFACT_STORES. A root that is
  // not there is skipped without a diagnostic, because configuring a store the
  // machine does not have yet is ordinary.
  constructor(private roots: string[]) {}

  injections(environmentId: string, log: FastifyBaseLogger): Injection[] {
    const found: Injection[] = [];
    for (const root of this.roots) {
      const index = this.index(root, log);
      if (!index) continue;
      for (const raw of index.artifacts) {
        const entry = readEntry(raw);
        if (!entry) { this.skipped(log, index.name, 'invalid_entry'); continue; }
        if (!injectableTypes.includes(entry.type)) { this.skipped(log, index.name, 'unknown_type', entry.name); continue; }
        if (!entry.patterns.some(pattern => pattern.test(environmentId))) continue;
        const script = this.script(root, entry, index.name, log);
        if (script === undefined) continue;
        found.push({ name: entry.name, store: index.name, type: entry.type, hash: createHash('sha256').update(script).digest('hex'), script });
      }
    }
    return found;
  }

  private index(root: string, log: FastifyBaseLogger): { name: string; artifacts: unknown[] } | undefined {
    let raw: string;
    try {
      const path = join(root, 'index.json');
      if (statSync(path).size > maxIndexBytes) throw new Error('Store index is too large');
      raw = readFileSync(path, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
      log.warn({ operation: 'artifact_store.read', outcome: 'failure', reason: 'unreadable_index' }, 'Artifact store index could not be read');
      return undefined;
    }
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { parsed = undefined; }
    if (!object(parsed) || !storeName(parsed.name) || !Array.isArray(parsed.artifacts)) {
      log.warn({ operation: 'artifact_store.read', outcome: 'failure', reason: 'invalid_index' }, 'Artifact store index is invalid');
      return undefined;
    }
    return { name: parsed.name, artifacts: parsed.artifacts };
  }

  private script(root: string, entry: Entry, store: string, log: FastifyBaseLogger): string | undefined {
    const path = join(root, entry.path, injectableScriptName);
    try {
      if (statSync(path).size > maxInjectableScriptBytes) {
        this.skipped(log, store, 'oversized_script', entry.name);
        return undefined;
      }
      const script = readFileSync(path, 'utf8');
      if (!script.trim() || !script.isWellFormed()) {
        this.skipped(log, store, 'invalid_script', entry.name);
        return undefined;
      }
      return script;
    } catch {
      this.skipped(log, store, 'missing_script', entry.name);
      return undefined;
    }
  }

  // Store and entry names are local configuration, never page or artifact
  // content; script text and store paths are never logged.
  private skipped(log: FastifyBaseLogger, store: string, reason: string, artifact?: string) {
    log.warn({ operation: 'artifact_store.read', outcome: 'failure', reason, store, ...(artifact ? { artifact } : {}) }, 'Artifact store entry skipped');
  }
}
