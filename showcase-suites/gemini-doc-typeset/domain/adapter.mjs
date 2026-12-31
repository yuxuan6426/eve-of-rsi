import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditTypesetPack, checkEnglishCodeIds, checkMathHygieneText } from './lib/gates.mjs';
import { archiveFinalDelivery, initTypesetPack, packageTypesetPack, writeBriefForPack } from './lib/packager.mjs';
import { resolvePolicy } from './lib/policy.mjs';
import { buildGeminiPrompt, listPresets, loadPreset } from './lib/presets.mjs';

function sha256Hex(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function runValidateTypesetPlan(input, { rules }) {
  const plan = JSON.parse(input.toString('utf8').replace(/^\uFEFF/, ''));
  assert.equal(typeof plan.title, 'string');
  assert.ok(plan.title.trim().length > 0);
  const policy = resolvePolicy(rules);
  const presetId = plan.preset || policy.defaultPreset;
  const preset = loadPreset(presetId);
  return JSON.stringify({ plan, policy, preset });
}

function runCompilePromptSpec(input) {
  const { plan, policy, preset } = JSON.parse(input.toString('utf8'));
  const prompt = buildGeminiPrompt({
    preset: preset.id,
    title: plan.title,
    pureChineseIds: plan.pureChineseIds,
    colorTags: plan.colorTags,
    onePageUnits: plan.onePageUnits,
    dedup: plan.dedup,
    stripHeadersAndMeta: policy.stripHeadersAndMeta,
    extraInstructions: plan.extraInstructions || ''
  });
  const spec = {
    ok: true,
    contract: 'asc.doc.gemini-typeset-pack@1',
    title: plan.title,
    preset: preset.id,
    presetLabel: preset.label,
    outputFormats: ['.docx', '.pdf'],
    pureWhiteNoShading: true,
    prompt,
    promptSha256: sha256Hex(Buffer.from(prompt, 'utf8'))
  };
  return JSON.stringify(spec, null, 2) + '\n';
}

export const steps = [
  { name: 'validate-typeset-plan', run: runValidateTypesetPlan },
  { name: 'compile-prompt-spec', run: runCompilePromptSpec }
];

export function verify(bytes) {
  const out = JSON.parse(bytes.toString('utf8'));
  assert.equal(out.ok, true);
  assert.equal(out.contract, 'asc.doc.gemini-typeset-pack@1');
  assert.deepEqual(out.outputFormats, ['.docx', '.pdf']);
  assert.equal(out.pureWhiteNoShading, true);
  assert.ok(out.prompt.includes('.docx') && out.prompt.includes('.pdf'));
  assert.match(out.promptSha256 || '', /^[a-f0-9]{64}$/);
}

const VALID_PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

export async function test({ rules }) {
  // 1. Policy validation & composition
  const basePol = resolvePolicy({});
  assert.equal(basePol.defaultPreset, 'general');
  assert.equal(basePol.requirePureChineseIds, false);
  assert.equal(basePol.requireEvenFigures, false);
  assert.equal(basePol.defaultArchiveMode, 'minimal');

  const composed = resolvePolicy({
    r1: { defaultPreset: 'paper', requirePureChineseIds: true, extraBannedTerms: ['水货'] },
    r2: { defaultPreset: 'spec', requireEvenFigures: true, defaultArchiveMode: 'keep-workspace' }
  });
  assert.equal(composed.defaultPreset, 'spec');
  assert.equal(composed.requirePureChineseIds, true);
  assert.equal(composed.requireEvenFigures, true);
  assert.equal(composed.defaultArchiveMode, 'keep-workspace');
  assert.ok(composed.extraBannedTerms.includes('水货'));
  assert.throws(() => resolvePolicy({ bad: { defaultPreset: 'unknown' } }));
  assert.throws(() => resolvePolicy({ bad: { defaultArchiveMode: 'full' } }));
  assert.throws(() => resolvePolicy({ bad: { requirePureChineseIds: 'yes' } }));
  assert.throws(() => resolvePolicy({ bad: { extraBannedTerms: [''] } }));

  const activePol = resolvePolicy(rules);
  assert.ok(activePol.defaultPreset);

  // 2. All 4 presets render tailored prompts without cross-genre leakage
  const allPresets = listPresets();
  assert.equal(allPresets.length, 4);
  const handoutPrompt = buildGeminiPrompt({ preset: 'handout', title: '电磁学讲义' });
  assert.ok(handoutPrompt.includes('一页一单元'));
  assert.ok(handoutPrompt.includes('中文+数字'));
  const paperPrompt = buildGeminiPrompt({ preset: 'paper', title: '磁体临界行为研究' });
  assert.ok(paperPrompt.includes('摘要'));
  assert.ok(paperPrompt.includes('参考文献'));
  assert.ok(!paperPrompt.includes('期末复习'));
  const specPrompt = buildGeminiPrompt({ preset: 'spec', title: '企业级检索系统技术方案' });
  assert.ok(specPrompt.includes('接口名'));
  assert.ok(!specPrompt.includes('重合条目'));

  // 3. End-to-end init, brief rendering, multi-gate audit, ZIP build, dirty rejection & archiving
  const tmp = mkdtempSync(join(tmpdir(), 'gemini-doc-typeset-test-'));
  try {
    // 3a. Paper preset pack with English technical terms (allowed by paper preset)
    const paperDir = join(tmp, 'paper-proj', 'gemini-task-pack');
    const initRes = initTypesetPack({ dirPath: paperDir, title: '实验报告示例', preset: 'paper' });
    assert.equal(initRes.ok, true);
    assert.equal(existsSync(join(paperDir, '00-GEMINI-TASK-BRIEF.md')), true);
    assert.equal(existsSync(join(paperDir, '01-main.md')), true);
    writeFileSync(join(paperDir, 'figures', 'fig-1.png'), VALID_PNG_1X1);
    writeFileSync(
      join(paperDir, '01-main.md'),
      '# 实验报告示例\n\n## 1 引言\n\n参照 OPT-01 样本计算 $\\vec{E} = -\\nabla \\varphi$。\n\n![图1：示意](./figures/fig-1.png)\n',
      'utf8'
    );
    const paperPkg = packageTypesetPack({
      packDir: paperDir,
      outZip: join(tmp, 'paper-proj', 'paper-pack.zip'),
      preset: 'paper',
      autoBrief: true,
      title: '实验报告示例',
      rules
    });
    assert.equal(paperPkg.ok, true);
    assert.equal(paperPkg.entriesCount, 3);
    assert.equal(readFileSync(paperPkg.zipPath).subarray(0, 4).toString('hex'), '504b0304');
    assert.match(paperPkg.sha256, /^[a-f0-9]{64}$/);

    // 3b. Handout preset with strict pure-Chinese-ID, even-figures, required JSON & provenance
    const handoutDir = join(tmp, 'handout-proj', 'gemini-task-pack');
    mkdirSync(join(handoutDir, 'figures'), { recursive: true });
    writeFileSync(join(handoutDir, 'figures', 'f01.png'), VALID_PNG_1X1);
    writeFileSync(join(handoutDir, 'figures', 'f02.png'), VALID_PNG_1X1);
    writeFileSync(
      join(handoutDir, '01-unit.md'),
      '## 计算01 光栅衍射 核心必考(红)\n\n公式：$d \\sin\\theta = k\\lambda$。\n\n![图01](./figures/f01.png)\n![图02](./figures/f02.png)\n',
      'utf8'
    );
    writeFileSync(join(handoutDir, 'compact-bank.json'), '{"course":"光学","questions":[]}\n', 'utf8');
    const prov = join(tmp, 'prov.jsonl');
    writeFileSync(
      prov,
      JSON.stringify({ out_name: 'f01.png', model: 'gemini-nano-banana-3' }) +
        '\n' +
        JSON.stringify({ out_name: 'f02.png', model: 'gemini-nano-banana-3' }) +
        '\n',
      'utf8'
    );
    const brief = writeBriefForPack({ packDir: handoutDir, title: '光学讲义', preset: 'handout', write: true });
    assert.equal(brief.written, true);
    const handoutAudit = auditTypesetPack(handoutDir, {
      preset: 'handout',
      requireEvenFigures: true,
      pngOnly: true,
      requireJson: 'compact-bank.json',
      provenancePath: prov,
      requireModel: 'gemini-nano-banana-3',
      rules
    });
    assert.equal(handoutAudit.ok, true);
    assert.equal(handoutAudit.counts.figureCountEven, true);
    assert.deepEqual(handoutAudit.figureDimensions['f01.png'], { width: 1, height: 1 });

    // 3c. Dirty pack refusal
    const dirtyDir = join(tmp, 'dirty', 'gemini-task-pack');
    mkdirSync(join(dirtyDir, 'figures'), { recursive: true });
    writeFileSync(join(dirtyDir, 'figures', 'bad.png'), Buffer.from('not-a-png'));
    writeFileSync(
      join(dirtyDir, '01-bad.md'),
      '# OPT-01 S级绝杀\u200b\n\n$\\mathbf{E} = 0 \\tag{1}$ 和 \\frac{1}{2}\n\n![missing](./figures/nope.png)\n',
      'utf8'
    );
    const dirtyRes = packageTypesetPack({
      packDir: dirtyDir,
      outZip: join(tmp, 'dirty', 'never.zip'),
      preset: 'handout',
      requireEvenFigures: true,
      requireJson: 'compact-bank.json',
      rules: {}
    });
    assert.equal(dirtyRes.ok, false);
    assert.equal(existsSync(join(tmp, 'dirty', 'never.zip')), false);
    assert.ok(dirtyRes.audit.gates.brokenLinks.length >= 1);
    assert.ok(dirtyRes.audit.gates.mathIssues.length >= 3);
    assert.ok(dirtyRes.audit.gates.surfaceFailures.length >= 2);
    assert.ok(dirtyRes.audit.gates.zeroWidthFiles.includes('01-bad.md'));
    assert.ok(dirtyRes.audit.gates.englishCodeIds.some(x => x.id === 'OPT-01'));
    assert.ok(dirtyRes.audit.gates.invalidImages.length === 1);
    assert.ok(dirtyRes.audit.gates.missingRequiredJson.includes('compact-bank.json'));
    assert.equal(dirtyRes.audit.gates.unevenFiguresFailure, true);
    assert.equal(checkMathHygieneText('$x + y$', 'ok').length, 0);
    assert.equal(checkEnglishCodeIds('### 计算01 正常标题').length, 0);

    // 3d. Post-delivery archiving
    const projDir = join(tmp, 'handout-proj');
    mkdirSync(join(projDir, 'work'), { recursive: true });
    mkdirSync(join(projDir, 'scripts'), { recursive: true });
    writeFileSync(join(projDir, 'work', 'tmp.bin'), Buffer.alloc(4096, 1));
    writeFileSync(join(projDir, 'scripts', 'helper.py'), '# helper\n', 'utf8');
    writeFileSync(join(projDir, '光学讲义.docx'), Buffer.from('docx-bytes'));
    writeFileSync(join(projDir, '光学讲义.pdf'), Buffer.from('pdf-bytes'));
    writeFileSync(join(projDir, 'handout-proj-gemini-task-pack.zip'), Buffer.from('zip-bytes'));

    const dry = archiveFinalDelivery({ dirPath: projDir, mode: 'minimal', dryRun: true, extraRemove: ['scripts'] });
    assert.equal(dry.ok, true);
    assert.equal(dry.movedFinals.length, 2);
    assert.equal(existsSync(join(projDir, 'work')), true);

    const done = archiveFinalDelivery({ dirPath: projDir, mode: 'minimal', dryRun: false, extraRemove: ['scripts'] });
    assert.equal(done.ok, true);
    assert.equal(existsSync(join(projDir, 'final', '光学讲义.docx')), true);
    assert.equal(existsSync(join(projDir, 'final', '光学讲义.pdf')), true);
    assert.equal(existsSync(join(projDir, 'work')), false);
    assert.equal(existsSync(join(projDir, 'scripts')), false);
    assert.equal(existsSync(join(projDir, 'handout-proj-gemini-task-pack.zip')), false);
    assert.equal(existsSync(join(projDir, 'README.md')), true);

    // 4. ASC 2 checkpoint steps + verify roundtrip
    const sample = readFileSync(join(import.meta.dirname, 'fixtures/sample-typeset-plan.json'));
    const s1 = Buffer.from(runValidateTypesetPlan(sample, { rules }));
    const s2 = Buffer.from(runCompilePromptSpec(s1));
    verify(s2);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }

  return [
    'policy-validation-and-composition',
    'four-genre-presets-and-prompt-isolation',
    'paper-and-handout-pack-audit-and-zip-build',
    'dirty-pack-multi-gate-refusal',
    'post-delivery-final-archiving',
    'asc-checkpoint-steps-and-verify'
  ];
}
