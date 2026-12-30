import { cpSync, existsSync, mkdirSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { command, ensure, git, label, parse, read, repo, safe, within } from '../io.mjs';

const root = realpathSync(join(import.meta.dirname, '..'));
const rawArgs = process.argv.slice(2);
const flagNames = new Set(['--force', '--allow-ephemeral', '--all']);
const flags = new Set();
const kvArgs = [];
for (let i = 0; i < rawArgs.length; i++) {
  if (flagNames.has(rawArgs[i])) {
    flags.add(rawArgs[i]);
    if (rawArgs[i + 1] && /^(?:true|1|yes)$/i.test(rawArgs[i + 1])) i++;
  } else {
    kvArgs.push(rawArgs[i]);
  }
}
const options = parse(kvArgs);
const force = flags.has('--force');
const allowEphemeral = flags.has('--allow-ephemeral');
const includeHeavyEnv = flags.has('--all');
const onlySet = options.only
  ? new Set(String(options.only).split(',').map(s => label(s.trim())).filter(Boolean))
  : null;
const harness = String(options.harness || process.env.ASC_HARNESS || 'Local Showcase').trim();
const model = String(options.model || process.env.ASC_MODEL || 'Reference Bootstrap').trim();
const snapshotsDir = safe(root, 'showcase-suites');

function detectEphemeralReason(targetPath) {
  let sysTmp = '';
  try { sysTmp = realpathSync(tmpdir()); } catch { sysTmp = tmpdir(); }
  if (sysTmp && within(sysTmp, targetPath)) {
    return `inside system temp directory (${sysTmp})`;
  }
  const segments = targetPath.split(/[\\/]+/).filter(Boolean);
  for (const seg of segments) {
    if (/^(?:temp|tmp|outputs|output|downloads|desktop|scratch|cache)$/i.test(seg)) {
      return `contains ephemeral/delivery directory segment "${seg}"`;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(seg)) {
      return `contains date-stamped chat session folder "${seg}"`;
    }
  }
  if (/[\\/]Documents[\\/](?:Codex|Claude|Antigravity|Cursor)(?:[\\/]|$)/i.test(targetPath)) {
    return 'inside an agent chat-session Documents folder';
  }
  return null;
}

const ephemeralReason = detectEphemeralReason(root);
if (ephemeralReason && !allowEphemeral) {
  throw new Error([
    'Refusing to bootstrap a permanent ASC workspace inside an ephemeral/session path:',
    `  Current path : ${root}`,
    `  Reason       : ${ephemeralReason}`,
    '',
    'Please clone workspace-showcase into a fixed permanent root first:',
    '  Windows     : D:\\ASC  (or %USERPROFILE%\\ASC)',
    '  macOS/Linux : ~/ASC',
    '',
    'Only for disposable sandbox/CI trials (never bind real ~/.agents/skills), pass --allow-ephemeral.'
  ].join('\n'));
}

repo(root);
ensure(existsSync(snapshotsDir), 'Missing showcase-suites directory');

const names = readdirSync(snapshotsDir, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => label(entry.name))
  .sort();
ensure(names.length > 0, 'No showcase suites found in showcase-suites/');

mkdirSync(safe(root, 'suites'), { recursive: true });

const deployed = [];
const deferredHeavyEnv = [];
for (const name of names) {
  if (onlySet && !onlySet.has(name)) continue;
  const source = safe(snapshotsDir, name);
  const destination = safe(root, 'suites', name);
  ensure(read(safe(source, 'domain/skill.json')).name === name, `Mismatched suite name in ${name}`);
  const hasHeavyEnv = existsSync(safe(source, 'domain/environment.json'));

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

  if (hasHeavyEnv && !includeHeavyEnv && !onlySet) {
    deferredHeavyEnv.push({ name, path: `suites/${name}`, note: 'Requires Conda/domain toolchain; pass --all or register individually' });
    continue;
  }

  const registered = JSON.parse(command(root, process.execPath, ['heartbeat.mjs', 'register', '--suite', destination]));
  deployed.push({ ...registered, initialized });
}

const heartbeat = JSON.parse(command(root, process.execPath, ['heartbeat.mjs', 'run'], { timeout: 0 }));
console.log(JSON.stringify({ ok: heartbeat.ok, deployed, deferredHeavyEnv, heartbeat }, null, 2));
if (!heartbeat.ok) process.exitCode = 1;
