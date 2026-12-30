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
import { auditPackDir } from './gates.mjs';
import { resolvePolicy } from './policy.mjs';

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

function walkPackCleanFiles(packDir) {
  const out = [];
  for (const ent of readdirSync(packDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (ent.name.startsWith('.') || ent.name === 'Thumbs.db') continue;
    const full = join(packDir, ent.name);
    if (ent.isFile() && (ent.name.endsWith('.md') || ent.name === 'compact-bank.json')) {
      out.push({ arcName: ent.name, absPath: full });
    }
  }
  const figDir = join(packDir, 'figures');
  if (existsSync(figDir)) {
    for (const ent of readdirSync(figDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (ent.isFile() && ent.name.toLowerCase().endsWith('.png')) {
        out.push({ arcName: `figures/${ent.name}`, absPath: join(figDir, ent.name) });
      }
    }
  }
  return out;
}

export function packageGeminiPack({
  packDir,
  outZip = '',
  bwResultsPath = '',
  trackId = 'stem-physics',
  allowEnglishIds = false,
  requireEvenFigures,
  rules = {}
}) {
  const absPack = resolve(packDir);
  const audit = auditPackDir(absPack, {
    bwResultsPath,
    trackId,
    allowEnglishIds,
    requireEvenFigures,
    rules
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
  const files = walkPackCleanFiles(absPack);
  const entries = files.map(({ arcName, absPath }) => ({
    arcName,
    data: readFileSync(absPath),
    mtime: statSync(absPath).mtime
  }));
  const zipBuf = buildZipBuffer(entries);
  mkdirSync(resolve(zipPath, '..'), { recursive: true });
  writeFileSync(zipPath, zipBuf);

  return {
    ok: true,
    status: 'PASS',
    zipPath,
    sizeBytes: zipBuf.length,
    sizeKB: Number((zipBuf.length / 1024).toFixed(1)),
    sha256: createHash('sha256').update(zipBuf).digest('hex'),
    entriesCount: entries.length,
    entries: entries.map(e => e.arcName),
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

/**
 * Post-delivery archiving & cache cleanup matching our battle-tested optics practice:
 * - Moves finalized .pdf/.docx from course root into final/
 * - Prunes redundant converted PDFs inside raw/ when editable source (.ppt/.pptx/.doc/.docx) exists alongside it,
 *   plus *-dup.* copies, while preserving all editable originals and updating raw/manifest.{json,md}
 * - Deletes work/ caches, tasks/, assets/, upload .zip, and (in default 'minimal' mode) scripts/, bank/, focus/, course.config.json
 * - Supports mode='keep-workspace' and dryRun=true
 */
export function archiveFinalCourse({
  dirPath,
  mode,
  dryRun = false,
  allowEmptyFinal = false,
  rules = {}
}) {
  const absDir = resolve(dirPath);
  if (!existsSync(absDir)) {
    throw new Error(`Course directory not found: ${absDir}`);
  }
  const policy = resolvePolicy(rules);
  const effectiveMode = mode || policy.defaultArchiveMode;
  if (effectiveMode !== 'minimal' && effectiveMode !== 'keep-workspace') {
    throw new Error(`Invalid archive mode: ${effectiveMode}`);
  }

  const beforeBytes = dirBytes(absDir);
  const finalDir = join(absDir, 'final');
  const movedFinals = [];

  // 1. Discover finalized .pdf/.docx sitting in course root
  const rootFinals = readdirSync(absDir, { withFileTypes: true })
    .filter(e => e.isFile() && /\.(pdf|docx)$/i.test(e.name))
    .map(e => e.name)
    .sort();
  const existingFinals = existsSync(finalDir)
    ? readdirSync(finalDir, { withFileTypes: true }).filter(e => e.isFile() && /\.(pdf|docx)$/i.test(e.name)).map(e => e.name)
    : [];

  if (!allowEmptyFinal && rootFinals.length === 0 && existingFinals.length === 0) {
    throw new Error('No finalized .pdf or .docx found in course root or final/. Pass --allow-empty-final to override.');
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

  // 2. Plan redundant raw/ PDF & duplicate copy pruning (keep every editable original)
  const rawDir = join(absDir, 'raw');
  const prunedRaw = [];
  const keptRawRel = new Set();
  if (existsSync(rawDir)) {
    const rawFiles = walkAllFiles(rawDir).filter(f => {
      const bn = basename(f);
      return bn !== 'manifest.json' && bn !== 'manifest.md';
    });
    // Index editable stems per parent directory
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
      // Remove empty subdirectories inside raw/
      for (const ent of readdirSync(rawDir, { withFileTypes: true })) {
        if (ent.isDirectory()) {
          const sub = join(rawDir, ent.name);
          if (readdirSync(sub).length === 0) rmSync(sub, { recursive: true, force: true });
        }
      }
      // Refresh raw/manifest.json & raw/manifest.md if present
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

  // 3. Remove caches & intermediate directories based on effectiveMode
  const removeTargets = ['work', 'tasks', 'assets', '__pycache__'];
  if (effectiveMode === 'minimal') {
    removeTargets.push('scripts', 'bank', 'focus', 'course.config.json');
  }
  const removedEntries = [];
  for (const name of removeTargets) {
    const p = join(absDir, name);
    if (existsSync(p)) {
      removedEntries.push({ entry: name, sizeBytes: dirBytes(p) });
      if (!dryRun) rmSync(p, { recursive: true, force: true });
    }
  }
  // Remove root *-gemini-task-pack.zip bundles
  for (const ent of readdirSync(absDir, { withFileTypes: true })) {
    if (ent.isFile() && /-gemini-task-pack\.zip$/i.test(ent.name)) {
      const p = join(absDir, ent.name);
      removedEntries.push({ entry: ent.name, sizeBytes: statSync(p).size });
      if (!dryRun) unlinkSync(p);
    }
  }

  // 4. Write concise README.md index when executing
  const allFinals = [...new Set([...existingFinals, ...rootFinals])].sort();
  if (!dryRun) {
    const readme = [
      `# ${basename(absDir)} 期末复习归档目录`,
      '',
      `归档模式：\`${effectiveMode}\``,
      '',
      '## 保留目录',
      '',
      `| 路径 | 说明 |`,
      `| :--- | :--- |`,
      `| \`final/\` | 最终定稿（${allFinals.join('、') || '待归位'}） |`,
      `| \`gemini-task-pack/\` | 排版源码 Markdown、\`compact-bank.json\` 与纯黑白配图备份 |`,
      `| \`md/reports/\` | 校勘纠偏与高推理学术复审报告 |`,
      `| \`raw/\` | 精简保留的必要原始可编辑资料（${keptRawRel.size} 份） |`,
      ...(effectiveMode === 'keep-workspace'
        ? ['| `scripts/`、`bank/`、`focus/` | 保留的工程复现脚本与结构化题库 |']
        : []),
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
