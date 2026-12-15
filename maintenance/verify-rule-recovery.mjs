import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [harness, model] = process.argv.slice(2);
assert.ok(harness && model, 'Supply harness and model');
const local = resolve(import.meta.dirname, '../.local');
mkdirSync(local, { recursive: true });
const run = mkdtempSync(join(local, 'rule-recovery-'));
const cwd = join(run, 'clone');
const file = join(run, 'candidate.json');
const source = resolve(import.meta.dirname, '../suites/no-negative-echo');
function execute(command, args, directory = cwd, reject = false) {
  const r = spawnSync(command, args, {
    cwd: directory, windowsHide: true, encoding: 'utf8', timeout: 90000
  });
  if (r.error) throw r.error;
  if (reject) {
    assert.ok(r.status > 0);
    return r.stderr + r.stdout;
  }
  assert.equal(r.status, 0, r.stderr + r.stdout);
  return r.stdout.trim();
}
execute('git', ['clone', '--no-local', source, cwd], run);
const git = (...args) => execute('git', args);
const cli = (...args) => JSON.parse(execute(process.execPath, ['asc.mjs', ...args]));
const reject = () => execute(process.execPath, ['asc.mjs', 'apply', '--file', file], cwd, true);
const apply = () => cli('apply', '--file', file);
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const save = (path, data) => writeFileSync(path, JSON.stringify(data));
cli('pulse');
const start = cli('rules');
const head = git('rev-parse', 'HEAD');
assert.deepEqual(start.rules, {});
const candidate = {
  harness, model, base: start.commit, source: 'okf/paths.md', kind: 'add', id: 'folders-a'
};
save(file, { ...candidate, rule: { includeFolders: false } });
assert.match(reject(), /includeFolders|deep-equal/);
assert.equal(git('rev-parse', 'HEAD'), head);
assert.deepEqual(cli('rules'), start);
const rule = { includeFolders: true };
save(file, { ...candidate, rule });
// Hold only the disposable clone's live ref lock across the commit.
const lock = join(cwd, '.git/refs/asc/live.lock');
writeFileSync(lock, '', { flag: 'wx' });
const { unlinkSync } = await import('node:fs');
try {
  assert.match(reject(), /live\.lock|cannot lock ref/);
} finally {
  unlinkSync(lock);
}
const journal = join(cwd, '.local/publishing.json');
assert.equal(read(journal).parent, head);
const next = git('rev-parse', 'HEAD');
assert.notEqual(next, head);
assert.equal(git('rev-parse', 'refs/asc/live'), start.commit);
assert.equal(cli('rules').commit, next);
assert.ok(!existsSync(journal));
assert.equal(apply().duplicate, true);
save(file, { ...candidate, id: 'folders-b', rule });
apply();
function withdraw(suffix) {
  save(file, { ...candidate, kind: 'remove', id: 'withdraw-' + suffix, target: 'folders-' + suffix });
  apply();
}
withdraw('a');
assert.deepEqual(cli('rules').rules, { 'folders-b': rule });
const project = join(run, 'project');
mkdirSync(project);
save(join(project, 'input.json'), { terms: ['orion'], files: [{name: 'orion/result.md', text: 'complete'}] });
function scan(task, expected) {
  const args = ['--project', project, '--task', task];
  cli('plan', ...args, '--goal', 'Check folder rule', '--input', 'input.json', '--output', task + '.json');
  cli('run', ...args);
  assert.equal(read(join(project, task + '.json')).status, expected);
}
scan('active', 'FAIL');
withdraw('b');
assert.deepEqual(cli('rules').rules, {});
scan('restored', 'PASS');
assert.equal(git('status', '--porcelain'), '');
const receipt = { head, recovered: next, final: cli('rules').commit, harness, model, run };
save(join(run, 'verification.json'), receipt);
console.log(JSON.stringify(receipt));
