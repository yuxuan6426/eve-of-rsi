#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { calibrateProvider } from './lib/calibrate.mjs';
import { readJsonl, runFleetBatch } from './lib/engine.mjs';
import { probeFleet } from './lib/probe.mjs';
import { listProviders, onboardProvider } from './lib/providers.mjs';
import { listRecipes, loadRecipe, scaffoldProjectTask } from './lib/recipes.mjs';

function parseCli(argv) {
  const [cmd, ...rest] = argv;
  const opts = {};
  const positionals = [];
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = rest[i + 1];
      if (!next || next.startsWith('--')) {
        opts[key] = true;
      } else {
        opts[key] = next;
        i += 1;
      }
    } else {
      positionals.push(token);
    }
  }
  return { cmd, opts, positionals };
}

function loadActiveRules() {
  const suiteRoot = resolve(import.meta.dirname, '..');
  const rulesPath = join(suiteRoot, 'rules.json');
  if (!existsSync(rulesPath)) return {};
  try {
    const data = JSON.parse(readFileSync(rulesPath, 'utf8'));
    if (data && typeof data.active === 'object' && data.active) return data.active;
    if (data && typeof data === 'object' && !Array.isArray(data) && !('events' in data)) return data;
  } catch {
    return {};
  }
  return {};
}

function splitCsv(val) {
  if (!val || typeof val !== 'string') return undefined;
  return val.split(',').map(s => s.trim()).filter(Boolean);
}

function printHelp() {
  console.log([
    'compute-fleet v1.0 — Multi-provider, multi-key gentle-concurrency batch CLI',
    '',
    'Commands:',
    '  providers [--data-dir <dir>]',
    '  onboard   --provider <id> --doc-url <url> [--base-url <url>] [--env-var <VAR>] [--env-file <path>]',
    '            [--balance-path <path>] [--currency <CNY|USD>] [--name <label>] [--fetch-doc] [--verify] [--mode <gentle|stress>] [--data-dir <dir>]',
    '  calibrate --provider <id> [--mode <gentle|stress>] [--model <id>] [--max-stress-concurrency <n>]',
    '            [--doc-timeout-ms <ms>] [--doc-max-concurrency <n>] [--doc-max-output-tokens <n>] [--no-write-back] [--env-file <path>] [--data-dir <dir>]',
    '  probe     [--provider <id> | --fleet <fleet.json>] [--models] [--filter <regex>]',
    '            [--env-file <path>] [--env-vars <K1,K2>] [--proxies <P1,P2>] [--isolation-mode <auto|strict-proxy|soft>]',
    '  recipes',
    '  init-task --recipe <id> --dir <target-dir> [--name <job>] [--provider <id>] [--models <m1,m2>]',
    '  run       (--manifest <task.json> | --recipe <id> --input-dir <dir>) --out <run-dir>',
    '            [--provider <id>] [--models <m1,m2>] [--env-file <path>] [--env-vars <K1,K2>] [--proxies <P1,P2>]',
    '            [--isolation-mode <auto|strict-proxy|soft>] [--per-key-concurrency <n>] [--max-total-concurrency <n>]',
    '            [--limit <n>] [--max-tokens <n>] [--track-balance] [--dry-run] [--data-dir <dir>]',
    '  resume    --run <run-dir> [--limit <n>] [--track-balance] [--isolation-mode <mode>] [--env-file <path>]',
    '  status    --run <run-dir>'
  ].join('\n'));
}

