import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { auditResponsiveDom, captureSite, lintSite, resolvePolicy } from './lib/site-audit.mjs';

function runLint(input, { rules }) {
  const spec = JSON.parse(input.toString('utf8').replace(/^\uFEFF/, ''));
  assert.ok(typeof spec.siteDir === 'string' && spec.siteDir.trim(), 'Input JSON must provide siteDir');
  const siteDir = resolve(spec.siteDir);
  const lint = lintSite(siteDir, rules);
  assert.ok(lint.ok, 'Site lint failed: ' + lint.errors.join('; '));
  return JSON.stringify({
    siteDir,
    width: spec.width || 1440,
    height: spec.height || 1600,
    scale: spec.scale || 2,
    lint
  });
}

async function runCapture(input, { temp }) {
  const stage = JSON.parse(input.toString('utf8'));
  assert.ok(stage.lint?.ok && stage.siteDir, 'Invalid lint checkpoint payload');
  const pngPath = join(temp, 'site-preview-2x.png');
  const capture = await captureSite(stage.siteDir, pngPath, {
    width: stage.width,
    height: stage.height,
    scale: stage.scale,
    tempDir: join(temp, 'browser')
  });
  return JSON.stringify({
    ok: true,
    lint: stage.lint,
    capture: {
      scale: capture.scale,
      pixelWidth: capture.pixelWidth,
      pixelHeight: capture.pixelHeight,
      pngBytes: capture.pngBytes,
      pngSha256: capture.pngSha256
    }
  }, null, 2) + '\n';
}

export const steps = [
  { name: 'lint', run: runLint },
  { name: 'capture', run: runCapture }
];

export function verify(bytes) {
  const report = JSON.parse(bytes.toString('utf8'));
  assert.equal(report.ok, true);
  assert.equal(report.lint?.ok, true);
  assert.ok(Number.isInteger(report.capture?.pixelWidth) && report.capture.pixelWidth > 0);
  assert.ok(Number.isInteger(report.capture?.pixelHeight) && report.capture.pixelHeight > 0);
  assert.match(report.capture?.pngSha256 ?? '', /^[a-f0-9]{64}$/);
}

export async function test({ rules }) {
  const policy = resolvePolicy(rules);
  const starter = join(import.meta.dirname, 'templates/a2-starter');
  const good = lintSite(starter, rules);
  assert.equal(good.ok, true, 'Starter site must pass active rules: ' + good.errors.join('; '));
  assert.equal(good.hasBilingual, true);
  assert.equal(good.vanityHit, false);

  const temp = mkdtempSync(join(tmpdir(), 'asc-pages-kit-test-'));
  try {
    // 1. Reject external CDN links
    const cdnSite = join(temp, 'cdn-site');
    cpSync(starter, cdnSite, { recursive: true });
    writeFileSync(join(cdnSite, 'index.html'), readFileSync(join(cdnSite, 'index.html'), 'utf8')
      .replace('</head>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter" /></head>'));
    assert.equal(lintSite(cdnSite, rules).ok, false);

    // 2. Reject broken local image paths
    const brokenSite = join(temp, 'broken-site');
    cpSync(starter, brokenSite, { recursive: true });
    writeFileSync(join(brokenSite, 'index.html'), readFileSync(join(brokenSite, 'index.html'), 'utf8')
      .replace('placeholder-blueprint.svg', 'missing-diagram.svg'));
    assert.equal(lintSite(brokenSite, rules).ok, false);

    // 3. Respect forbidVanityMetrics rule policy
    const vanitySite = join(temp, 'vanity-site');
    cpSync(starter, vanitySite, { recursive: true });
    writeFileSync(join(vanitySite, 'index.html'), readFileSync(join(vanitySite, 'index.html'), 'utf8')
      .replace('REGISTERED IN ANY HARNESS', 'DOSSIER // LIVE TELEMETRY 11/11'));
    assert.equal(lintSite(vanitySite, rules).ok, !policy.forbidVanityMetrics);

    // 4. End-to-end checkpoint lint + local HTTP 2x headless capture + 375px/1440px responsive DOM gate
    const linted = Buffer.from(runLint(Buffer.from(JSON.stringify({ siteDir: starter, width: 960, height: 640, scale: 2 })), { rules }));
    const delivered = Buffer.from(await runCapture(linted, { temp: join(temp, 'run') }));
    verify(delivered);
    const parsed = JSON.parse(delivered.toString('utf8'));
    assert.equal(parsed.capture.pixelWidth, 1920);
    assert.equal(parsed.capture.pixelHeight, 1280);

    const cleanResp = await auditResponsiveDom(starter, { viewports: [375, 1440], queries: ['/', '/?lang=en'] });
    assert.equal(cleanResp.ok, true, 'Starter must have zero 375px/1440px overflow: ' + JSON.stringify(cleanResp.violations));

    // 5. Reject 375px horizontal overflow caused by rigid wide pre/table blocks
    const leakySite = join(temp, 'overflow-site');
    cpSync(starter, leakySite, { recursive: true });
    writeFileSync(join(leakySite, 'index.html'), readFileSync(join(leakySite, 'index.html'), 'utf8')
      .replace('</main>', '<div style="width:620px;height:20px">wide</div></main>'));
    const badResp = await auditResponsiveDom(leakySite, { viewports: [375], queries: ['/'] });
    assert.equal(badResp.ok, false, 'Responsive CDP audit must catch 375px overflow');
  } finally {
    rmSync(temp, { recursive: true, force: true, maxRetries: 4 });
  }

  return ['starter-a2-lint', 'reject-external-cdn', 'reject-broken-asset', 'vanity-policy-check', 'headless-http-2x-capture', 'responsive-375px-cdp-gate'];
}
