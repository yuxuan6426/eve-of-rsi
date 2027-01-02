#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { discoverOpenCodeEnvironment, redactSecrets } from './lib/discovery.mjs';
import { resolvePolicy, resolveTargetModel } from './lib/policy.mjs';
import { runResumableBatch, runSingleOutsourceTask } from './lib/runner.mjs';
import { inspectOpenCodeLogs } from './lib/logs.mjs';

function parseArgs(argv) {
  const args = { _: [], file: [] };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) {
      args._.push(token);
      continue;
    }
    const key = token.slice(2);
    const next = argv[i + 1];
    const isFlag = next === undefined || next.startsWith('--');
    if (key === 'file') {
      if (!isFlag) { args.file.push(next); i++; }
      continue;
    }
    if (isFlag) {
      args[key] = true;
    } else {
      args[key] = next;
      i++;
    }
  }
  return args;
}

function loadRulesJson(rulesPath) {
  if (!rulesPath || !existsSync(rulesPath)) return {};
  const raw = JSON.parse(readFileSync(rulesPath, 'utf8'));
  return raw.rules || raw || {};
}

function printJson(obj) {
  process.stdout.write(JSON.stringify(obj, null, 2) + '\n');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0] || 'help';
  const rules = loadRulesJson(args.rules);
  const policy = resolvePolicy(rules);

  if (cmd === 'discover') {
    const env = await discoverOpenCodeEnvironment({
      configPath: args.config,
      bin: args.bin,
      includeLiveModels: !args['no-live']
    });
    printJson(env);
    return;
  }

  if (cmd === 'run') {
    const prompt = args['prompt-file']
      ? readFileSync(resolve(args['prompt-file']), 'utf8')
      : String(args.prompt || '').trim();
    if (!prompt) throw new Error('Missing --prompt or --prompt-file');

    const discovery = await discoverOpenCodeEnvironment({
      configPath: args.config,
      bin: args.bin,
      includeLiveModels: !args['no-live']
    });
    const resolved = resolveTargetModel({
      requestedModel: args.model,
      discovery,
      policy,
      allowUnconfigured: Boolean(args['allow-unconfigured'])
    });

    const receipt = await runSingleOutsourceTask({
      model: resolved.model,
      taskName: args.task || 'single',
      itemId: args.id || 'item-01',
      prompt,
      files: args.file.map(f => resolve(f)),
      cwd: args.dir ? resolve(args.dir) : process.cwd(),
      autoApprove: args['no-auto'] ? false : true,
      worktree: args.worktree || false,
      agent: args.agent || null,
      sessionId: args.session || null,
      titlePrefix: policy.titlePrefix,
      timeoutSec: Number(args['timeout-sec']) || policy.defaultTimeoutSec,
      bin: args.bin
    });

    if (args.out) {
      const outPath = resolve(args.out);
      mkdirSync(dirname(outPath), { recursive: true });
      writeFileSync(outPath, JSON.stringify(receipt, null, 2) + '\n', 'utf8');
    }
    printJson(receipt);
    process.exitCode = receipt.ok ? 0 : 1;
    return;
  }

  if (cmd === 'batch') {
    let manifest;
    let baseDir = process.cwd();
    if (args.manifest) {
      const mPath = resolve(args.manifest);
      baseDir = dirname(mPath);
      manifest = JSON.parse(readFileSync(mPath, 'utf8').replace(/^\uFEFF/, ''));
    } else if (args['input-dir']) {
      manifest = {
        name: args.task || 'dir-batch',
        inputDir: resolve(args['input-dir']),
        promptTemplate: args['prompt-template'] || 'Process the attached file {{file}} and return a structured result.',
        model: args.model
      };
    } else {
      throw new Error('Provide --manifest <task.json> or --input-dir <dir>');
    }

    const outDir = resolve(args.out || join('.opencode-runs', manifest.name || 'batch'));
    const discovery = await discoverOpenCodeEnvironment({
      configPath: args.config,
      bin: args.bin,
      includeLiveModels: !args['no-live']
    });
    const resolved = resolveTargetModel({
      requestedModel: args.model || manifest.model,
      discovery,
      policy,
      allowUnconfigured: Boolean(args['allow-unconfigured'])
    });

    const summary = await runResumableBatch({
      manifest,
      outDir,
      model: resolved.model,
      concurrency: Number(args.concurrency || manifest.concurrency) || policy.defaultConcurrency,
      timeoutSec: Number(args['timeout-sec'] || manifest.timeoutSec) || policy.defaultTimeoutSec,
      titlePrefix: policy.titlePrefix,
      autoApprove: args['no-auto'] ? false : (manifest.autoApprove ?? true),
      worktree: args.worktree || manifest.worktree || false,
      baseDir,
      bin: args.bin
    });
    printJson(summary);
    process.exitCode = summary.ok ? 0 : 1;
    return;
  }

  if (cmd === 'resume') {
    const runDir = resolve(args.run || '');
    const snapPath = join(runDir, 'manifest.snapshot.json');
    if (!existsSync(snapPath)) throw new Error(`No manifest.snapshot.json found in ${runDir}`);
    const snap = JSON.parse(readFileSync(snapPath, 'utf8'));
    const discovery = await discoverOpenCodeEnvironment({
      configPath: args.config,
      bin: args.bin,
      includeLiveModels: !args['no-live']
    });
    const resolved = resolveTargetModel({
      requestedModel: args.model || snap.model,
      discovery,
      policy,
      allowUnconfigured: Boolean(args['allow-unconfigured'])
    });
    const summary = await runResumableBatch({
      manifest: snap,
      outDir: runDir,
      model: resolved.model,
      concurrency: Number(args.concurrency || snap.concurrency) || policy.defaultConcurrency,
      timeoutSec: Number(args['timeout-sec'] || snap.timeoutSec) || policy.defaultTimeoutSec,
      titlePrefix: snap.titlePrefix || policy.titlePrefix,
      autoApprove: snap.autoApprove ?? true,
      worktree: snap.worktree || false,
      baseDir: runDir,
      bin: args.bin
    });
    printJson(summary);
    process.exitCode = summary.ok ? 0 : 1;
    return;
  }

  if (cmd === 'status') {
    const runDir = resolve(args.run || '');
    const statePath = join(runDir, 'state.json');
    if (!existsSync(statePath)) throw new Error(`No state.json found in ${runDir}`);
    printJson(JSON.parse(readFileSync(statePath, 'utf8')));
    return;
  }

  if (cmd === 'logs') {
    const report = await inspectOpenCodeLogs({
      dbPath: args.db,
      prefix: args.all ? '' : (args.prefix ?? '[outsource'),
      limit: Number(args.limit) || 20,
      sinceHours: args['since-hours'] ? Number(args['since-hours']) : null
    });
    printJson(report);
    return;
  }

  process.stdout.write([
    'opencode-ccswitch-outsource CLI (OPENCODE_ONLY)',
    'Commands:',
    '  discover [--no-live]                     List CC Switch / OpenCode configured & available models',
    '  run --prompt "..." [--model p/m]         Execute one outsourced task via opencode run',
    '  batch --manifest task.json --out dir     Run resumable multi-item batch via opencode run',
    '  resume --run dir                         Resume failed/pending items without duplicate spend',
    '  status --run dir                         Inspect batch run state',
    '  logs [--prefix "[outsource"] [--all]     Read-only OpenCode session_v2 token & anomaly telemetry'
  ].join('\n') + '\n');
}

main().catch(err => {
  process.stderr.write(redactSecrets(err?.stack || err?.message || String(err)) + '\n');
  process.exit(1);
});
