import fs from 'node:fs';
import path from 'node:path';

/**
 * Hosts such as Railway mount persistent disks owned by root. When the
 * container starts as root and RUN_AS_UID is set, make the SQLite folder
 * writable for that user, then drop root before handling any request.
 */
export function dropPrivileges(dbConfig, env = process.env) {
  const uid = Number(env.RUN_AS_UID);
  if (!uid || typeof process.getuid !== 'function' || process.getuid() !== 0) return;
  const gid = Number(env.RUN_AS_GID || uid);
  const file = dbConfig.connection?.filename;
  if (file && file !== ':memory:') {
    const dir = path.dirname(file);
    fs.mkdirSync(dir, { recursive: true });
    fs.chownSync(dir, uid, gid);
    for (const name of fs.readdirSync(dir)) fs.chownSync(path.join(dir, name), uid, gid);
  }
  process.setgid(gid);
  process.setuid(uid);
  console.log(`Dropped root privileges, running as uid ${uid}`);
}
