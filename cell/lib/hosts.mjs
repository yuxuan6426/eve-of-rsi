import { existsSync, mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { digest, ensure, label, line, read, safe, save, write } from './io.mjs';
import { stub } from './pack.mjs';

export function bindings(root, skill, { host, repair = false } = {}) {
  const config = safe(root, '.local/hosts.json');
  const hosts = existsSync(config) ? read(config) : [];
  if (host) {
    mkdirSync(resolve(line(host)), { recursive: true });
    const folder = realpathSync(host);
    if (!hosts.includes(folder)) {
      const file = safe(folder, label(skill.name), 'SKILL.md');
      ensure(!existsSync(file), 'Existing unmanaged host entry: ' + file);
      hosts.push(folder);
      save(config, hosts);
    }
  }
  const marker = '<!-- asc-owner: ' + digest(root) + ' -->';
  const content = stub(skill, join(root, 'GUIDE.md')) + marker + '\n';
  return hosts.map(folder => {
    ensure(realpathSync(folder) === folder, 'Host path moved: ' + folder);
    const file = safe(folder, label(skill.name), 'SKILL.md');
    const old = existsSync(file) ? readFileSync(file, 'utf8') : null;
    if (old === content) return { file, status: 'ok' };
    ensure(repair && (old === null || old.trimEnd().endsWith(marker)), 'Inspect changed host entry: ' + file);
    write(file, content);
    return { file, status: 'repaired' };
  });
}
