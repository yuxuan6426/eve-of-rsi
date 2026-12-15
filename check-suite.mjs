// Exercise a trusted candidate at its committed revision in a disposable clone.
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { command, ensure, git, hashFile, json, label, parse, repo, safe, within, write } from './cell/lib/io.mjs';
import { inspectDomain } from './cell/lib/pack.mjs';

function run(suite, cwd, ...args) {
  return JSON.parse(command(cwd, process.execPath, [join(suite, 'asc.mjs'), ...args]));
}

function exercise(suite, project, options, expected) {
  mkdirSync(project);
  copyFileSync(resolve(options.input), join(project, 'input'));
  const task = ['--project', '.', '--task', 'migration-check'];
  const call = (...args) => run(suite, project, ...args, ...task);
  const plan = call('plan', '--goal', 'Replay a reference delivery', '--input', 'input', '--output', 'result');
  const checkpoint = call('run', '--until', label(options.until));
  ensure(checkpoint.status === 'checkpoint' && checkpoint.completed.at(-1)?.step === options.until,
    'Missing requested checkpoint');
  const result = call('resume');
  ensure(result.status === 'delivered' && result.result.sha256 === expected
    && hashFile(join(project, 'result')) === expected, 'Delivery differs from reference');
  ensure(readdirSync(join(suite, '.local/work')).length === 0, 'Task files left in suite');
  return { input: plan.input.sha256, until: options.until, output: expected, runtime: plan.runtime };
}

function check(source, temp, options) {
  const suite = join(temp, 'suite');
  const host = join(temp, 'host');
  const head = git(source, 'rev-parse', 'HEAD');
  const expected = options.expected && hashFile(resolve(options.expected));
  git(temp, 'clone', '--quiet', '--no-local', source, suite);
  ensure(git(suite, 'rev-parse', 'HEAD') === head, 'HEAD changed during clone');
  ensure(!existsSync(join(suite, '.local')), 'Runtime state was committed');
  const { skill, names } = inspectDomain(join(suite, 'domain'));
  for (const name of names) {
    ensure(hashFile(safe(source, 'domain', name)) === hashFile(safe(suite, 'domain', name)),
      'Clone changed domain bytes: ' + name);
  }
  const pulse = run(suite, temp, 'pulse');
  ensure(pulse.ok && pulse.head === head && pulse.suite === skill.name, 'Cold start failed');
  run(suite, temp, 'bind', '--host', host);
  const entry = safe(host, skill.name, 'SKILL.md');
  const text = readFileSync(entry, 'utf8');
  const guide = text.match(/^Read ("(?:[^"\\]|\\.)*")(?=\s|$)/m);
  ensure(guide && realpathSync(JSON.parse(guide[1])) === realpathSync(join(suite, 'GUIDE.md')),
    'Host entry does not resolve to the clone');
  rmSync(entry);
  const repaired = run(suite, temp, 'pulse');
  ensure(repaired.ok && readFileSync(entry, 'utf8') === text, 'Entry repair failed');
  const audit = run(suite, temp, 'audit');
  ensure(audit.ok && audit.acceptance.passed.length > 0 && audit.active === pulse.active, 'Suite audit failed');
  const fixture = expected ? exercise(suite, join(temp, 'user project'), options, expected) : null;
  for (const path of [suite, source]) {
    ensure(git(path, 'rev-parse', 'HEAD') === head && !git(path, 'status', '--porcelain'),
      'Checkout changed during verification');
  }
  return {
    suite: skill.name, head, active: audit.active, domainFiles: names.length, cloned: true,
    repair: true, checks: audit.acceptance.passed, fixture, time: new Date().toISOString()
  };
}

const opts = parse(process.argv.slice(2));
const keys = ['suite', 'input', 'expected', 'until', 'receipt'];
ensure(opts.suite && Object.keys(opts).every(k => keys.includes(k)),
  'Use --suite PATH [--input FILE --until STEP --expected FILE] [--receipt NEW_FILE]');
const count = ['input', 'expected', 'until'].filter(k => opts[k]).length;
ensure(count === 0 || count === 3, 'Supply input, until and expected together');
const source = realpathSync(opts.suite);
repo(source);
ensure(!git(source, 'status', '--porcelain'), 'Commit candidate changes first');
if (opts.receipt) {
  ensure(!within(source, resolve(opts.receipt)) && !existsSync(opts.receipt), 'Use a new receipt outside the suite');
}
const temp = mkdtempSync(join(tmpdir(), 'ASC replay '));
try {
  const report = check(source, temp, opts);
  if (opts.receipt) write(resolve(opts.receipt), json(report), { createOnly: true });
  console.log(json(report));
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 4 });
}
