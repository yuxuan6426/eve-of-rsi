import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function audit(...files) {
  const result = spawnSync(process.execPath, [join(import.meta.dirname, 'scripts/audit-matlab-prl.mjs'), ...files],
    { windowsHide: true, encoding: 'utf8', timeout: 15000 });
  if (result.error) throw result.error;
  return result;
}

function checkSource(bytes, { temp }) {
  const file = join(temp, 'figure.m');
  writeFileSync(file, bytes);
  const result = audit(file);
  const lines = result.status === 0 ? result.stdout : result.stderr;
  assert.ok(/^(PASS|FAIL)/u.test(lines), 'MATLAB style gate did not run');
  return JSON.stringify({ status: result.status === 0 ? 'PASS' : 'FAIL',
    findings: [...lines.matchAll(/\[([a-z-]+)\]/gu)].map(match => match[1]) });
}

export const steps = [{ name: 'audit', run: checkSource }];
export function verify(bytes) {
  const value = JSON.parse(bytes);
  assert.equal(value.status, value.findings.length ? 'FAIL' : 'PASS');
}
export function test({ runtime }) {
  const demo = join(import.meta.dirname, 'matlab/prl_demo.m');
  assert.equal(audit(demo).status, 0);
  const temp = mkdtempSync(join(tmpdir(), 'asc-matlab-audit-'));
  try {
    const result = checkSource(Buffer.from("quiver(0, 0, 1, 1)\n"), { temp });
    verify(result);
    assert.deepEqual(JSON.parse(result), { status: 'FAIL', findings: ['default-quiver-blob'] });
    assert.match(readFileSync(join(import.meta.dirname, 'matlab/prl_fig_kit.m'), 'utf8'), /PRL_FIG_PYTHON/u);
    const python = spawnSync('python',
      ['-B', '-c', 'import PIL;from PIL import features;assert PIL.__version__=="12.0.0" and features.check("webp")'],
      { env: { ...process.env, PYTHONPATH: join(runtime.dir, 'python-libs') }, encoding: 'utf8' });
    assert.equal(python.status, 0, python.stderr);
    return ['existing-demo-style', 'quiver-regression', 'pinned-webp-runtime'];
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

export function install({ dir, recipe }) {
  const version = spawnSync('python', ['-c', 'import sys;print(".".join(map(str,sys.version_info[:2])))'],
    { encoding: 'utf8' });
  assert.equal(version.stdout.trim(), recipe.python);
  const lock = join(dir, 'requirements.lock');
  writeFileSync(lock, recipe.requirements.join('\n') + '\n');
  const wheelhouse = process.env.ASC_WHEELHOUSE;
  const source = wheelhouse ? ['--no-index', '--find-links', wheelhouse] : [];
  const result = spawnSync('python', ['-m', 'pip', 'install', '--disable-pip-version-check',
    '--require-hashes', '--only-binary=:all:', '--no-compile', '--no-cache-dir', '--target',
    join(dir, 'python-libs'), '-r', lock, ...source], { encoding: 'utf8', timeout: 90000 });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr || result.stdout);
}
