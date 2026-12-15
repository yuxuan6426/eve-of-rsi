import { existsSync, mkdirSync, realpathSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { command, ensure, exclusive, git, label, parse, read, repo, safe } from '../io.mjs';

const root = realpathSync(join(import.meta.dirname, '..'));
const options = parse(process.argv.slice(2));
ensure(options.sources && Object.keys(options).length === 1, 'Use --sources DIRECTORY');
const sources = realpathSync(resolve(options.sources));
repo(root);

const restored = await exclusive(safe(root, '.local'), () => {
  const registry = read(safe(root, 'registry.json'));
  return registry.suites.map(({ name, path, revision }) => {
    label(name);
    ensure(path === `suites/${name}` && /^[0-9a-f]{40}$/.test(revision), `Invalid registry entry: ${name}`);
    const destination = safe(root, path);
    if (existsSync(destination)) {
      repo(destination);
      ensure(git(destination, 'rev-parse', 'HEAD') === revision, `Existing checkout is at another revision: ${name}`);
      return { name, revision, restored: false };
    }

    const source = safe(sources, name);
    const staging = safe(root, `.local/restore/${name}`);
    mkdirSync(dirname(staging), { recursive: true });
    if (!existsSync(staging)) {
      git(dirname(staging), 'clone', '--no-local', '--', source, staging);
    }
    repo(staging);
    ensure(realpathSync(git(staging, 'remote', 'get-url', 'origin')) === source,
      `Staged checkout uses another source: ${name}`);
    ensure(!git(staging, 'status', '--porcelain', '--untracked-files=all'),
      `Staged checkout has changes: ${name}`);
    git(staging, 'checkout', '--detach', revision);
    ensure(read(safe(staging, 'domain/skill.json')).name === name, `Source package name differs: ${name}`);
    mkdirSync(dirname(destination), { recursive: true });
    renameSync(staging, destination);
    return { name, revision, restored: true };
  });
});

console.log(JSON.stringify(restored));
// Heartbeat already bounds each suite separately, including cold environment rebuilds.
console.log(command(root, process.execPath, ['heartbeat.mjs', 'run'], { timeout: 0 }));
