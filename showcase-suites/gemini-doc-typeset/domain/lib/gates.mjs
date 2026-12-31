import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { resolvePolicy } from './policy.mjs';
import { loadPreset } from './presets.mjs';

const ZERO_WIDTH_RE = /[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\uffa0]/;
const BARE_LATEX_RE = /\\(?:frac|dfrac|tfrac|vec|dot|ddot|sqrt|sin|cos|tan|omega|theta|alpha|beta|lambda|mu|pi|sigma|partial|nabla|int|sum|times|cdot|mathrm|left|right)\b/;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);
const ENGLISH_CODE_ID_RE = /\b(?:OPT|ZKH|QM|EM|TM|PHY|EDU|CS|MATH|TPL|FIG)-[A-Z0-9-]+\b|\bP\d{2}-[A-Z]\d+\b|\bQ\d{1,3}\b|`[A-Z]{2,6}-\d{1,4}`/g;
const ALLOWED_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg']);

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

export function checkSurfaceText(text, label, bannedTerms = []) {
  const failures = [];
  for (const term of bannedTerms) {
    if (term && text.includes(term)) {
      failures.push({ label, term });
    }
  }
  const hasZeroWidth = ZERO_WIDTH_RE.test(text);
  return { failures, hasZeroWidth };
}

export function checkEnglishCodeIds(text, label = 'doc') {
  const stripped = text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\$\$[\s\S]*?\$\$/g, '')
    .replace(/\$[^$\n]*\$/g, '')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  const hits = [...new Set(stripped.match(ENGLISH_CODE_ID_RE) || [])];
  return hits.map(id => ({ label, id }));
}

export function readPngDimensions(buf) {
  if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_MAGIC)) return null;
  if (buf.subarray(12, 16).toString('ascii') !== 'IHDR') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function validateImageBuffer(buf, ext) {
  if (ext === '.png') {
    const dims = readPngDimensions(buf);
    return dims ? { ok: true, dims } : { ok: false };
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return { ok: buf.length >= 4 && buf.subarray(0, 3).equals(JPEG_MAGIC) };
  }
  if (ext === '.webp') {
    return {
      ok: buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP'
    };
  }
  if (ext === '.svg') {
    return { ok: /<svg[\s>]/i.test(buf.toString('utf8')) };
  }
  return { ok: false };
}

export function discoverAssetFiles(packDir) {
  const assetDirs = ['figures', 'images', 'assets'];
  const found = [];
  for (const dirName of assetDirs) {
    const fullDir = join(packDir, dirName);
    if (!existsSync(fullDir) || !statSync(fullDir).isDirectory()) continue;
    for (const ent of readdirSync(fullDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!ent.isFile() || ent.name.startsWith('.') || ent.name === 'Thumbs.db') continue;
      const ext = extname(ent.name).toLowerCase();
      if (ALLOWED_IMAGE_EXTS.has(ext)) {
        found.push({ dirName, fileName: ent.name, relPath: `${dirName}/${ent.name}`, absPath: join(fullDir, ent.name), ext });
      }
    }
  }
  return found;
}

