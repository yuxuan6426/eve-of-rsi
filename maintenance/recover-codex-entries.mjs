import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative } from 'node:path';
import { digest, exclusive, read, safe, save, write } from '../io.mjs';
import { assertUniqueEntry, discoveryRoots } from '../suites/skills-creat/lib/discovery.mjs';

const root = realpathSync(join(import.meta.dirname, '..'));
const local = safe(root, '.local');
const [action, batchId] = process.argv.slice(2);
assert.ok(['verify', 'drill', 'rollback', 'reapply'].includes(action),
  'Expected verify, drill, rollback or reapply');
assert.match(batchId ?? '', /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z$/);
const batch = safe(local, 'codex-cutover-backup', batchId);
const receipt = read(safe(batch, 'receipt.json'));
assert.equal(receipt.state, 'switched');
const supportedHosts = new Set(['.codex', '.agents']);

await exclusive(local, () => {
  const drill = action === 'drill' ? mkdtempSync(join(local, 'codex-recovery-drill-')) : null;
  const bindings = new Map();
  const entries = receipt.entries.map(({ name, host, guide, before, after }) => {
    assert.match(name, /^[\w-]+$/);
    assert.ok(supportedHosts.has(host));
    const hostRoot = realpathSync(join(homedir(), host, 'skills'));
    const entry = safe(hostRoot, name, 'SKILL.md');
    const original = readFileSync(safe(batch, host, name + '.md'));
    assert.equal(digest(original), before);
    const suiteName = relative(safe(root, 'suites'), guide).split(/[\\/]/)[0];
    assert.match(suiteName, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    const suite = safe(root, 'suites', suiteName);
    assert.ok(existsSync(safe(suite, relative(suite, guide))));
    const config = safe(suite, '.local/hosts.json');
    const binding = hostRoot;
    const items = bindings.get(config) ?? [];
    items.push(binding);
    bindings.set(config, items);
    const live = readFileSync(entry);
    assert.equal(digest(live), action === 'reapply' ? before : after, 'Unexpected live bytes: ' + entry);
    const archive = safe(batch, 'managed', host, name + '.md');
    const managed = action === 'reapply' ? readFileSync(archive) : live;
    assert.equal(digest(managed), after);
    return { name, hostRoot, file: drill ? safe(drill, host, name, 'SKILL.md') : entry, archive, original, managed };
  });
  if (action === 'reapply') {
    for (const { name, hostRoot, file } of entries) {
      const planned = entries.filter(item => item.name === name).map(item => item.file);
      assertUniqueEntry(name, file, discoveryRoots(hostRoot, [hostRoot]), planned);
    }
  }
  const configs = [...bindings].map(([file, expected]) => {
    const live = read(file);
    assert.ok(Array.isArray(live));
    const has = binding => expected.some(candidate => JSON.stringify(binding) === JSON.stringify(candidate));
    const present = live.filter(has);
    assert.equal(present.length, action === 'reapply' ? 0 : expected.length, 'Unexpected bindings: ' + file);
    return { file: drill ? safe(drill, relative(root, file)) : file, live, expected, has };
  });

  function change(toManaged) {
    const changes = [
      ...entries.map(({ file, original, managed }) => ({ file, next: toManaged ? managed : original })),
      ...configs.map(({ file, expected, has }) => {
        const unaffected = read(file).filter(binding => !has(binding));
        const next = toManaged ? [...unaffected, ...expected] : unaffected;
        return { file, next: Buffer.from(JSON.stringify(next, null, 2) + '\n') };
      }),
    ].map(item => ({ ...item, previous: readFileSync(item.file) }));
    const written = [];
    try {
      for (const { file, next, previous } of changes) {
        assert.ok(readFileSync(file).equals(previous), 'File changed during recovery: ' + file);
        write(file, next);
        written.push({ file, next, previous });
        assert.ok(readFileSync(file).equals(next));
      }
    } catch (error) {
      for (const { file, next, previous } of written.reverse()) {
        if (readFileSync(file).equals(next)) write(file, previous);
      }
      throw error;
    }
  }

  if (drill) {
    for (const item of entries) write(item.file, item.managed);
    for (const item of configs) save(item.file, item.live);
    change(false);
    change(true);
  } else if (action === 'rollback') {
    for (const { archive, managed } of entries) {
      if (existsSync(archive)) assert.ok(readFileSync(archive).equals(managed));
      else write(archive, managed, { createOnly: true });
    }
    change(false);
  } else if (action === 'reapply') {
    change(true);
  }
  const result = { action, batch: batchId, entries: entries.length, configs: configs.length, drill };
  if (drill) save(safe(drill, 'receipt.json'), result);
  console.log(JSON.stringify(result));
});
