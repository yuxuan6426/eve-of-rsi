import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';

const original = join(import.meta.dirname, 'original');

function includeFolders(rules) {
  for (const rule of Object.values(rules)) assert.deepEqual(rule, { includeFolders: true });
  return Object.keys(rules).length > 0;
}

function scan(bytes, { temp, rules }) {
  const { terms, files } = JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, ''));
  assert.ok(Array.isArray(terms) && terms.length && terms.every(t => typeof t === 'string' && !/[\r\n]/.test(t)));
  assert.ok(Array.isArray(files) && files.length);
  const root = join(temp, 'surfaces');
  const list = join(temp, 'terms.txt');
  writeFileSync(list, terms.join('\n'), { flag: 'wx' });
  const paths = files.map(({ name, text }) => {
    assert.equal(typeof name, 'string');
    assert.equal(typeof text, 'string');
    const parts = name.split('/');
    for (const part of parts) {
      assert.ok(part && !/[. ]$/.test(part) && !/[\\:\x00-\x1f]/.test(part)
        && !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part), 'Invalid relative path');
    }
    const file = join(root, ...parts);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text, { flag: 'wx' });
    return file;
  });
  const args = ['-I', '-B', join(original, 'scripts/check_surface.py'), '--terms-file', list];
  if (includeFolders(rules)) args.push('--root', root);
  const result = spawnSync('python', [...args, ...paths], { windowsHide: true, timeout: 30000, encoding: 'utf8' });
  if (result.error) throw result.error;
  const report = JSON.parse(result.stdout);
  if (report.status === 'ERROR') throw new Error(report.reason_code);
  assert.equal(result.status, report.status === 'PASS' ? 0 : 1);
  assert.equal(report.files_checked, files.length);
  return result.stdout;
}

export const steps = [{ name: 'scan', run: scan }];

export function verify(bytes) {
  const report = JSON.parse(bytes);
  assert.ok(Number.isInteger(report.files_checked) && report.files_checked > 0);
  assert.ok(Array.isArray(report.failures) && Array.isArray(report.reviews));
  const status = report.failures.length ? 'FAIL' : report.reviews.length ? 'REVIEW' : 'PASS';
  assert.equal(report.status, status);
}

export function test({ rules }) {
  const baseline = JSON.parse(readFileSync(join(import.meta.dirname, 'baseline.json')));
  for (const [file, expected] of Object.entries(baseline.checksums)) {
    const bytes = readFileSync(join(original, file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, file);
  }
  const folders = includeFolders(rules);
  const cases = [
    ['final.md', '核验完成', 'PASS'],
    ['final.md', 'ＤＲＡＦＴ', 'FAIL'],
    ['draft.md', '定稿', 'FAIL'],
    ['draft/final.md', '定稿', folders ? 'FAIL' : 'PASS'],
    ['final.md', '待\u200b复核', 'REVIEW']
  ];
  for (const [name, text, expected] of cases) {
    const temp = mkdtempSync(join(tmpdir(), 'asc-surface-'));
    try {
      const bytes = Buffer.from(JSON.stringify({ terms: ['draft'], files: [{ name, text }] }));
      const result = scan(bytes, { temp, rules });
      verify(result);
      assert.equal(JSON.parse(result).status, expected);
      assert.ok(!result.toLowerCase().includes('draft'));
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  }
  return ['original-sha256', 'clean', 'nfkc', 'filename', 'folder-scope', 'review'];
}
