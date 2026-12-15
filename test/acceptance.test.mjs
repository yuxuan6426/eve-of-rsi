import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { digest, git, hashFile, json, read, save, write } from '../cell/lib/io.mjs';
import { actor, attr, call, candidate, cli, fail, parallel, root, sandbox } from './helpers.mjs';

test('source-only clones reconstruct skills-creat and its child without the original trees', t => {
  const { dir, creator, suite } = sandbox(t);
  const copy = join(dir, 'standalone');
  git(dir, 'clone', '--no-local', creator, copy);
  rmSync(creator, { recursive: true, force: true });
  call(cli(copy), 'pulse');
  const legacy = Buffer.from('原交付\r\n跨平台保留字节\r\n');
  write(join(copy, 'example/guide.md'), legacy);
  const generated = call(cli(copy), 'pack', '--source', join(copy, 'example'), '--out', suite, ...actor);
  const proposal = candidate(dir, generated.head, 'persist', { rule: { skipPrefix: '#' } });
  const promoted = call(cli(suite), 'apply', '--file', proposal);
  const replica = join(dir, 'restored');
  git(dir, 'clone', '--no-local', suite, replica);
  rmSync(copy, { recursive: true, force: true });
  rmSync(suite, { recursive: true, force: true });
  assert.equal(existsSync(join(replica, '.local')), false);
  assert.deepEqual(readFileSync(join(replica, 'domain/guide.md')), legacy);
  assert.equal(call(cli(replica), 'pulse').active, promoted.commit);
  assert.deepEqual(call(cli(replica), 'rules').rules, { persist: { skipPrefix: '#' } });
  for (const host of ['first-host', 'second-host']) {
    call(cli(replica), 'bind', '--host', join(dir, host));
  }
  assert.equal(call(cli(replica), 'audit').hosts.length, 2);
});

test('independent packaging, discovery, hard interruption, cross-process resume and delivery', t => {
  const { dir, creator, project, suite, source, pack, asc } = sandbox(t);
  const adapter = join(source, 'adapter.mjs');
  write(adapter, readFileSync(adapter, 'utf8').replace('let rows =',
    'if (process.env.ASC_INTERRUPT) process.exit(17);\n  let rows ='));
  write(join(source, '.env'), 'TEST_SECRET');
  const { head } = pack();
  assert.equal(git(suite, 'rev-parse', 'HEAD'), head);
  assert.ok(git(suite, 'log', '-1', '--format=%B').endsWith(attr));
  assert.equal(existsSync(join(suite, 'domain/.env')), false);
  for (const dir of [creator, join(creator, 'cell'), suite]) {
    assert.match(readFileSync(join(dir, 'GUIDE.md'), 'utf8'), /\]\(ASC-RUN\.md\)/);
    assert.match(readFileSync(join(dir, 'ASC-RUN.md'), 'utf8'), /首次交付回复前/);
    assert.ok(existsSync(join(dir, 'asc.ps1')));
  }
  renameSync(creator, join(dir, 'retired'));
  const host = join(dir, 'host');
  call(asc, 'bind', '--host', host);
  const file = join(host, 'text-report/SKILL.md');
  const stub = readFileSync(file, 'utf8');
  assert.ok(stub.split('\n').length <= 14);
  assert.match(stub, /ASC runtime instructions/);
  assert.ok(existsSync(JSON.parse(stub.match(/^Read (".*") first\./m)[1])));
  const input = join(project, 'input.txt');
  write(input, '甲\r\n\n😀\n');
  const task = ['--project', project, '--task', 'example'];
  call(asc, 'plan', ...task, '--goal', '统计', '--input', 'input.txt', '--output', 'output.json');
  const crashed = spawnSync(process.execPath, [asc, 'run', ...task], {
    env: { ...process.env, ASC_INTERRUPT: 'yes' }, windowsHide: true
  });
  assert.equal(crashed.status, 17);
  const record = read(join(project, '.asc/tasks/example/task.json'));
  assert.equal(record.next, 'count');
  assert.equal(record.completed.length, 1);
  assert.equal(call(asc, 'status', ...task).status, 'running');
  const checkpoint = join(project, record.completed[0].path);
  const bytes = readFileSync(checkpoint);
  write(checkpoint, 'changed');
  fail(/artifact changed/, asc, 'resume', ...task);
  write(checkpoint, bytes);
  const result = call(asc, 'resume', ...task);
  assert.equal(result.result.sha256, hashFile(join(project, 'output.json')));
  assert.deepEqual(read(join(project, 'output.json')), { lines: 2, characters: 2 });
  assert.deepEqual(result, call(asc, 'run', ...task));
  assert.deepEqual(readdirSync(join(suite, '.local/work')), []);
  assert.equal(git(suite, 'status', '--porcelain'), '');
  assert.equal(git(suite, 'ls-files', '.local'), '');
  fail(/Outside root/, asc, 'plan', '--project', project, '--task', 'outside',
    '--goal', 'test', '--input', '../input', '--output', 'result');
});

