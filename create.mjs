import { join } from 'node:path';
import { ensure, parse } from './cell/lib/io.mjs';
import { generate } from './cell/lib/pack.mjs';

const [kind, ...args] = process.argv.slice(2);
ensure(['creator', 'hub'].includes(kind), 'Use creator or hub --out PATH --harness NAME --model NAME');
console.log(JSON.stringify(generate(kind, import.meta.dirname, join(import.meta.dirname, 'creator'), parse(args))));
