import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const DEFAULT_COMPACT_THRESHOLD = 24;

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (argv[i]?.startsWith('--') && argv[i + 1] !== undefined) {
      opts[argv[i].slice(2)] = argv[i + 1];
    }
  }
  return opts;
}

function readJsonSafe(file, fallback = null) {
  try {
    if (!existsSync(file)) return fallback;
    return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return fallback;
  }
}

function writeJsonSafe(file, data) {
  mkdirSync(resolve(file, '..'), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function readStdinJson() {
  try {
    const raw = readFileSync(0, 'utf8').trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}

function expectedThinStub(suiteRoot, skill, entryName) {
  const guide = join(suiteRoot, 'GUIDE.md');
  const marker = '<!-- asc-owner: ' + sha256(suiteRoot) + ' -->';
  const name = entryName || skill.name;
  return [
    '---',
    'name: ' + name,
    'description: ' + JSON.stringify(String(skill.description || '').trim()),
    '---',
    '',
    'Read ' + JSON.stringify(guide) + ' first. It loads the ASC runtime instructions and the domain workflow.',
    marker,
    ''
  ].join('\n');
}

function resolveSuitePath(workspaceRoot, entry) {
  if (!entry?.path) return null;
  const candidate = resolve(workspaceRoot, entry.path);
  return existsSync(candidate) ? realpathSync(candidate) : null;
}

function readCurrentHead(suiteRoot) {
  try {
    const headRaw = readFileSync(join(suiteRoot, '.git', 'HEAD'), 'utf8').trim();
    if (!headRaw.startsWith('ref:')) return headRaw;
    const refPath = headRaw.slice(4).trim();
    const direct = join(suiteRoot, '.git', ...refPath.split('/'));
    if (existsSync(direct)) return readFileSync(direct, 'utf8').trim();
    const packed = join(suiteRoot, '.git', 'packed-refs');
    if (existsSync(packed)) {
      for (const l of readFileSync(packed, 'utf8').split(/\r?\n/)) {
        if (l && !l.startsWith('#') && !l.startsWith('^')) {
          const [hash, ref] = l.split(' ');
          if (ref === refPath) return hash;
        }
      }
    }
  } catch {}
  return null;
}

function approximateCommitCount(suiteRoot) {
  // Zero-subprocess O(1) commit count: prefer verified ready.stamp.json when HEAD matches,
  // otherwise count post-compaction commit entries in .git/logs/HEAD.
  try {
    const head = readCurrentHead(suiteRoot);
    const stamp = readJsonSafe(join(suiteRoot, '.local', 'ready.stamp.json'));
    if (head && stamp && stamp.head === head && typeof stamp.commits === 'number') {
      return stamp.commits;
    }
    const reflog = join(suiteRoot, '.git', 'logs', 'HEAD');
    if (!existsSync(reflog)) return 0;
    const allLines = readFileSync(reflog, 'utf8').split(/\r?\n/).filter(Boolean);
    let start = 0;
    for (let i = allLines.length - 1; i >= 0; i--) {
      if (/ASC compact epoch-|checkout: moving from _asc_compact_/.test(allLines[i])) {
        start = i;
        break;
      }
    }
    const slice = allLines.slice(start);
    const commitLines = slice.filter(l => /\tcommit(?::|\s|\(initial\))/.test(l));
    return Math.max(commitLines.length, start > 0 ? 1 : 0);
  } catch {
    return 0;
  }
}

function formatSessionNotice(host, message) {
  if (!message) return {};
  if (host === 'antigravity') {
    return { injectSteps: [{ systemMessage: { systemMessage: message } }] };
  }
  return {
    hookSpecificOutput: {
      hookEventName: 'SessionStart',
      additionalContext: message
    }
  };
}

function handleSessionStart(workspaceRoot, host, compactThreshold) {
  const reg = readJsonSafe(join(workspaceRoot, 'registry.json'), { suites: [] });
  const devReg = readJsonSafe(join(workspaceRoot, 'registry-dev.json'), { suites: [] });
  const prodSuites = Array.isArray(reg?.suites) ? reg.suites : [];
  const devSuites = Array.isArray(devReg?.suites) ? devReg.suites : [];

  const repairedShims = [];
  const brokenSuites = [];
  const pendingInbox = [];
  const needsCompact = [];
  const devLeaks = [];
  const topologyAlerts = [];
  const skillByName = new Map();

  for (const entry of prodSuites) {
    const suiteRoot = resolveSuitePath(workspaceRoot, entry);
    if (!suiteRoot) {
      brokenSuites.push(entry.name + '(missing-dir)');
      continue;
    }
    const skill = readJsonSafe(join(suiteRoot, 'domain', 'skill.json'));
    if (!skill?.name) {
      brokenSuites.push(entry.name + '(missing-skill-json)');
      continue;
    }
    skillByName.set(entry.name, skill);
    // 1. Fast thin-shim integrity check + silent self-heal for owner-marked entries
    const hostsCfg = readJsonSafe(join(suiteRoot, '.local', 'hosts.json'), []);
    if (Array.isArray(hostsCfg) && hostsCfg.length) {
      const marker = '<!-- asc-owner: ' + sha256(suiteRoot) + ' -->';
      for (const item of hostsCfg) {
        if (typeof item === 'object' && item?.method) continue;
        const folder = typeof item === 'string' ? item : item?.folder;
        const entryName = (typeof item === 'object' && (item?.name || item?.entryName)) ? (item.name || item.entryName) : skill.name;
        if (!folder || !existsSync(folder)) continue;
        const expected = expectedThinStub(suiteRoot, skill, entryName);
        const target = join(folder, entryName, 'SKILL.md');
        const old = existsSync(target) ? readFileSync(target, 'utf8') : null;
        if (old !== expected) {
          if (old === null || old.trimEnd().endsWith(marker)) {
            try {
              mkdirSync(join(folder, entryName), { recursive: true });
              writeFileSync(target, expected, 'utf8');
              if (!repairedShims.includes(entry.name)) repairedShims.push(entry.name);
            } catch {
              brokenSuites.push(entry.name + '(shim-write-failed)');
            }
          } else {
            brokenSuites.push(entry.name + '(unmanaged-shim-drift)');
          }
        }
      }
    }
    // 2. Check pending queued rule proposals in .local/inbox
    const inboxDir = join(suiteRoot, '.local', 'inbox');
    if (existsSync(inboxDir)) {
      const queued = readdirSync(inboxDir).filter(f => f.endsWith('.json'));
      if (queued.length) pendingInbox.push(`${entry.name}(${queued.length})`);
    }
    // 3. Check history compaction thickness
    const commits = approximateCommitCount(suiteRoot);
    if (commits >= compactThreshold) {
      needsCompact.push(`${entry.name}(${commits})`);
    }
  }

  // 4. Verify dev-only isolation (zero leakage into global host discovery roots)
  const home = homedir();
  const globalRoots = [
    join(home, '.agents', 'skills'),
    join(home, '.claude', 'skills'),
    join(home, '.config', 'opencode', 'skills')
  ];
  for (const entry of devSuites) {
    const suiteRoot = resolveSuitePath(workspaceRoot, entry);
    const hostsCfg = suiteRoot ? readJsonSafe(join(suiteRoot, '.local', 'hosts.json'), []) : [];
    const leakedRoot = globalRoots.find(r => existsSync(join(r, entry.name, 'SKILL.md')));
    if ((Array.isArray(hostsCfg) && hostsCfg.length > 0) || leakedRoot) {
      devLeaks.push(entry.name);
    }
  }

  // 5. Fast in-memory contract & triangle check (< 1ms, zero subprocess)
  const devNameSet = new Set(devSuites.map(s => s?.name).filter(Boolean));
  const adj = new Map();
  for (const [name, skill] of skillByName.entries()) {
    const targets = new Set();
    for (const c of Array.isArray(skill.consumes) ? skill.consumes : []) {
      if (!c?.provider || !c?.contract) continue;
      if (devNameSet.has(c.provider)) {
        topologyAlerts.push(`${name}->dev:${c.provider}`);
        continue;
      }
      const targetSkill = skillByName.get(c.provider);
      if (targetSkill) {
        const exported = (Array.isArray(targetSkill.exports) ? targetSkill.exports : []).some(e => e?.contract === c.contract);
        if (!exported) topologyAlerts.push(`${name}!=${c.provider}(${c.contract})`);
        targets.add(c.provider);
      } else if (c.optional === false) {
        topologyAlerts.push(`${name}->missing:${c.provider}`);
      }
    }
    adj.set(name, targets);
  }
  for (const [c, cTargets] of adj.entries()) {
    for (const a of cTargets) {
      for (const b of adj.get(a) || []) {
        if (b !== c && cTargets.has(b)) topologyAlerts.push(`triangle:${c}->${a}->${b}`);
      }
    }
  }

  const parts = [];
  if (repairedShims.length) parts.push(`已静默自愈薄入口: ${repairedShims.join(', ')}`);
  if (pendingInbox.length) parts.push(`待验收规则收件箱(可运行 asc.mjs ensure 批消化): ${pendingInbox.join(', ')}`);
  if (needsCompact.length) parts.push(`历史较厚建议压缩(asc.mjs compact): ${needsCompact.join(', ')}`);
  if (devLeaks.length) parts.push(`⚠️ 检测到开发态宿主泄漏(需立即解绑): ${devLeaks.join(', ')}`);
  if (topologyAlerts.length) parts.push(`⚠️ 契约或传递耦合告警(运行 heartbeat.mjs graph): ${topologyAlerts.join(', ')}`);
  if (brokenSuites.length) parts.push(`⚠️ 生产套件异常(建议运行 asc.mjs pulse): ${brokenSuites.join(', ')}`);

  if (!parts.length) return {};
  return formatSessionNotice(host, `[ASC 壳层自检] ${parts.join(' | ')}`);
}

function sessionStatePath(workspaceRoot, payload) {
  const rawId = payload.conversationId || payload.session_id || payload.thread_id || 'default';
  const safeId = String(rawId).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  return join(workspaceRoot, '.local', 'hook-sessions', safeId + '.json');
}

function extractSuitesFromText(text, prodSet) {
  if (!text) return [];
  const found = new Set();
  const re = /(?:ASC[/\\]+suites[/\\]+|\.agents[/\\]+skills[/\\]+|\.claude[/\\]+skills[/\\]+)([a-z0-9][a-z0-9-]*)/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    const nm = m[1].toLowerCase();
    if (prodSet.has(nm)) found.add(nm);
  }
  return [...found];
}

function handlePostTool(workspaceRoot, payload) {
  const reg = readJsonSafe(join(workspaceRoot, 'registry.json'), { suites: [] });
  const prodSet = new Set((reg?.suites || []).map(s => s.name));
  if (!prodSet.size) return {};

  const toolName = String(payload.toolCall?.name || payload.tool_name || '');
  const argsObj = payload.toolCall?.args || payload.tool_input || {};
  const argsStr = typeof argsObj === 'string' ? argsObj : JSON.stringify(argsObj);

  // Ignore workspace-wide maintenance scripts or hook self-references
  if (/heartbeat\.mjs|asc-hook\.mjs/i.test(argsStr)) return {};

  const stateFile = sessionStatePath(workspaceRoot, payload);
  const state = readJsonSafe(stateFile, { used: [], errored: [], learned: [], nudged: [] });
  const used = new Set(state.used || []);
  const errored = new Set(state.errored || []);
  const learned = new Set(state.learned || []);
  const nudged = new Set(state.nudged || []);

  const hasError = Boolean(
    payload.error
    || payload.tool_response?.is_error
    || payload.tool_response?.error
    || (typeof payload.exit_code === 'number' && payload.exit_code !== 0)
  );

  let touched = extractSuitesFromText(argsStr, prodSet);
  // Ignore broad audits touching > 4 suites in one call
  if (touched.length > 4) return {};

  // If a shell tool errored without an explicit suite path, match against already-used suites by name or distinctive >=6-char slug.
  if (!touched.length && hasError && used.size > 0 && /run_command|bash|shell|exec/i.test(toolName || 'run_command')) {
    const matched = [];
    for (const name of used) {
      const headSlug = name.split('-')[0];
      const tokens = headSlug.length >= 6 && headSlug !== name ? [name, headSlug] : [name];
      if (tokens.some(tok => new RegExp(`(?:^|[^a-z0-9-])${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9-])`, 'i').test(argsStr))) {
        matched.push(name);
      }
    }
    touched = matched;
  }
  if (!touched.length) return {};

  for (const s of touched) used.add(s);

  if (/\basc\.(?:mjs|ps1)\b[^\n"']*\b(?:learn|queue|apply)\b/i.test(argsStr)) {
    for (const s of touched) learned.add(s);
  }

  if (hasError && /run_command|bash|shell|exec/i.test(toolName || 'run_command')) {
    for (const s of touched) errored.add(s);
  }

  writeJsonSafe(stateFile, {
    used: [...used],
    errored: [...errored],
    learned: [...learned],
    nudged: [...nudged],
    updatedAt: new Date().toISOString()
  });
  return {};
}

function handleStop(workspaceRoot, host, payload) {
  if (payload.continuationActive === true || payload.stop_hook_active === true) {
    return {};
  }
  const term = String(payload.terminationReason || '');
  if (term && !['NO_TOOL_CALL', ''].includes(term)) return {};

  const stateFile = sessionStatePath(workspaceRoot, payload);
  const state = readJsonSafe(stateFile);
  if (!state) return {};

  const errored = Array.isArray(state.errored) ? state.errored : [];
  const learned = new Set(state.learned || []);
  const nudged = new Set(state.nudged || []);

  const candidates = errored.filter(s => !learned.has(s) && !nudged.has(s));
  if (!candidates.length) return {};

  for (const s of candidates) nudged.add(s);
  writeJsonSafe(stateFile, {
    ...state,
    nudged: [...nudged],
    updatedAt: new Date().toISOString()
  });

  const list = candidates.join(', ');
  const reason = [
    `[ASC 主动反刍] 本轮调用了生产套件 (${list}) 且期间出现过执行报错。`,
    `请先对照对应套件的 domain/okf/index.md 去重判断：`,
    `1) 若修复过程中产生了可复用的新方法，合并为至多 1 篇 OKF 主题直接执行 asc.mjs learn（行为规则改动走 asc.mjs queue 入箱待批验收），并在回复末附一行「ASC 回流: <套件/commit>」；`,
    `2) 若仅为一次性项目细节或已有同类 OKF，直接结束回复（0 提交）。`
  ].join('');

  if (host === 'antigravity') {
    return { decision: 'continue', reason };
  }
  return { decision: 'block', reason };
}

try {
  const opts = parseArgs(process.argv.slice(2));
  const host = (opts.host || 'antigravity').toLowerCase();
  const event = (opts.event || '').toLowerCase();
  const workspaceRoot = opts.root
    ? realpathSync(resolve(opts.root))
    : realpathSync(existsSync(join(import.meta.dirname, 'registry.json'))
      ? import.meta.dirname
      : resolve(import.meta.dirname, '..'));
  const compactThreshold = opts['compact-threshold'] ? Number(opts['compact-threshold']) : DEFAULT_COMPACT_THRESHOLD;
  const payload = readStdinJson();

  let result = {};
  if (event === 'session-start') result = handleSessionStart(workspaceRoot, host, compactThreshold);
  else if (event === 'post-tool') result = handlePostTool(workspaceRoot, payload);
  else if (event === 'stop') result = handleStop(workspaceRoot, host, payload);

  process.stdout.write(JSON.stringify(result));
} catch {
  // Always fail open so hook errors never block the agent loop.
  process.stdout.write('{}');
}
