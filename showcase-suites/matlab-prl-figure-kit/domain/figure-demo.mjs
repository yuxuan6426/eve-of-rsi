import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: {
  output: { type: 'string' }, animate: { type: 'boolean' }
} });
if (!values.output) throw new Error('Use --output PATH [--animate]');

const env = { ...process.env };
if (values.animate) {
  const packages = join(import.meta.dirname, '..', '.local', 'runtime', 'python-libs');
  if (!existsSync(packages)) throw new Error('Run node asc.mjs pulse to initialize the animation runtime');
  env.PYTHONPATH = packages;
  env.PYTHONDONTWRITEBYTECODE = '1';
  const python = spawnSync('python', ['-c', 'import sys;from PIL import features;assert features.check("webp");print(sys.executable)'],
    { env, encoding: 'utf8' });
  if (python.error) throw python.error;
  if (python.status) throw new Error('The suite Python does not have WebP support');
  env.PRL_FIG_PYTHON = python.stdout.trim();
}
const quote = path => "'" + path.replaceAll("'", "''") + "'";
const script = 'addpath(' + quote(join(import.meta.dirname, 'matlab')) + ');prl_demo('
  + quote(resolve(values.output)) + ', ' + Boolean(values.animate) + ')';
const result = spawnSync('matlab', ['-batch', script], { env, stdio: 'inherit', windowsHide: true });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
