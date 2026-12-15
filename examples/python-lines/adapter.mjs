import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

function executable(dir) {
  return join(dir, 'python', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
}

export function install({ dir, recipe }) {
  assert.deepEqual(recipe.packages, []);
  execFileSync(recipe.interpreter, ['-I', '-m', 'venv', '--without-pip', '--copies', join(dir, 'python')],
    { windowsHide: true, timeout: 60000 });
}

function unique(input, { runtime }) {
  return execFileSync(executable(runtime.dir), ['-I', '-B', join(import.meta.dirname, 'unique.py')],
    { input, windowsHide: true, timeout: 30000, maxBuffer: 32 * 1024 * 1024 });
}

export const steps = [{ name: 'unique', run: unique }];

export function verify(output, context) {
  assert.deepEqual(unique(output, context), output);
}

export function test(context) {
  assert.deepEqual(context.rules, {});
  const version = execFileSync(executable(context.runtime.dir),
    ['-I', '-c', 'import sys; print(*sys.version_info[:3]); assert sys.prefix != sys.base_prefix'],
    { windowsHide: true, encoding: 'utf8' }).trim().split(' ').map(Number);
  const [major, minor] = context.runtime.recipe.minimum;
  assert.ok(version[0] === major && version[1] >= minor);
  assert.equal(unique(Buffer.from('乙\n乙\n甲'), context).toString(), '乙\n甲\n');
  return ['venv-python-' + version.join('.'), 'stable-unique-lines'];
}
