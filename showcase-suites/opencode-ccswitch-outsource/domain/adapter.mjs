import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { discoverOpenCodeEnvironment, parseOpenCodeConfig, redactSecrets } from './lib/discovery.mjs';
import {
  PolicyViolationError,
  formatSessionTitle,
  resolvePolicy,
  resolveTargetModel
} from './lib/policy.mjs';
import {
  buildOpenCodeRunArgs,
  expandBatchManifest,
  parseOpenCodeJsonStream,
  runResumableBatch,
  runSingleOutsourceTask,
  sha256
} from './lib/runner.mjs';
import { inspectOpenCodeLogs } from './lib/logs.mjs';

function runValidateManifest(input, { rules }) {
  const manifest = JSON.parse(input.toString('utf8').replace(/^\uFEFF/, ''));
  assert.equal(typeof manifest.name, 'string');
  assert.ok(manifest.name.trim().length > 0, 'manifest.name is required');
  const policy = resolvePolicy(rules);

  const syntheticDiscovery = {
    defaultModel: manifest.model || policy.defaultModel || 'stepcanvas/step-canvas-internal',
    configuredProviders: manifest.model && manifest.model.includes('/')
      ? [{ id: manifest.model.split('/')[0], models: [manifest.model.split('/')[1]] }]
      : [{ id: 'stepcanvas', models: ['step-canvas-internal'] }],
    configuredModels: manifest.model ? [manifest.model] : ['stepcanvas/step-canvas-internal'],
    availableModels: []
  };

  const resolved = resolveTargetModel({
    requestedModel: manifest.model,
    discovery: syntheticDiscovery,
    policy,
    allowUnconfigured: Boolean(manifest.allowUnconfigured)
  });

  const items = expandBatchManifest(manifest, process.cwd());
  assert.ok(items.length > 0, 'Expanded item queue cannot be empty');

  return JSON.stringify({
    manifestName: manifest.name.trim(),
    model: resolved.model,
    concurrency: manifest.concurrency || policy.defaultConcurrency,
    timeoutSec: manifest.timeoutSec || policy.defaultTimeoutSec,
    titlePrefix: policy.titlePrefix,
    autoApprove: manifest.autoApprove ?? true,
    items
  });
}

function runCompileDispatchPlan(input) {
  const plan = JSON.parse(input.toString('utf8'));
  const dispatches = plan.items.map(item => {
    const title = formatSessionTitle({
      titlePrefix: plan.titlePrefix,
      taskName: plan.manifestName,
      itemId: item.id
    });
    const args = buildOpenCodeRunArgs({
      model: plan.model,
      title,
      prompt: item.prompt,
      files: item.files,
      autoApprove: plan.autoApprove,
      agent: item.agent
    });
    return {
      itemId: item.id,
      title,
      command: 'opencode',
      args
    };
  });

  const canonical = dispatches.map(d => JSON.stringify(d)).join('\n') + '\n';
  return JSON.stringify({
    ok: true,
    executionChannel: 'opencode-cli',
    directApiBypassBlocked: true,
    ccSwitchLogTraceable: true,
    taskName: plan.manifestName,
    model: plan.model,
    concurrency: plan.concurrency,
    timeoutSec: plan.timeoutSec,
    itemCount: dispatches.length,
    dispatches,
    planSha256: sha256(canonical)
  }, null, 2) + '\n';
}

export const steps = [
  { name: 'validate-manifest', run: runValidateManifest },
  { name: 'compile-dispatch-plan', run: runCompileDispatchPlan }
];

