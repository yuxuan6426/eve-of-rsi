import { auditRepo } from './lib/launch-audit.mjs';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node domain/preflight.mjs <repo-dir> [--stage private|public] [--approved] [--direct-public] [--strict]');
  process.exit(0);
}

const pos = [];
const opts = {};
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) {
    const k = args[i].slice(2);
    const next = args[i + 1];
    if (!next || next.startsWith('--')) opts[k] = true;
    else { opts[k] = next; i++; }
  } else {
    pos.push(args[i]);
  }
}

const repoDir = pos[0];
if (!repoDir) {
  console.error('Provide <repo-dir>');
  process.exit(1);
}

const rules = opts.strict
  ? {
      strict: {
        requireBilingual: true,
        requirePrivateReviewGate: true,
        enforcePermanentRootGuidance: true,
        forbidVanityMetrics: true,
        forbidWideMarkdownTables: true,
        forbidMermaidDiagrams: true
      }
    }
  : {};

const result = auditRepo({
  repoDir,
  stage: opts.stage === 'public' ? 'public' : 'private',
  privateStagingApproved: Boolean(opts.approved),
  allowDirectPublic: Boolean(opts['direct-public'])
}, rules);

console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);
