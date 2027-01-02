import { digest, ensure, git, hashFile, label, safe } from './io.mjs';
import { verifyLearnCommit } from './knowledge.mjs';

const revisionPattern = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
const changed = 'Suite or runtime changed; restore recorded versions or plan a new task';

// The CLI checks the working tree before entry. Pin paths, modes and blob IDs
// (including every existing OKF file). Rules are independently pinned by task.
export function execution(root, revision) {
  ensure(revisionPattern.test(revision), 'Invalid execution revision');
  const files = git(root, 'ls-tree', '-r', '-z', '--full-tree', revision).split('\0')
    .filter(row => !row.endsWith('\trules.json'));
  return { schema: 1, sha256: digest(files.join('\0')) };
}

// A compacted root has no parent. Only cross it if its archive, original Git
// objects and constrained tree change can all be verified independently.
function beforeCompact(root, tip) {
  const message = git(root, 'log', '-1', '--format=%B', tip);
  const match = message.match(/^ASC compact (epoch-\d{3,}) \((\d+) commits -> 1\)\n\nPrevious-HEAD: ([a-f0-9]+)\nArchive: (history\/\1\.jsonl)\nArchive-SHA256: ([a-f0-9]{64})\n/);
  ensure(match && revisionPattern.test(match[3]), changed);
  const [, epoch, count, previous, log, sha256] = match;
  const ref = 'refs/asc/archive/' + epoch;
  ensure(git(root, 'for-each-ref', '--format=%(objectname)', ref) === previous,
    'Missing or changed ' + ref + '. Fetch the original ASC archive refs before resuming.');
  const paths = git(root, 'diff', '--no-renames', '--name-only', previous, tip).split('\n');
  ensure(paths.length === 3 && [log, 'history/INDEX.md', 'history/index.json'].every(path => paths.includes(path)), changed);
  const index = JSON.parse(git(root, 'show', tip + ':history/index.json'));
  const last = index.epochs.at(-1);
  ensure(last.epoch === epoch && last.toCommit === previous && last.logFile === log
    && last.commits === Number(count) && last.logSha256 === sha256
    && hashFile(safe(root, log)) === sha256, 'Invalid ASC archive boundary');
  return previous;
}

// A newly proposed lesson may postdate compaction. Git alone cannot see the
// edge between the orphan compact root and the archive it was built from.
export function assertPrior(root, before, after) {
  ensure(revisionPattern.test(before) && revisionPattern.test(after), 'Invalid review revision');
  ensure(before !== after, 'Method predates this task');
  for (let tip = after;;) {
    try {
      git(root, 'merge-base', '--is-ancestor', before, tip);
      return;
    } catch {
      const base = git(root, 'rev-list', '--first-parent', '--max-parents=0', tip);
      ensure(revisionPattern.test(base) && git(root, 'log', '-1', '--format=%s', base).startsWith('ASC compact '),
        'Method predates this task or has unrelated history');
      tip = beforeCompact(root, base);
    }
  }
}

export function assertCompatible(root, record, revision) {
  ensure(revisionPattern.test(record.revision) && revisionPattern.test(revision), 'Invalid task revision');
  const current = execution(root, revision);
  let original = current;
  if (record.revision !== revision) {
    try {
      original = execution(root, record.revision);
    } catch (error) {
      throw new Error('Missing task revision. Restore the original checkout or fetch refs/asc/archive/*.', { cause: error });
    }
  }
  // Schema 1 tasks created before execution fingerprints can use their Git tree.
  if (record.execution !== undefined) {
    ensure(record.execution?.schema === 1 && record.execution.sha256 === original.sha256, 'Execution fingerprint mismatch');
  }
  for (const method of record.review?.methods ?? []) {
    const path = safe(root, 'domain/okf', label(method.id) + '.md');
    ensure(hashFile(path) === method.sha256, 'Pinned OKF method changed: ' + method.id);
  }
  if (original.sha256 === current.sha256) return;

  // Walk only when byte equivalence fails. Never whitelist the whole manifest
  // or OKF tree, and never assume a commit subject proves it came from learn.
  for (let tip = revision; tip !== record.revision;) {
    const parent = git(root, 'log', '-1', '--format=%P', tip);
    if (!parent) {
      tip = beforeCompact(root, tip);
      continue;
    }
    ensure(revisionPattern.test(parent), changed); // no ambiguous merge provenance
    const paths = git(root, 'diff', '--no-renames', '--name-only', parent, tip);
    if (paths && paths !== 'rules.json') {
      ensure(paths.split('\n').length === 3 && paths.includes('domain/skill.json'), changed);
      ensure(verifyLearnCommit(root, tip).parent === parent, changed);
    }
    tip = parent;
  }
}