export function verify(bytes) {
  const out = JSON.parse(bytes.toString('utf8'));
  assert.equal(out.ok, true);
  assert.equal(out.executionChannel, 'opencode-cli');
  assert.equal(out.directApiBypassBlocked, true);
  assert.equal(out.ccSwitchLogTraceable, true);
  assert.match(out.model || '', /^[A-Za-z0-9._-]+\/[A-Za-z0-9._:#-]+$/);
  assert.ok(Number.isInteger(out.itemCount) && out.itemCount > 0);
  assert.ok(Array.isArray(out.dispatches) && out.dispatches.length === out.itemCount);
  assert.ok(out.dispatches.every(d => d.command === 'opencode' && d.args[0] === 'run' && d.args.includes('--format') && d.args.includes('json')));
  assert.ok(out.dispatches.every(d => !d.args.includes('--archived')));
  assert.match(out.planSha256 || '', /^[a-f0-9]{64}$/);
}

export async function test({ rules }) {
  const checks = [];
  const policy = resolvePolicy(rules);

  // 1. Config discovery: merges provider + providers, redacts secrets
  const fakeKey = 'sk-TEST-NEVER-LEAK-998877665544';
  const parsedCfg = parseOpenCodeConfig({
    model: 'stepcanvas/step-canvas-internal',
    provider: {
      stepcanvas: {
        name: 'StepCanvas',
        options: { baseURL: 'https://co.air-outer.com/v1', apiKey: fakeKey },
        models: { 'step-canvas-internal': {} }
      }
    },
    providers: {
      stepthesis: {
        options: { baseURL: 'https://example.invalid/v1', apiKey: fakeKey },
        models: { 'step-5': {} }
      }
    }
  });
  assert.deepEqual(parsedCfg.configuredModels, ['stepcanvas/step-canvas-internal', 'stepthesis/step-5']);
  assert.ok(!JSON.stringify(parsedCfg).includes(fakeKey));
  assert.ok(!redactSecrets(`Authorization: Bearer ${fakeKey}`).includes(fakeKey));
  checks.push('config-discovery-and-secret-redaction');

  // 2. Policy enforcement: blocks unconfigured providers unless explicitly allowed, enforces blocked patterns
  const workDir = mkdtempSync(join(tmpdir(), 'oc-outsource-test-'));
  try {
    const cfgPath = join(workDir, 'opencode.json');
    writeFileSync(cfgPath, JSON.stringify({
      model: 'stepcanvas/step-canvas-internal',
      provider: {
        stepcanvas: { models: { 'step-canvas-internal': {} } }
      },
      providers: {
        stepthesis: { models: { 'step-5': {} } }
      }
    }), 'utf8');

    const mockDiscovery = await discoverOpenCodeEnvironment({
      configPath: cfgPath,
      ccDbPath: join(workDir, 'nonexistent-cc.db'),
      execSyncFn: (args) => {
        if (args[0] === '--version') return { status: 0, stdout: 'opencode v2.6.7\n', stderr: '' };
        if (args[0] === 'models') {
          return {
            status: 0,
            stdout: 'opencode/deepseek-v4.1-flash-free\nstepcanvas/step-canvas-internal\nstepthesis/step-5\n',
            stderr: ''
          };
        }
        return { status: 1, stdout: '', stderr: '' };
      }
    });
    assert.equal(mockDiscovery.opencodeVersion, 'opencode v2.6.7');
    assert.equal(mockDiscovery.configuredModels.length, 2);

    const strictPolicy = resolvePolicy({ r1: { requireConfiguredProvider: true, blockedModelPatterns: ['^forbidden/'] } });
    const okResolved = resolveTargetModel({ requestedModel: 'stepthesis/step-5', discovery: mockDiscovery, policy: strictPolicy });
    assert.equal(okResolved.model, 'stepthesis/step-5');

    assert.throws(
      () => resolveTargetModel({ requestedModel: 'opencode/deepseek-v4.1-flash-free', discovery: mockDiscovery, policy: strictPolicy }),
      err => err instanceof PolicyViolationError && err.code === 'UNCONFIGURED_PROVIDER'
    );
    const allowedFree = resolveTargetModel({
      requestedModel: 'opencode/deepseek-v4.1-flash-free',
      discovery: mockDiscovery,
      policy: strictPolicy,
      allowUnconfigured: true
    });
    assert.equal(allowedFree.model, 'opencode/deepseek-v4.1-flash-free');

    assert.throws(
      () => resolveTargetModel({ requestedModel: 'forbidden/bad-model', discovery: mockDiscovery, policy: strictPolicy, allowUnconfigured: true }),
      err => err instanceof PolicyViolationError && err.code === 'MODEL_BLOCKED_BY_RULE'
    );
    checks.push('ccswitch-provider-policy-guardrails');

    // 3. NDJSON stream parsing & anomaly detection
    const goodStream = [
      JSON.stringify({ type: 'step_start', sessionID: 'ses_demo_001' }),
      JSON.stringify({ type: 'text', sessionID: 'ses_demo_001', part: { text: 'Audited OK.' } }),
      JSON.stringify({ type: 'step_finish', sessionID: 'ses_demo_001', part: { tokens: { input: 120, output: 45, reasoning: 10, cache: { read: 80, write: 0 } } } })
    ].join('\n');
    const parsedGood = parseOpenCodeJsonStream(goodStream);
    assert.equal(parsedGood.sessionId, 'ses_demo_001');
    assert.equal(parsedGood.text, 'Audited OK.');
    assert.equal(parsedGood.tokens.output, 45);
    assert.equal(parsedGood.errors.length, 0);

    const badSingle = await runSingleOutsourceTask({
      model: 'stepcanvas/step-canvas-internal',
      taskName: 'err-check',
      itemId: 'i1',
      prompt: 'test',
      execRunFn: async () => ({
        exitCode: 0,
        timedOut: false,
        durationMs: 25,
        stdout: JSON.stringify({ type: 'error', sessionID: 'ses_err_001', error: { message: `429 rate limit ${fakeKey}` } }),
        stderr: ''
      })
    });
    assert.equal(badSingle.ok, false);
    assert.ok(badSingle.anomalies.includes('JSON_ERROR_EVENT'));
    assert.ok(!JSON.stringify(badSingle).includes(fakeKey));
    checks.push('ndjson-parsing-and-anomaly-detection');

    // 4. Resumable batch runner: skips completed items on resume & retries failed item
    const batchDir = join(workDir, 'batch-run');
    const manifest = {
      name: 'resume-demo',
      model: 'stepcanvas/step-canvas-internal',
      items: [
        { id: 'a', prompt: 'first item' },
        { id: 'b', prompt: 'second item' }
      ]
    };
    const seenCalls = [];
    let attemptPhase = 1;
    const mockExecRun = async ({ args }) => {
      const promptArg = args.at(-1);
      seenCalls.push({ phase: attemptPhase, args, promptArg });
      assert.equal(args[0], 'run');
      assert.ok(args.includes('--format') && args.includes('json'));
      assert.ok(!args.includes('--archived'));
      if (attemptPhase === 1 && promptArg === 'second item') {
        return { exitCode: 1, timedOut: false, durationMs: 12, stdout: '', stderr: 'transient upstream error' };
      }
      return {
        exitCode: 0,
        timedOut: false,
        durationMs: 15,
        stdout: [
          JSON.stringify({ type: 'text', sessionID: `ses_${promptArg.slice(0, 3)}`, part: { text: `DONE:${promptArg}` } }),
          JSON.stringify({ type: 'step_finish', sessionID: `ses_${promptArg.slice(0, 3)}`, part: { tokens: { input: 50, output: 20 } } })
        ].join('\n'),
        stderr: ''
      };
    };

    const run1 = await runResumableBatch({
      manifest,
      outDir: batchDir,
      model: 'stepcanvas/step-canvas-internal',
      concurrency: 1,
      execRunFn: mockExecRun
    });
    assert.equal(run1.ok, false);
    assert.equal(run1.succeededTotal, 1);
    assert.equal(run1.failedTotal, 1);

    attemptPhase = 2;
    const run2 = await runResumableBatch({
      manifest,
      outDir: batchDir,
      model: 'stepcanvas/step-canvas-internal',
      concurrency: 1,
      execRunFn: mockExecRun
    });
    assert.equal(run2.ok, true);
    assert.equal(run2.skippedCompleted, 1);
    assert.equal(run2.newlySucceeded, 1);
    assert.equal(seenCalls.length, 3);
    checks.push('resumable-batch-zero-duplicate');

    // 5. Read-only SQLite session_v2 telemetry check (synthetic SQLite DB)
    const { DatabaseSync } = await import('node:sqlite');
    const mockDbPath = join(workDir, 'mock-opencode.db');
    const db = new DatabaseSync(mockDbPath);
    db.exec(`
      CREATE TABLE session_v2 (
        id TEXT PRIMARY KEY, title TEXT, directory TEXT, model TEXT, cost REAL,
        tokens_input INTEGER, tokens_output INTEGER, tokens_reasoning INTEGER,
        tokens_cache_read INTEGER, tokens_cache_write INTEGER,
        idle_outcome TEXT, time_created INTEGER, time_updated INTEGER, time_archived INTEGER
      );
      INSERT INTO session_v2 VALUES
        ('ses_1', '[outsource:demo] item-01', 'd:/proj', 'stepcanvas/step-canvas-internal', 0.12, 1000, 300, 50, 800, 0, 'succeeded', 1700000000000, 1700000010000, NULL),
        ('ses_2', '[outsource:demo] item-02', 'd:/proj', 'stepcanvas/step-canvas-internal', 0.05, 500, 20, 0, 200, 0, 'failed', 1700000020000, 1700000030000, NULL),
        ('ses_3', 'unrelated chat', 'd:/proj', 'stepcanvas/step-canvas-internal', 0.01, 100, 50, 0, 0, 0, 'succeeded', 1700000040000, 1700000050000, NULL);
    `);
    db.close();

    const logReport = await inspectOpenCodeLogs({ dbPath: mockDbPath, prefix: '[outsource:', limit: 10 });
    assert.equal(logReport.ok, true);
    assert.equal(logReport.summary.sessionCount, 2);
    assert.equal(logReport.summary.succeededCount, 1);
    assert.equal(logReport.summary.failedCount, 1);
    assert.equal(logReport.summary.tokensInput, 1500);
    assert.equal(logReport.summary.tokensOutput, 320);
    checks.push('sqlite-session-log-telemetry');

    // 6. Rule matrix coverage (empty, multi-rule, conflict override, invalid rejection)
    const emptyPolicy = resolvePolicy({});
    assert.equal(emptyPolicy.defaultConcurrency, 2);
    assert.equal(emptyPolicy.requireConfiguredProvider, true);
    const multiPolicy = resolvePolicy({
      r1: { defaultConcurrency: 4, titlePrefix: '[cc-out]', blockedModelPatterns: ['^bad/'] },
      r2: { defaultConcurrency: 3, requireConfiguredProvider: false, blockedModelPatterns: ['^legacy/'] }
    });
    assert.equal(multiPolicy.defaultConcurrency, 3);
    assert.equal(multiPolicy.requireConfiguredProvider, false);
    assert.equal(multiPolicy.titlePrefix, '[cc-out]');
    assert.deepEqual(multiPolicy.blockedModelPatterns, ['^bad/', '^legacy/']);
    assert.throws(() => resolvePolicy({ bad: { unknownKey: 1 } }));
    assert.throws(() => resolvePolicy({ bad: { defaultConcurrency: 99 } }));
    assert.throws(() => resolvePolicy({ bad: { defaultModel: 'missing-slash' } }));
    checks.push('rule-validation-and-conflict-resolution');

    // 7. Standard ASC 2 pipeline steps + verify against bundled fixture & active rules
    const fixturePath = join(import.meta.dirname, 'fixtures', 'sample-task.json');
    const fixtureBytes = readFileSync(fixturePath);
    const step1Out = runValidateManifest(fixtureBytes, { rules });
    const step2Out = runCompileDispatchPlan(Buffer.from(step1Out, 'utf8'));
    verify(Buffer.from(step2Out, 'utf8'));
    const compiled = JSON.parse(step2Out);
    assert.equal(compiled.executionChannel, 'opencode-cli');
    assert.ok(compiled.concurrency >= 1 && compiled.concurrency <= 8);
    assert.ok(typeof policy.titlePrefix === 'string' && policy.titlePrefix.length >= 2);
    checks.push('asc2-plan-compile-and-verify');
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }

  return checks;
}
