import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { hashFile, read, write } from '../cell/lib/io.mjs';
import { call, fail, root, sandbox } from './helpers.mjs';

test('compare a clean clone to a frozen output, reject a mismatch, preserve the first receipt', t => {
  const { dir, suite, pack } = sandbox(t);
  const { head } = pack();
  const input = join(dir, 'input');
  const expected = join(dir, 'expected');
  const receipt = join(dir, 'receipt.json');
  write(input, '甲\r\n\r\n乙');
  write(expected, '{"lines":2,"characters":2}\n');
  const args = [join(root, 'check-suite.mjs'), '--suite', suite, '--input', input,
    '--expected', expected, '--until', 'normalize'];
  const report = call(...args, '--receipt', receipt);
  assert.equal(report.head, head);
  assert.equal(report.fixture.output, hashFile(expected));
  assert.deepEqual(report, read(receipt));
  fail(/new receipt/, ...args, '--receipt', receipt);
  write(expected, 'different');
  fail(/differs from reference/, ...args);
  assert.deepEqual(report, read(receipt));
});

test('an adapter that explicitly rejects its output cannot mark the task delivered', t => {
  const { source, pack, project, asc } = sandbox(t);
  const adapter = join(source, 'adapter.mjs');
  write(adapter, readFileSync(adapter, 'utf8').replace('function verify(bytes) {',
    'function verify(bytes) { if (Buffer.isBuffer(bytes)) return false;'));
  pack();
  write(join(project, 'input'), 'test');
  const args = ['--project', project, '--task', 'rejected'];
  call(asc, 'plan', ...args, '--goal', 'test rejection', '--input', 'input', '--output', 'result');
  fail(/verification rejected/, asc, 'run', ...args);
  assert.equal(existsSync(join(project, 'result')), false);
  assert.equal(call(asc, 'status', ...args).status, 'checkpoint');
});
