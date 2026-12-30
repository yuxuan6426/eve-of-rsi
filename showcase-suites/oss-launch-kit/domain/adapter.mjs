import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditRepo, buildLaunchManifest, resolvePolicy, validateSocialCopy } from './lib/launch-audit.mjs';

function runAudit(input, { rules }) {
  const spec = JSON.parse(input.toString('utf8').replace(/^\uFEFF/, ''));
  assert.ok(typeof spec.repoDir === 'string' && spec.repoDir.trim(), 'Input JSON must specify repoDir');
  const audit = auditRepo(spec, rules);
  assert.ok(audit.ok, 'Launch preflight failed: ' + audit.errors.join('; '));
  return JSON.stringify({ spec, audit });
}

function runManifest(input) {
  const { spec, audit } = JSON.parse(input.toString('utf8'));
  assert.ok(audit?.ok, 'Invalid audit checkpoint payload');
  const manifest = buildLaunchManifest(spec, audit);
  return JSON.stringify(manifest, null, 2) + '\n';
}

export const steps = [
  { name: 'audit', run: runAudit },
  { name: 'manifest', run: runManifest }
];

export function verify(bytes) {
  const report = JSON.parse(bytes.toString('utf8'));
  assert.equal(report.ok, true);
  assert.ok(typeof report.license === 'string' && report.license !== 'unknown' && report.license !== 'missing');
  assert.match(report.manifestSha256 ?? '', /^[a-f0-9]{64}$/);
  assert.ok(Array.isArray(report.checklist) && report.checklist.length >= 5);
}

export function test({ rules }) {
  const policy = resolvePolicy(rules);
  const sampleRepo = join(import.meta.dirname, 'fixtures/sample-repo');

  // 1. Clean sample fixture passes public preflight when privateStagingApproved=true
  const okSpec = {
    project: 'sample-oss',
    repo: 'owner/sample-oss',
    repoDir: sampleRepo,
    stage: 'public',
    privateStagingApproved: true,
    modules: ['core', 'bilingual', 'pages', 'social']
  };
  const okAudit = auditRepo(okSpec, rules);
  assert.equal(okAudit.ok, true, 'Sample fixture must pass active rules: ' + okAudit.errors.join('; '));
  assert.equal(okAudit.license.spdx, 'MIT');
  assert.equal(okAudit.bilingualLinked, true);

  const temp = mkdtempSync(join(tmpdir(), 'asc-oss-launch-test-'));
  try {
    // 2. Reject local path leak & leftover -private staging URL on public launch
    const leaky = join(temp, 'leaky');
    cpSync(sampleRepo, leaky, { recursive: true });
    writeFileSync(join(leaky, 'README.md'), readFileSync(join(leaky, 'README.md'), 'utf8') +
      '\nSee C:\\Users\\alice\\secret and https://github.com/owner/sample-private\n');
    const leakyRes = auditRepo({ repoDir: leaky, stage: 'public', privateStagingApproved: true }, rules);
    assert.equal(leakyRes.ok, false);

    // 3. Reject corrupted Apache-2.0 text that GitHub classifies as "Other"
    const badLic = join(temp, 'bad-license');
    cpSync(sampleRepo, badLic, { recursive: true });
    writeFileSync(join(badLic, 'LICENSE'),
      'Apache License\nVersion 2.0, January 2004\nwith or without permissions\nclaims imposed against\n');
    const badLicRes = auditRepo({ repoDir: badLic, stage: 'public', privateStagingApproved: true }, rules);
    assert.equal(badLicRes.ok, false);

    // 4. Reject broken relative Markdown link
    const broken = join(temp, 'broken');
    cpSync(sampleRepo, broken, { recursive: true });
    writeFileSync(join(broken, 'README.md'), readFileSync(join(broken, 'README.md'), 'utf8') +
      '\nSee [Missing Spec](SPEC-MISSING.md)\n');
    assert.equal(auditRepo({ repoDir: broken, stage: 'public', privateStagingApproved: true }, rules).ok, false);

    // 5. Enforce two-stage private review gate per active policy
    const unapproved = auditRepo({ repoDir: sampleRepo, stage: 'public', privateStagingApproved: false }, rules);
    assert.equal(unapproved.ok, !policy.requirePrivateReviewGate);

    // 6. Validate social copy gates (X 280 URL-weighting & Moments no-backticks)
    const goodX = validateSocialCopy('Open-sourced Sample OSS!\n\nhttps://github.com/owner/very-long-repository-name-example', { mode: 'x' });
    assert.equal(goodX.ok, true);
    assert.equal(goodX.weightedChars, 'Open-sourced Sample OSS!\n\n'.length + 23);
    const badMoments = validateSocialCopy('这是带反引号 `SKILL.md` 的文案。'.repeat(25), { mode: 'moments', minCjk: 100, maxCjk: 400 });
    assert.equal(badMoments.ok, false);

    // 7. Warn on wide 4-col prose/multi-link README tables while keeping compact 2-3 col tables clean
    const wideTable = join(temp, 'wide-table');
    cpSync(sampleRepo, wideTable, { recursive: true });
    writeFileSync(join(wideTable, 'README.md'), readFileSync(join(wideTable, 'README.md'), 'utf8') +
      '\n\n| 项目 | 方向 | 简介 | 链接 |\n| :--- | :--- | :--- | :--- |\n| **Demo** | `AI` | 这是一段在窄屏与手机端会被挤压变形的很长很长的项目功能简介说明文字。 | [官网](https://example.com) · [源码](https://github.com/owner/demo) |\n');
    const wideRes = auditRepo({ repoDir: wideTable, stage: 'public', privateStagingApproved: true }, rules);
    assert.equal(wideRes.ok, true);
    assert.ok(wideRes.warnings.some(w => w.includes('wide Markdown table')), 'Expected wide-table warning');

    const compactTable = join(temp, 'compact-table');
    cpSync(sampleRepo, compactTable, { recursive: true });
    writeFileSync(join(compactTable, 'README.md'), readFileSync(join(compactTable, 'README.md'), 'utf8') +
      '\n\n| Flag | Default | Meaning |\n| :--- | :--- | :--- |\n| `--strict` | `false` | Fail on error |\n');
    const compactRes = auditRepo({ repoDir: compactTable, stage: 'public', privateStagingApproved: true }, rules);
    assert.equal(compactRes.ok, true);
    assert.equal(compactRes.warnings.filter(w => w.includes('wide Markdown table')).length, 0);

    // 8. End-to-end 2-step checkpoint audit -> manifest -> verify
    const audited = Buffer.from(runAudit(Buffer.from(JSON.stringify(okSpec)), { rules }));
    const delivered = Buffer.from(runManifest(audited));
    verify(delivered);
  } finally {
    rmSync(temp, { recursive: true, force: true, maxRetries: 4 });
  }

  return [
    'fixture-public-preflight',
    'reject-privacy-and-staging-leak',
    'reject-corrupted-apache-license',
    'reject-broken-markdown-link',
    'private-review-gate-policy',
    'social-copy-x-and-moments-gate',
    'warn-wide-readme-markdown-tables',
    'checkpoint-audit-and-manifest'
  ];
}
