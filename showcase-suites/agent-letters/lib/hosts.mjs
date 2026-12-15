import { existsSync, mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { digest, ensure, label, line, read, safe, save, within, write } from './io.mjs';
import { assertUniqueEntry, discoveryRoots } from './discovery.mjs';
import { stub } from './pack.mjs';

export function bindings(root, skill, { host, method, entryName, discovery = [], repair = false } = {}) {
  const config = safe(root, '.local/hosts.json');
  const stored = existsSync(config) ? read(config) : [];
  const entries = stored.map(item => typeof item === 'string' ? { folder: item } : item);
  const manifest = safe(root, 'domain/methods.json');
  const methods = existsSync(manifest) ? read(manifest) : [];
  const marker = '<!-- asc-owner: ' + digest(root) + ' -->';

  function plan(item) {
    const { folder } = item;
    const selected = item.method && methods.find(candidate => candidate.name === item.method);
    ensure(!item.method || (selected && /^[A-Za-z0-9-]+$/.test(selected.name)), 'Unknown method: ' + item.method);
    const name = item.name ? label(item.name) : selected ? selected.name : label(skill.name);
    const guide = selected ? safe(root, 'domain', selected.guide) : join(root, 'GUIDE.md');
    ensure(existsSync(guide), 'Missing guide: ' + guide);
    const text = selected ? [
      '---', 'name: ' + name, 'description: ' + JSON.stringify(line(selected.description)), '---', '',
      '本套件根目录为 ' + JSON.stringify(root) + '。读取 ' + JSON.stringify(guide) + ' 执行该流程。', ''
    ].join('\n') : stub({ ...skill, name }, guide);
    const file = safe(folder, name, 'SKILL.md');
    return { folder, name, file, text: text + marker + '\n', roots: item.roots };
  }

  let pending;
  if (host) {
    const requested = resolve(line(host));
    const folder = existsSync(requested) ? realpathSync(requested) : requested;
    ensure(!discovery.length || discovery.some(scope => within(scope, folder)),
      'Discovery roots must include the destination: ' + folder);
    const item = { folder, ...(method && { method }), ...(entryName && { name: label(entryName) }) };
    if (discovery.length) item.roots = discovery;
    const target = plan(item);
    const existing = entries.findIndex(entry => plan(entry).file.toLowerCase() === target.file.toLowerCase());
    if (existing < 0) {
      if (existsSync(target.file)) ensure(readFileSync(target.file, 'utf8') === target.text,
        'Existing unmanaged host entry: ' + target.file);
      entries.push(item);
      pending = item;
    } else {
      ensure(entries[existing].method === item.method && entries[existing].name === item.name,
        'Entry name already bound to a different method: ' + target.name);
      if (discovery.length) {
        entries[existing] = item;
        pending = item;
      }
    }
  }

  const planned = entries.map(plan);
  const paths = planned.map(entry => entry.file);
  ensure(new Set(paths.map(file => process.platform === 'win32' ? file.toLowerCase() : file)).size === paths.length,
    'Duplicate host entry in binding registry');
  for (const entry of planned) {
    const { folder, file, name, roots, text } = entry;
    if (!pending || folder !== pending.folder || existsSync(folder)) {
      ensure(realpathSync(folder) === folder, 'Host path moved: ' + folder);
    }
    const sameNamePaths = planned.filter(candidate => candidate.name === name).map(candidate => candidate.file);
    assertUniqueEntry(name, file, discoveryRoots(folder, roots ?? [folder]), sameNamePaths);
    const previous = existsSync(file) ? readFileSync(file, 'utf8') : null;
    if (previous === text) {
      entry.status = 'ok';
      continue;
    }
    ensure(repair && (previous === null || previous.trimEnd().endsWith(marker)), 'Inspect changed host entry: ' + file);
    entry.status = 'pending';
  }

  if (pending) {
    mkdirSync(pending.folder, { recursive: true });
    ensure(realpathSync(pending.folder) === pending.folder, 'Host path moved: ' + pending.folder);
    save(config, entries.map(item => item.name || item.method || item.roots ? item : item.folder));
  }
  return planned.map(({ file, text, status }) => {
    if (status === 'ok') return { file, status };
    write(file, text);
    return { file, status: 'repaired' };
  });
}