export function auditTypesetPack(
  packDir,
  {
    preset,
    rules = {},
    pureChineseIds,
    allowEnglishIds,
    requireEvenFigures,
    pngOnly,
    checkMath,
    requireJson = '',
    provenancePath = '',
    requireModel = '',
    extraBannedTerms = []
  } = {}
) {
  const absPack = resolve(packDir);
  if (!existsSync(absPack)) {
    throw new Error(`Pack directory not found: ${absPack}`);
  }
  const policy = resolvePolicy(rules);
  const presetCfg = loadPreset(preset || policy.defaultPreset);

  const enforcePureCnIds =
    typeof allowEnglishIds === 'boolean' && allowEnglishIds
      ? false
      : typeof pureChineseIds === 'boolean'
        ? pureChineseIds
        : (presetCfg.defaultPureChineseIds || policy.requirePureChineseIds);
  const enforceEvenFigs =
    typeof requireEvenFigures === 'boolean' ? requireEvenFigures : policy.requireEvenFigures;
  const enforcePngOnly = typeof pngOnly === 'boolean' ? pngOnly : presetCfg.defaultPngOnly;
  const enforceMath = typeof checkMath === 'boolean' ? checkMath : presetCfg.defaultCheckMath;

  const bannedTerms = [
    ...new Set([...(presetCfg.defaultBannedTerms || []), ...(policy.extraBannedTerms || []), ...(extraBannedTerms || [])])
  ];

  const entries = readdirSync(absPack);
  const mdFiles = entries.filter(f => f.endsWith('.md')).sort();
  const contentMdFiles = mdFiles.filter(f => f !== '00-GEMINI-TASK-BRIEF.md');
  const jsonFiles = entries.filter(f => f.endsWith('.json')).sort();
  const assetFiles = discoverAssetFiles(absPack);
  const pngFiles = assetFiles.filter(a => a.ext === '.png');

  const brokenLinks = [];
  const mathIssues = [];
  const surfaceFailures = [];
  const zeroWidthFiles = [];
  const englishCodeIds = [];

  for (const fn of mdFiles) {
    const txt = readFileSync(join(absPack, fn), 'utf8');
    // 1. Relative image links check
    for (const m of txt.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) {
      const rel = m[1].trim().split(/\s+/)[0];
      if (/^https?:\/\//i.test(rel) || rel.startsWith('data:')) continue;
      const target = resolve(absPack, rel);
      const ext = extname(target).toLowerCase();
      const extOk = enforcePngOnly ? ext === '.png' : ALLOWED_IMAGE_EXTS.has(ext);
      if (!existsSync(target) || statSync(target).size === 0 || !extOk) {
        brokenLinks.push({ file: fn, link: rel });
      }
    }
    if (fn !== '00-GEMINI-TASK-BRIEF.md') {
      if (enforceMath) {
        mathIssues.push(...checkMathHygieneText(txt, fn));
      }
      if (enforcePureCnIds) {
        englishCodeIds.push(...checkEnglishCodeIds(txt, fn));
      }
    }
    const surf = checkSurfaceText(txt, fn, bannedTerms);
    surfaceFailures.push(...surf.failures);
    if (surf.hasZeroWidth) zeroWidthFiles.push(fn);
  }

  const missingRequiredJson = [];
  if (requireJson) {
    const reqList = Array.isArray(requireJson) ? requireJson : String(requireJson).split(',').map(s => s.trim()).filter(Boolean);
    for (const req of reqList) {
      if (!existsSync(join(absPack, req))) {
        missingRequiredJson.push(req);
      }
    }
  }

  const invalidJsonFiles = [];
  for (const jf of jsonFiles) {
    const txt = readFileSync(join(absPack, jf), 'utf8');
    try {
      JSON.parse(txt);
    } catch {
      invalidJsonFiles.push(jf);
      continue;
    }
    const surf = checkSurfaceText(txt, jf, bannedTerms);
    surfaceFailures.push(...surf.failures);
    if (surf.hasZeroWidth) zeroWidthFiles.push(jf);
  }

  const invalidImages = [];
  const figureDimensions = {};
  for (const asset of assetFiles) {
    if (enforcePngOnly && asset.ext !== '.png') {
      invalidImages.push({ file: asset.relPath, reason: 'non_png_disallowed' });
      continue;
    }
    const buf = readFileSync(asset.absPath);
    const v = validateImageBuffer(buf, asset.ext);
    if (!v.ok) {
      invalidImages.push({ file: asset.relPath, reason: 'corrupt_image' });
    } else if (v.dims) {
      figureDimensions[asset.fileName] = v.dims;
    }
  }

  const provenanceFailures = [];
  if (provenancePath && requireModel && existsSync(resolve(provenancePath))) {
    const modelMap = new Map();
    for (const line of readFileSync(resolve(provenancePath), 'utf8').split(/\r?\n/)) {
      if (!line.trim()) continue;
      const r = JSON.parse(line);
      modelMap.set(r.out_name, r.model);
    }
    for (const asset of pngFiles) {
      if (modelMap.get(asset.fileName) !== requireModel) {
        provenanceFailures.push({ file: asset.fileName, model: modelMap.get(asset.fileName) || 'missing_provenance' });
      }
    }
  }

  const figureCountEven = assetFiles.length % 2 === 0;
  const unevenFiguresFailure = enforceEvenFigs && assetFiles.length > 0 && !figureCountEven;

  const ok =
    contentMdFiles.length > 0 &&
    brokenLinks.length === 0 &&
    mathIssues.length === 0 &&
    surfaceFailures.length === 0 &&
    zeroWidthFiles.length === 0 &&
    missingRequiredJson.length === 0 &&
    invalidJsonFiles.length === 0 &&
    invalidImages.length === 0 &&
    provenanceFailures.length === 0 &&
    englishCodeIds.length === 0 &&
    !unevenFiguresFailure;

  return {
    status: ok ? 'PASS' : 'FAIL',
    ok,
    packDir: absPack,
    preset: presetCfg.id,
    counts: {
      mdFiles: mdFiles.length,
      contentMdFiles: contentMdFiles.length,
      jsonFiles: jsonFiles.length,
      figures: assetFiles.length,
      pngFigures: pngFiles.length,
      figureCountEven
    },
    figureDimensions,
    gates: {
      brokenLinks,
      mathIssues,
      surfaceFailures,
      zeroWidthFiles,
      missingRequiredJson,
      invalidJsonFiles,
      invalidImages,
      provenanceFailures,
      englishCodeIds,
      unevenFiguresFailure
    }
  };
}
