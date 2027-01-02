import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { attribution, digest, ensure, git, hashFile, json, label, line, read, safe, save, write } from './io.mjs';
import { inspectDomain } from './pack.mjs';

const pending = '.local/learning.json';
const receipt = (root, id) => safe(root, '.local/learned', label(id) + '.json');
const oid = id => typeof id === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(id);
const indexPath = 'domain/okf/index.md';
const manifestPath = 'domain/skill.json';

// Compare exact Git bytes, including final newlines (the shared git helper trims stdout).
function blob(text, commit) {
  return createHash(commit.length === 40 ? 'sha1' : 'sha256')
    .update('blob ' + Buffer.byteLength(text) + '\0').update(text).digest('hex');
}

function article(note) {
  const { id, title, problem, method, evidence, harness, model, tags, triggers } = note;
  label(id);
  ensure(!['log', 'index'].includes(id), 'Reserved OKF topic');
  for (const value of [title, problem, method, evidence]) line(value, 4096);
  ensure(!/[\[\]]/.test(title), 'Expected plain title');
  const trailers = attribution(harness, model);
  const meta = { type: 'method', title, description: problem };
  if (tags !== undefined) {
    ensure(Array.isArray(tags) && tags.length <= 16 && new Set(tags).size === tags.length, 'Invalid OKF tags');
    meta.tags = tags.map(label);
  }
  if (triggers !== undefined) {
    ensure(Array.isArray(triggers) && triggers.length <= 12 && new Set(triggers).size === triggers.length, 'Invalid OKF triggers');
    meta.triggers = triggers.map(phrase => line(phrase, 64));
  }
  for (const key of ['when', 'unless', 'check']) {
    if (note[key] !== undefined) meta[key] = line(note[key]);
  }
  const text = ['---', JSON.stringify(meta), '---', '', '# ' + title, '', problem,
    '', '## 方法', '', method, '', '## 核验', '', evidence, ''].join('\n');
  return { text, message: 'Record OKF method ' + id + '\n\n' + trailers, source: 'okf/' + id + '.md' };
}

// Regenerate the entire patch from the immutable parent, never from a partially written tree.
function documents(root, head, note) {
  ensure(oid(head), 'Invalid OKF parent');
  const { title, id } = note;
  const { text, message, source } = article(note);
  const manifest = JSON.parse(git(root, 'show', head + ':' + manifestPath));
  const index = git(root, 'show', head + ':' + indexPath);
  ensure(!manifest.files.includes(source), 'Topic already listed');
  manifest.files.push(source);
  const files = {
    ['domain/' + source]: text,
    [manifestPath]: json(manifest),
    [indexPath]: index + '\n\n- [' + title + '](' + id + '.md)\n'
  };
  return { files, message, source };
}

// Shared with task compatibility checks. Accept only the exact three-file learn delta.
export function verifyLearnCommit(root, commit) {
  ensure(oid(commit), 'Invalid OKF commit');
  const [hash, parent, body, diff] = git(root, 'show', '--format=%H%x00%P%x00%B%x00',
    '--raw', '--no-abbrev', '--no-renames', commit).split('\0');
  ensure(hash === commit && oid(parent), 'Expected a single OKF parent');
  const match = /^Record OKF method ([a-z0-9-]+)\n\nAgent-Harness: (.+)\nAgent-Model: (.+)\n$/.exec(body);
  ensure(match, 'Invalid OKF commit message');
  const [, id, harness, model] = match;
  const path = 'domain/okf/' + label(id) + '.md';
  const lines = git(root, 'show', commit + ':' + path).split('\n');
  const meta = JSON.parse(lines[1]);
  const { files, message, source } = documents(root, parent, {
    ...meta, id, harness, model, problem: lines[6], method: lines[10], evidence: lines[14]
  });
  const changes = diff.trim().split('\n');
  ensure(message + '\n' === body && changes.length === 3, 'Unexpected OKF commit changes');
  for (const [name, text] of Object.entries(files)) {
    const added = name === path;
    const expected = ' ' + blob(text, commit) + (added ? ' A' : ' M') + '\t' + name;
    ensure(changes.some(change => change.startsWith(added ? ':000000 100644 ' : ':100644 100644 ')
      && change.endsWith(expected)), 'OKF commit differs: ' + name);
  }
  return { schema: 1, id, source, commit, parent, sha256: digest(files[path]) };
}

function persist(root, result) {
  const file = receipt(root, result.id);
  if (existsSync(file)) ensure(isDeepStrictEqual(read(file), result), 'Conflicting OKF receipt');
  else save(file, result);
  return result;
}

