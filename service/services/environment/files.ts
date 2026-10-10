import { chmodSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { FastifyBaseLogger } from 'fastify';
import type { Artifact } from '../../repositories/artifacts.js';
import { encodeId, environmentId, InputError, relativeFile, skillData } from './validation.js';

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
  constructor(private home: string) {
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
    return join(owner, artifact.name);
  }
  validate(id: string, artifacts: Artifact[]) {
    environmentId(id);
    for (const artifact of artifacts) {
      if (artifact.type === 'metadata') continue;
      relativeFile(artifact.name);
      if (artifact.name.includes('/')) throw new InputError('Invalid artifact name');
      const path = this.path(id, artifact);
      const files = artifact.type === 'skill' ? skillData(artifact.content).files : {};
      for (const candidate of [path, ...Object.keys(files).flatMap(file => [join(path, file), join(dirname(path), '.rook-' + 'x'.repeat(36), file)])]) {
        if (Buffer.byteLength(candidate) >= 1024) throw new InputError('Materialized path is too long');
      }
    }
  }
  materialize(id: string, artifacts: Artifact[], log: FastifyBaseLogger) {
    try {
      this.validate(id, artifacts);
      for (const artifact of artifacts) {
        if (artifact.type === 'metadata') continue;
        const target = this.path(id, artifact);
        assertSafeTree(this.home, target);
        mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
        if (artifact.type === 'skill') this.replaceSkill(target, skillData(artifact.content).files);
        else this.replaceText(target, artifact.content as string);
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
