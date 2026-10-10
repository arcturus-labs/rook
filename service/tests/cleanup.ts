import { chmodSync, lstatSync, rmSync } from 'node:fs';
import { join } from 'node:path';

// Only for disposable test homes, after their service has stopped. Never follow symlinks.
export function restoreTestHomeListing(home: string) {
  for (const name of ['capabilities', 'reminders']) {
    const path = join(home, name);
    try { if (lstatSync(path).isDirectory()) chmodSync(path, 0o700); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  }
}

export function removeTestHome(home: string) {
  restoreTestHomeListing(home);
  rmSync(home, { recursive: true, force: true });
}
