import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { redactSecrets, resolveOpenCodeBinary } from './discovery.mjs';
import { formatSessionTitle } from './policy.mjs';

export function sha256(bufOrStr) {
  const buf = Buffer.isBuffer(bufOrStr) ? bufOrStr : Buffer.from(String(bufOrStr), 'utf8');
  return createHash('sha256').update(buf).digest('hex');
}

export function readJsonl(filePath) {
  if (!existsSync(filePath)) return [];
  return readFileSync(filePath, 'utf8')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)
    .map(l => JSON.parse(l));
}

export function parseOpenCodeJsonStream(stdoutText) {
  const lines = String(stdoutText || '').split(/\r?\n/);
  const events = [];
  const textChunks = [];
  const errors = [];
  let sessionId = null;
  let tokens = { input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0 };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || !line.startsWith('{')) continue;
    let ev;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }
    events.push(ev);

    const sid = ev.sessionID || ev.sessionId || ev.session_id || ev.part?.sessionID || ev.properties?.sessionID;
    if (!sessionId && typeof sid === 'string' && sid.trim()) sessionId = sid.trim();

    if (ev.type === 'error' || ev.error) {
      const msg = typeof ev.error === 'string'
        ? ev.error
        : ev.error?.message || ev.message || ev.properties?.error?.message || JSON.stringify(ev.error || ev);
      errors.push(redactSecrets(String(msg)));
    }

    if (ev.type === 'text' && typeof ev.part?.text === 'string') {
      textChunks.push(ev.part.text);
    } else if (ev.type === 'text' && typeof ev.text === 'string') {
      textChunks.push(ev.text);
    } else if (typeof ev.content === 'string' && ev.role === 'assistant') {
      textChunks.push(ev.content);
    }

    const tok = ev.part?.tokens || ev.tokens || ev.usage;
    if (tok && typeof tok === 'object') {
      tokens = {
        input: Math.max(tokens.input, Number(tok.input ?? tok.prompt_tokens ?? 0) || 0),
        output: Math.max(tokens.output, Number(tok.output ?? tok.completion_tokens ?? 0) || 0),
        reasoning: Math.max(tokens.reasoning, Number(tok.reasoning ?? 0) || 0),
        cacheRead: Math.max(tokens.cacheRead, Number(tok.cache?.read ?? tok.cache_read ?? 0) || 0),
        cacheWrite: Math.max(tokens.cacheWrite, Number(tok.cache?.write ?? tok.cache_write ?? 0) || 0)
      };
    }
  }

  return {
    sessionId,
    text: textChunks.join('').trim(),
    errors,
    tokens,
    eventCount: events.length
  };
}

export function buildOpenCodeRunArgs({
  model,
  title,
  prompt,
  files = [],
  autoApprove = true,
  worktree = false,
  agent = null,
  sessionId = null
}) {
  const args = ['run', '--model', model, '--format', 'json'];
  if (title) args.push('--title', title);
  if (autoApprove) args.push('--auto');
  if (worktree) {
    if (typeof worktree === 'string' && worktree.trim()) args.push('--worktree', worktree.trim());
    else args.push('--worktree');
  }
  if (agent) args.push('--agent', agent);
  if (sessionId) args.push('--session', sessionId);
  for (const f of files || []) {
    if (f) args.push('--file', String(f));
  }
  if (prompt) args.push(prompt);
  return args;
}

export function spawnOpenCodeRun({
  args,
  cwd = process.cwd(),
  bin,
  timeoutSec = 300
}) {
  return new Promise((resolvePromise) => {
    const command = resolveOpenCodeBinary(bin);
    const needsShell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(command);
    const startedAt = Date.now();
    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const child = spawn(command, args, {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      shell: needsShell
    });

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGTERM');
      } catch {}
    }, Math.max(5, timeoutSec) * 1000);

    child.stdout.on('data', chunk => { stdout += chunk.toString('utf8'); });
    child.stderr.on('data', chunk => { stderr += chunk.toString('utf8'); });

    child.on('error', err => {
      clearTimeout(timer);
      resolvePromise({
        exitCode: 1,
        timedOut,
        durationMs: Date.now() - startedAt,
        stdout,
        stderr: `${stderr}\n${err.message}`.trim()
      });
    });

    child.on('close', code => {
      clearTimeout(timer);
      resolvePromise({
        exitCode: timedOut ? 124 : (code ?? 1),
        timedOut,
        durationMs: Date.now() - startedAt,
        stdout,
        stderr
      });
    });
  });
}

