import { DatabaseSync } from 'node:sqlite';
import { existsSync, unlinkSync } from 'node:fs';

/** Snapshot before migrating, and refuse to continue unless the copy reads back intact. */
export function backupBeforeMigrate(db: DatabaseSync, file: string, version: number) {
  const target = `${file}.v${version}.bak`;
  if (existsSync(target)) unlinkSync(target);
  db.prepare('VACUUM INTO ?').run(target);
  const copy = new DatabaseSync(target, { readOnly: true });
  const count = (d: DatabaseSync) => (d.prepare('SELECT COUNT(*) n FROM users').get() as { n: number }).n;
  const ok = (copy.prepare('PRAGMA integrity_check').get() as { integrity_check: string }).integrity_check === 'ok' && count(copy) === count(db);
  copy.close();
  if (!ok) throw new Error(`Backup check failed; database left unchanged (${target}).`);
}
