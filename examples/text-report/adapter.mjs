import assert from 'node:assert/strict';

function normalize(bytes) {
  return bytes.toString('utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

function report(bytes, { rules }) {
  let rows = normalize(bytes).split('\n').filter(row => row.trim());
  for (const rule of Object.values(rules)) {
    assert.deepEqual(Object.keys(rule), ['skipPrefix']);
    assert.equal(typeof rule.skipPrefix, 'string');
    assert.match(rule.skipPrefix, /^[#;!%]$/);
    rows = rows.filter(row => !row.startsWith(rule.skipPrefix));
  }
  return JSON.stringify({ lines: rows.length, characters: [...rows.join('')].length }) + '\n';
}

export const steps = [{ name: 'normalize', run: normalize }, { name: 'count', run: report }];

export function verify(bytes) {
  const { lines, characters } = JSON.parse(bytes);
  assert.ok(Number.isSafeInteger(lines) && lines >= 0 && Number.isSafeInteger(characters) && characters >= lines);
}

export function test(context) {
  const input = Buffer.from('甲\r\n\r\n😀');
  assert.deepEqual(JSON.parse(report(input, context)), { lines: 2, characters: 2 });
  const skipped = new Set(Object.values(context.rules).map(r => r.skipPrefix));
  const combined = report(Buffer.from('#a\n;b\n!c\n%d\n字'), context);
  assert.deepEqual(JSON.parse(combined), { lines: 5 - skipped.size, characters: 9 - skipped.size * 2 });
  verify(combined);
  return ['unicode-and-newlines', 'combined-prefix-rules'];
}
