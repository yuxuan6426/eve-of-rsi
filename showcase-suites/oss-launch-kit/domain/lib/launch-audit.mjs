import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';

const ALLOWED_RULE_KEYS = new Set([
  'requireBilingual',
  'requirePrivateReviewGate',
  'enforcePermanentRootGuidance',
  'forbidVanityMetrics',
  'forbidWideMarkdownTables',
  'forbidMermaidDiagrams',
  'maxTrackedFileBytes'
]);

const TEXT_EXTS = new Set([
  '.md', '.txt', '.json', '.mjs', '.cjs', '.js', '.ts', '.jsx', '.tsx',
  '.html', '.css', '.svg', '.yml', '.yaml', '.toml', '.ps1', '.sh', '.py'
]);

const IGNORE_DIRS = new Set(['.git', 'node_modules', '.local', '.venv', 'dist', 'build']);

export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function splitTableCells(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map(c => c.trim());
}

function visibleCellUnits(cell) {
  const plain = cell
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .trim();
  let units = 0;
  for (const ch of plain) {
    units += /[\u2e80-\u9fff\uff00-\uffef]/.test(ch) ? 1.8 : 1;
  }
  return Math.round(units);
}

export function detectWideMarkdownTables(text) {
  const lines = String(text || '').split(/\r?\n/);
  const sepRe = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/;
  const hits = [];
  let inFence = false;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (/^\s*(?:```|~~~)/.test(raw)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (i + 1 < lines.length && raw.includes('|') && sepRe.test(lines[i + 1])) {
      const cols = splitTableCells(lines[i + 1]).length;
      const startLine = i + 1;
      let maxUnits = 0;
      let maxRowSum = 0;
      let maxLinks = 0;
      let maxCodeToken = 0;
      let j = i + 2;
      while (j < lines.length && lines[j].trim() && lines[j].includes('|') && !/^\s*(?:```|~~~)/.test(lines[j])) {
        const cells = splitTableCells(lines[j]);
        const rowLinks = (lines[j].match(/\[[^\]]+\]\([^)]+\)/g) || []).length;
        if (rowLinks > maxLinks) maxLinks = rowLinks;
        for (const cm of lines[j].matchAll(/`([^`]+)`/g)) {
          if (cm[1].length > maxCodeToken) maxCodeToken = cm[1].length;
        }
        let rowSum = 0;
        for (const cell of cells) {
          const u = visibleCellUnits(cell);
          rowSum += u;
          if (u > maxUnits) maxUnits = u;
        }
        if (rowSum > maxRowSum) maxRowSum = rowSum;
        j++;
      }
      const tooWide =
        cols >= 4 ||
        (cols === 3 && (maxRowSum >= 72 || maxUnits >= 36 || maxLinks >= 2 || maxCodeToken >= 22)) ||
        (cols === 2 && (maxUnits >= 70 || maxLinks >= 3 || maxCodeToken >= 32));
      if (tooWide) {
        hits.push({ line: startLine, cols, maxUnits, maxRowSum, maxLinks, maxCodeToken });
      }
      i = j - 1;
    }
  }
  return hits;
}

export function detectMermaidBlocks(text) {
  const lines = String(text || '').split(/\r?\n/);
  const hits = [];
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(?:```|~~~)\s*mermaid\b/i.test(lines[i])) {
      hits.push({ line: i + 1 });
    }
  }
  return hits;
}

