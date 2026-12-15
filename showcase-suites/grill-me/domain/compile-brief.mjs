import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { renderAlignmentMarkdown, sha256, validateInterview } from './lib/decision-tree.mjs';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node domain/compile-brief.mjs <interview.json> [output.md] [--strict]');
  process.exit(0);
}

const strict = args.includes('--strict');
const pos = args.filter(a => !a.startsWith('--'));
const [inputArg, outputArg] = pos;
if (!inputArg) {
  console.error('Provide <interview.json>');
  process.exit(1);
}

const raw = readFileSync(resolve(inputArg), 'utf8').replace(/^\uFEFF/, '');
const record = JSON.parse(raw);
const rules = strict
  ? { strict: { requireCodebaseScan: true, requireZeroOpenBlockers: true, enforceSingleQuestionPerTurn: true } }
  : {};
const validation = validateInterview(record, rules);
if (!validation.ok) {
  console.error(JSON.stringify({ ok: false, validation }, null, 2));
  process.exit(1);
}

const markdown = renderAlignmentMarkdown(record, validation);
let written = null;
if (outputArg) {
  const dest = resolve(outputArg);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, markdown, 'utf8');
  written = dest;
}

console.log(JSON.stringify({
  ok: true,
  output: written,
  markdownSha256: sha256(Buffer.from(markdown, 'utf8')),
  validation
}, null, 2));
