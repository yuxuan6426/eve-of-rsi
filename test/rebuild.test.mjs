import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { git, read, save, write } from '../cell/lib/io.mjs';
import { call, commit, fail, sandbox } from './helpers.mjs';

const upstream = {
  '6.0.0': 'sha512-Wu1VHeILBK8KAWJUAiSZQX94GmOE45Rg6/538fKwiloUu21KncEkYGPqob2oSZ5mUT73vLGrHQjKw3KMPwfDzg==',
  '7.0.0': 'sha512-41Cifkg6e8TylSpdtTpeLVMqvSBEVzTttHvERD741+pnZ8ANv0004MRL43QKPDlK9cGvNp6NZWZUBlbGXYxxng=='
};

function dependency(dir, version, integrity = upstream[version]) {
  const manifest = { name: 'probe', version: '1.0.0', dependencies: { 'is-number': version } };
  const resolved = 'https://registry.npmjs.org/is-number/-/is-number-' + version + '.tgz';
  save(join(dir, 'package.json'), manifest);
  save(join(dir, 'package-lock.json'), {
    ...manifest, lockfileVersion: 3, requires: true,
    packages: { '': manifest, 'node_modules/is-number': { version, resolved, integrity } }
  });
}

test('cold install, corruption repair, upgrade, rollback and unavailable distribution', t => {
  const { source, suite, pack, asc } = sandbox(t);
  dependency(source, '6.0.0');
  const adapter = join(source, 'adapter.mjs');
  write(adapter, readFileSync(adapter, 'utf8').replace('const input =',
    "assert.equal(context.runtime.require('is-number')('42'), true);\n  const input ="));
  const original = pack().head;
  const runtime = join(suite, '.local/runtime');
  const lib = join(runtime, 'node_modules/is-number');
  const version = () => read(join(lib, 'package.json')).version;
  assert.equal(version(), '6.0.0');
  rmSync(runtime, { recursive: true });
  fail(/ENOENT/, asc, 'audit');
  call(asc, 'pulse');
  assert.equal(version(), '6.0.0');
  write(join(lib, 'index.js'), 'broken');
  fail(/Runtime drift/, asc, 'audit');
  call(asc, 'pulse');
  dependency(join(suite, 'domain'), '7.0.0');
  const upgrade = commit(suite, 'Test dependency upgrade');
  call(asc, 'rebuild', '--ref', upgrade);
  assert.equal(version(), '7.0.0');
  call(asc, 'rebuild', '--ref', original);
  assert.equal(version(), '6.0.0');
  assert.equal(call(asc, 'audit').acceptance.config, original);
  dependency(join(suite, 'domain'), '0.0.99999', upstream['7.0.0']);
  const missing = commit(suite, 'Test missing distribution');
  fail(/404|is-number-0.0.99999/, asc, 'rebuild', '--ref', missing);
  assert.equal(call(asc, 'audit').acceptance.config, original);
  assert.equal(version(), '6.0.0');
  assert.equal(existsSync(join(suite, 'node_modules')), false);
  assert.deepEqual(readdirSync(join(suite, '.local')).filter(name => /^(env-|npm-)/.test(name)), []);
  assert.equal(git(suite, 'status', '--porcelain'), '');
});
