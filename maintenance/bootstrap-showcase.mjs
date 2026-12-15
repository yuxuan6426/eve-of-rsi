import { cpSync, existsSync, mkdirSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { command, ensure, git, label, parse, read, repo, safe } from '../io.mjs';

const root = realpathSync(join(import.meta.dirname, '..'));
const options = parse(process.argv.slice(2));
const force = Boolean(options.force);
const harness = String(options.harness || process.env.ASC_HARNESS || 'Local Showcase').trim();
const model = String(options.model || process.env.ASC_MODEL || 'Reference Bootstrap').trim();
const snapshotsDir = safe(root, 'showcase-suites');

repo(root);
ensure(existsSync(snapshotsDir), 'Missing showcase-suites directory');

const names = readdirSync(snapshotsDir, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => label(entry.name))
  .sort();
ensure(names.length > 0, 'No showcase suites found in showcase-suites/');

mkdirSync(safe(root, 'suites'), { recursive: true });

const deployed = [];
for (const name of names) {
  const source = safe(snapshotsDir, name);
  const destination = safe(root, 'suites', name);
  ensure(read(safe(source, 'domain/skill.json')).name === name, `Mismatched suite name in ${name}`);

  let initialized = false;
  if (existsSync(destination)) {
    if (!force && existsSync(join(destination, '.git'))) {
      repo(destination);
    } else {
      rmSync(destination, { recursive: true, force: true });
    }
  }

  if (!existsSync(destination)) {
    cpSync(source, destination, { recursive: true });
    git(destination, 'init', '-b', 'main');
    git(destination, 'add', '-A');
    const message = [
      `Bootstrap showcase suite ${name}`,
      '',
      `Agent-Harness: ${harness}`,
      `Agent-Model: ${model}`
    ].join('\n');
    git(destination, 'commit', '-m', message);
    const head = git(destination, 'rev-parse', 'HEAD');
    git(destination, 'update-ref', 'refs/asc/live', head);
    initialized = true;
  }

  const registered = JSON.parse(command(root, process.execPath, ['heartbeat.mjs', 'register', '--suite', destination]));
  deployed.push({ ...registered, initialized });
}

const heartbeat = JSON.parse(command(root, process.execPath, ['heartbeat.mjs', 'run'], { timeout: 0 }));
console.log(JSON.stringify({ ok: heartbeat.ok, deployed, heartbeat }, null, 2));
if (!heartbeat.ok) process.exitCode = 1;
