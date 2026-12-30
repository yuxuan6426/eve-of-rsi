import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditPackDir, checkEnglishCodeIds, checkMathHygieneText } from './lib/gates.mjs';
import { archiveFinalCourse, packageGeminiPack } from './lib/packager.mjs';
import { getEffectiveBannedTerms, resolvePolicy } from './lib/policy.mjs';
import { initCourseWorkspace, scanCourseDir } from './lib/scanner.mjs';
import { inferTrackFromSignals, listTracks, loadTrack, mapPriority } from './lib/tracks.mjs';

function sha256Hex(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function runValidateCoursePlan(input, { rules }) {
  const plan = JSON.parse(input.toString('utf8').replace(/^\uFEFF/, ''));
  assert.equal(typeof plan.courseSlug, 'string');
  assert.match(plan.courseSlug, /^[a-z0-9][a-z0-9-]{0,31}$/);
  assert.equal(typeof plan.courseTitle, 'string');
  assert.ok(plan.courseTitle.trim().length > 0);
  const policy = resolvePolicy(rules);
  const trackId = plan.track || policy.defaultTrack;
  const track = loadTrack(trackId);
  return JSON.stringify({ plan, policy, track });
}

function runCompileReviewBlueprint(input) {
  const { plan, policy, track } = JSON.parse(input.toString('utf8'));
  const bannedTerms = getEffectiveBannedTerms(policy);
  const blueprint = {
    ok: true,
    courseSlug: plan.courseSlug,
    courseTitle: plan.courseTitle,
    track: track.id,
    buildWebApp: false,
    requireHundredPercentBanana: track.id === 'stem-physics' ? policy.requireHundredPercentBanana : false,
    requirePureChineseIds: policy.requirePureChineseIds,
    defaultArchiveMode: policy.defaultArchiveMode,
    maxChunkChars: policy.maxChunkChars,
    bannedTermsCount: bannedTerms.length,
    models: track.models,
    packFiles: track.packFiles,
    colorLegend: track.colorLegend,
    blueprintSha256: sha256Hex(
      Buffer.from(
        `${plan.courseSlug}:${track.id}:${policy.maxChunkChars}:${policy.requirePureChineseIds}:${policy.defaultArchiveMode}:${bannedTerms.join(',')}`,
        'utf8'
      )
    )
  };
  return JSON.stringify(blueprint, null, 2) + '\n';
}

export const steps = [
  { name: 'validate-course-plan', run: runValidateCoursePlan },
  { name: 'compile-review-blueprint', run: runCompileReviewBlueprint }
];

export function verify(bytes) {
  const out = JSON.parse(bytes.toString('utf8'));
  assert.equal(out.ok, true);
  assert.equal(out.buildWebApp, false);
  assert.ok(out.track === 'stem-physics' || out.track === 'pedagogy-essay');
  assert.ok(Array.isArray(out.packFiles) && out.packFiles.length >= 6);
  assert.equal(typeof out.requirePureChineseIds, 'boolean');
  assert.ok(out.defaultArchiveMode === 'minimal' || out.defaultArchiveMode === 'keep-workspace');
  assert.ok(out.models && !/claude|anthropic/i.test(JSON.stringify(out.models.ocrAndAlign + out.models.deepAudit + out.models.prosePolish)));
  assert.match(out.blueprintSha256 || '', /^[a-f0-9]{64}$/);
}

const VALID_PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

export async function test({ rules }) {
  // 1. Rules & policy validation (empty, multi-rule, conflict override, invalid rejection)
  const basePol = resolvePolicy({});
  assert.equal(basePol.defaultTrack, 'stem-physics');
  assert.equal(basePol.requireHundredPercentBanana, true);
  assert.equal(basePol.requirePureChineseIds, true);
  assert.equal(basePol.requireEvenOverviewFigures, false);
  assert.equal(basePol.defaultArchiveMode, 'minimal');
  assert.equal(basePol.maxChunkChars, 11000);

  const composed = resolvePolicy({
    r1: {
      defaultTrack: 'pedagogy-essay',
      extraBannedTerms: ['爆款'],
      maxChunkChars: 9000,
      requirePureChineseIds: false,
      requireEvenOverviewFigures: true,
      defaultArchiveMode: 'keep-workspace'
    },
    r2: {
      defaultTrack: 'stem-physics',
      extraBannedTerms: ['干货'],
      requireHundredPercentBanana: false,
      defaultArchiveMode: 'minimal'
    }
  });
  assert.equal(composed.defaultTrack, 'stem-physics');
  assert.equal(composed.requireHundredPercentBanana, false);
  assert.equal(composed.requirePureChineseIds, false);
  assert.equal(composed.requireEvenOverviewFigures, true);
  assert.equal(composed.defaultArchiveMode, 'minimal');
  assert.equal(composed.maxChunkChars, 9000);
  assert.ok(getEffectiveBannedTerms(composed).includes('爆款'));
  assert.ok(getEffectiveBannedTerms(composed).includes('干货'));
  assert.throws(() => resolvePolicy({ bad: { defaultTrack: 'unknown' } }));
  assert.throws(() => resolvePolicy({ bad: { maxChunkChars: 500 } }));
  assert.throws(() => resolvePolicy({ bad: { requireHundredPercentBanana: 'yes' } }));
  assert.throws(() => resolvePolicy({ bad: { requirePureChineseIds: 'no' } }));
  assert.throws(() => resolvePolicy({ bad: { requireEvenOverviewFigures: 1 } }));
  assert.throws(() => resolvePolicy({ bad: { defaultArchiveMode: 'full' } }));
  assert.throws(() => resolvePolicy({ bad: { extraBannedTerms: [''] } }));

  const activePol = resolvePolicy(rules);
  assert.ok(activePol.maxChunkChars >= 4000);

  // 2. Dual-track catalog, inference, and plain 3-tier priority mapping
  const allTracks = listTracks();
  assert.equal(allTracks.length, 2);
  assert.equal(inferTrackFromSignals({ courseTitle: '量子力学', fileNames: ['试卷01.pdf'] }).track, 'stem-physics');
  assert.equal(inferTrackFromSignals({ courseTitle: '中学物理课程标准与教学设计', fileNames: ['新课标教案.docx'] }).track, 'pedagogy-essay');
  assert.deepEqual(mapPriority('S', true), { priority: '核心必考', colorHint: 'red', colorZh: '红' });
  assert.deepEqual(mapPriority('A', false), { priority: '高频重点', colorHint: 'blue', colorZh: '蓝' });
  assert.deepEqual(mapPriority('C', true), { priority: '高频重点', colorHint: 'blue', colorZh: '蓝' });
  assert.deepEqual(mapPriority('C', false), { priority: '常规补充', colorHint: 'black', colorZh: '黑' });

  // 3. Scanner SHA-256 deduplication + workspace scaffolding
  const tmp = mkdtempSync(join(tmpdir(), 'exam-review-forge-test-'));
  try {
    const rawCourse = join(tmp, 'em-course');
    mkdirSync(join(rawCourse, '试卷'), { recursive: true });
    mkdirSync(join(rawCourse, '重点照片'), { recursive: true });
    writeFileSync(join(rawCourse, '试卷', '电磁学真题01.pdf'), Buffer.from('exam-1-bytes'));
    writeFileSync(join(rawCourse, '重点照片', 'p1.jpg'), Buffer.from('same-photo-bytes'));
    writeFileSync(join(rawCourse, '重点照片', 'p1-dup.jpg'), Buffer.from('same-photo-bytes'));
    writeFileSync(join(rawCourse, '重点照片', 'review.m4a'), Buffer.from('audio-bytes'));

    const scan = scanCourseDir(rawCourse, { courseTitle: '电磁学' });
    assert.equal(scan.recommendedTrack, 'stem-physics');
    assert.equal(scan.totalFilesScanned, 4);
    assert.equal(scan.uniqueFiles, 3);
    assert.equal(scan.duplicateCount, 1);
    assert.equal(scan.counts.exams, 1);
    assert.equal(scan.counts['focus-photo'], 1);
    assert.equal(scan.counts['focus-audio'], 1);

    const init = initCourseWorkspace({ dirPath: join(tmp, 'qm-work'), slug: 'qm-2027', title: '量子力学', trackId: 'stem-physics' });
    assert.equal(init.ok, true);
    assert.equal(init.copiedScripts.length, 3);

    // 4. Five hard gates: detect bad pack (including English IDs & uneven figures) AND pass clean pack
    const cleanPack = join(tmp, 'opt-course', 'gemini-task-pack');
    mkdirSync(join(cleanPack, 'figures'), { recursive: true });
    writeFileSync(join(cleanPack, 'figures', 'opt-fig-01.png'), VALID_PNG_1X1);
    writeFileSync(join(cleanPack, 'figures', 'opt-fig-02.png'), VALID_PNG_1X1);
    writeFileSync(join(cleanPack, '00-GEMINI-TASK-BRIEF.md'), '# 说明\n\n一份两式排版提示词。\n', 'utf8');
    writeFileSync(
      join(cleanPack, '02-calculation.md'),
      '## 计算01 光栅衍射 核心必考(红)\n\n计算 $\\vec{E} = -\\nabla \\varphi$。\n\n![图01：光路](./figures/opt-fig-01.png)\n![图02：衍射](./figures/opt-fig-02.png)\n',
      'utf8'
    );
    writeFileSync(join(cleanPack, 'compact-bank.json'), JSON.stringify({ course: '光学', questions: [] }), 'utf8');
    const bwLog = join(tmp, 'banana.jsonl');
    writeFileSync(
      bwLog,
      JSON.stringify({ out_name: 'opt-fig-01.png', model: 'gemini-nano-banana-3' }) +
        '\n' +
        JSON.stringify({ out_name: 'opt-fig-02.png', model: 'gemini-nano-banana-3' }) +
        '\n',
      'utf8'
    );

    const passRes = auditPackDir(cleanPack, { bwResultsPath: bwLog, trackId: 'stem-physics', requireEvenFigures: true, rules });
    assert.equal(passRes.status, 'PASS');
    assert.equal(passRes.ok, true);
    assert.equal(passRes.counts.figureCountEven, true);
    assert.deepEqual(passRes.figureDimensions['opt-fig-01.png'], { width: 1, height: 1 });
    assert.equal(checkEnglishCodeIds('### 计算01 光栅衍射\n![图01](./figures/opt-fig-01.png)').length, 0);

    // 5. packageGeminiPack: clean pack -> valid ZIP (PK\x03\x04); dirty pack -> refused
    const zipOut = join(tmp, 'opt-course', 'opt-gemini-task-pack.zip');
    const pkgOk = packageGeminiPack({
      packDir: cleanPack,
      outZip: zipOut,
      bwResultsPath: bwLog,
      trackId: 'stem-physics',
      requireEvenFigures: true,
      rules
    });
    assert.equal(pkgOk.ok, true);
    assert.equal(pkgOk.entriesCount, 5);
    assert.match(pkgOk.sha256, /^[a-f0-9]{64}$/);
    assert.equal(readFileSync(zipOut).subarray(0, 4).toString('hex'), '504b0304');

    const dirtyPack = join(tmp, 'dirty-pack');
    mkdirSync(join(dirtyPack, 'figures'), { recursive: true });
    writeFileSync(join(dirtyPack, 'figures', 'fig-1.png'), VALID_PNG_1X1);
    writeFileSync(
      join(dirtyPack, '02-core-must-know.md'),
      '# OPT-01 S级绝杀\u200b\n\n$\\mathbf{E} = 0 \\tag{1}$ 和 \\frac{1}{2}\n\n![missing](./figures/nope.png)\n',
      'utf8'
    );
    writeFileSync(join(dirtyPack, 'compact-bank.json'), '{"course":"撞库"}', 'utf8');
    const badBwLog = join(tmp, 'bad-bw.jsonl');
    writeFileSync(badBwLog, JSON.stringify({ out_name: 'fig-1.png', model: 'deterministic_bw' }) + '\n', 'utf8');

    const failRes = auditPackDir(dirtyPack, { bwResultsPath: badBwLog, trackId: 'stem-physics', requireEvenFigures: true, rules: {} });
    assert.equal(failRes.status, 'FAIL');
    assert.ok(failRes.gates.brokenLinks.length >= 1);
    assert.ok(failRes.gates.mathIssues.length >= 3);
    assert.ok(failRes.gates.surfaceFailures.length >= 3);
    assert.ok(failRes.gates.zeroWidthFiles.includes('02-core-must-know.md'));
    assert.equal(failRes.gates.nonBanana.length, 1);
    assert.ok(failRes.gates.englishCodeIds.some(x => x.id === 'OPT-01'));
    assert.equal(failRes.gates.unevenFiguresFailure, true);
    assert.ok(checkMathHygieneText('$x + y$', 'ok').length === 0);

    // Override --allow-english-ids disables Gate 5 cleanly
    const legacyRes = auditPackDir(dirtyPack, { bwResultsPath: badBwLog, allowEnglishIds: true, rules: {} });
    assert.equal(legacyRes.gates.englishCodeIds.length, 0);

    const pkgFail = packageGeminiPack({ packDir: dirtyPack, outZip: join(tmp, 'never.zip'), bwResultsPath: badBwLog, rules: {} });
    assert.equal(pkgFail.ok, false);
    assert.equal(existsSync(join(tmp, 'never.zip')), false);

    // 6. archiveFinalCourse: dry-run, keep-workspace, and default minimal pure-delivery cleanup
    const archDir = join(tmp, 'opt-course');
    mkdirSync(join(archDir, 'raw', 'slides'), { recursive: true });
    mkdirSync(join(archDir, 'raw', 'bank'), { recursive: true });
    mkdirSync(join(archDir, 'raw', 'syllabus'), { recursive: true });
    mkdirSync(join(archDir, 'work', 'pdf-pages'), { recursive: true });
    mkdirSync(join(archDir, 'scripts'), { recursive: true });
    mkdirSync(join(archDir, 'bank'), { recursive: true });
    mkdirSync(join(archDir, 'md', 'reports'), { recursive: true });
    writeFileSync(join(archDir, '光学讲义.pdf'), Buffer.from('final-pdf-bytes'));
    writeFileSync(join(archDir, '光学讲义.docx'), Buffer.from('final-docx-bytes'));
    writeFileSync(join(archDir, 'raw', 'slides', 'ch01.ppt'), Buffer.from('ppt-orig'));
    writeFileSync(join(archDir, 'raw', 'slides', 'ch01.pdf'), Buffer.alloc(4096, 1));
    writeFileSync(join(archDir, 'raw', 'bank', 'zkh-bank.doc'), Buffer.from('doc-orig'));
    writeFileSync(join(archDir, 'raw', 'bank', 'zkh-bank-orig.pdf'), Buffer.alloc(2048, 2));
    writeFileSync(join(archDir, 'raw', 'manifest.json'), JSON.stringify([
      { category: 'slides', rel_path: 'raw/slides/ch01.ppt', original_name: 'ch01.ppt', size_bytes: 8, sha256: 'aaaa11112222' },
      { category: 'slides', rel_path: 'raw/slides/ch01.pdf', original_name: 'ch01.pdf', size_bytes: 4096, sha256: 'bbbb11112222' },
      { category: 'bank', rel_path: 'raw/bank/zkh-bank.doc', original_name: 'zkh.doc', size_bytes: 8, sha256: 'cccc11112222' }
    ]), 'utf8');
    writeFileSync(join(archDir, 'work', 'pdf-pages', 'p01.png'), Buffer.alloc(8192, 3));
    writeFileSync(join(archDir, 'scripts', 'run.py'), '# script\n', 'utf8');
    writeFileSync(join(archDir, 'bank', 'master.json'), '{}', 'utf8');
    writeFileSync(join(archDir, 'md', 'reports', 'audit.md'), '# audit\n', 'utf8');

    const dry = archiveFinalCourse({ dirPath: archDir, mode: 'minimal', dryRun: true });
    assert.equal(dry.ok, true);
    assert.equal(dry.dryRun, true);
    assert.equal(dry.movedFinals.length, 2);
    assert.equal(dry.prunedRawCount, 2);
    assert.equal(existsSync(join(archDir, 'work')), true);

    const kept = archiveFinalCourse({ dirPath: archDir, mode: 'keep-workspace', dryRun: false });
    assert.equal(kept.ok, true);
    assert.equal(existsSync(join(archDir, 'final', '光学讲义.pdf')), true);
    assert.equal(existsSync(join(archDir, 'final', '光学讲义.docx')), true);
    assert.equal(existsSync(join(archDir, 'raw', 'slides', 'ch01.ppt')), true);
    assert.equal(existsSync(join(archDir, 'raw', 'slides', 'ch01.pdf')), false);
    assert.equal(existsSync(join(archDir, 'raw', 'bank', 'zkh-bank.doc')), true);
    assert.equal(existsSync(join(archDir, 'raw', 'bank', 'zkh-bank-orig.pdf')), false);
    assert.equal(existsSync(join(archDir, 'work')), false);
    assert.equal(existsSync(join(archDir, 'scripts')), true);

    const minimal = archiveFinalCourse({ dirPath: archDir, mode: 'minimal', dryRun: false });
    assert.equal(minimal.ok, true);
    assert.equal(existsSync(join(archDir, 'scripts')), false);
    assert.equal(existsSync(join(archDir, 'bank')), false);
    assert.equal(existsSync(join(archDir, 'gemini-task-pack', '02-calculation.md')), true);
    assert.equal(existsSync(join(archDir, 'md', 'reports', 'audit.md')), true);
    assert.equal(existsSync(join(archDir, 'README.md')), true);
    const updatedManifest = JSON.parse(readFileSync(join(archDir, 'raw', 'manifest.json'), 'utf8'));
    assert.equal(updatedManifest.length, 2);

    // 7. ASC 2 steps & verify roundtrip
    const sample = readFileSync(join(import.meta.dirname, 'fixtures/sample-course-plan.json'));
    const s1 = Buffer.from(runValidateCoursePlan(sample, { rules }));
    const s2 = Buffer.from(runCompileReviewBlueprint(s1));
    verify(s2);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }

  return [
    'rules-validation-and-composition',
    'dual-track-inference-and-plain-priority-map',
    'sha256-dedup-scanner-and-workspace-init',
    'five-hard-gates-links-math-surface-banana-cn-ids',
    'gemini-pack-zip-packaging-and-gate-guard',
    'post-delivery-minimal-and-workspace-archiving',
    'asc-checkpoint-steps-and-verify'
  ];
}
