import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { build, python, install } from './engine.mjs';
export { install };
function generate(input, { runtime, temp }) {
  const out = join(temp, 'part.glb');
  build(runtime.dir, runtime.recipe, ['single', out], { input });
  return readFileSync(out);
}
export function preview(model, html, runtime, opts) {
  const args = ['preview', model, '--output', html];
  if (opts.open === 'false') args.push('--no-open');
  if (opts.title) args.push('--title', opts.title);
  if (opts.note) args.push('--note', opts.note);
  return JSON.parse(build(runtime.dir, runtime.recipe, args));
}
export const steps = [{ name: 'model-glb', run: generate }];
export function verify(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'glTF');
  assert.equal(buf.readUInt32LE(4), 2);
  assert.equal(buf.readUInt32LE(8), buf.length);
  assert.ok(JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString()).meshes.length);
}
export function test({ root, runtime, rules }) {
  assert.deepEqual(Object.keys(rules), []);
  python(runtime.recipe, process.argv[2] === 'pulse');
  const temp = mkdtempSync(join(root, '.local', 'verify-'));
  try {
    const report = JSON.parse(build(runtime.dir, runtime.recipe, ['selftest', join(temp, 'flange')]));
    assert.equal(report.stl.genus, 9);
    const page = readFileSync(join(temp, 'flange', 'flange.html'), 'utf8');
    assert.equal(report.preview.sha256, report.sha256['flange.html']);
    assert.equal(report.preview.model_sha256, report.sha256['flange.glb']);
    assert.ok(page.includes('ViewerLib') && !page.includes('@@MODEL@@'));
    const pair = generate(
      Buffer.from(`base = box(8,10,12)
top = cyl(2,3,z0=8)`),
      { runtime, temp },
    );
    verify(pair);
    const result = preview(join(temp, 'part.glb'), join(temp, 'pair.html'), runtime, { open: 'false' });
    assert.equal(result.browser.status, 'skipped');
    assert.ok(readFileSync(join(temp, 'pair.html'), 'utf8').includes(pair.toString('base64')));
    assert.throws(
      () =>
        build(runtime.dir, runtime.recipe, ['single', join(temp, 'invalid.glb')], {
          input: 'broken = ???',
          stdio: ['pipe', 'pipe', 'pipe'],
        }),
      (e) => e.status === 1 && /unexpected character/.test(e.stderr),
    );
    return [
      'Sculta ' + runtime.recipe.version,
      'Conda Python ' + runtime.recipe.python,
      'strict flange + 8 counterbores + center bore',
      'STL/GLB readback + PNG + SVG',
      'MCP eval',
      'offline Three.js single + assembly, silent QA',
      'reject malformed script',
    ];
  } finally {
    rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
  }
}
