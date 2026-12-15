import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { core, inspectDomain } from './cell/lib/pack.mjs';
import { command, ensure, git, within } from './cell/lib/io.mjs';

const root = import.meta.dirname;
const files = git(root, '-c', 'core.quotePath=false', 'ls-files', '--cached', '--others', '--exclude-standard').split('\n');
const known = new Set(files);
const domains = ['creator', 'examples/python-lines', 'examples/text-report'];
for (const dir of domains) {
  const { names } = inspectDomain(join(root, dir));
  const listed = new Set(names.map(name => dir + '/' + name));
  for (const file of files.filter(f => f.startsWith(dir + '/'))) ensure(listed.has(file), 'Unlisted domain input ' + file);
}
for (const file of files) {
  ensure(!/(^|\/)(\.env|\.local|node_modules|private|out)(\/|$)/.test(file), 'Local data in source: ' + file);
  if (file.startsWith('cell/')) ensure(core.includes(file.slice(5)), 'Unlisted core file ' + file);
  if (file.endsWith('.mjs')) command(root, process.execPath, ['--check', file]);
  if (!file.endsWith('.md')) continue;
  const base = dirname(join(root, file));
  const content = readFileSync(join(root, file), 'utf8');
  for (const [, link] of content.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
    if (/^https?:/.test(link) || link.startsWith('#')) continue;
    if (file === 'cell/GUIDE.md' && link.startsWith('domain/')) {
      for (const dir of domains) ensure(known.has(dir + link.slice(6)), 'Missing guide target: ' + link);
      continue;
    }
    const destination = resolve(base, link.split('#')[0]);
    if (file.includes('/okf/')) ensure(within(join(root, file.split('/okf/')[0], 'okf'), destination), 'External OKF path');
    ensure(known.has(relative(root, destination).replaceAll('\\', '/')), file + ' broken link: ' + link);
  }
}
for (const path of core) ensure(known.has('cell/' + path), 'Missing kernel file: ' + path);
console.log(JSON.stringify({ files: files.length, core: core.length, domains: domains.length, ok: true }));
