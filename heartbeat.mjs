import { existsSync, readdirSync, realpathSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { command, ensure, exclusive, label, line, parse, read, repo, safe, save } from './io.mjs';

const root = realpathSync(import.meta.dirname);
const [op, ...args] = process.argv.slice(2);
const registry = join(root, 'registry.json');
const devRegistry = join(root, 'registry-dev.json');
const local = safe(root, '.local');
const digest = join(local, 'digest.json');
const devDigest = join(local, 'digest-dev.json');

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

function readDevRegistry() {
  if (!existsSync(devRegistry)) return { policy: 'dev-only-no-auto-reference', suites: [] };
  const data = read(devRegistry);
  return { policy: data.policy || 'dev-only-no-auto-reference', suites: Array.isArray(data.suites) ? data.suites : [] };
}

function readSuiteHosts(folder) {
  const file = safe(folder, '.local/hosts.json');
  if (!existsSync(file)) return [];
  const data = read(file);
  return Array.isArray(data) ? data : [];
}

async function main() {
  const { suites } = read(registry);
  const devData = readDevRegistry();
  const last = existsSync(digest) ? read(digest) : null;
  const lastDev = existsSync(devDigest) ? read(devDigest) : null;

  if (op === 'status') return { suites, last };
  if (op === 'status-dev') return { policy: devData.policy, suites: devData.suites, last: lastDev };

  if (op === 'register') {
    const opts = parse(args);
    const folder = resolve(opts.suite);
    const { name, path } = inspect(folder);
    const inDev = devData.suites.find(s => s.name === name);
    ensure(!inDev || opts.promote === 'true', 'Suite is isolated in registry-dev.json; pass --promote true to promote: ' + name);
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
    if (inDev && opts.promote === 'true') {
      save(devRegistry, { policy: devData.policy, suites: devData.suites.filter(s => s.name !== name) });
    }
    return entry;
  }

  if (op === 'register-dev') {
    const opts = parse(args);
    const folder = resolve(opts.suite);
    const { name, path } = inspect(folder);
    const boundHosts = readSuiteHosts(path);
    ensure(boundHosts.length === 0, 'Dev-only suite must have no global host bindings (.local/hosts.json must be empty): ' + name);
    const previous = devData.suites.find(s => s.name === name);
    const note = opts.note ? line(opts.note) : previous?.note;
    const entry = {
      name,
      path: relative(root, path).replaceAll('\\', '/'),
      revision: command(path, 'git', ['rev-parse', 'HEAD']),
      tier: 'dev-only',
      noAutoReference: true,
      ...(note ? { note } : {})
    };
    ensure(realpathSync(deployedPath(entry)) === path, 'Register a suite from its workspace deployment');
    const updatedDev = [...devData.suites.filter(s => s.name !== name), entry].sort((a, b) => a.name.localeCompare(b.name));
    save(devRegistry, { policy: devData.policy, suites: updatedDev });
    if (suites.some(s => s.name === name)) {
      save(registry, { suites: suites.filter(s => s.name !== name) });
    }
    return entry;
  }

  if (op === 'unregister') {
    const opts = parse(args);
    const name = label(opts.name);
    const target = opts.target || 'all';
    ensure(['prod', 'dev', 'all'].includes(target), 'Expected --target prod|dev|all');
    let removedProd = false;
    let removedDev = false;
    if ((target === 'prod' || target === 'all') && suites.some(s => s.name === name)) {
      save(registry, { suites: suites.filter(s => s.name !== name) });
      removedProd = true;
    }
    if ((target === 'dev' || target === 'all') && devData.suites.some(s => s.name === name)) {
      save(devRegistry, { policy: devData.policy, suites: devData.suites.filter(s => s.name !== name) });
      removedDev = true;
    }
    return { name, removedProd, removedDev };
  }

  if (op === 'run-dev') {
    const results = [];
    for (const suite of devData.suites) {
      try {
        const folder = deployedPath(suite);
        const entry = inspect(folder);
        ensure(entry.name === suite.name && entry.path === realpathSync(folder), 'Dev registry drift');
        const boundHosts = readSuiteHosts(entry.path);
        ensure(boundHosts.length === 0, 'Dev suite has active host bindings: ' + entry.name);
        const response = JSON.parse(command(entry.path, process.execPath, ['asc.mjs', 'audit']));
        ensure(response.ok && response.suite === entry.name, 'Audit failed; inspect suite');
        ensure(Array.isArray(response.hosts) && response.hosts.length === 0, 'Dev suite returned bound hosts');
        results.push({ name: entry.name, ok: true, head: response.head, active: response.active, hosts: response.hosts, tier: 'dev-only' });
      } catch (error) {
        results.push({ name: suite.name, ok: false, error: error.message, tier: 'dev-only' });
      }
    }
    const report = { time: new Date().toISOString(), policy: devData.policy, results, ok: results.every(r => r.ok) };
    save(devDigest, report);
    if (!report.ok) process.exitCode = 1;
    return report;
  }

  ensure(op === 'run' || op === 'tick', 'Expected register, register-dev, unregister, status, status-dev, run, run-dev or tick');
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
