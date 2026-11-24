import { chmodSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { FastifyBaseLogger } from 'fastify';
import type { Artifact } from '../../repositories/artifacts.js';
import { encodeId, environmentId, InputError, relativeFile } from './validation.js';
import { artifactHandlers } from '../artifact/handlers/index.js';

export function assertSafePath(home: string, path: string) {
  const rel = relative(home, path);
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new Error('Path escaped home');
  let current = home;
  for (const part of rel.split(sep).filter(Boolean)) {
    current = join(current, part);
    try { if (lstatSync(current).isSymbolicLink()) throw new Error('Symlinks are not permitted'); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  }
}
function assertSafeTree(home: string, path: string) {
  assertSafePath(home, path);
  let stat;
  try { stat = lstatSync(path); } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return; throw error; }
  if (stat.isDirectory()) for (const name of readdirSync(path)) assertSafeTree(home, join(path, name));
  else if (!stat.isFile()) throw new Error('Only regular files are permitted');
}

export class MaterializedFiles {
  constructor(private home: string, private serviceOrigin: string) {
    for (const name of ['capabilities', 'reminders']) {
      const root = join(home, name);
      assertSafePath(home, root);
      mkdirSync(root, { recursive: true, mode: 0o300 });
      // Enforce on existing roots too. Owner write/traverse permits known-path
      // materialization, but owner read (directory enumeration) is withheld.
      chmodSync(root, 0o300);
    }
  }
  path(id: string, artifact: Artifact): string {
    const root = join(this.home, artifact.type === 'reminder' ? 'reminders' : 'capabilities', encodeId(id));
    const owner = artifact.personal ? join(root, 'personal') : root;
    return join(owner, artifactHandlers[artifact.type].directoryName ?? artifact.name);
  }
  private render(id: string, artifact: Artifact) {
    return artifactHandlers[artifact.type].render(artifact.content, { environmentId: id, serviceOrigin: this.serviceOrigin });
  }
  capability(id: string, artifact: Artifact, detailed: boolean): Record<string, unknown> | undefined {
    const handler = artifactHandlers[artifact.type];
    if (!handler.detail || handler.isEmpty?.(artifact.content)) return undefined;
    const rendered = this.render(id, artifact);
    return { type: artifact.type, name: artifact.name, path: this.path(id, artifact),
      ...(detailed ? handler.detail(artifact.content) : rendered.kind === 'tree' ? { header: rendered.header } : {}) };
  }
  // Startup-only legacy cleanup: no code path writes a 'webmcp' artifact to disk via
  // SQLite anymore, so a leftover generated tree from an older install is orphaned.
  removeWebMcp(id: string) {
    for (const personal of [false, true]) {
      const target = this.path(id, { type: 'webmcp', name: 'webmcp', personal, content: { type: 'webmcp', tools: [] } });
      assertSafePath(this.home, target);
      rmSync(target, { recursive: true, force: true });
    }
  }
  validate(id: string, artifacts: Artifact[]) {
    environmentId(id);
    const paths = new Map<string, Artifact>();
    for (const artifact of artifacts) {
      if (artifact.type !== 'metadata') {
        const target = this.path(id, artifact).normalize('NFC').toLowerCase();
        const previous = paths.get(target);
        if (previous && (previous.type === 'applescript' || artifact.type === 'applescript')) throw new InputError('Colliding artifact paths');
        paths.set(target, artifact);
      }
      const rendered = this.render(id, artifact);
      if (rendered.kind === 'none') continue;
      relativeFile(artifact.name);
      if (artifact.name.includes('/')) throw new InputError('Invalid artifact name');
      const path = this.path(id, artifact);
      const files = rendered.kind === 'tree' ? rendered.files : {};
      for (const candidate of [path, ...Object.keys(files).flatMap(file => [join(path, file), join(dirname(path), '.rook-' + 'x'.repeat(36), file)])]) {
        if (Buffer.byteLength(candidate) >= 1024) throw new InputError('Materialized path is too long');
      }
    }
  }
  materialize(id: string, artifacts: Artifact[], log: FastifyBaseLogger) {
    try {
      this.validate(id, artifacts);
      for (const artifact of artifacts) {
        const target = this.path(id, artifact);
        if (artifactHandlers[artifact.type].isEmpty?.(artifact.content)) {
          // An empty snapshot clears the earlier generated skill instead of leaving stale files.
          assertSafePath(this.home, target);
          rmSync(target, { recursive: true, force: true });
          continue;
        }
        const rendered = this.render(id, artifact);
        if (rendered.kind === 'none') continue;
        assertSafeTree(this.home, target);
        mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
        if (rendered.kind === 'tree') this.replaceSkill(target, rendered.files);
        else this.replaceText(target, rendered.text);
      }
      log.info({ operation: 'files.materialize', outcome: 'success', artifactCount: artifacts.length }, 'Materialized artifacts');
    } catch (err) {
      log.error({ err, operation: 'files.materialize', outcome: 'failure' }, 'Materialization failed');
      throw err;
    }
  }
  private replaceText(target: string, text: string) {
    const temp = join(dirname(target), '.rook-' + randomUUID());
    try { writeFileSync(temp, text, { encoding: 'utf8', mode: 0o600, flag: 'wx' }); renameSync(temp, target); }
    finally { rmSync(temp, { force: true }); }
  }
  private replaceSkill(target: string, files: Record<string, string>) {
    const temp = mkdtempSync(join(dirname(target), '.rook-'));
    const backup = join(dirname(target), '.rook-' + randomUUID());
    let moved = false;
    try {
      for (const [file, content] of Object.entries(files)) {
        const path = join(temp, file);
        mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
        writeFileSync(path, content, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
      }
      try { renameSync(target, backup); moved = true; }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
      try { renameSync(temp, target); }
      catch (error) { if (moved) renameSync(backup, target); throw error; }
      if (moved) rmSync(backup, { recursive: true, force: true });
    } finally { rmSync(temp, { recursive: true, force: true }); }
  }
}
