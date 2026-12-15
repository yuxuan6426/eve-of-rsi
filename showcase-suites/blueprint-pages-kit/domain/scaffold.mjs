import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const targetArg = process.argv[2];
if (!targetArg || targetArg === '--help' || targetArg === '-h') {
  console.log('Usage: node domain/scaffold.mjs <target-directory>');
  process.exit(0);
}

const target = resolve(targetArg);
if (existsSync(join(target, 'index.html'))) {
  console.error(`Refusing to overwrite existing index.html in ${target}`);
  process.exit(1);
}

const starter = join(import.meta.dirname, 'templates/a2-starter');
mkdirSync(target, { recursive: true });
cpSync(starter, target, { recursive: true });
console.log(JSON.stringify({ ok: true, scaffolded: target, template: 'a2-starter' }, null, 2));