test('independent repair and hub use the same entry, isolate failures and honor time gates', t => {
  const { dir, suite, pack, asc, creator } = sandbox(t);
  pack();
  const host = join(dir, 'host');
  call(asc, 'bind', '--host', host);
  const entry = join(host, 'text-report/SKILL.md');
  const expected = readFileSync(entry, 'utf8');
  rmSync(entry);
  fail(/changed host/, asc, 'audit');
  assert.equal(call(asc, 'pulse').hosts[0].status, 'repaired');
  const hub = join(dir, 'hub');
  const beat = join(hub, 'heartbeat.mjs');
  call(join(root, 'create.mjs'), 'hub', '--out', hub, ...actor);
  call(beat, 'register', '--suite', suite);
  call(beat, 'register', '--suite', creator);
  write(entry, 'drift\n' + expected);
  const report = call(beat, 'run');
  assert.equal(report.results.length, 2);
  assert.equal(readFileSync(entry, 'utf8'), expected);
  assert.equal(call(beat, 'tick').skipped, true);
  const stamp = join(hub, '.local/digest.json');
  const backdate = hours => save(stamp, { ...report, time: new Date(Date.now() - hours * 3600000).toISOString() });
  backdate(14);
  assert.equal(call(beat, 'tick').skipped, true);
  backdate(25);
  assert.equal(call(beat, 'tick').ok, true);
  write(entry, 'another owner');
  fail(/"ok":false/, beat, 'run');
  assert.equal(readFileSync(entry, 'utf8'), 'another owner');
  assert.deepEqual(call(beat, 'status').last.results.map(r => r.ok), [false, true]);
});

test('reject failed audit and Git commit, revalidate stale proposal, selectively retract earlier rule', t => {
  const { dir, project, suite, pack, asc } = sandbox(t);
  const { head } = pack();
  const state = () => call(asc, 'rules');
  const bad = candidate(dir, head, 'bad', { rule: { skipPrefix: '*' } });
  const first = candidate(dir, head, 'first', { rule: { skipPrefix: '#' } });
  const second = candidate(dir, head, 'second', { rule: { skipPrefix: ';' } });
  fail(/match|input/, asc, 'apply', '--file', bad);
  assert.equal(state().commit, head);
  const hooks = join(dir, 'hooks');
  const blocker = join(hooks, 'pre-commit');
  write(blocker, '#!/bin/sh\nexit 1\n');
  chmodSync(blocker, 0o755);
  git(suite, 'config', 'core.hooksPath', hooks);
  fail(/\bgit(?:\.exe)? commit failed/i, asc, 'apply', '--file', first);
  assert.equal(state().commit, head);
  assert.equal(git(suite, 'status', '--porcelain'), '');
  rmSync(blocker);
  write(join(project, 'in'), '#a\n;b\n字');
  const paused = ['--project', project, '--task', 'before'];
  call(asc, 'plan', ...paused, '--goal', 'original', '--input', 'in', '--output', 'old');
  call(asc, 'run', ...paused, '--until', 'normalize');
  const b = call(asc, 'apply', '--file', second);
  call(asc, 'queue', '--file', first);
  const a = call(asc, 'pulse').processed[0];
  assert.equal(a.acceptance.live, b.commit);
  assert.equal(git(suite, 'rev-parse', a.commit + '^'), b.commit);
  assert.equal(git(suite, 'rev-parse', 'refs/asc/live'), a.commit);
  assert.ok(git(suite, 'log', '-1', '--format=%B').endsWith(attr));
  assert.equal(call(asc, 'apply', '--file', first).duplicate, true);
  assert.deepEqual(Object.keys(state().rules), ['second', 'first']);
  call(asc, 'resume', ...paused);
  assert.deepEqual(read(join(project, 'old')), { lines: 3, characters: 5 });
  assert.equal(state().book.events[0].sourceSha256, hashFile(join(suite, 'domain/okf/prefix.md')));
  const remove = candidate(dir, a.commit, 'retract', { kind: 'remove', target: 'second' });
  call(asc, 'apply', '--file', remove);
  assert.deepEqual(Object.keys(state().rules), ['first']);
  const task = ['--project', project, '--task', 'after'];
  call(asc, 'plan', ...task, '--goal', 'check', '--input', 'in', '--output', 'out');
  call(asc, 'run', ...task);
  assert.deepEqual(read(join(project, 'out')), { lines: 2, characters: 3 });
  assert.equal(git(suite, 'status', '--porcelain'), '');
});

test('simultaneous writers serialize and recover both sides of the Git commit boundary', async t => {
  const { dir, suite, pack, asc } = sandbox(t);
  const { head } = pack();
  const candidates = ['#', ';'].map((skipPrefix, i) => candidate(dir, head, 'event-' + i, { rule: { skipPrefix } }));
  await Promise.all(candidates.map(file => parallel(asc, 'apply', '--file', file)));
  const { commit: tip, book } = call(asc, 'rules');
  assert.equal(book.events.length, 2);
  const parent = git(suite, 'rev-parse', 'HEAD^');
  assert.equal(book.events[1].acceptance.live, parent);
  const journal = join(suite, '.local/publishing.json');
  git(suite, 'update-ref', 'refs/asc/live', parent, tip);
  save(journal, { parent, base: parent, sha256: digest(json(book)) });
  assert.equal(call(asc, 'rules').commit, tip);
  const interrupted = { ...book, events: [] };
  save(journal, { parent: tip, base: tip, sha256: digest(json(interrupted)) });
  save(join(suite, 'rules.json'), interrupted);
  assert.equal(call(asc, 'rules').commit, tip);
  assert.equal(git(suite, 'status', '--porcelain'), '');
});

test('reject escaping package paths and incomplete sources before publishing', t => {
  const { suite, source, pack } = sandbox(t);
  const file = join(source, 'skill.json');
  const skill = read(file);
  save(file, { ...skill, files: ['okf/../../secrets'] });
  assert.throws(pack, /Invalid package path/);
  assert.equal(existsSync(suite), false);
  save(file, skill);
  rmSync(join(source, 'okf/index.md'));
  assert.throws(pack, /Missing package input/);
  assert.equal(existsSync(suite), false);
});
