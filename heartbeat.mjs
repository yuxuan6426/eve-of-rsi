import { existsSync, readdirSync, realpathSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { command, ensure, exclusive, label, parse, read, repo, safe, save } from './io.mjs';

const root = realpathSync(import.meta.dirname);
const [op, ...args] = process.argv.slice(2);
const registry = join(root, 'registry.json');
const local = safe(root, '.local');
const digest = join(local, 'digest.json');

function inspect(folder) {
  const path = realpathSync(folder);
  repo(path);
  const name = label(read(safe(path, 'domain/skill.json')).name);
  ensure(existsSync(safe(path, 'asc.mjs')), 'Missing entry');
  return { name, path };
}

function deployedPath(entry) {
  const deployment = 'suites/' + label(entry.name);
  ensure(entry.path === deployment, 'Invalid suite deployment: ' + entry.path);
  return safe(root, deployment);
}

async function main() {
  const { suites } = read(registry);
  const last = existsSync(digest) ? read(digest) : null;
  if (op === 'status') return { suites, last };
  if (op === 'register') {
    const folder = resolve(parse(args).suite);
    const { name, path } = inspect(folder);
    const entry = {
      name, path: relative(root, path).replaceAll('\\', '/'),
      revision: command(path, 'git', ['rev-parse', 'HEAD'])
    };
    ensure(realpathSync(deployedPath(entry)) === path, 'Register a suite from its workspace deployment');
    const previous = suites.find(s => s.name === entry.name);
    ensure(!previous || previous.path === entry.path, 'Duplicate suite name');
    if (previous?.revision !== entry.revision) {
      const updated = [...suites.filter(s => s.name !== name), entry].sort((a, b) => a.name.localeCompare(b.name));
      save(registry, { suites: updated });
    }
    return entry;
  }
  ensure(op === 'run' || op === 'tick', 'Expected register, status, run or tick');
  const hours = last ? (Date.now() - Date.parse(last.time)) / 3600000 : Infinity;
  if (op === 'tick' && hours >= 0 && hours < 24) {
    if (hours < 12) return { skipped: true };
    const pending = suites.some(s => {
      try {
        const folder = deployedPath(s);
        const inbox = safe(folder, '.local/inbox');
        return !existsSync(folder) || (existsSync(inbox) && readdirSync(inbox).some(f => f.endsWith('.json')));
      } catch {
        return true;
      }
    });
    if (!pending && last?.ok) return { skipped: true };
  }
  const results = [];
  for (const suite of suites) {
    try {
      const folder = deployedPath(suite);
      const entry = inspect(folder);
      ensure(entry.name === suite.name && entry.path === realpathSync(folder), 'Registry drift');
      const response = JSON.parse(command(entry.path, process.execPath, ['asc.mjs', 'pulse']));
      ensure(response.ok && response.suite === entry.name, 'Pulse failed; inspect local receipt');
      results.push({ name: entry.name, ok: true, head: response.head, active: response.active, hosts: response.hosts });
    } catch (error) {
      results.push({ name: suite.name, ok: false, error: error.message });
    }
  }
  const report = { time: new Date().toISOString(), results, ok: results.every(r => r.ok) };
  save(digest, report);
  if (!report.ok) process.exitCode = 1;
  return report;
}

repo(root);
console.log(JSON.stringify(await exclusive(local, main)));
