import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { core } from '../lib/pack.mjs';
import { ensure } from '../lib/io.mjs';

export function test({ root, rules }) {
  ensure(Object.keys(rules).length === 0, 'Creator accepts only reviewed code changes');
  for (const path of core) ensure(existsSync(join(root, 'cell', path)), 'Missing template: ' + path);
  return ['embedded-template'];
}
