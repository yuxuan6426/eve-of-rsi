import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lintSvg, renderSvgToPng, resolvePolicy } from './lib/blueprint.mjs';

function runLint(input, { rules }) {
  const report = lintSvg(input, rules);
  assert.ok(report.ok, 'Blueprint SVG lint failed: ' + report.errors.join('; '));
  return JSON.stringify({
    lint: report,
    svgBase64: input.toString('base64')
  });
}

function runRender(input, { temp }) {
  const stage = JSON.parse(input.toString('utf8'));
  assert.ok(stage.lint?.ok && typeof stage.svgBase64 === 'string', 'Invalid lint checkpoint payload');
  const svgBytes = Buffer.from(stage.svgBase64, 'base64');
  const pngPath = join(temp, 'preview-2x.png');
  const rendered = renderSvgToPng(svgBytes, pngPath, { scale: 2, tempDir: join(temp, 'browser-work') });
  return JSON.stringify({
    ok: true,
    lint: stage.lint,
    render: {
      scale: rendered.scale,
      background: rendered.background,
      pixelWidth: rendered.pixelWidth,
      pixelHeight: rendered.pixelHeight,
      pngBytes: rendered.pngBytes,
      pngSha256: rendered.pngSha256
    }
  }, null, 2) + '\n';
}

export const steps = [
  { name: 'lint', run: runLint },
  { name: 'render', run: runRender }
];

export function verify(bytes) {
  const report = JSON.parse(bytes.toString('utf8'));
  assert.equal(report.ok, true);
  assert.equal(report.lint?.ok, true);
  assert.ok(Number.isInteger(report.render?.pixelWidth) && report.render.pixelWidth > 0);
  assert.ok(Number.isInteger(report.render?.pixelHeight) && report.render.pixelHeight > 0);
  assert.match(report.render?.pngSha256 ?? '', /^[a-f0-9]{64}$/);
}

export function test({ rules }) {
  const policy = resolvePolicy(rules);
  const sample = readFileSync(join(import.meta.dirname, 'fixtures/sample-blueprint.svg'));
  const good = lintSvg(sample, rules);
  assert.equal(good.ok, true, 'Fixture SVG must pass active rules: ' + good.errors.join('; '));
  assert.equal(good.width, 480);
  assert.equal(good.height, 260);
  assert.equal(good.hasGrid, true);
  assert.equal(good.hasSignalAccent, true);

  // Reject cheap drop shadows, embedded raster images, and external URLs
  const withShadow = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><defs><filter id="s"><feDropShadow dx="0" dy="2" stdDeviation="2"/></filter></defs></svg>');
  assert.equal(lintSvg(withShadow, rules).ok, false);

  const withExternal = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><image href="https://example.com/a.png"/></svg>');
  assert.equal(lintSvg(withExternal, rules).ok, false);

  const withoutGrid = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><rect width="100" height="100" fill="#FFFFFF"/></svg>');
  assert.equal(lintSvg(withoutGrid, rules).ok, !policy.requireGrid && !policy.requireSignalAccent);

  // End-to-end headless Chrome/Edge 2x render check
  const temp = mkdtempSync(join(tmpdir(), 'asc-blueprint-test-'));
  try {
    const linted = Buffer.from(runLint(sample, { rules }));
    const delivered = Buffer.from(runRender(linted, { temp }));
    verify(delivered);
    const parsed = JSON.parse(delivered.toString('utf8'));
    assert.equal(parsed.render.pixelWidth, 960);
    assert.equal(parsed.render.pixelHeight, 520);
  } finally {
    rmSync(temp, { recursive: true, force: true, maxRetries: 4 });
  }

  return ['svg-lint-gate', 'reject-shadow-and-external', 'rule-policy-check', 'headless-2x-png-render'];
}
