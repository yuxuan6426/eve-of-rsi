import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { lintSvg, renderSvgToPng } from './lib/blueprint.mjs';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node domain/render.mjs <input.svg> <output.png> [--scale 2] [--bg #FFFFFF] [--strict]');
  process.exit(0);
}

const positional = [];
const opts = {};
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) {
    const key = args[i].slice(2);
    const next = args[i + 1];
    if (!next || next.startsWith('--')) {
      opts[key] = true;
    } else {
      opts[key] = next;
      i++;
    }
  } else {
    positional.push(args[i]);
  }
}

const [inputArg, outputArg] = positional;
if (!inputArg || !outputArg) {
  console.error('Provide <input.svg> and <output.png>');
  process.exit(1);
}

const inputPath = resolve(inputArg);
const outputPath = resolve(outputArg);
const svgBytes = readFileSync(inputPath);
const rules = opts.strict ? { strict: { requireGrid: true, requireSignalAccent: true } } : {};
const lint = lintSvg(svgBytes, rules);
if (!lint.ok) {
  console.error(JSON.stringify({ ok: false, input: inputPath, lint }, null, 2));
  process.exit(1);
}

mkdirSync(dirname(outputPath), { recursive: true });
const rendered = renderSvgToPng(svgBytes, outputPath, {
  scale: opts.scale ? Number(opts.scale) : 2,
  background: opts.bg
});
console.log(JSON.stringify({ ok: true, input: inputPath, lint, rendered }, null, 2));