export async function runSingleOutsourceTask({
  model,
  taskName = 'single',
  itemId = 'run-01',
  prompt,
  files = [],
  cwd = process.cwd(),
  autoApprove = true,
  worktree = false,
  agent = null,
  sessionId = null,
  titlePrefix = '[outsource]',
  timeoutSec = 300,
  bin,
  execRunFn = spawnOpenCodeRun
}) {
  const title = formatSessionTitle({ titlePrefix, taskName, itemId });
  const args = buildOpenCodeRunArgs({
    model,
    title,
    prompt,
    files,
    autoApprove,
    worktree,
    agent,
    sessionId
  });

  const proc = await execRunFn({ args, cwd, bin, timeoutSec });
  const parsed = parseOpenCodeJsonStream(proc.stdout);
  const anomalies = [];
  if (proc.timedOut) anomalies.push(`TIMEOUT_${timeoutSec}S`);
  if (proc.exitCode !== 0) anomalies.push(`EXIT_CODE_${proc.exitCode}`);
  if (parsed.errors.length > 0) anomalies.push('JSON_ERROR_EVENT');
  if (!parsed.text && parsed.eventCount === 0 && proc.exitCode === 0 && !proc.stdout.trim()) {
    anomalies.push('EMPTY_OUTPUT');
  }

  const outputText = parsed.text || (parsed.eventCount === 0 ? proc.stdout.trim() : '');
  const ok = proc.exitCode === 0 && !proc.timedOut && parsed.errors.length === 0 && outputText.length > 0;

  return {
    ok,
    status: ok ? 'succeeded' : 'failed',
    executionChannel: 'opencode-cli',
    taskName,
    itemId,
    title,
    model,
    sessionId: parsed.sessionId,
    exitCode: proc.exitCode,
    timedOut: proc.timedOut,
    durationMs: proc.durationMs,
    tokens: parsed.tokens,
    anomalies,
    errors: parsed.errors,
    stderr: redactSecrets(proc.stderr || '').slice(0, 2000),
    outputText: redactSecrets(outputText),
    outputSha256: outputText ? sha256(outputText) : null,
    finishedAt: new Date().toISOString()
  };
}

export function expandBatchManifest(manifest, baseDir = process.cwd()) {
  if (Array.isArray(manifest.items) && manifest.items.length > 0) {
    return manifest.items.map((item, idx) => ({
      id: String(item.id || `item-${String(idx + 1).padStart(3, '0')}`),
      prompt: String(item.prompt || '').trim(),
      files: Array.isArray(item.files) ? item.files.map(f => resolve(baseDir, f)) : [],
      cwd: item.cwd ? resolve(baseDir, item.cwd) : (manifest.cwd ? resolve(baseDir, manifest.cwd) : baseDir),
      agent: item.agent || manifest.agent || null
    }));
  }

  if (manifest.inputDir) {
    const dirPath = resolve(baseDir, manifest.inputDir);
    if (!existsSync(dirPath)) {
      throw new Error(`Input directory not found: ${dirPath}`);
    }
    const entries = readdirSync(dirPath)
      .filter(name => {
        const full = join(dirPath, name);
        return statSync(full).isFile();
      })
      .sort();
    const tpl = manifest.promptTemplate || 'Process the attached file and return a structured result.';
    return entries.map((name, idx) => {
      const full = join(dirPath, name);
      return {
        id: `${String(idx + 1).padStart(3, '0')}-${basename(name)}`,
        prompt: tpl.replace(/\{\{file\}\}/g, name),
        files: [full],
        cwd: manifest.cwd ? resolve(baseDir, manifest.cwd) : baseDir,
        agent: manifest.agent || null
      };
    });
  }

  throw new Error('Manifest must provide either non-empty "items" array or "inputDir".');
}

