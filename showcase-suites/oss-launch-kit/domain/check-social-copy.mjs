import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateSocialCopy } from './lib/launch-audit.mjs';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node domain/check-social-copy.mjs --mode x|moments --file <path> [--min 350] [--max 500]');
  process.exit(0);
}

const opts = {};
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--') && args[i + 1]) {
    opts[args[i].slice(2)] = args[i + 1];
    i++;
  }
}

if (!opts.file) {
  console.error('Provide --file <path>');
  process.exit(1);
}

const text = readFileSync(resolve(opts.file), 'utf8');
const res = validateSocialCopy(text, {
  mode: opts.mode === 'moments' ? 'moments' : 'x',
  minCjk: opts.min ? Number(opts.min) : 350,
  maxCjk: opts.max ? Number(opts.max) : 500
});
console.log(JSON.stringify(res, null, 2));
if (!res.ok) process.exit(1);
