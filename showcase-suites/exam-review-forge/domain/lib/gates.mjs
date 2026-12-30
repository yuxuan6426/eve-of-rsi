import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { getEffectiveBannedTerms, resolvePolicy } from './policy.mjs';

const ZERO_WIDTH_RE = /[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\uffa0]/;
const BARE_LATEX_RE = /\\(?:frac|dfrac|tfrac|vec|dot|ddot|sqrt|sin|cos|tan|omega|theta|alpha|beta|lambda|mu|pi|sigma|partial|nabla|int|sum|times|cdot|mathrm|left|right)\b/;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ENGLISH_CODE_ID_RE = /\b(?:OPT|ZKH|QM|EM|TM|PHY|EDU|CS|MATH|TPL|FIG)-[A-Z0-9-]+\b|\bP\d{2}-[A-Z]\d+\b|\bQ\d{1,3}\b|`[A-Z]{2,6}-\d{1,4}`/g;

export function checkMathHygieneText(text, label = 'doc') {
  const issues = [];
  if (/[\x00\x08\x0c\x1b]/.test(text)) {
    issues.push({ label, kind: 'control_char' });
  }
  const noCode = text.replace(/```[\s\S]*?```/g, '');
  const noInline = noCode.replace(/`[^`]*`/g, '');
  const noDisp = noInline.replace(/\$\$[\s\S]*?\$\$/g, '');
  const dollarCount = (noDisp.match(/\$/g) || []).length;
  if (dollarCount % 2 !== 0) {
    issues.push({ label, kind: 'unbalanced_dollar' });
  }
  const outside = noDisp.replace(/\$[^$]*\$/g, '');
  const mBare = outside.match(BARE_LATEX_RE);
  if (mBare) {
    issues.push({ label, kind: 'bare_latex_outside_math', snippet: mBare[0] });
  }
  if (/\\(?:mathbf|boldsymbol|bm)\b/.test(noInline)) {
    issues.push({ label, kind: 'bold_math' });
  }
  if (/\\tag\{/.test(noInline)) {
    issues.push({ label, kind: 'tag_in_math' });
  }
  return issues;
}

export function checkSurfaceText(text, label, bannedTerms) {
  const failures = [];
  for (const term of bannedTerms) {
    if (text.includes(term)) {
      failures.push({ label, term });
    }
  }
  const hasZeroWidth = ZERO_WIDTH_RE.test(text);
  return { failures, hasZeroWidth };
}

export function checkEnglishCodeIds(text, label = 'doc') {
  // Strip fenced code blocks, math blocks, and markdown image/link URLs before scanning prose & tables
  const stripped = text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\$\$[\s\S]*?\$\$/g, '')
    .replace(/\$[^$\n]*\$/g, '')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  const hits = [...new Set(stripped.match(ENGLISH_CODE_ID_RE) || [])];
  return hits.map(id => ({ label, id }));
}

function readPngDimensions(buf) {
  if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_MAGIC)) return null;
  if (buf.subarray(12, 16).toString('ascii') !== 'IHDR') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

export function auditPackDir(
  packDir,
  {
    bwResultsPath = '',
    trackId = 'stem-physics',
    rules = {},
    allowEnglishIds = false,
    requireEvenFigures
  } = {}
) {
  const absPack = resolve(packDir);
  if (!existsSync(absPack)) {
    throw new Error(`Pack directory not found: ${absPack}`);
  }
  const policy = resolvePolicy(rules);
  const bannedTerms = getEffectiveBannedTerms(policy);
  const enforcePureCnIds = !allowEnglishIds && policy.requirePureChineseIds;
  const enforceEvenFigs =
    typeof requireEvenFigures === 'boolean' ? requireEvenFigures : policy.requireEvenOverviewFigures;

  const entries = readdirSync(absPack);
  const mdFiles = entries.filter(f => f.endsWith('.md')).sort();
  const hasCompactJson = existsSync(join(absPack, 'compact-bank.json'));
  const figDir = join(absPack, 'figures');
  const pngFiles = existsSync(figDir) ? readdirSync(figDir).filter(f => f.endsWith('.png')).sort() : [];

  const brokenLinks = [];
  const mathIssues = [];
  const surfaceFailures = [];
  const zeroWidthFiles = [];
  const englishCodeIds = [];

  for (const fn of mdFiles) {
    const txt = readFileSync(join(absPack, fn), 'utf8');
    // 1. Image links check
    for (const m of txt.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) {
      const rel = m[1];
      if (/^https?:\/\//i.test(rel)) continue;
      const target = resolve(absPack, rel);
      if (!existsSync(target) || statSync(target).size === 0 || extname(target).toLowerCase() !== '.png') {
        brokenLinks.push({ file: fn, link: rel });
      }
    }
    // 2. Math hygiene (skip brief prompt examples with escaped notation)
    if (fn !== '00-GEMINI-TASK-BRIEF.md') {
      mathIssues.push(...checkMathHygieneText(txt, fn));
      // 5. Pure Chinese+digit ID gate for Gemini "一份两式" compatibility
      if (enforcePureCnIds) {
        englishCodeIds.push(...checkEnglishCodeIds(txt, fn));
      }
    }
    // 3. Plain-prose surface & hidden zero-width check
    const surf = checkSurfaceText(txt, fn, bannedTerms);
    surfaceFailures.push(...surf.failures);
    if (surf.hasZeroWidth) zeroWidthFiles.push(fn);
  }

  if (hasCompactJson) {
    const jsonTxt = readFileSync(join(absPack, 'compact-bank.json'), 'utf8');
    JSON.parse(jsonTxt); // Must be valid JSON
    const surf = checkSurfaceText(jsonTxt, 'compact-bank.json', bannedTerms);
    surfaceFailures.push(...surf.failures);
    if (surf.hasZeroWidth) zeroWidthFiles.push('compact-bank.json');
  }

  // 4. PNG integrity + dimensions + optional 100% Banana provenance gate
  const invalidPngs = [];
  const figureDimensions = {};
  for (const fn of pngFiles) {
    const p = join(figDir, fn);
    const buf = readFileSync(p);
    const dims = readPngDimensions(buf);
    if (!dims) {
      invalidPngs.push(fn);
    } else {
      figureDimensions[fn] = dims;
    }
  }

  const nonBanana = [];
  if (trackId === 'stem-physics' && policy.requireHundredPercentBanana && bwResultsPath && existsSync(resolve(bwResultsPath))) {
    const modelMap = new Map();
    for (const line of readFileSync(resolve(bwResultsPath), 'utf8').split(/\r?\n/)) {
      if (!line.trim()) continue;
      const r = JSON.parse(line);
      modelMap.set(r.out_name, r.model);
    }
    for (const fn of pngFiles) {
      if (modelMap.get(fn) !== 'gemini-nano-banana-3') {
        nonBanana.push({ file: fn, model: modelMap.get(fn) || 'missing_provenance' });
      }
    }
  }

  const figureCountEven = pngFiles.length % 2 === 0;
  const unevenFiguresFailure = enforceEvenFigs && pngFiles.length > 0 && !figureCountEven;

  const ok =
    mdFiles.length > 0 &&
    hasCompactJson &&
    brokenLinks.length === 0 &&
    mathIssues.length === 0 &&
    surfaceFailures.length === 0 &&
    zeroWidthFiles.length === 0 &&
    invalidPngs.length === 0 &&
    nonBanana.length === 0 &&
    englishCodeIds.length === 0 &&
    !unevenFiguresFailure;

  return {
    status: ok ? 'PASS' : 'FAIL',
    ok,
    packDir: absPack,
    track: trackId,
    counts: {
      mdFiles: mdFiles.length,
      hasCompactJson,
      pngFigures: pngFiles.length,
      figureCountEven
    },
    figureDimensions,
    gates: {
      brokenLinks,
      mathIssues,
      surfaceFailures,
      zeroWidthFiles,
      invalidPngs,
      nonBanana,
      englishCodeIds,
      unevenFiguresFailure
    }
  };
}
