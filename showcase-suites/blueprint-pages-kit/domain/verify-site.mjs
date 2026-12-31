import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { auditResponsiveDom, captureSite, lintSite } from './lib/site-audit.mjs';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node domain/verify-site.mjs <site-dir> <output.png> [--width 1440] [--height 1900] [--scale 2] [--mobile-out <mobile.png>] [--strict]');
  process.exit(0);
}

const pos = [];
const opts = {};
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) {
    const k = args[i].slice(2);
    const next = args[i + 1];
    if (!next || next.startsWith('--')) opts[k] = true;
    else { opts[k] = next; i++; }
  } else {
    pos.push(args[i]);
  }
}

const [siteArg, outArg] = pos;
if (!siteArg || !outArg) {
  console.error('Provide <site-dir> and <output.png>');
  process.exit(1);
}

const rules = opts.strict ? { strict: { requireBilingual: true, forbidVanityMetrics: true, forbidNarrowOverflow: true } } : {};
const lint = lintSite(siteArg, rules);
if (!lint.ok) {
  console.error(JSON.stringify({ ok: false, lint }, null, 2));
  process.exit(1);
}

const outPath = resolve(outArg);
mkdirSync(dirname(outPath), { recursive: true });
const capture = await captureSite(siteArg, outPath, {
  width: opts.width ? Number(opts.width) : 1440,
  height: opts.height ? Number(opts.height) : 1900,
  scale: opts.scale ? Number(opts.scale) : 2
});

let responsive = null;
if (opts.strict || opts['mobile-out']) {
  const queries = lint.hasBilingual ? ['/', '/?lang=en'] : ['/'];
  responsive = await auditResponsiveDom(siteArg, {
    viewports: [375, 1440],
    queries,
    mobileScreenshot: opts['mobile-out'] ? resolve(opts['mobile-out']) : null
  });
  if (!responsive.ok) {
    console.error(JSON.stringify({ ok: false, lint, capture, responsive }, null, 2));
    process.exit(1);
  }
}

console.log(JSON.stringify({ ok: true, lint, capture, ...(responsive ? { responsive } : {}) }, null, 2));