export function resolvePolicy(rules = {}) {
  const policy = {
    requireBilingual: false,
    requirePrivateReviewGate: true,
    enforcePermanentRootGuidance: false,
    forbidVanityMetrics: false,
    forbidWideMarkdownTables: false,
    forbidMermaidDiagrams: false,
    maxTrackedFileBytes: 5 * 1024 * 1024
  };
  for (const [id, rule] of Object.entries(rules || {})) {
    if (!rule || typeof rule !== 'object' || Array.isArray(rule)) {
      throw new Error(`Invalid rule object for ${id}`);
    }
    const keys = Object.keys(rule);
    if (!keys.length) throw new Error(`Empty rule for ${id}`);
    for (const key of keys) {
      if (!ALLOWED_RULE_KEYS.has(key)) throw new Error(`Unsupported rule key "${key}" in ${id}`);
    }
    if ('requireBilingual' in rule) {
      if (typeof rule.requireBilingual !== 'boolean') throw new Error(`requireBilingual must be boolean in ${id}`);
      if (rule.requireBilingual) policy.requireBilingual = true;
    }
    if ('requirePrivateReviewGate' in rule) {
      if (typeof rule.requirePrivateReviewGate !== 'boolean') throw new Error(`requirePrivateReviewGate must be boolean in ${id}`);
      policy.requirePrivateReviewGate = rule.requirePrivateReviewGate;
    }
    if ('enforcePermanentRootGuidance' in rule) {
      if (typeof rule.enforcePermanentRootGuidance !== 'boolean') throw new Error(`enforcePermanentRootGuidance must be boolean in ${id}`);
      if (rule.enforcePermanentRootGuidance) policy.enforcePermanentRootGuidance = true;
    }
    if ('forbidVanityMetrics' in rule) {
      if (typeof rule.forbidVanityMetrics !== 'boolean') throw new Error(`forbidVanityMetrics must be boolean in ${id}`);
      if (rule.forbidVanityMetrics) policy.forbidVanityMetrics = true;
    }
    if ('forbidWideMarkdownTables' in rule) {
      if (typeof rule.forbidWideMarkdownTables !== 'boolean') throw new Error(`forbidWideMarkdownTables must be boolean in ${id}`);
      if (rule.forbidWideMarkdownTables) policy.forbidWideMarkdownTables = true;
    }
    if ('forbidMermaidDiagrams' in rule) {
      if (typeof rule.forbidMermaidDiagrams !== 'boolean') throw new Error(`forbidMermaidDiagrams must be boolean in ${id}`);
      if (rule.forbidMermaidDiagrams) policy.forbidMermaidDiagrams = true;
    }
    if ('maxTrackedFileBytes' in rule) {
      if (!Number.isInteger(rule.maxTrackedFileBytes) || rule.maxTrackedFileBytes < 4096 || rule.maxTrackedFileBytes > 52428800) {
        throw new Error(`maxTrackedFileBytes must be between 4096 and 52428800 in ${id}`);
      }
      policy.maxTrackedFileBytes = Math.min(policy.maxTrackedFileBytes, rule.maxTrackedFileBytes);
    }
  }
  return policy;
}

export function detectLicense(text) {
  const collapsed = text.replace(/\s+/g, ' ');
  if (/Apache License\s+Version 2\.0,\s*January 2004/i.test(collapsed)) {
    const requiredClauses = [
      'with or without modifications',
      'claims asserted against',
      'boilerplate notice'
    ];
    const missing = requiredClauses.filter(c => !collapsed.includes(c));
    return {
      spdx: missing.length ? 'Apache-2.0-corrupted' : 'Apache-2.0',
      exact: missing.length === 0,
      missing
    };
  }
  if (/MIT License/i.test(collapsed) && /Permission is hereby granted, free of charge/i.test(collapsed)) {
    const hasWarranty = /THE SOFTWARE IS PROVIDED "AS IS"/i.test(collapsed);
    return {
      spdx: hasWarranty ? 'MIT' : 'MIT-incomplete',
      exact: hasWarranty,
      missing: hasWarranty ? [] : ['THE SOFTWARE IS PROVIDED "AS IS"']
    };
  }
  if (/Redistribution and use in source and binary forms, with or without/i.test(collapsed)) {
    return { spdx: 'BSD', exact: true, missing: [] };
  }
  return { spdx: 'unknown', exact: false, missing: ['Recognized canonical SPDX license text'] };
}

function walkFiles(dir, root, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      walkFiles(join(dir, entry.name), root, out);
    } else if (entry.isFile()) {
      const full = join(dir, entry.name);
      const rel = relative(root, full).replaceAll('\\', '/');
      out.push({ full, rel, name: entry.name });
    }
  }
  return out;
}

