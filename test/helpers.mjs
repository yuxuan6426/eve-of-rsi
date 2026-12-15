import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { attribution, git, save } from '../cell/lib/io.mjs';

export const root = resolve(import.meta.dirname, '..');
export const identity = {
  harness: process.env.ASC_HARNESS || 'Node.js test runner',
  model: process.env.ASC_MODEL || 'fixture-only'
};
export const actor = ['--harness', identity.harness, '--model', identity.model];
export const attr = attribution(identity.harness, identity.model);
export const cli = suite => join(suite, 'asc.mjs');

export function call(...args) {
  const result = spawnSync(process.execPath, args, { encoding: 'utf8', windowsHide: true, timeout: 150000 });
  assert.equal(result.status, 0, result.error?.message || result.stderr || result.stdout);
  return JSON.parse(result.stdout);
}

export function fail(pattern, ...args) {
  const result = spawnSync(process.execPath, args, { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  assert.equal(result.status, 1, result.error?.message || result.stdout);
  assert.match(result.stderr + result.stdout, pattern);
}

export async function parallel(...args) {
  const { stdout } = await promisify(execFile)(process.execPath, args, { windowsHide: true, timeout: 90000 });
  return JSON.parse(stdout);
}

export function sandbox(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ASC 中文 '));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));
  const creator = join(dir, 'skills-creat');
  const project = join(dir, 'user project');
  const suite = join(dir, 'cell');
  mkdirSync(project);
  call(join(root, 'create.mjs'), 'creator', '--out', creator, ...actor);
  const source = join(creator, 'example');
  const pack = () => call(cli(creator), 'pack', '--source', source, '--out', suite, ...actor);
  return { dir, creator, project, suite, source, pack, asc: cli(suite) };
}

export function candidate(dir, base, id, change) {
  const file = join(dir, id + '.json');
  save(file, { id, base, source: 'okf/prefix.md', kind: 'add', ...identity, ...change });
  return file;
}

export function commit(dir, title) {
  git(dir, 'add', '--all');
  git(dir, 'commit', '-m', title + '\n\n' + attr);
  return git(dir, 'rev-parse', 'HEAD');
}
