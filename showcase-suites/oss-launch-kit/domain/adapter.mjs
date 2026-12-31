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

    // 7. Reject wide 3-col prose / 2-col long-code / 4-col tables and Mermaid blocks under strict rules while keeping compact tables clean
    const wideTable = join(temp, 'wide-table');
    cpSync(sampleRepo, wideTable, { recursive: true });
    writeFileSync(join(wideTable, 'README.md'), readFileSync(join(wideTable, 'README.md'), 'utf8') +
      '\n\n| 痛点 | 解法 | 收益 |\n| :--- | :--- | :--- |\n| **换宿主跑偏** | 把步骤与契约抽离出提示词并固化到统一确定性协议 | **一次封装全宿主同义执行**：绝不靠模型临场猜意图 |\n');
    const wideSoft = auditRepo({ repoDir: wideTable, stage: 'public', privateStagingApproved: true }, rules);
    assert.equal(wideSoft.ok, !policy.forbidWideMarkdownTables);
    const wideStrict = auditRepo({ repoDir: wideTable, stage: 'public', privateStagingApproved: true }, { s: { forbidWideMarkdownTables: true } });
    assert.equal(wideStrict.ok, false);
    assert.ok(wideStrict.errors.some(e => e.includes('narrow-screen-breaking Markdown table')), 'Expected 3-col prose table error');

    const wide2Col = join(temp, 'wide-2col');
    cpSync(sampleRepo, wide2Col, { recursive: true });
    writeFileSync(join(wide2Col, 'README.md'), readFileSync(join(wide2Col, 'README.md'), 'utf8') +
      '\n\n| Key | Value |\n| :--- | :--- |\n| `OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1` | Long code token breaks 309px mobile container |\n');
    const wide2Strict = auditRepo({ repoDir: wide2Col, stage: 'public', privateStagingApproved: true }, { s: { forbidWideMarkdownTables: true } });
    assert.equal(wide2Strict.ok, false);

    const mermaidRepo = join(temp, 'mermaid-repo');
    cpSync(sampleRepo, mermaidRepo, { recursive: true });
    writeFileSync(join(mermaidRepo, 'README.md'), readFileSync(join(mermaidRepo, 'README.md'), 'utf8') +
      '\n\n```mermaid\nflowchart LR\n  A --> B\n```\n');
    const mmStrict = auditRepo({ repoDir: mermaidRepo, stage: 'public', privateStagingApproved: true }, { s: { forbidMermaidDiagrams: true } });
    assert.equal(mmStrict.ok, false);
    assert.ok(mmStrict.errors.some(e => e.includes('Mermaid diagram')));

    const compactTable = join(temp, 'compact-table');
    cpSync(sampleRepo, compactTable, { recursive: true });
    writeFileSync(join(compactTable, 'README.md'), readFileSync(join(compactTable, 'README.md'), 'utf8') +
      '\n\n| Flag | Default | Meaning |\n| :--- | :--- | :--- |\n| `--strict` | `false` | Fail on error |\n');
    const compactRes = auditRepo({ repoDir: compactTable, stage: 'public', privateStagingApproved: true }, { s: { forbidWideMarkdownTables: true, forbidMermaidDiagrams: true } });
    assert.equal(compactRes.ok, true);
    assert.equal(compactRes.warnings.filter(w => w.includes('Markdown table')).length, 0);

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
