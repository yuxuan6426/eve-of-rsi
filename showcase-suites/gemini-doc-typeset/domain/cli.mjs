#!/usr/bin/env node
import { resolve } from 'node:path';
import { auditTypesetPack } from './lib/gates.mjs';
import { archiveFinalDelivery, initTypesetPack, packageTypesetPack, writeBriefForPack } from './lib/packager.mjs';
import { listPresets } from './lib/presets.mjs';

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

function parseBoolOpt(opts, onKey, offKey) {
  if (opts[onKey]) return true;
  if (opts[offKey]) return false;
  return undefined;
}

function parseCsv(val) {
  if (!val || val === true) return [];
  return String(val).split(',').map(s => s.trim()).filter(Boolean);
}

function main() {
  const { cmd, opts } = parseArgs(process.argv.slice(2));
  if (cmd === 'presets') {
    console.log(JSON.stringify({ ok: true, presets: listPresets() }, null, 2));
    return;
  }
  if (cmd === 'init-pack') {
    if (!opts.dir) throw new Error('--dir is required for init-pack');
    const res = initTypesetPack({
      dirPath: opts.dir,
      title: opts.title || '未命名文档',
      preset: opts.preset || 'general',
      pureChineseIds: parseBoolOpt(opts, 'pure-cn-ids', 'allow-english-ids'),
      colorTags: parseBoolOpt(opts, 'color-tags', 'no-color-tags'),
      onePageUnits: parseBoolOpt(opts, 'one-page-units', 'flow-units'),
      dedup: parseBoolOpt(opts, 'dedup', 'no-dedup'),
      extraInstructions: opts.extra || ''
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  if (cmd === 'render-brief') {
    if (!opts.pack) throw new Error('--pack is required for render-brief');
    const res = writeBriefForPack({
      packDir: opts.pack,
      title: opts.title || '',
      preset: opts.preset || 'general',
      pureChineseIds: parseBoolOpt(opts, 'pure-cn-ids', 'allow-english-ids'),
      colorTags: parseBoolOpt(opts, 'color-tags', 'no-color-tags'),
      onePageUnits: parseBoolOpt(opts, 'one-page-units', 'flow-units'),
      dedup: parseBoolOpt(opts, 'dedup', 'no-dedup'),
      extraInstructions: opts.extra || '',
      write: Boolean(opts.write)
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  if (cmd === 'audit-pack') {
    if (!opts.pack) throw new Error('--pack is required for audit-pack');
    const res = auditTypesetPack(opts.pack, {
      preset: opts.preset || undefined,
      pureChineseIds: parseBoolOpt(opts, 'pure-cn-ids', 'allow-english-ids'),
      allowEnglishIds: Boolean(opts['allow-english-ids']),
      requireEvenFigures: opts['even-figures'] ? true : undefined,
      pngOnly: opts['png-only'] ? true : undefined,
      checkMath: parseBoolOpt(opts, 'check-math', 'no-check-math'),
      requireJson: opts['require-json'] || '',
      provenancePath: opts.provenance ? resolve(opts.provenance) : '',
      requireModel: opts['require-model'] || '',
      extraBannedTerms: parseCsv(opts['banned-terms'])
    });
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }
  if (cmd === 'package-pack') {
    if (!opts.pack) throw new Error('--pack is required for package-pack');
    const res = packageTypesetPack({
      packDir: opts.pack,
      outZip: opts.out || '',
      preset: opts.preset || undefined,
      title: opts.title || '',
      autoBrief: Boolean(opts['auto-brief']),
      pureChineseIds: parseBoolOpt(opts, 'pure-cn-ids', 'allow-english-ids'),
      allowEnglishIds: Boolean(opts['allow-english-ids']),
      colorTags: parseBoolOpt(opts, 'color-tags', 'no-color-tags'),
      onePageUnits: parseBoolOpt(opts, 'one-page-units', 'flow-units'),
      dedup: parseBoolOpt(opts, 'dedup', 'no-dedup'),
      requireEvenFigures: opts['even-figures'] ? true : undefined,
      pngOnly: opts['png-only'] ? true : undefined,
      checkMath: parseBoolOpt(opts, 'check-math', 'no-check-math'),
      requireJson: opts['require-json'] || '',
      provenancePath: opts.provenance ? resolve(opts.provenance) : '',
      requireModel: opts['require-model'] || '',
      extraBannedTerms: parseCsv(opts['banned-terms']),
      extraInstructions: opts.extra || ''
    });
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }
  if (cmd === 'archive-final') {
    if (!opts.dir) throw new Error('--dir is required for archive-final');
    const mode = opts['keep-workspace'] ? 'keep-workspace' : (opts.mode || 'minimal');
    const res = archiveFinalDelivery({
      dirPath: opts.dir,
      mode,
      dryRun: Boolean(opts['dry-run']),
      allowEmptyFinal: Boolean(opts['allow-empty-final']),
      extraRemove: parseCsv(opts['extra-remove'])
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  console.log([
    'gemini-doc-typeset CLI (contract: asc.doc.gemini-typeset-pack@1)',
    '  node cli.mjs presets',
    '  node cli.mjs init-pack --dir <pack-dir> --title "<文档名>" [--preset handout|paper|spec|general]',
    '  node cli.mjs render-brief --pack <pack-dir> [--title "<文档名>"] [--preset handout|paper|spec|general] [--one-page-units] [--no-color-tags] [--dedup] [--extra "<补充要求>"] [--write]',
    '  node cli.mjs audit-pack --pack <pack-dir> [--preset handout|paper|spec|general] [--pure-cn-ids|--allow-english-ids] [--even-figures] [--png-only] [--require-json <file>] [--provenance <jsonl> --require-model <name>] [--banned-terms <csv>]',
    '  node cli.mjs package-pack --pack <pack-dir> [--out <out.zip>] [--auto-brief] [--title "<文档名>"] [same gate flags]',
    '  node cli.mjs archive-final --dir <work-dir> [--mode minimal|keep-workspace] [--keep-workspace] [--dry-run] [--allow-empty-final] [--extra-remove <csv>]'
  ].join('\n'));
}

try {
  main();
} catch (err) {
  console.error(JSON.stringify({ ok: false, error: err.message }));
  process.exit(1);
}
