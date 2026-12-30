import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';
import { inferTrackFromSignals, loadTrack } from './tracks.mjs';

const IGNORE_DIRS = new Set(['node_modules', '.git', '.asc', 'gemini-task-pack', 'final', 'tasks', 'assets', 'bank']);
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const AUDIO_EXTS = new Set(['.m4a', '.mp3', '.wav', '.aac', '.ogg']);
const DOC_EXTS = new Set(['.pdf', '.docx', '.doc', '.pptx', '.ppt', '.md', '.txt']);

export function sha256File(filePath) {
  const buf = readFileSync(filePath);
  return createHash('sha256').update(buf).digest('hex');
}

function walkFiles(rootDir, curDir = rootDir, acc = []) {
  for (const ent of readdirSync(curDir, { withFileTypes: true })) {
    if (ent.isDirectory()) {
      if (IGNORE_DIRS.has(ent.name)) continue;
      walkFiles(rootDir, join(curDir, ent.name), acc);
    } else if (ent.isFile()) {
      acc.push(join(curDir, ent.name));
    }
  }
  return acc;
}

export function classifyCourseFile(relPath) {
  const norm = relPath.replace(/\\/g, '/');
  const lower = norm.toLowerCase();
  const ext = extname(lower);
  if (AUDIO_EXTS.has(ext)) return 'focus-audio';
  if (IMAGE_EXTS.has(ext)) return 'focus-photo';
  if (/试卷|真题|exam|期末卷|考卷|样卷/.test(lower)) return 'exams';
  if (/题库|填空|选择|判断|bank|习题集/.test(lower)) return 'bank';
  if (/作业|习题解|hw|homework|课后/.test(lower)) return 'hw';
  if (/大纲|课标|课程标准|syllabus|标准|考纲/.test(lower)) return 'syllabus';
  if (/课件|ppt|讲义|第[0-9一二三四五六七八九十]+章|slides|ch\d+/.test(lower)) return 'slides';
  if (DOC_EXTS.has(ext)) return 'misc-docs';
  return 'other';
}

export function scanCourseDir(dirPath, { courseTitle = '' } = {}) {
  const absDir = resolve(dirPath);
  if (!existsSync(absDir)) {
    throw new Error(`Directory not found: ${absDir}`);
  }
  const files = walkFiles(absDir);
  const byCategory = {
    exams: [],
    bank: [],
    hw: [],
    slides: [],
    syllabus: [],
    'focus-photo': [],
    'focus-audio': [],
    'misc-docs': [],
    other: []
  };
  const shaSeen = new Map();
  const duplicates = [];
  let totalBytes = 0;

  for (const abs of files) {
    const rel = relative(absDir, abs).replace(/\\/g, '/');
    const st = statSync(abs);
    totalBytes += st.size;
    const sha = sha256File(abs);
    if (shaSeen.has(sha)) {
      duplicates.push({ duplicate: rel, original: shaSeen.get(sha), sha256: sha.slice(0, 12) });
      continue;
    }
    shaSeen.set(sha, rel);
    const cat = classifyCourseFile(rel);
    byCategory[cat].push({ relPath: rel, sizeBytes: st.size, sha256: sha.slice(0, 12) });
  }

  const allNames = files.map(f => relative(absDir, f));
  const inferred = inferTrackFromSignals({ courseTitle: courseTitle || absDir, fileNames: allNames });

  return {
    rootDir: absDir,
    totalFilesScanned: files.length,
    uniqueFiles: shaSeen.size,
    duplicateCount: duplicates.length,
    duplicates: duplicates.slice(0, 30),
    totalSizeMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    recommendedTrack: inferred.track,
    trackReason: inferred.reason,
    counts: Object.fromEntries(Object.entries(byCategory).map(([k, v]) => [k, v.length])),
    categories: byCategory
  };
}

export function initCourseWorkspace({ dirPath, slug, title, trackId = 'stem-physics' }) {
  const absDir = resolve(dirPath);
  if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(slug || '')) {
    throw new Error(`Invalid course slug "${slug}": use lowercase ASCII letters, digits, hyphens (1-32 chars)`);
  }
  const track = loadTrack(trackId);
  const subdirs = [
    'raw/exams', 'raw/bank', 'raw/hw', 'raw/slides', 'raw/syllabus', 'raw/focus-pack',
    'bank', 'focus', 'assets/fig', 'md/reports', 'gemini-task-pack/figures', 'final', 'scripts'
  ];
  for (const sub of subdirs) {
    mkdirSync(join(absDir, sub), { recursive: true });
  }

  const cfg = {
    slug,
    title,
    track: track.id,
    trackName: track.name,
    colorLegend: track.colorLegend,
    models: track.models,
    gates: track.gates,
    buildWebApp: false
  };
  writeFileSync(join(absDir, 'course.config.json'), JSON.stringify(cfg, null, 2) + '\n', 'utf8');

  const focusYaml = join(absDir, 'focus', 'teacher-focus.yaml');
  if (!existsSync(focusYaml)) {
    writeFileSync(
      focusYaml,
      [
        `# ${title} 期末划重点配置文件（由课堂录音与教材圈画照片自动填充或手动微调）`,
        'updated_at: ""',
        'source_note: ""',
        'focus_chapters: []',
        'focus_keywords: []',
        'pinned_ids: []',
        'exclude_keywords: []'
      ].join('\n') + '\n',
      'utf8'
    );
  }

  // Copy reusable parameterized Python toolkit into <course-dir>/scripts/
  const srcScriptsDir = join(import.meta.dirname, '..', 'scripts');
  const copiedScripts = [];
  for (const fn of ['archive_and_dedup.py', 'banana_bw_pipeline.py', 'pack_builder.py']) {
    const src = join(srcScriptsDir, fn);
    if (existsSync(src)) {
      copyFileSync(src, join(absDir, 'scripts', fn));
      copiedScripts.push(`scripts/${fn}`);
    }
  }

  return {
    ok: true,
    rootDir: absDir,
    configPath: join(absDir, 'course.config.json'),
    track: track.id,
    copiedScripts
  };
}
