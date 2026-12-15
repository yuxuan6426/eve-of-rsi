import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node domain/verify-live.mjs --repo <owner/repo> [--tag v1.0.0] [--pages https://owner.github.io/repo/]');
  process.exit(0);
}

const opts = {};
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--') && args[i + 1]) {
    opts[args[i].slice(2)] = args[i + 1];
    i++;
  }
}

if (!opts.repo) {
  console.error('Missing required --repo <owner/repo>');
  process.exit(1);
}

const errors = [];
const checks = {};

const repoRes = spawnSync('gh', ['repo', 'view', opts.repo, '--json', 'nameWithOwner,isPrivate,url,homepageUrl,licenseInfo,defaultBranchRef'], {
  encoding: 'utf8',
  windowsHide: true
});
if (repoRes.status !== 0) {
  errors.push(`gh repo view failed: ${repoRes.stderr || repoRes.stdout}`);
} else {
  const info = JSON.parse(repoRes.stdout);
  checks.repo = info;
  if (info.isPrivate) errors.push('Repository is still private; expected public visibility');
  const licKey = info.licenseInfo?.key || 'none';
  if (!licKey || licKey === 'other' || licKey === 'none') {
    errors.push(`GitHub did not recognize a standard SPDX license (got "${licKey}")`);
  }
}

if (opts.tag) {
  const relRes = spawnSync('gh', ['release', 'view', opts.tag, '--repo', opts.repo, '--json', 'tagName,name,url'], {
    encoding: 'utf8',
    windowsHide: true
  });
  if (relRes.status !== 0) {
    errors.push(`Release "${opts.tag}" not found: ${relRes.stderr || relRes.stdout}`);
  } else {
    checks.release = JSON.parse(relRes.stdout);
  }
}

if (opts.pages) {
  try {
    const res = await fetch(opts.pages, { redirect: 'follow' });
    checks.pages = { url: opts.pages, status: res.status };
    if (res.status !== 200) errors.push(`Pages URL returned HTTP ${res.status}: ${opts.pages}`);
  } catch (err) {
    errors.push(`Pages fetch failed for ${opts.pages}: ${err.message}`);
  }
}

const report = { ok: errors.length === 0, checks, errors };
console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
