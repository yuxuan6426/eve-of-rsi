import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { git, read, save } from '../cell/lib/io.mjs';
import { call, candidate, fail, identity, sandbox } from './helpers.mjs';

test('record a local OKF note, verify provenance, promote through pulse, and reject conflicting event IDs', t => {
  const { dir, suite, pack, asc } = sandbox(t);
  const { head } = pack();
  const file = join(dir, 'observation.json');
  save(file, {
    id: 'notes', title: '标记行', problem: '行首带 ! 表示说明',
    method: '按首字符过滤', evidence: '输入 !a 和 b，预期剩余一行',
    ...identity
  });
  const note = call(asc, 'learn', '--file', file);
  assert.equal(note.source, 'okf/notes.md');
  assert.match(readFileSync(join(suite, 'domain/okf/index.md'), 'utf8'), /notes.md/);
  assert.ok(read(join(suite, 'domain/skill.json')).files.includes(note.source));
  assert.equal(call(asc, 'rules').commit, head);
  const proposal = candidate(dir, head, 'notes', { source: note.source, rule: { skipPrefix: '!' } });
  call(asc, 'queue', '--file', proposal);
  const event = call(asc, 'pulse').processed[0];
  assert.equal(event.acceptance.parent, note.commit);
  save(proposal, { ...read(proposal), rule: { skipPrefix: '#' } });
  fail(/Conflicting/, asc, 'apply', '--file', proposal);
  assert.equal(git(suite, 'status', '--porcelain'), '');
});
