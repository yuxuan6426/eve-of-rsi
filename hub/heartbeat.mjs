import { existsSync, readdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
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

async function main() {
  const { suites } = read(registry);
  const last = existsSync(digest) ? read(digest) : null;
  if (op === 'status') return { suites, last };
  if (op === 'register') {
    const entry = inspect(parse(args).suite);
    const previous = suites.find(s => s.name === entry.name);
    ensure(!previous || previous.path === entry.path, 'Duplicate suite name');
    if (!previous) save(registry, { suites: [...suites, entry] });
    return entry;
  }
  ensure(op === 'run' || op === 'tick', 'Expected register, status, run or tick');
  const hours = last ? (Date.now() - Date.parse(last.time)) / 3600000 : Infinity;
  if (op === 'tick' && hours >= 0 && hours < 24) {
    if (hours < 12) return { skipped: true };
    const pending = suites.some(s => {
      try {
        const inbox = safe(s.path, '.local/inbox');
        return !existsSync(s.path) || (existsSync(inbox) && readdirSync(inbox).some(f => f.endsWith('.json')));
      } catch {
        return true;
      }
    });
    if (!pending && last?.ok) return { skipped: true };
  }
  const results = [];
  for (const suite of suites) {
    try {
      const entry = inspect(suite.path);
      ensure(entry.name === suite.name && entry.path === suite.path, 'Registry drift');
      const response = JSON.parse(command(entry.path, process.execPath, ['asc.mjs', 'pulse']));
      ensure(response.ok && response.suite === entry.name, 'Pulse failed; inspect local receipt');
      results.push({ name: entry.name, ok: true, active: response.active, hosts: response.hosts });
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