async function main() {
  const { cmd, opts } = parseCli(process.argv.slice(2));
  if (!cmd || cmd === 'help' || opts.help) {
    printHelp();
    return;
  }

  const rules = loadActiveRules();
  const dataDir = opts['data-dir'] ? resolve(opts['data-dir']) : undefined;

  if (cmd === 'providers') {
    console.log(JSON.stringify({ providers: listProviders({ dataDir }) }, null, 2));
    return;
  }

  if (cmd === 'recipes') {
    console.log(JSON.stringify({ recipes: listRecipes() }, null, 2));
    return;
  }

  if (cmd === 'onboard') {
    if (!opts.provider || !opts['doc-url']) {
      throw new Error('onboard requires --provider <id> and --doc-url <url>');
    }
    const result = await onboardProvider({
      id: opts.provider,
      name: opts.name,
      docUrl: opts['doc-url'],
      baseUrl: opts['base-url'],
      envVar: opts['env-var'],
      envFile: opts['env-file'],
      currency: opts.currency || 'USD',
      balancePath: opts['balance-path'] || null,
      modelsPath: opts['models-path'] || '/models',
      chatPath: opts['chat-path'] || '/chat/completions',
      notes: opts.notes || '',
      dataDir,
      fetchDoc: Boolean(opts['fetch-doc'])
    });
    if (opts.verify) {
      const calibration = await calibrateProvider({
        providerId: result.providerId,
        mode: opts.mode === 'stress' ? 'stress' : 'gentle',
        model: opts.model || null,
        maxStressConcurrency: opts['max-stress-concurrency'] ? Number(opts['max-stress-concurrency']) : 8,
        docTimeoutMs: opts['doc-timeout-ms'] ? Number(opts['doc-timeout-ms']) : null,
        docMaxConcurrency: opts['doc-max-concurrency'] ? Number(opts['doc-max-concurrency']) : null,
        docMaxOutputTokens: opts['doc-max-output-tokens'] ? Number(opts['doc-max-output-tokens']) : null,
        dataDir,
        envFile: opts['env-file'],
        rules
      });
      console.log(JSON.stringify({ ...result, calibration }, null, 2));
      if (!calibration.ok) process.exitCode = 1;
      return;
    }
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (cmd === 'calibrate') {
    if (!opts.provider) throw new Error('calibrate requires --provider <id>');
    const report = await calibrateProvider({
      providerId: opts.provider,
      mode: opts.mode === 'stress' ? 'stress' : 'gentle',
      model: opts.model || null,
      maxStressConcurrency: opts['max-stress-concurrency'] ? Number(opts['max-stress-concurrency']) : 8,
      docTimeoutMs: opts['doc-timeout-ms'] ? Number(opts['doc-timeout-ms']) : null,
      docMaxConcurrency: opts['doc-max-concurrency'] ? Number(opts['doc-max-concurrency']) : null,
      docMaxOutputTokens: opts['doc-max-output-tokens'] ? Number(opts['doc-max-output-tokens']) : null,
      writeBack: !opts['no-write-back'],
      dataDir,
      envFile: opts['env-file'],
      envVars: splitCsv(opts['env-vars']),
      proxyUrls: splitCsv(opts.proxies),
      rules
    });
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
    return;
  }

  if (cmd === 'probe') {
    let fleetProviders;
    if (opts.fleet) {
      const fleetFile = JSON.parse(readFileSync(resolve(opts.fleet), 'utf8'));
      fleetProviders = Array.isArray(fleetFile.fleet) ? fleetFile.fleet : fleetFile;
    }
    const report = await probeFleet({
      providerId: opts.provider || 'aiping',
      fleetProviders,
      envFile: opts['env-file'],
      envVars: splitCsv(opts['env-vars']),
      proxyUrls: splitCsv(opts.proxies),
      dataDir,
      rules,
      isolationMode: opts['isolation-mode'],
      includeModels: Boolean(opts.models),
      modelFilter: opts.filter || null
    });
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
    return;
  }

  if (cmd === 'init-task') {
    if (!opts.dir) throw new Error('init-task requires --dir <target-dir>');
    const res = scaffoldProjectTask({
      recipeId: opts.recipe || 'text-batch',
      targetDir: opts.dir,
      jobName: opts.name,
      providerId: opts.provider || 'aiping',
      models: splitCsv(opts.models) || []
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (cmd === 'run') {
    if (!opts.out) throw new Error('run requires --out <run-dir>');
    let manifest;
    let baseDir = process.cwd();
    if (opts.manifest) {
      const manifestPath = resolve(opts.manifest);
      manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
      baseDir = dirname(manifestPath);
    } else if (opts.recipe && opts['input-dir']) {
      const recipe = loadRecipe(opts.recipe);
      manifest = {
        jobName: opts.name || `${recipe.id}-${Date.now()}`,
        recipe: recipe.id,
        taskType: recipe.taskType || 'text',
        providerId: opts.provider || 'aiping',
        systemPrompt: recipe.systemPrompt,
        promptTemplate: recipe.promptTemplate,
        responseFormat: recipe.responseFormat,
        maxTokens: recipe.maxTokens ?? 'auto',
        temperature: recipe.temperature ?? 0.3,
        inputDir: resolve(opts['input-dir'])
      };
    } else {
      throw new Error('run requires either --manifest <task.json> or --recipe <id> --input-dir <dir>');
    }

    if (opts.provider && !manifest.fleet) manifest.providerId = opts.provider;
    if (opts.models) manifest.models = splitCsv(opts.models);
    if (opts.model) manifest.model = opts.model;

    const summary = await runFleetBatch({
      manifest,
      baseDir,
      outDir: opts.out,
      dataDir,
      rules,
      dryRun: Boolean(opts['dry-run']),
      limit: opts.limit ? Number(opts.limit) : null,
      trackBalance: Boolean(opts['track-balance']),
      isolationMode: opts['isolation-mode'],
      perKeyConcurrency: opts['per-key-concurrency'] ? Number(opts['per-key-concurrency']) : undefined,
      maxTotalConcurrency: opts['max-total-concurrency'] ? Number(opts['max-total-concurrency']) : undefined,
      maxTokensBudget: opts['max-tokens'] ? Number(opts['max-tokens']) : null,
      timeoutMs: opts['timeout-ms'] ? Number(opts['timeout-ms']) : undefined,
      envFile: opts['env-file'],
      envVars: splitCsv(opts['env-vars']),
      proxyUrls: splitCsv(opts.proxies)
    });
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  if (cmd === 'resume') {
    if (!opts.run) throw new Error('resume requires --run <run-dir>');
    const runDir = resolve(opts.run);
    const cfgPath = join(runDir, 'run-config.json');
    if (!existsSync(cfgPath)) throw new Error(`Missing run-config.json in ${runDir}`);
    const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
    const summary = await runFleetBatch({
      manifest: cfg.manifest,
      baseDir: cfg.baseDir || runDir,
      outDir: runDir,
      dataDir: dataDir || cfg.dataDir || undefined,
      rules,
      limit: opts.limit ? Number(opts.limit) : null,
      trackBalance: opts['track-balance'] ? true : Boolean(cfg.trackBalance),
      isolationMode: opts['isolation-mode'] || cfg.isolationMode,
      perKeyConcurrency: opts['per-key-concurrency'] ? Number(opts['per-key-concurrency']) : cfg.perKeyConcurrency,
      maxTotalConcurrency: opts['max-total-concurrency'] ? Number(opts['max-total-concurrency']) : cfg.maxTotalConcurrency,
      maxTokensBudget: opts['max-tokens'] ? Number(opts['max-tokens']) : cfg.maxTokensBudget,
      timeoutMs: opts['timeout-ms'] ? Number(opts['timeout-ms']) : cfg.timeoutMs,
      maxRetries: cfg.maxRetries,
      envFile: opts['env-file']
    });
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  if (cmd === 'status') {
    if (!opts.run) throw new Error('status requires --run <run-dir>');
    const runDir = resolve(opts.run);
    const summaryPath = join(runDir, 'summary.json');
    const summary = existsSync(summaryPath) ? JSON.parse(readFileSync(summaryPath, 'utf8')) : null;
    const results = readJsonl(join(runDir, 'results.jsonl'));
    const errors = readJsonl(join(runDir, 'errors.jsonl'));
    console.log(JSON.stringify({
      runDir,
      summary,
      resultsCount: results.length,
      errorsCount: errors.length,
      recentErrors: errors.slice(-5)
    }, null, 2));
    return;
  }

  throw new Error(`Unknown command "${cmd}". Run with --help to inspect usage.`);
}

main().catch(err => {
  console.error(JSON.stringify({
    ok: false,
    code: err.code || 'CLI_ERROR',
    error: err.message
  }, null, 2));
  process.exitCode = 1;
});