export function auditRepo(spec, rules = {}) {
  const policy = resolvePolicy(rules);
  const repoDir = resolve(spec.repoDir);
  const stage = spec.stage === 'public' ? 'public' : 'private';
  const errors = [];
  const warnings = [];
  const allowPatterns = Array.isArray(spec.allowPatterns) ? spec.allowPatterns : [];

  if (!existsSync(repoDir) || !statSync(repoDir).isDirectory()) {
    return { ok: false, repoDir, stage, policy, errors: [`Repository directory not found: ${repoDir}`], warnings };
  }

  // Gate 5: Two-stage private review gate before public launch
  if (stage === 'public' && policy.requirePrivateReviewGate && !spec.privateStagingApproved && !spec.allowDirectPublic) {
    errors.push('Two-stage safety gate: public release requires privateStagingApproved=true after private repo review (or explicit allowDirectPublic=true)');
  }

  const files = walkFiles(repoDir, repoDir);
  const relSet = new Set(files.map(f => f.rel));

  // Gate 2: Official License Exactness Gate
  const licensePath = join(repoDir, 'LICENSE');
  let license = { spdx: 'missing', exact: false, missing: ['LICENSE file'] };
  if (!existsSync(licensePath)) {
    errors.push('Missing root LICENSE file');
  } else {
    license = detectLicense(readFileSync(licensePath, 'utf8'));
    if (!license.exact) {
      errors.push(`LICENSE failed canonical SPDX check (${license.spdx}); missing canonical clauses: ${license.missing.join(', ')}. Fetch verbatim via "gh api licenses/<spdx> --jq .body".`);
    }
  }

  // Gate 1: Privacy, Secret & Staging-URL Leak Scanner
  const privateHits = [];
  const stagingHits = [];
  const brokenLinks = [];
  const oversized = [];

  for (const file of files) {
    const size = statSync(file.full).size;
    if (size > policy.maxTrackedFileBytes) {
      oversized.push(`${file.rel} (${size} bytes)`);
    }
    if (/^(?:\.env(?:\..+)?|.*\.pem|.*\.key|id_rsa)$/i.test(file.name)) {
      errors.push(`Sensitive secret file detected in release tree: ${file.rel}`);
      continue;
    }
    if (!TEXT_EXTS.has(extname(file.name).toLowerCase()) && file.name !== 'LICENSE') continue;

    const text = readFileSync(file.full, 'utf8');
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (allowPatterns.some(p => line.includes(p))) continue;
      if (/(?:[A-Z]:[/\\]Users[/\\][^/\\\s"']+|[A-Z]:[/\\]SkillWorkspaces|\/Users\/[^/\s"']+\/Documents\/Codex)/i.test(line)) {
        privateHits.push(`${file.rel}:${i + 1}`);
      }
      if (stage === 'public' && /https?:\/\/github\.com\/[^/\s]+\/[^/\s]+-private(?:\b|\/|\.git)/i.test(line)) {
        stagingHits.push(`${file.rel}:${i + 1}`);
      }
    }

    // Gate 3: Relative Markdown Link Check
    if (extname(file.name).toLowerCase() === '.md') {
      const base = dirname(file.full);
      const ignoreLinks = Array.isArray(spec.ignoreLinkPatterns) ? spec.ignoreLinkPatterns : [];
      for (const m of text.matchAll(/\[[^\]]+\]\(([^)#\s]+)(?:#[^)]+)?\)/g)) {
        const ref = m[1];
        if (/^(?:https?:|mailto:|#)/i.test(ref)) continue;
        if (file.rel === 'cell/GUIDE.md' && ref.startsWith('domain/')) continue;
        if (ignoreLinks.some(p => ref.includes(p) || file.rel.includes(p))) continue;
        const target = resolve(base, ref);
        const targetRel = relative(repoDir, target).replaceAll('\\', '/');
        if (targetRel.startsWith('..') || !existsSync(target)) {
          brokenLinks.push(`${file.rel} -> ${ref}`);
        }
      }
    }
  }

  if (privateHits.length) {
    errors.push(`Local path or private host leak detected (${privateHits.slice(0, 5).join(', ')})`);
  }
  if (stagingHits.length) {
    errors.push(`Private staging repository URL still referenced in public release (${stagingHits.slice(0, 5).join(', ')})`);
  }
  if (brokenLinks.length) {
    errors.push(`Broken relative Markdown links (${brokenLinks.slice(0, 5).join(', ')})`);
  }
  if (oversized.length) {
    errors.push(`Oversized files exceed maxTrackedFileBytes (${oversized.slice(0, 3).join(', ')})`);
  }

  // Gate 3B: Bilingual Entry Parity & Gate 4: Prompt & Vanity Checks
  const hasReadme = relSet.has('README.md');
  const hasReadmeEn = relSet.has('README.en.md');
  if (!hasReadme) errors.push('Missing root README.md');

  const readmeText = hasReadme ? readFileSync(join(repoDir, 'README.md'), 'utf8') : '';
  const readmeEnText = hasReadmeEn ? readFileSync(join(repoDir, 'README.en.md'), 'utf8') : '';
  const bilingualLinked = hasReadme && hasReadmeEn && readmeText.includes('README.en.md') && readmeEnText.includes('README.md');

  if (policy.requireBilingual && !bilingualLinked) {
    errors.push('Active rule requireBilingual: both README.md and README.en.md must exist and cross-link each other');
  }

  const combinedReadme = readmeText + '\n' + readmeEnText;
  if (policy.forbidVanityMetrics) {
    const heroSlice = readmeText.slice(0, 2200) + '\n' + readmeEnText.slice(0, 2200);
    if (/LIVE TELEMETRY|\b11\/11\b|\b33\s*\+\s*1\b|tests passed/i.test(heroSlice)) {
      errors.push('Active rule forbidVanityMetrics: lead README with user value rather than internal test counters');
    }
  }

  if (policy.enforcePermanentRootGuidance) {
    const hasRelativeClone = /git clone\s+[^\n]*https?:\/\/github\.com\/\S+\s+(?!~\/|[A-Z]:[/\\]|<)[a-z0-9._-]+\s*$/im.test(combinedReadme);
    if (hasRelativeClone && !/(?:permanent|固定永久|~\/ASC|D:\\ASC)/i.test(combinedReadme)) {
      errors.push('Active rule enforcePermanentRootGuidance: onboarding prompts must guide users to a fixed permanent root rather than relative session folders');
    }
  }

  // Narrow-screen Markdown table & Mermaid diagram gates on root READMEs
  for (const [label, content] of [['README.md', readmeText], ['README.en.md', readmeEnText]]) {
    if (!content) continue;
    for (const tbl of detectWideMarkdownTables(content)) {
      const msg = `${label}:${tbl.line} contains a narrow-screen-breaking Markdown table (${tbl.cols} cols, max cell ~${tbl.maxUnits}u, row sum ~${tbl.maxRowSum}u, ${tbl.maxLinks} links/row, max code ${tbl.maxCodeToken}c); convert to a structured two-line list (see okf/readme-markdown-tables.md).`;
      if (policy.forbidWideMarkdownTables) errors.push(`Active rule forbidWideMarkdownTables: ${msg}`);
      else warnings.push(msg);
    }
    for (const mm of detectMermaidBlocks(content)) {
      const msg = `${label}:${mm.line} embeds a raw Mermaid diagram block; prefer uploaded pure-vector light/dark SVG or raster architecture diagrams for consistent cross-device rendering.`;
      if (policy.forbidMermaidDiagrams) errors.push(`Active rule forbidMermaidDiagrams: ${msg}`);
      else warnings.push(msg);
    }
  }

  return {
    ok: errors.length === 0,
    repoDir,
    stage,
    fileCount: files.length,
    license,
    bilingualLinked,
    policy,
    errors,
    warnings
  };
}

export function validateSocialCopy(text, { mode = 'x', minCjk = 350, maxCjk = 500 } = {}) {
  const clean = String(text || '').trim();
  const errors = [];
  if (!clean) {
    return { ok: false, mode, errors: ['Social copy text is empty'] };
  }

  if (mode === 'x') {
    const weighted = clean.replace(/https?:\/\/\S+/g, 'x'.repeat(23)).length;
    if (weighted > 280) {
      errors.push(`X copy exceeds 280 weighted chars (${weighted}/280)`);
    }
    if (/\*\*[^*]+\*\*/.test(clean)) {
      errors.push('Raw Markdown bold (**) renders literally on X; use plain text');
    }
    return { ok: errors.length === 0, mode, rawChars: clean.length, weightedChars: weighted, errors };
  }

  // WeChat Moments / Xiaohongshu / Jike mode
  const cjk = (clean.match(/[\u4e00-\u9fff]/g) || []).length;
  const hasBackticks = clean.includes('`');
  if (hasBackticks) {
    errors.push('Raw Markdown backticks (`) render literally in WeChat Moments / Xiaohongshu; remove them');
  }
  if (cjk < minCjk) {
    errors.push(`CJK character count ${cjk} is below target minimum ${minCjk}`);
  }
  if (cjk > maxCjk) {
    errors.push(`CJK character count ${cjk} exceeds target maximum ${maxCjk}`);
  }
  return { ok: errors.length === 0, mode, cjkChars: cjk, totalChars: clean.length, hasBackticks, errors };
}

export function buildLaunchManifest(spec, audit) {
  const modules = Array.isArray(spec.modules) && spec.modules.length
    ? spec.modules
    : ['core', 'bilingual', 'pages', 'private-staging'];
  const payload = {
    ok: true,
    project: spec.project || 'open-source-project',
    repo: spec.repo || '',
    stage: audit.stage,
    modules,
    license: audit.license.spdx,
    bilingualLinked: audit.bilingualLinked,
    fileCount: audit.fileCount,
    contractStages: [
      'asc.align.decision-brief@1',
      'asc.svg.blueprint-a2@1',
      'asc.web.blueprint-pages@1'
    ],
    checklist: [
      'Stage 1: Design alignment brief locked',
      'Stage 2: Privacy, official SPDX license, links & bilingual docs verified',
      'Stage 3: Pure-vector blueprints & zero-CDN Pages audited (optional)',
      'Stage 4: Private staging review approved before public push',
      'Stage 5: Single-commit branches pushed, Pages HTTPS + Release live-verified',
      'Stage 6: Social visuals & copy limits verified (optional)'
    ]
  };
  const body = JSON.stringify(payload, null, 2) + '\n';
  return { ...payload, manifestSha256: sha256(Buffer.from(body, 'utf8')) };
}
