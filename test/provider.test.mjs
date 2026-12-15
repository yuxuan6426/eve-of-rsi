import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { write } from '../cell/lib/io.mjs';
import { actor, call, cli, root, sandbox } from './helpers.mjs';

test('custom Python installer rebuilds a private venv and executes the real project task', t => {
  const { creator, project, suite, asc } = sandbox(t);
  call(cli(creator), 'pack', '--source', join(root, 'examples/python-lines'), '--out', suite, ...actor);
  rmSync(join(suite, '.local/runtime/python'), { recursive: true });
  const result = call(asc, 'pulse');
  assert.match(result.acceptance.passed[0], /^venv-python-3\./);
  write(join(project, 'input'), '乙\n甲\n甲\n');
  const args = ['--project', project, '--task', 'sample'];
  call(asc, 'plan', ...args, '--goal', '去重', '--input', 'input', '--output', 'output');
  call(asc, 'run', ...args);
  assert.equal(readFileSync(join(project, 'output'), 'utf8'), '乙\n甲\n');
});
