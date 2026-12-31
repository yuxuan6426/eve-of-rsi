#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { resolveCapability } from '../lib/resolve.mjs';
import { auditPackDir } from './lib/gates.mjs';
import { archiveFinalCourse, packageGeminiPack } from './lib/packager.mjs';
import { initCourseWorkspace, scanCourseDir } from './lib/scanner.mjs';
import { listTracks } from './lib/tracks.mjs';

function parseArgs(argv) {
  const cmd = argv[0] || 'help';
  const opts = {};
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        opts[k] = true;
      } else {
        opts[k] = next;
        i++;
      }
    }
  }
  return { cmd, opts };
}

function main() {
  const { cmd, opts } = parseArgs(process.argv.slice(2));
  if (cmd === 'tracks') {
    console.log(JSON.stringify({ ok: true, tracks: listTracks() }, null, 2));
    return;
  }
  if (cmd === 'resolve-opendev') {
    const contract = opts.contract || 'asc.compute.opendev-image-edit@1';
    console.log(JSON.stringify(resolveCapability(join(import.meta.dirname, '..'), { contract }), null, 2));
    return;
  }
  if (cmd === 'resolve-typeset') {
    console.log(
      JSON.stringify(resolveCapability(join(import.meta.dirname, '..'), { contract: 'asc.doc.gemini-typeset-pack@1' }), null, 2)
    );
    return;
  }
  if (cmd === 'probe-opendev') {
    const resolved = resolveCapability(join(import.meta.dirname, '..'), { contract: 'asc.compute.opendev-probe@1' });
    if (!resolved.available) {
      console.log(JSON.stringify({ ok: false, available: false, fallback: resolved.fallback }, null, 2));
      return;
    }
    const extra = [];
    if (opts.models) extra.push('--models');
    if (opts['allow-direct']) extra.push('--allow-direct');
    if (opts.proxy) extra.push('--proxy', String(opts.proxy));
    const out = execFileSync(process.execPath, [resolved.entryPath, 'probe', ...extra], { encoding: 'utf8', windowsHide: true });
    process.stdout.write(out);
    return;
  }
  if (cmd === 'scan') {
    if (!opts.dir) throw new Error('--dir is required for scan');
    const res = scanCourseDir(opts.dir, { courseTitle: opts.title || '' });
    console.log(JSON.stringify({ ok: true, ...res }, null, 2));
    return;
  }
  if (cmd === 'init-course') {
    if (!opts.dir || !opts.slug || !opts.title) {
      throw new Error('--dir, --slug, and --title are required for init-course');
    }
    const res = initCourseWorkspace({
      dirPath: opts.dir,
      slug: opts.slug,
      title: opts.title,
      trackId: opts.track || 'stem-physics'
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  if (cmd === 'audit-pack') {
    if (!opts.pack) throw new Error('--pack is required for audit-pack');
    const trackId = opts.track || 'stem-physics';
    const resolved = !opts.local
      ? resolveCapability(join(import.meta.dirname, '..'), { contract: 'asc.doc.gemini-typeset-pack@1' })
      : { available: false };
    if (resolved.available) {
      const args = [resolved.entryPath, 'audit-pack', '--pack', resolve(opts.pack), '--preset', 'handout', '--png-only', '--require-json', 'compact-bank.json'];
      if (opts['allow-english-ids']) args.push('--allow-english-ids');
      if (opts['even-figures']) args.push('--even-figures');
      if (trackId === 'stem-physics' && opts['bw-results']) {
        args.push('--provenance', resolve(opts['bw-results']), '--require-model', 'gemini-nano-banana-3');
      }
      const out = execFileSync(process.execPath, args, { encoding: 'utf8', windowsHide: true });
      process.stdout.write(out);
      return;
    }
    const res = auditPackDir(opts.pack, {
      bwResultsPath: opts['bw-results'] ? resolve(opts['bw-results']) : '',
      trackId,
      allowEnglishIds: Boolean(opts['allow-english-ids']),
      requireEvenFigures: opts['even-figures'] ? true : undefined
    });
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }
  if (cmd === 'package-pack') {
    if (!opts.pack) throw new Error('--pack is required for package-pack');
    const trackId = opts.track || 'stem-physics';
    const resolved = !opts.local
      ? resolveCapability(join(import.meta.dirname, '..'), { contract: 'asc.doc.gemini-typeset-pack@1' })
      : { available: false };
    if (resolved.available) {
      const args = [resolved.entryPath, 'package-pack', '--pack', resolve(opts.pack), '--preset', 'handout', '--png-only', '--require-json', 'compact-bank.json'];
      if (opts.out) args.push('--out', resolve(opts.out));
      if (opts['allow-english-ids']) args.push('--allow-english-ids');
      if (opts['even-figures']) args.push('--even-figures');
      if (trackId === 'stem-physics' && opts['bw-results']) {
        args.push('--provenance', resolve(opts['bw-results']), '--require-model', 'gemini-nano-banana-3');
      }
      const out = execFileSync(process.execPath, args, { encoding: 'utf8', windowsHide: true });
      process.stdout.write(out);
      return;
    }
    const res = packageGeminiPack({
      packDir: opts.pack,
      outZip: opts.out || '',
      bwResultsPath: opts['bw-results'] ? resolve(opts['bw-results']) : '',
      trackId,
      allowEnglishIds: Boolean(opts['allow-english-ids']),
      requireEvenFigures: opts['even-figures'] ? true : undefined
    });
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }
  if (cmd === 'archive-final') {
    if (!opts.dir) throw new Error('--dir is required for archive-final');
    const mode = opts['keep-workspace'] ? 'keep-workspace' : (opts.mode || 'minimal');
    const resolved = !opts.local
      ? resolveCapability(join(import.meta.dirname, '..'), { contract: 'asc.doc.gemini-typeset-pack@1' })
      : { available: false };
    if (resolved.available) {
      const args = [resolved.entryPath, 'archive-final', '--dir', resolve(opts.dir), '--mode', mode, '--extra-remove', 'scripts,bank,focus,course.config.json'];
      if (opts['dry-run']) args.push('--dry-run');
      if (opts['allow-empty-final']) args.push('--allow-empty-final');
      const out = execFileSync(process.execPath, args, { encoding: 'utf8', windowsHide: true });
      process.stdout.write(out);
      return;
    }
    const res = archiveFinalCourse({
      dirPath: opts.dir,
      mode,
      dryRun: Boolean(opts['dry-run']),
      allowEmptyFinal: Boolean(opts['allow-empty-final'])
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  console.log([
    'exam-review-forge CLI',
    '  node cli.mjs tracks',
    '  node cli.mjs probe-opendev [--models] [--proxy <url>] [--allow-direct]',
    '  node cli.mjs resolve-opendev [--contract <id>]',
    '  node cli.mjs resolve-typeset',
    '  node cli.mjs scan --dir <course-dir> [--title <name>]',
    '  node cli.mjs init-course --dir <course-dir> --slug <slug> --title <name> [--track stem-physics|pedagogy-essay]',
    '  node cli.mjs audit-pack --pack <gemini-task-pack-dir> [--bw-results <results.jsonl>] [--track stem-physics|pedagogy-essay] [--allow-english-ids] [--even-figures] [--local]',
    '  node cli.mjs package-pack --pack <gemini-task-pack-dir> [--out <pack.zip>] [--bw-results <results.jsonl>] [--track stem-physics|pedagogy-essay] [--allow-english-ids] [--even-figures] [--local]',
    '  node cli.mjs archive-final --dir <course-dir> [--keep-workspace] [--dry-run] [--allow-empty-final] [--local]'
  ].join('\n'));
}

try {
  main();
} catch (err) {
  console.error(JSON.stringify({ ok: false, error: err.message }));
  process.exit(1);
}