export async function runResumableBatch({
  manifest,
  outDir,
  model,
  concurrency = 2,
  timeoutSec = 300,
  titlePrefix = '[outsource]',
  autoApprove = true,
  worktree = false,
  baseDir = process.cwd(),
  bin,
  execRunFn = spawnOpenCodeRun
}) {
  mkdirSync(outDir, { recursive: true });
  const itemsDir = join(outDir, 'items');
  mkdirSync(itemsDir, { recursive: true });

  const items = expandBatchManifest(manifest, baseDir);
  const resultsPath = join(outDir, 'results.jsonl');
  const statePath = join(outDir, 'state.json');
  const manifestSnapPath = join(outDir, 'manifest.snapshot.json');

  const priorRows = readJsonl(resultsPath);
  const completedIds = new Set(priorRows.filter(r => r.status === 'succeeded').map(r => r.itemId));
  const pending = items.filter(it => !completedIds.has(it.id));

  writeFileSync(manifestSnapPath, JSON.stringify({
    name: manifest.name || 'outsource-batch',
    model,
    concurrency,
    timeoutSec,
    titlePrefix,
    autoApprove,
    worktree,
    items
  }, null, 2) + '\n', 'utf8');

  const taskName = manifest.name || 'outsource-batch';
  let cursor = 0;
  let newlySucceeded = 0;
  let newlyFailed = 0;

  async function worker() {
    while (cursor < pending.length) {
      const idx = cursor++;
      const item = pending[idx];
      const res = await runSingleOutsourceTask({
        model,
        taskName,
        itemId: item.id,
        prompt: item.prompt,
        files: item.files,
        cwd: item.cwd,
        autoApprove: manifest.autoApprove ?? autoApprove,
        worktree: manifest.worktree ?? worktree,
        agent: item.agent,
        titlePrefix,
        timeoutSec: manifest.timeoutSec || timeoutSec,
        bin,
        execRunFn
      });

      const safeFileId = item.id.replace(/[^A-Za-z0-9._-]/g, '_');
      if (res.outputText) {
        writeFileSync(join(itemsDir, `${safeFileId}.txt`), res.outputText + '\n', 'utf8');
      }
      writeFileSync(join(itemsDir, `${safeFileId}.receipt.json`), JSON.stringify(res, null, 2) + '\n', 'utf8');
      appendFileSync(resultsPath, JSON.stringify({
        itemId: res.itemId,
        status: res.status,
        sessionId: res.sessionId,
        title: res.title,
        model: res.model,
        durationMs: res.durationMs,
        tokens: res.tokens,
        anomalies: res.anomalies,
        outputSha256: res.outputSha256,
        finishedAt: res.finishedAt
      }) + '\n', 'utf8');

      if (res.ok) newlySucceeded += 1;
      else newlyFailed += 1;
    }
  }

  const workerCount = Math.max(1, Math.min(8, Number(concurrency) || 2, Math.max(1, pending.length)));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const finalRows = readJsonl(resultsPath);
  const latestById = new Map();
  for (const row of finalRows) latestById.set(row.itemId, row);
  const succeededTotal = [...latestById.values()].filter(r => r.status === 'succeeded').length;
  const failedTotal = [...latestById.values()].filter(r => r.status !== 'succeeded').length;

  const summary = {
    ok: failedTotal === 0 && succeededTotal === items.length,
    executionChannel: 'opencode-cli',
    taskName,
    model,
    outDir,
    totalItems: items.length,
    skippedCompleted: completedIds.size,
    newlySucceeded,
    newlyFailed,
    succeededTotal,
    failedTotal,
    updatedAt: new Date().toISOString()
  };
  writeFileSync(statePath, JSON.stringify(summary, null, 2) + '\n', 'utf8');
  return summary;
}
