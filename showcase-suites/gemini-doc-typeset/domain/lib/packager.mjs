import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { basename, extname, join, relative, resolve } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { auditTypesetPack, discoverAssetFiles } from './gates.mjs';
import { resolvePolicy } from './policy.mjs';
import { loadPreset, renderTaskBriefMarkdown } from './presets.mjs';

const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

/**
 * Zero-dependency RFC 1951 standard Deflate ZIP builder with UTF-8 filename flag (bit 11).
 */
export function buildZipBuffer(fileEntries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { arcName, data, mtime = new Date() } of fileEntries) {
    const nameBuf = Buffer.from(arcName.replace(/\\/g, '/'), 'utf8');
    const rawBuf = Buffer.isBuffer(data) ? data : Buffer.from(data);
    const compBuf = deflateRawSync(rawBuf, { level: 6 });
    const useDeflate = compBuf.length < rawBuf.length;
    const payload = useDeflate ? compBuf : rawBuf;
    const method = useDeflate ? 8 : 0;
    const checksum = crc32(rawBuf);
    const { dosTime, dosDate } = toDosTimeDate(mtime);
    const flags = 0x0800; // UTF-8 filename encoding

    const localHdr = Buffer.alloc(30);
    localHdr.writeUInt32LE(0x04034b50, 0);
    localHdr.writeUInt16LE(20, 4);
    localHdr.writeUInt16LE(flags, 6);
    localHdr.writeUInt16LE(method, 8);
    localHdr.writeUInt16LE(dosTime, 10);
    localHdr.writeUInt16LE(dosDate, 12);
    localHdr.writeUInt32LE(checksum, 14);
    localHdr.writeUInt32LE(payload.length, 18);
    localHdr.writeUInt32LE(rawBuf.length, 22);
    localHdr.writeUInt16LE(nameBuf.length, 26);
    localHdr.writeUInt16LE(0, 28);
    localParts.push(localHdr, nameBuf, payload);

    const centralHdr = Buffer.alloc(46);
    centralHdr.writeUInt32LE(0x02014b50, 0);
    centralHdr.writeUInt16LE(20, 4);
    centralHdr.writeUInt16LE(20, 6);
    centralHdr.writeUInt16LE(flags, 8);
    centralHdr.writeUInt16LE(method, 10);
    centralHdr.writeUInt16LE(dosTime, 12);
    centralHdr.writeUInt16LE(dosDate, 14);
    centralHdr.writeUInt32LE(checksum, 16);
    centralHdr.writeUInt32LE(payload.length, 20);
    centralHdr.writeUInt32LE(rawBuf.length, 24);
    centralHdr.writeUInt16LE(nameBuf.length, 28);
    centralHdr.writeUInt16LE(0, 30);
    centralHdr.writeUInt16LE(0, 32);
    centralHdr.writeUInt16LE(0, 34);
    centralHdr.writeUInt16LE(0, 36);
    centralHdr.writeUInt32LE(0, 38);
    centralHdr.writeUInt32LE(offset, 42);
    centralParts.push(centralHdr, nameBuf);

    offset += localHdr.length + nameBuf.length + payload.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(fileEntries.length, 8);
  eocd.writeUInt16LE(fileEntries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function collectCleanPackFiles(packDir, { pngOnly = false } = {}) {
  const out = [];
  for (const ent of readdirSync(packDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (ent.name.startsWith('.') || ent.name === 'Thumbs.db') continue;
    const full = join(packDir, ent.name);
    if (ent.isFile() && (ent.name.endsWith('.md') || ent.name.endsWith('.json'))) {
      out.push({ arcName: ent.name, absPath: full });
    }
  }
  for (const asset of discoverAssetFiles(packDir)) {
    if (pngOnly && asset.ext !== '.png') continue;
    out.push({ arcName: asset.relPath, absPath: asset.absPath });
  }
  return out;
}

export function initTypesetPack({
  dirPath,
  title = '未命名文档',
  preset = 'general',
  pureChineseIds,
  colorTags,
  onePageUnits,
  dedup,
  extraInstructions = ''
}) {
  const cfg = loadPreset(preset);
  const absPack = resolve(dirPath);
  mkdirSync(join(absPack, 'figures'), { recursive: true });

  const starterFile = join(absPack, '01-main.md');
  if (!existsSync(starterFile)) {
    const starterBody =
      cfg.id === 'paper'
        ? `# ${title}\n\n## 摘要\n\n在此撰写研究背景、方法与主要结论。\n\n## 1 引言\n\n正文内容与公式示例：$E = mc^2$。\n`
        : cfg.id === 'spec'
          ? `# ${title}\n\n## 1 项目背景与目标\n\n在此概述业务场景、核心约束与交付目标。\n\n## 2 系统架构与实现要点\n\n| 模块 | 职责 | 交付标准 |\n| :--- | :--- | :--- |\n| 模块一 | 核心能力 | 可独立验收 |\n`
          : cfg.id === 'handout'
            ? `# ${title}\n\n## 模块01 核心要点 核心必考(红)\n\n正文说明与公式示例：$F = ma$。\n\n**易错提示(红)**：核对符号与量纲。\n`
            : `# ${title}\n\n## 一、核心内容\n\n在此编写正式文档内容，图片放置于 \`./figures/\` 并使用相对路径引用。\n`;
    writeFileSync(starterFile, starterBody, 'utf8');
  }

  return writeBriefForPack({
    packDir: absPack,
    title,
    preset: cfg.id,
    pureChineseIds,
    colorTags,
    onePageUnits,
    dedup,
    extraInstructions,
    write: true
  });
}

export function writeBriefForPack({
  packDir,
  title = '',
  preset = 'general',
  pureChineseIds,
  colorTags,
  onePageUnits,
  dedup,
  stripHeadersAndMeta = true,
  extraInstructions = '',
  write = false
}) {
  const absPack = resolve(packDir);
  if (!existsSync(absPack)) {
    throw new Error(`Pack directory not found: ${absPack}`);
  }
  const entries = readdirSync(absPack);
  const mdFiles = entries.filter(f => f.endsWith('.md') && f !== '00-GEMINI-TASK-BRIEF.md').sort();
  const jsonFiles = entries.filter(f => f.endsWith('.json')).sort();
  const figureFiles = discoverAssetFiles(absPack).map(a => a.relPath);
  const resolvedTitle = title || basename(resolve(absPack, '..'));

  const rendered = renderTaskBriefMarkdown({
    preset,
    title: resolvedTitle,
    mdFiles,
    figureFiles,
    jsonFiles,
    pureChineseIds,
    colorTags,
    onePageUnits,
    dedup,
    stripHeadersAndMeta,
    extraInstructions
  });

  const briefPath = join(absPack, '00-GEMINI-TASK-BRIEF.md');
  if (write) {
    writeFileSync(briefPath, rendered.briefMarkdown, 'utf8');
  }

  return {
    ok: true,
    packDir: absPack,
    preset: loadPreset(preset).id,
    title: resolvedTitle,
    briefPath,
    written: Boolean(write),
    prompt: rendered.prompt,
    briefMarkdown: rendered.briefMarkdown
  };
}

export function packageTypesetPack({
  packDir,
  outZip = '',
  preset,
  title = '',
  autoBrief = false,
  pureChineseIds,
  allowEnglishIds,
  colorTags,
  onePageUnits,
  dedup,
  requireEvenFigures,
  pngOnly,
  checkMath,
  requireJson = '',
  provenancePath = '',
  requireModel = '',
  extraBannedTerms = [],
  extraInstructions = '',
  rules = {}
}) {
  const absPack = resolve(packDir);
  const policy = resolvePolicy(rules);
  const effectivePreset = preset || policy.defaultPreset;
  const briefPath = join(absPack, '00-GEMINI-TASK-BRIEF.md');

  if (autoBrief || !existsSync(briefPath)) {
    writeBriefForPack({
      packDir: absPack,
      title,
      preset: effectivePreset,
      pureChineseIds: allowEnglishIds ? false : pureChineseIds,
      colorTags,
      onePageUnits,
      dedup,
      stripHeadersAndMeta: policy.stripHeadersAndMeta,
      extraInstructions,
      write: true
    });
  }

  const audit = auditTypesetPack(absPack, {
    preset: effectivePreset,
    rules,
    pureChineseIds,
    allowEnglishIds,
    requireEvenFigures,
    pngOnly,
    checkMath,
    requireJson,
    provenancePath,
    requireModel,
    extraBannedTerms
  });
  if (!audit.ok) {
    return {
      ok: false,
      status: 'FAIL',
      error: 'Hard gates failed; refused to build upload ZIP',
      audit
    };
  }

  const zipPath = outZip
    ? resolve(outZip)
    : join(resolve(absPack, '..'), `${basename(resolve(absPack, '..'))}-gemini-task-pack.zip`);
  const files = collectCleanPackFiles(absPack, { pngOnly: Boolean(pngOnly) });
  const entries = files.map(({ arcName, absPath }) => ({
    arcName,
    data: readFileSync(absPath),
    mtime: statSync(absPath).mtime
  }));
  const zipBuf = buildZipBuffer(entries);
  mkdirSync(resolve(zipPath, '..'), { recursive: true });
  writeFileSync(zipPath, zipBuf);

  const briefObj = writeBriefForPack({
    packDir: absPack,
    title,
    preset: effectivePreset,
    pureChineseIds: allowEnglishIds ? false : pureChineseIds,
    colorTags,
    onePageUnits,
    dedup,
    stripHeadersAndMeta: policy.stripHeadersAndMeta,
    extraInstructions,
    write: false
  });

  return {
    ok: true,
    status: 'PASS',
    preset: effectivePreset,
    zipPath,
    sizeBytes: zipBuf.length,
    sizeKB: Number((zipBuf.length / 1024).toFixed(1)),
    sha256: createHash('sha256').update(zipBuf).digest('hex'),
    entriesCount: entries.length,
    entries: entries.map(e => e.arcName),
    prompt: briefObj.prompt,
    audit
  };
}

function dirBytes(p) {
  if (!existsSync(p)) return 0;
  const st = statSync(p);
  if (st.isFile()) return st.size;
  let total = 0;
  for (const ent of readdirSync(p, { withFileTypes: true })) {
    total += dirBytes(join(p, ent.name));
  }
  return total;
}

function walkAllFiles(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) walkAllFiles(p, acc);
    else if (ent.isFile()) acc.push(p);
  }
  return acc;
}

export function archiveFinalDelivery({
  dirPath,
  mode,
  dryRun = false,
  allowEmptyFinal = false,
  extraRemove = [],
  rules = {}
}) {
  const absDir = resolve(dirPath);
  if (!existsSync(absDir)) {
    throw new Error(`Directory not found: ${absDir}`);
  }
  const policy = resolvePolicy(rules);
  const effectiveMode = mode || policy.defaultArchiveMode;
  if (effectiveMode !== 'minimal' && effectiveMode !== 'keep-workspace') {
    throw new Error(`Invalid archive mode: ${effectiveMode}`);
  }

  const beforeBytes = dirBytes(absDir);
  const finalDir = join(absDir, 'final');
  const movedFinals = [];

  const rootFinals = readdirSync(absDir, { withFileTypes: true })
    .filter(e => e.isFile() && /\.(pdf|docx)$/i.test(e.name))
    .map(e => e.name)
    .sort();
  const existingFinals = existsSync(finalDir)
    ? readdirSync(finalDir, { withFileTypes: true }).filter(e => e.isFile() && /\.(pdf|docx)$/i.test(e.name)).map(e => e.name)
    : [];

  if (!allowEmptyFinal && rootFinals.length === 0 && existingFinals.length === 0) {
    throw new Error('No finalized .pdf or .docx found in root or final/. Pass --allow-empty-final to override.');
  }

  if (!dryRun && !existsSync(finalDir)) {
    mkdirSync(finalDir, { recursive: true });
  }
  for (const fn of rootFinals) {
    const src = join(absDir, fn);
    const dst = join(finalDir, fn);
    movedFinals.push({ from: fn, to: `final/${fn}` });
    if (!dryRun) {
      if (existsSync(dst)) unlinkSync(dst);
      renameSync(src, dst);
    }
  }

  // Optional raw/ redundant converted PDF & duplicate pruning when editable originals exist
  const rawDir = join(absDir, 'raw');
  const prunedRaw = [];
  const keptRawRel = new Set();
  if (existsSync(rawDir)) {
    const rawFiles = walkAllFiles(rawDir).filter(f => {
      const bn = basename(f);
      return bn !== 'manifest.json' && bn !== 'manifest.md';
    });
    const editableStemsByDir = new Map();
    for (const f of rawFiles) {
      const ext = extname(f).toLowerCase();
      if (['.ppt', '.pptx', '.doc', '.docx'].includes(ext)) {
        const d = resolve(f, '..');
        const stem = basename(f, ext).toLowerCase().replace(/-v\d+$/, '');
        if (!editableStemsByDir.has(d)) editableStemsByDir.set(d, new Set());
        editableStemsByDir.get(d).add(stem);
      }
    }
    for (const f of rawFiles) {
      const rel = relative(absDir, f).replace(/\\/g, '/');
      const ext = extname(f).toLowerCase();
      const d = resolve(f, '..');
      const stem = basename(f, ext).toLowerCase();
      const baseStem = stem.replace(/-(orig|dup|v\d+).*$/, '');
      const hasEditableSibling =
        editableStemsByDir.has(d) &&
        (editableStemsByDir.get(d).has(stem) || editableStemsByDir.get(d).has(baseStem));

      const isDupCopy = /-dup\./i.test(basename(f));
      const isOldV1Copy = /-v1\.(doc|docx|pdf)$/i.test(basename(f)) && existsSync(join(d, basename(f).replace(/-v1\./i, '-v2.')));
      const isConvertedPdf = ext === '.pdf' && hasEditableSibling;

      if (isDupCopy || isOldV1Copy || isConvertedPdf) {
        prunedRaw.push({ relPath: rel, sizeBytes: statSync(f).size });
        if (!dryRun) unlinkSync(f);
      } else {
        keptRawRel.add(rel);
      }
    }

    if (!dryRun) {
      for (const ent of readdirSync(rawDir, { withFileTypes: true })) {
        if (ent.isDirectory()) {
          const sub = join(rawDir, ent.name);
          if (readdirSync(sub).length === 0) rmSync(sub, { recursive: true, force: true });
        }
      }
      const mJson = join(rawDir, 'manifest.json');
      if (existsSync(mJson)) {
        const oldList = JSON.parse(readFileSync(mJson, 'utf8'));
        const newList = oldList.filter(r => keptRawRel.has(r.rel_path) && existsSync(join(absDir, r.rel_path)));
        writeFileSync(mJson, JSON.stringify(newList, null, 2) + '\n', 'utf8');
        const mdLines = [
          `# 原始可编辑资料归档清单（${basename(absDir)}）`,
          '',
          `精简归档保留唯一可编辑源文件：**${newList.length} 份**（已释放冗余转档 PDF 与重复副本）。`,
          '',
          '| 类别 | 归档路径 | 原始文件名 | 大小 (KB) | SHA-256 (12) |',
          '| :--- | :--- | :--- | ---: | :--- |'
        ];
        for (const r of newList) {
          mdLines.push(
            `| ${r.category || ''} | \`${r.rel_path}\` | ${r.original_name || ''} | ${((r.size_bytes || 0) / 1024).toFixed(1)} | \`${String(r.sha256 || '').slice(0, 12)}\` |`
          );
        }
        writeFileSync(join(rawDir, 'manifest.md'), mdLines.join('\n') + '\n', 'utf8');
      }
    }
  }

  const removeTargets = ['work', 'tasks', 'assets', '__pycache__'];
  if (effectiveMode === 'minimal' && Array.isArray(extraRemove)) {
    for (const item of extraRemove) {
      if (item && !removeTargets.includes(item)) removeTargets.push(item);
    }
  }
  const removedEntries = [];
  for (const name of removeTargets) {
    const p = join(absDir, name);
    if (existsSync(p)) {
      removedEntries.push({ entry: name, sizeBytes: dirBytes(p) });
      if (!dryRun) rmSync(p, { recursive: true, force: true });
    }
  }
  for (const ent of readdirSync(absDir, { withFileTypes: true })) {
    if (ent.isFile() && /-gemini-task-pack\.zip$/i.test(ent.name)) {
      const p = join(absDir, ent.name);
      removedEntries.push({ entry: ent.name, sizeBytes: statSync(p).size });
      if (!dryRun) unlinkSync(p);
    }
  }

  const allFinals = [...new Set([...existingFinals, ...rootFinals])].sort();
  if (!dryRun) {
    const rows = [
      `| \`final/\` | 最终定稿（${allFinals.join('、') || '待归位'}） |`
    ];
    if (existsSync(join(absDir, 'gemini-task-pack'))) {
      rows.push('| `gemini-task-pack/` | 排版源码 Markdown、任务说明提示词与配图备份 |');
    }
    if (existsSync(join(absDir, 'md', 'reports'))) {
      rows.push('| `md/reports/` | 校勘与复审报告 |');
    }
    if (existsSync(rawDir)) {
      rows.push(`| \`raw/\` | 精简保留的必要原始可编辑资料（${keptRawRel.size} 份） |`);
    }
    const readme = [
      `# ${basename(absDir)} 排版终稿归档目录`,
      '',
      `归档模式：\`${effectiveMode}\``,
      '',
      '## 保留目录',
      '',
      '| 路径 | 说明 |',
      '| :--- | :--- |',
      ...rows,
      ''
    ].join('\n');
    writeFileSync(join(absDir, 'README.md'), readme, 'utf8');
  }

  const freedByRaw = prunedRaw.reduce((a, b) => a + b.sizeBytes, 0);
  const freedByRemoved = removedEntries.reduce((a, b) => a + b.sizeBytes, 0);
  const estimatedAfterBytes = dryRun ? Math.max(0, beforeBytes - freedByRaw - freedByRemoved) : dirBytes(absDir);

  return {
    ok: true,
    dryRun,
    mode: effectiveMode,
    rootDir: absDir,
    movedFinals,
    finalFiles: allFinals,
    prunedRawCount: prunedRaw.length,
    keptRawCount: keptRawRel.size,
    removedEntries: removedEntries.map(x => x.entry),
    beforeMB: Number((beforeBytes / (1024 * 1024)).toFixed(2)),
    afterMB: Number((estimatedAfterBytes / (1024 * 1024)).toFixed(2)),
    freedMB: Number(((beforeBytes - estimatedAfterBytes) / (1024 * 1024)).toFixed(2))
  };
}
