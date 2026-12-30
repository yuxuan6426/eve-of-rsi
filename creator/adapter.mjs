import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bindings } from '../lib/hosts.mjs';
import { core } from '../lib/pack.mjs';
import { ensure, read } from '../lib/io.mjs';

export function test({ root, rules }) {
  ensure(Object.keys(rules).length === 0, 'Creator accepts only reviewed code changes');
  for (const path of core) ensure(existsSync(join(root, 'cell', path)), 'Missing template: ' + path);
  const sandbox = mkdtempSync(join(realpathSync(tmpdir()), 'asc-discovery-'));
  try {
    const fixture = join(sandbox, 'suite');
    const preferred = join(sandbox, 'preferred');
    const legacy = join(sandbox, 'legacy');
    const separate = join(sandbox, 'separate');
    const config = join(fixture, '.local', 'hosts.json');
    const skill = { name: 'scope-check', description: 'Discovery scope test' };
    const primary = join(preferred, skill.name, 'SKILL.md');
    const duplicate = join(legacy, 'renamed', 'SKILL.md');
    const scope = [preferred, legacy];
    mkdirSync(join(legacy, 'renamed'), { recursive: true });
    const stub = '---\nname: "scope-check" # existing distribution\ndescription: duplicate\n---\n';
    writeFileSync(duplicate, stub);
    assert.throws(() => bindings(fixture, skill, { host: preferred, discovery: scope, repair: true }), /Duplicate Skill/);
    assert.ok(!existsSync(primary) && !existsSync(config));

    rmSync(duplicate);
    bindings(fixture, skill, { host: preferred, discovery: scope, repair: true });
    assert.deepEqual(read(config), [{ folder: preferred, roots: scope }]);
    assert.throws(() => bindings(fixture, skill, { host: legacy, repair: true }), /Duplicate Skill/);
    bindings(fixture, skill, { host: separate, repair: true });
    assert.equal(bindings(fixture, skill).length, 2);

    rmSync(primary);
    writeFileSync(duplicate, stub);
    assert.throws(() => bindings(fixture, skill, { repair: true }), /Duplicate Skill/);
    assert.ok(!existsSync(primary));
  } finally {
    rmSync(sandbox, { recursive: true });
  }
  return ['embedded-template', 'host-discovery-scope'];
}
