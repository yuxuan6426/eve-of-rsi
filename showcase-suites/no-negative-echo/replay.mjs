// Run only against a disposable clone. The deployed checkout is read-only.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { git, parse, read, save, hashFile } from './lib/io.mjs';

const suite = import.meta.dirname;
const options = parse(process.argv.slice(2));
const baseline = read(join(suite, 'domain/baseline.json'));
const original = options.original ? resolve(options.original) : join(suite, 'domain/original');
const temp = mkdtempSync(join(tmpdir(), 'ASC 样例 '));
const clone = join(temp, 'clone');
const project = join(temp, 'project');
const host = join(temp, 'host');

function call(...args) {
  const result = spawnSync(process.execPath, [join(clone, 'asc.mjs'), ...args],
    { cwd: project, encoding: 'utf8', windowsHide: true, timeout: 60000 });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return JSON.parse(result.stdout);
}

function compare(id, name, text, folders, expected) {
  const fixture = join(project, id);
  const terms = join(project, 'terms.txt');
  const file = join(fixture, name);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(terms, 'draft\n');
  writeFileSync(file, text);
  const args = ['-I', '-B', join(original, 'scripts/check_surface.py'), '--terms-file', terms];
  if (folders) args.push('--root', fixture);
  const legacy = spawnSync('python', [...args, file], { encoding: 'utf8', windowsHide: true, timeout: 30000 });
  assert.equal(legacy.status, expected === 'PASS' ? 0 : 1, legacy.stderr);
  const input = id + '.json';
  const output = id + '-out.json';
  save(join(project, input), { terms: ['draft'], files: [{ name, text }] });
  const task = ['--project', '.', '--task', id];
  call('plan', ...task, '--goal', '扫描迁移对照', '--input', input, '--output', output);
  assert.equal(call('run', ...task, '--until', 'scan').status, 'checkpoint');
  const record = call('resume', ...task);
  assert.equal(record.status, 'delivered');
  const report = read(join(project, output));
  assert.deepEqual(report, JSON.parse(legacy.stdout));
  assert.equal(report.status, expected);
  assert.equal(record.result.sha256, hashFile(join(project, output)));
  return { id, status: report.status, sha256: record.result.sha256 };
}

function publish(base, id, change) {
  const path = join(temp, id + '.json');
  save(path, {
    id, base, source: 'okf/paths.md', harness: options.harness, model: options.model, ...change
  });
  call('queue', '--file', path);
  const result = call('pulse');
  assert.equal(result.processed[0].commit, result.active);
  assert.equal(git(clone, 'rev-parse', 'HEAD'), result.active);
  return result.active;
}

try {
  assert.ok(options.harness && options.model, 'Provide --harness NAME --model FULL_NAME');
  mkdirSync(project);
  git(temp, 'clone', '--no-local', suite, clone);
  for (const [name, hash] of Object.entries(baseline.checksums)) {
    assert.equal(hashFile(join(original, name)), hash, name);
    assert.equal(hashFile(join(clone, 'domain/original', name)), hash, name);
  }
  const initial = call('pulse').active;
  call('bind', '--host', host);
  const entry = join(host, 'no-negative-echo/SKILL.md');
  const expectedStub = readFileSync(entry, 'utf8');
  assert.ok(existsSync(JSON.parse(expectedStub.match(/Read (".*") and/)[1])));
  rmSync(entry);
  assert.equal(call('pulse').hosts[0].status, 'repaired');
  assert.equal(readFileSync(entry, 'utf8'), expectedStub);
  const cases = [
    compare('clean', '摘要.md', '定稿', false, 'PASS'),
    compare('unicode', '摘要.md', 'ＤＲＡＦＴ', false, 'FAIL'),
    compare('filename', 'draft.md', '定稿', false, 'FAIL'),
    compare('review', '摘要.md', '待\u200b核对', false, 'REVIEW'),
    compare('before', 'draft/摘要.md', '定稿', false, 'PASS')
  ];
  const enabled = publish(initial, 'folders', { kind: 'add', rule: { includeFolders: true } });
  cases.push(compare('enabled', 'draft/摘要.md', '定稿', true, 'FAIL'));
  publish(enabled, 'revert-folders', { kind: 'remove', target: 'folders' });
  cases.push(compare('after', 'draft/摘要.md', '定稿', false, 'PASS'));
  assert.deepEqual(call('rules').rules, {});
  assert.deepEqual(readdirSync(join(clone, '.local/work')), []);
  assert.equal(git(clone, 'status', '--porcelain'), '');
  const evidence = {
    version: baseline.version, source: options.original ? 'installed' : 'bundled',
    suite: git(suite, 'rev-parse', 'HEAD'), verifiedFiles: Object.keys(baseline.checksums).length,
    repaired: true, cases, originalMatches: cases.length, activeRulesAfterRollback: 0
  };
  if (options.receipt) save(resolve(options.receipt), evidence);
  console.log(JSON.stringify(evidence, null, 2));
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 4 });
}