// A receipt alone never proves learning. Read the commit even on replay or a fresh clone.
export function verifiedLearning(root, id) {
  const path = 'domain/okf/' + label(id) + '.md';
  const commit = git(root, 'log', '-1', '--format=%H', '--diff-filter=A',
    '--grep=^Record OKF method ' + id + '$', 'HEAD', '--glob=refs/asc/archive/*', '--', path);
  const result = verifyLearnCommit(root, commit);
  ensure(result.id === id && !git(root, 'diff', '--name-only', commit, 'HEAD', '--', path)
    && !git(root, 'diff', '--name-only', 'HEAD', '--', path, indexPath, manifestPath)
    && hashFile(safe(root, path)) === result.sha256
    && read(safe(root, manifestPath)).files.includes(result.source)
    && readFileSync(safe(root, indexPath), 'utf8').includes('](' + id + '.md)'),
  'OKF method changed since commit');
  return persist(root, result);
}

function checkEdits(root, paths = []) {
  // Ignore only an untracked local business directory. Never stage it or hide tracked edits.
  const status = git(root, 'status', '--porcelain=v1', '--untracked-files=normal').split('\n').filter(Boolean);
  const allowed = new Set(['?? data/', ...paths.flatMap(p => ['M ' + p, 'A ' + p, '?? ' + p])]);
  ensure(status.every(s => allowed.has(s.trimStart())) && !git(root, 'diff', '--cached', '--ita-invisible-in-index', '--name-only'),
    'Commit local edits before recording experience');
}

function complete(root, tx) {
  const head = git(root, 'rev-parse', 'HEAD');
  const expected = documents(root, tx.head, tx.note);
  ensure(tx.source === expected.source && tx.message === expected.message && isDeepStrictEqual(tx.files, expected.files),
    'Invalid OKF intent');
  const paths = Object.keys(tx.files);
  checkEdits(root, head === tx.head ? paths : []);
  if (head === tx.head) {
    const originals = git(root, 'ls-tree', head, '--', ...paths).split('\n');
    const changes = [];
    for (const [name, content] of Object.entries(tx.files)) {
      const file = safe(root, name);
      const old = existsSync(file) ? readFileSync(file) : null;
      const adding = name === 'domain/' + tx.source;
      const original = originals.find(s => s.endsWith('\t' + name));
      ensure(adding ? !original : original?.startsWith('100644 blob '), 'Unexpected OKF base: ' + name);
      if (old?.equals(Buffer.from(content))) continue;
      ensure(adding ? !old : old && original === '100644 blob ' + blob(old, head) + '\t' + name,
        'Concurrent OKF edit: ' + name);
      changes.push({ file, content, adding });
    }
    for (const { file, content, adding } of changes) write(file, content, { createOnly: adding });
    inspectDomain(join(root, 'domain'));
    git(root, 'add', '--intent-to-add', '--', 'domain/' + tx.source);
    ensure(git(root, 'rev-parse', 'HEAD') === head, 'Concurrent Git commit');
    git(root, 'commit', '--only', '-m', tx.message, '--', ...paths);
  }
  const result = verifyLearnCommit(root, git(root, 'rev-parse', 'HEAD'));
  ensure(result.parent === tx.head && result.source === tx.source
    && result.sha256 === digest(tx.files['domain/' + tx.source])
    && git(root, 'show', '-s', '--format=%B', result.commit) === tx.message, 'Inspect OKF commit');
  for (const name of paths) ensure(hashFile(safe(root, name)) === digest(tx.files[name]), 'Concurrent OKF edit: ' + name);
  persist(root, result);
  rmSync(safe(root, pending));
  return result;
}

export function recoverLearning(root) {
  const file = safe(root, pending);
  return existsSync(file) ? complete(root, read(file)) : null;
}

export function learn(root, note) {
  const record = safe(root, pending);
  if (existsSync(record)) {
    const tx = read(record);
    ensure(isDeepStrictEqual(tx.note, note), 'Retry with the original pending OKF document');
    return complete(root, tx);
  }
  const { text, source } = article(note);
  if (existsSync(safe(root, 'domain', source)) || existsSync(receipt(root, note.id))) {
    const result = verifiedLearning(root, note.id);
    ensure(result.sha256 === digest(text), 'Conflicting OKF topic: ' + source);
    return result;
  }
  checkEdits(root);
  const head = git(root, 'rev-parse', 'HEAD');
  const tx = { head, note, ...documents(root, head, note) };
  save(record, tx);
  return complete(root, tx);
}
