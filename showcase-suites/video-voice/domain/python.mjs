import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function python(args, directory, stdio = 'pipe', overrides = {}) {
  const env = { ...process.env, ...overrides, PYTHONDONTWRITEBYTECODE: '1', PYTHONUTF8: '1',
    PYTHONPATH: join(directory, 'python-libs') };
  const result = spawnSync('python', ['-B', ...args], { env, stdio, encoding: 'utf8', windowsHide: true });
  if (result.error) throw result.error;
  return result;
}

export function install({ dir, recipe }) {
  const version = python(['-c', 'import sys;print(".".join(map(str, sys.version_info[:2])))'], dir);
  assert.equal(version.stdout.trim(), recipe.python);
  const file = join(dir, 'requirements.lock');
  writeFileSync(file, recipe.requirements.join('\n') + '\n');
  const wheelhouse = process.env.ASC_WHEELHOUSE;
  const source = wheelhouse ? ['--no-index', '--find-links', wheelhouse] : [];
  const result = spawnSync('python', ['-m', 'pip', 'install', '--disable-pip-version-check',
    '--require-hashes', '--only-binary=:all:', '--no-compile', '--no-cache-dir', '--target', join(dir, 'python-libs'),
    '-r', file, ...source], { encoding: 'utf8', timeout: 180000 });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr || result.stdout);
}
