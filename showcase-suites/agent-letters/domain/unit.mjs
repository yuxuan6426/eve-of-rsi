import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = import.meta.dirname;
export const tools = JSON.parse(readFileSync(join(root, 'tools.json'), 'utf8'));

export function invoke(name, args, { cwd = process.cwd(), runtime, stdio = 'pipe' } = {}) {
  if (!Object.hasOwn(tools.commands, name)) throw new Error('Available tools: ' + Object.keys(tools.commands).join(', '));
  const entry = join(root, 'original', tools.commands[name]);
  const python = entry.endsWith('.py');
  const env = { ...process.env, PYTHONUTF8: '1', PYTHONDONTWRITEBYTECODE: '1', PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: '1' };
  if (tools.document || tools.pillow) env.PYTHONPATH = join(runtime ?? join(root, '..', '.local', 'runtime'), 'python-libs');
  const result = spawnSync(python ? 'python' : process.execPath,
    [...(python ? ['-B'] : []), entry, ...args], { cwd, env, stdio, encoding: 'utf8', windowsHide: true });
  if (result.error) throw result.error;
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [name, ...args] = process.argv.slice(2);
  if (name === '--help' || !name) console.log('Available tools: ' + Object.keys(tools.commands).join(', '));
  else process.exitCode = invoke(name, args, { stdio: 'inherit' }).status ?? 1;
}
