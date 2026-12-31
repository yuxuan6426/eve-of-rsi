import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { calibrateProvider } from './lib/calibrate.mjs';
import { maskKey, parseDotEnv, redactSecrets, resolveSecret } from './lib/env.mjs';
import { allocateSlotHeaderProfiles, sanitizeLocalPaths } from './lib/headers.mjs';
import { planFleetIsolation } from './lib/isolation.mjs';
import { AimdSlotController, assertAllowedModel, PolicyViolationError, resolvePolicy } from './lib/policy.mjs';
import { listProviders, loadProvider, onboardProvider, resolveProviderSlots } from './lib/providers.mjs';
import { readJsonl, runFleetBatch } from './lib/engine.mjs';
import { probeFleet } from './lib/probe.mjs';
import { expandManifestItems, listRecipes, scaffoldProjectTask } from './lib/recipes.mjs';

function parseTaskInput(bytes) {
  const text = Buffer.isBuffer(bytes) ? bytes.toString('utf8') : String(bytes || '');
  const manifest = JSON.parse(text);
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    throw new Error('Fleet task manifest must be a JSON object');
  }
  return manifest;
}

function runValidateFleet(input, { rules }) {
  const policy = resolvePolicy(rules);
  const manifest = parseTaskInput(input);
  const items = expandManifestItems(manifest, process.cwd());
  if (items.length === 0) throw new Error('Manifest must contain at least one item');

  const models = [
    ...(manifest.model ? [manifest.model] : []),
    ...(Array.isArray(manifest.models) ? manifest.models : []),
    ...(Array.isArray(manifest.fanoutModels) ? manifest.fanoutModels : []),
    ...(Array.isArray(manifest.fallbackModels) ? manifest.fallbackModels : [])
  ];
  for (const m of models) assertAllowedModel(m, policy);
  for (const item of items) {
    if (item.model) assertAllowedModel(item.model, policy);
  }

  const fleetDefs = Array.isArray(manifest.fleet) && manifest.fleet.length > 0
    ? manifest.fleet
    : [{ providerId: manifest.providerId || 'aiping', slots: manifest.slots || [{ id: 'default-slot' }] }];

  const syntheticSlots = [];
  for (const def of fleetDefs) {
    const slots = Array.isArray(def.slots) && def.slots.length > 0 ? def.slots : [{ id: `${def.providerId}-slot-1` }];
    slots.forEach((s, idx) => {
      syntheticSlots.push({
        slotId: s.id || `${def.providerId}-slot-${idx + 1}`,
        providerId: def.providerId,
        proxyUrl: s.proxyUrl || null,
        maxConcurrency: s.maxConcurrency || null
      });
    });
  }

  const isolation = planFleetIsolation(syntheticSlots, {
    isolationMode: manifest.isolationMode || policy.isolationMode,
    perKeyConcurrency: manifest.perKeyConcurrency || policy.perKeyConcurrency,
    maxTotalConcurrency: manifest.maxTotalConcurrency || policy.maxTotalConcurrency,
    minJitterMs: manifest.minJitterMs ?? policy.minJitterMs,
    maxJitterMs: manifest.maxJitterMs ?? policy.maxJitterMs,
    sharedGapMinMs: manifest.sharedGapMinMs ?? policy.sharedGapMinMs,
    sharedGapMaxMs: manifest.sharedGapMaxMs ?? policy.sharedGapMaxMs,
    headerProfileMode: manifest.headerProfileMode || policy.headerProfileMode
  });

  return JSON.stringify({
    validated: true,
    jobName: manifest.jobName || 'fleet-job',
    taskType: manifest.taskType || 'text',
    itemCount: items.length,
    models,
    isolationMode: isolation.isolationMode,
    effectiveTotalConcurrency: isolation.effectiveTotalConcurrency,
    providerPlans: isolation.providerPlans,
    warnings: isolation.warnings,
    items: items.map(it => ({ custom_id: it.custom_id, model: it.model || null }))
  }, null, 2);
}

function runCompilePlan(input, { rules }) {
  const policy = resolvePolicy(rules);
  const validated = JSON.parse(Buffer.isBuffer(input) ? input.toString('utf8') : String(input));
  return JSON.stringify({
    planVersion: '1.0',
    jobName: validated.jobName,
    taskType: validated.taskType,
    itemCount: validated.itemCount,
    isolationMode: validated.isolationMode,
    effectiveTotalConcurrency: validated.effectiveTotalConcurrency,
    providerPlans: validated.providerPlans,
    warnings: validated.warnings,
    activePolicy: {
      isolationMode: policy.isolationMode,
      perKeyConcurrency: policy.perKeyConcurrency,
      maxTotalConcurrency: policy.maxTotalConcurrency,
      sanitizeLocalPaths: policy.sanitizeLocalPaths
    },
    queue: validated.items
  }, null, 2);
}

export const steps = [
  { name: 'validate-fleet', run: runValidateFleet },
  { name: 'compile-plan', run: runCompilePlan }
];

export function verify(bytes) {
  const parsed = JSON.parse(Buffer.isBuffer(bytes) ? bytes.toString('utf8') : String(bytes));
  assert.equal(parsed.planVersion, '1.0');
  assert.ok(parsed.itemCount > 0, 'Plan must have at least one item');
  assert.ok(Array.isArray(parsed.queue) && parsed.queue.length === parsed.itemCount);
  assert.ok(parsed.providerPlans && typeof parsed.providerPlans === 'object');
  return true;
}

function startLocalMockApi() {
  const received = [];
  let inFlightA = 0;
  let maxConcurrentA = 0;
  let rateLimitInjected = false;
  let concurrent429Threshold = 0;
  let exhaustKey2 = false;

  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      const rawBody = Buffer.concat(chunks).toString('utf8');
      let jsonBody = null;
      try { jsonBody = rawBody ? JSON.parse(rawBody) : null; } catch { /* ignore */ }
      const auth = req.headers.authorization || '';
      const ua = req.headers['user-agent'] || '';

      if (req.url === '/v1/user/remain/points' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          code: 0,
          msg: 'OK',
          data: { gift_remain: 200.5, recharge_remain: 10.25, total_remain: 210.75 }
        }));
        return;
      }

      if (req.url === '/v1/models' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          object: 'list',
          data: [
            { id: 'Qwen3-32B' },
            { id: 'DeepSeek-V3.2' },
            { id: 'Qwen3-VL-30B-A3B-Instruct' }
          ]
        }));
        return;
      }

      if (req.url === '/v1/chat/completions' && req.method === 'POST') {
        inFlightA += 1;
        maxConcurrentA = Math.max(maxConcurrentA, inFlightA);
        received.push({ auth, ua, model: jsonBody?.model, body: jsonBody, at: Date.now() });

        if (exhaustKey2 && auth.includes('sk-exhausted-key')) {
          inFlightA -= 1;
          res.writeHead(402, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: { message: 'insufficient_quota' } }));
          return;
        }

        if (rateLimitInjected || (concurrent429Threshold > 0 && inFlightA >= concurrent429Threshold)) {
          rateLimitInjected = false;
          inFlightA -= 1;
          res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '0' });
          res.end(JSON.stringify({ error: { message: 'rate limit temporary' } }));
          return;
        }

        setTimeout(() => {
          inFlightA -= 1;
          const wantsJson = jsonBody?.response_format?.type === 'json_object';
          const content = wantsJson
            ? JSON.stringify({ ok: true, model: jsonBody.model })
            : `ok:${jsonBody?.model}`;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            id: 'chatcmpl-test',
            model: jsonBody?.model,
            choices: [{ index: 0, message: { role: 'assistant', content } }],
            usage: { prompt_tokens: 12, completion_tokens: 8, total_tokens: 20 }
          }));
        }, 25);
        return;
      }

      res.writeHead(404);
      res.end('not found');
    });
  });

  return new Promise(resolvePromise => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolvePromise({
        baseUrl: `http://127.0.0.1:${port}/v1`,
        received,
        getMaxConcurrent: () => maxConcurrentA,
        resetMetrics: () => {
          received.length = 0;
          maxConcurrentA = 0;
        },
        injectSingle429: () => { rateLimitInjected = true; },
        setConcurrent429Threshold: n => { concurrent429Threshold = n; },
        setExhaustKey2: flag => { exhaustKey2 = flag; },
        close: () => new Promise(r => server.close(r))
      });
    });
  });
}

function startLocalHttpProxy() {
  let proxiedCount = 0;
  const server = http.createServer((clientReq, clientRes) => {
    proxiedCount += 1;
    const target = new URL(clientReq.url);
    const proxyReq = http.request({
      hostname: target.hostname,
      port: Number(target.port) || 80,
      path: `${target.pathname}${target.search}`,
      method: clientReq.method,
      headers: clientReq.headers
    }, proxyRes => {
      clientRes.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(clientRes);
    });
    proxyReq.on('error', err => {
      clientRes.writeHead(502);
      clientRes.end(err.message);
    });
    clientReq.pipe(proxyReq);
  });

  return new Promise(resolvePromise => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolvePromise({
        proxyUrl: `http://127.0.0.1:${port}`,
        getCount: () => proxiedCount,
        close: () => new Promise(r => server.close(r))
      });
    });
  });
}

export async function test({ rules }) {
  const checks = [];

  // 1. Policy & rules validation (empty, valid multi-rule, invalid, conflict, rollback)
  const activePolicy = resolvePolicy(rules);
  assert.ok(activePolicy.perKeyConcurrency >= 1 && activePolicy.perKeyConcurrency <= 16);
  const composed = resolvePolicy({
    r1: { isolationMode: 'strict-proxy', perKeyConcurrency: 3 },
    r2: { blockedModelPatterns: ['^deprecated-'], minJitterMs: 100, maxJitterMs: 500 }
  });
  assert.equal(composed.isolationMode, 'strict-proxy');
  assert.equal(composed.perKeyConcurrency, 3);
  assert.throws(() => assertAllowedModel('deprecated-v1', composed), err => err.code === 'MODEL_BLOCKED');
  assert.equal(assertAllowedModel('Qwen3-32B', composed), 'Qwen3-32B');
  // Rollback simulation: removing r2 restores allowance
  const rolledBack = resolvePolicy({ r1: { isolationMode: 'strict-proxy', perKeyConcurrency: 3 } });
  assert.equal(assertAllowedModel('deprecated-v1', rolledBack), 'deprecated-v1');
  assert.throws(() => resolvePolicy({ bad: { isolationMode: 'invalid' } }), PolicyViolationError);
  assert.throws(() => resolvePolicy({ bad: { minJitterMs: 1000, maxJitterMs: 200 } }), PolicyViolationError);
  checks.push('policy-rules-validation-and-rollback');

  // 2. Env file + secret masking + path sanitization
  const sandbox = mkdtempSync(join(tmpdir(), 'compute-fleet-test-'));
  const api = await startLocalMockApi();
  const proxy1 = await startLocalHttpProxy();
  const proxy2 = await startLocalHttpProxy();

  try {
    const envPath = join(sandbox, 'team.env');
    writeFileSync(envPath, [
      '# Team keys',
      'TEAM_KEY_1="sk-member-alpha-1234567890"',
      "export TEAM_KEY_2='sk-member-beta-0987654321'"
    ].join('\n'), 'utf8');
    const parsedEnv = parseDotEnv(readFileSync(envPath, 'utf8'));
    assert.equal(parsedEnv.TEAM_KEY_1, 'sk-member-alpha-1234567890');
    assert.equal(parsedEnv.TEAM_KEY_2, 'sk-member-beta-0987654321');
    const resolved = resolveSecret({ envVar: 'TEAM_KEY_1', envFile: envPath, env: {}, allowWindowsRegistry: false });
    assert.equal(resolved.value, 'sk-member-alpha-1234567890');
    assert.ok(resolved.source.startsWith('env-file:'));
    assert.equal(maskKey(resolved.value), 'sk-mem...7890');
    assert.equal(
      redactSecrets(`Bearer ${resolved.value}`, [resolved.value]),
      'Bearer sk-mem...7890'
    );
    assert.equal(
      sanitizeLocalPaths('Read C:\\Users\\alice\\docs\\a.md and /Users/bob/b.md'),
      'Read <LOCAL_HOME>\\docs\\a.md and <LOCAL_HOME>/b.md'
    );
    checks.push('env-file-masking-and-path-sanitization');

    // 3. Dual-layer isolated provider onboarding
    const isolatedDataDir = join(sandbox, 'data-providers');
    const onboarded = await onboardProvider({
      id: 'hackathon-cloud',
      name: 'Hackathon Cloud',
      docUrl: 'https://docs.hackathon-cloud.example/api',
      baseUrl: api.baseUrl,
      envVar: 'TEAM_KEY',
      envFile: envPath,
      balancePath: '/user/remain/points',
      currency: 'CNY',
      dataDir: isolatedDataDir
    });
    assert.ok(existsSync(onboarded.manifestPath));
    assert.ok(existsSync(onboarded.okfPath));
    assert.ok(existsSync(onboarded.envExamplePath));
    const allProviders = listProviders({ dataDir: isolatedDataDir });
    assert.ok(allProviders.some(p => p.id === 'aiping' && p.source === 'builtin'));
    assert.ok(allProviders.some(p => p.id === 'hackathon-cloud' && p.source === 'user'));
    const loaded = await loadProvider('hackathon-cloud', { dataDir: isolatedDataDir });
    const discovered = resolveProviderSlots(loaded.manifest, { env: {}, allowWindowsRegistry: false });
    assert.equal(discovered.slots.length, 2);
    checks.push('dual-layer-isolated-provider-onboarding');

    // 4. Isolation planner: distinct proxies, duplicate rejection, strict-proxy fail-closed, auto soft fallback
    const profiles = allocateSlotHeaderProfiles(['s1', 's2', 's3'], { mode: 'per-slot' });
    assert.equal(new Set([profiles.get('s1').id, profiles.get('s2').id, profiles.get('s3').id]).size, 3);

    assert.throws(() => planFleetIsolation([
      { slotId: 's1', providerId: 'aiping', proxyUrl: proxy1.proxyUrl },
      { slotId: 's2', providerId: 'aiping', proxyUrl: proxy1.proxyUrl }
    ], { isolationMode: 'auto' }), err => err.code === 'DUPLICATE_SLOT_PROXY');

    assert.throws(() => planFleetIsolation([
      { slotId: 's1', providerId: 'aiping', proxyUrl: null },
      { slotId: 's2', providerId: 'aiping', proxyUrl: null }
    ], { isolationMode: 'strict-proxy' }), err => err.code === 'DISTINCT_PROXY_REQUIRED');

    const softPlan = planFleetIsolation([
      { slotId: 's1', providerId: 'aiping', proxyUrl: null },
      { slotId: 's2', providerId: 'aiping', proxyUrl: null }
    ], { isolationMode: 'auto' });
    assert.equal(softPlan.providerPlans.aiping.egressMode, 'shared-soft-isolated');
    assert.equal(softPlan.providerPlans.aiping.siblingSerialize, true);
    assert.equal(softPlan.providerPlans.aiping.effectivePerKeyCap, 1);
    assert.ok(softPlan.warnings.length >= 1);
    checks.push('adaptive-hybrid-slot-isolation-modes');

    // 5. Real local multi-proxy HTTP tunnel + probe + batch + path redaction + structured JSON
    const probeReport = await probeFleet({
      providerId: 'hackathon-cloud',
      dataDir: isolatedDataDir,
      includeModels: true,
      slotConfigs: [
        { id: 'slot-p1', envVar: 'TEAM_KEY_1', envFile: envPath, proxyUrl: proxy1.proxyUrl },
        { id: 'slot-p2', envVar: 'TEAM_KEY_2', envFile: envPath, proxyUrl: proxy2.proxyUrl }
      ],
      env: {},
      allowWindowsRegistry: false
    });
    assert.equal(probeReport.ok, true);
    assert.equal(probeReport.providerPlans['hackathon-cloud'].egressMode, 'distinct-proxies');
    assert.equal(probeReport.slots.length, 2);
    assert.notEqual(probeReport.slots[0].headerProfile, probeReport.slots[1].headerProfile);
    assert.equal(probeReport.slots[0].balance.totalRemain, 210.75);
    assert.equal(probeReport.models['hackathon-cloud'].totalCount, 3);
    assert.ok(proxy1.getCount() >= 1 && proxy2.getCount() >= 1);
    checks.push('distinct-proxy-tunnel-and-aiping-compatible-probe');

    // 6. Soft-isolation serialized sibling execution + AIMD 429 recovery + 402 slot failover + resumable JSONL
    api.resetMetrics();
    api.injectSingle429();
    const outDir = join(sandbox, 'run-soft');
    const tinyPng = join(sandbox, 'dot.png');
    writeFileSync(tinyPng, Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    ));

    const manifest = {
      jobName: 'soft-resume-test',
      taskType: 'structured',
      isolationMode: 'auto',
      minJitterMs: 10,
      maxJitterMs: 25,
      sharedGapMinMs: 20,
      sharedGapMaxMs: 35,
      fleet: [{
        providerId: 'hackathon-cloud',
        slots: [
          { id: 'lead-1', envVar: 'TEAM_KEY_1', envFile: envPath },
          { id: 'member-2', envVar: 'TEAM_KEY_2', envFile: envPath }
        ]
      }],
      models: ['Qwen3-32B', 'DeepSeek-V3.2'],
      responseFormat: { type: 'json_object' },
      items: [
        { custom_id: 'i-1', inputText: 'Path C:\\Users\\alice\\note1.md' },
        { custom_id: 'i-2', inputText: 'Path C:\\Users\\alice\\note2.md' },
        { custom_id: 'i-3', inputText: 'Path C:\\Users\\alice\\note3.md', imagePaths: [tinyPng] },
        { custom_id: 'i-4', inputText: 'Path C:\\Users\\alice\\note4.md' }
      ]
    };

    const part1 = await runFleetBatch({
      manifest,
      baseDir: sandbox,
      outDir,
      dataDir: isolatedDataDir,
      limit: 2,
      trackBalance: true,
      env: {},
      allowWindowsRegistry: false
    });
    assert.equal(part1.completedItems, 2);
    assert.equal(part1.remainingItems, 2);
    assert.equal(part1.providerPlans['hackathon-cloud'].egressMode, 'shared-soft-isolated');
    assert.equal(api.getMaxConcurrent(), 1, 'Shared-egress sibling slots must serialize on same provider');
    assert.ok(api.received.every(r => !JSON.stringify(r.body).includes('C:\\Users\\alice')));

    const requestsAfterPart1 = api.received.length;
    const part2 = await runFleetBatch({
      manifest,
      baseDir: sandbox,
      outDir,
      dataDir: isolatedDataDir,
      env: {},
      allowWindowsRegistry: false
    });
    assert.equal(part2.status, 'completed');
    assert.equal(part2.completedItems, 4);
    assert.equal(part2.thisRunScheduled, 2, 'Resume must schedule only remaining 2 items');
    assert.equal(api.received.length, requestsAfterPart1 + 2, 'Zero duplicate API calls on resume');
    const allRes = readJsonl(join(outDir, 'results.jsonl'));
    assert.equal(allRes.length, 4);
    assert.ok(allRes.every(r => r.jsonValid === true));
    const visionReq = api.received.find(r => JSON.stringify(r.body).includes('data:image/png;base64,'));
    assert.ok(visionReq, 'Vision item must encode local image as base64 data URL');
    checks.push('soft-isolation-serialization-aimd-vision-and-zero-duplicate-resume');

    // 7. 402 Quota exhaustion failover from slot 2 to slot 1
    api.resetMetrics();
    api.setExhaustKey2(true);
    const failoverOut = join(sandbox, 'run-failover');
    const failoverRes = await runFleetBatch({
      manifest: {
        jobName: 'failover-test',
        minJitterMs: 5,
        maxJitterMs: 10,
        sharedGapMinMs: 5,
        sharedGapMaxMs: 10,
        fleet: [{
          providerId: 'hackathon-cloud',
          slots: [
            { id: 'healthy', apiKey: 'sk-healthy-key-123456' },
            { id: 'dying', apiKey: 'sk-exhausted-key-123456' }
          ]
        }],
        model: 'Qwen3-32B',
        items: [
          { custom_id: 'f-1', inputText: 'one' },
          { custom_id: 'f-2', inputText: 'two' },
          { custom_id: 'f-3', inputText: 'three' }
        ]
      },
      baseDir: sandbox,
      outDir: failoverOut,
      dataDir: isolatedDataDir,
      env: {},
      allowWindowsRegistry: false
    });
    assert.equal(failoverRes.status, 'completed');
    assert.equal(failoverRes.completedItems, 3);
    checks.push('quota-402-slot-failover');

    // 7b. Dual-platform non-HOL-blocking parallel scheduling + per-slot maxConcurrency override
    await onboardProvider({
      id: 'fast-cloud',
      name: 'Fast Cloud',
      docUrl: 'https://docs.fast-cloud.example/api',
      baseUrl: api.baseUrl,
      envVar: 'FAST_KEY',
      dataDir: isolatedDataDir
    });
    api.resetMetrics();
    api.setExhaustKey2(false);
    const dualOut = join(sandbox, 'run-dual');
    const dualRes = await runFleetBatch({
      manifest: {
        jobName: 'dual-platform-non-hol',
        strictProviderPin: true,
        minJitterMs: 5,
        maxJitterMs: 10,
        fleet: [
          { providerId: 'hackathon-cloud', slots: [{ id: 'p-a', apiKey: 'sk-plat-a-123456', maxConcurrency: 1 }] },
          { providerId: 'fast-cloud', slots: [{ id: 'p-b', apiKey: 'sk-plat-b-654321', maxConcurrency: 3 }] }
        ],
        items: [
          { custom_id: 'a-1', providerId: 'hackathon-cloud', model: 'Qwen3-32B', inputText: 'a1' },
          { custom_id: 'a-2', providerId: 'hackathon-cloud', model: 'Qwen3-32B', inputText: 'a2' },
          { custom_id: 'b-1', providerId: 'fast-cloud', model: 'DeepSeek-V3.2', inputText: 'b1' },
          { custom_id: 'b-2', providerId: 'fast-cloud', model: 'DeepSeek-V3.2', inputText: 'b2' },
          { custom_id: 'b-3', providerId: 'fast-cloud', model: 'DeepSeek-V3.2', inputText: 'b3' }
        ]
      },
      baseDir: sandbox,
      outDir: dualOut,
      dataDir: isolatedDataDir,
      env: {},
      allowWindowsRegistry: false
    });
    assert.equal(dualRes.status, 'completed');
    assert.equal(dualRes.completedItems, 5);
    assert.ok(dualRes.slots.find(s => s.slotId === 'p-b').finalAimdLimit === 3);
    assert.ok(api.getMaxConcurrent() >= 2, 'Dual platforms must run concurrently without HOL blocking');
    checks.push('dual-platform-non-hol-parallel-scheduling');

    // 7c. Regression checks: strictProviderPin partial-provider 402 (no deadlock), sanitized run-config,
    //     primary+numbered env slot uniqueness, duplicate slotId rejection, AIMD exhausted guard
    const savedCfg = readFileSync(join(dualOut, 'run-config.json'), 'utf8');
    assert.ok(!savedCfg.includes('sk-plat-a-123456') && !savedCfg.includes('sk-plat-b-654321'),
      'run-config.json must never persist inline apiKey');

    api.resetMetrics();
    api.setExhaustKey2(true);
    const partialExOut = join(sandbox, 'run-partial-exhaust');
    const partialEx = await runFleetBatch({
      manifest: {
        jobName: 'strict-pin-partial-exhaust',
        strictProviderPin: true,
        minJitterMs: 5,
        maxJitterMs: 10,
        fleet: [
          { providerId: 'hackathon-cloud', slots: [{ id: 'hc-ok', apiKey: 'sk-healthy-key-123456', maxConcurrency: 1 }] },
          { providerId: 'fast-cloud', slots: [{ id: 'fc-402', apiKey: 'sk-exhausted-key-123456', maxConcurrency: 1 }] }
        ],
        items: [
          { custom_id: 'hc-1', providerId: 'hackathon-cloud', model: 'Qwen3-32B', inputText: 'ok1' },
          { custom_id: 'fc-1', providerId: 'fast-cloud', model: 'DeepSeek-V3.2', inputText: 'fail1' },
          { custom_id: 'hc-2', providerId: 'hackathon-cloud', model: 'Qwen3-32B', inputText: 'ok2' }
        ]
      },
      baseDir: sandbox,
      outDir: partialExOut,
      dataDir: isolatedDataDir,
      env: {},
      allowWindowsRegistry: false
    });
    assert.equal(partialEx.completedItems, 2);
    assert.equal(partialEx.errorCount, 1);

    const mixedSlots = resolveProviderSlots(loaded.manifest, {
      env: { TEAM_KEY: 'sk-primary-123456', TEAM_KEY_1: 'sk-second-654321' },
      proxyUrls: ['http://127.0.0.1:18001', 'http://127.0.0.1:18002', 'http://127.0.0.1:18003'],
      allowWindowsRegistry: false
    });
    assert.deepEqual(
      mixedSlots.slots.map(s => s.slotId),
      ['hackathon-cloud-slot-1', 'hackathon-cloud-slot-2', 'hackathon-cloud-slot-3']
    );
    assert.equal(mixedSlots.slots[1].proxyUrl, 'http://127.0.0.1:18002');
    assert.equal(mixedSlots.slots[2].proxyUrl, 'http://127.0.0.1:18003');

    assert.throws(() => planFleetIsolation([
      { slotId: 'dup', providerId: 'aiping', proxyUrl: null },
      { slotId: 'dup', providerId: 'aiping', proxyUrl: null }
    ]), err => err.code === 'DUPLICATE_SLOT_ID');

    const softTotalPlan = planFleetIsolation([
      { slotId: 'sa', providerId: 'aiping', proxyUrl: null },
      { slotId: 'sb', providerId: 'aiping', proxyUrl: null }
    ], { isolationMode: 'auto' });
    assert.equal(softTotalPlan.effectiveTotalConcurrency, 1, 'Serialized sibling group must report effective concurrency 1');

    const aimdEx = new AimdSlotController({ maxConcurrency: 2, minConcurrency: 1, recoveryStreak: 1, cooldownMs: 500 });
    aimdEx.onQuotaExhausted();
    aimdEx.onSuccess();
    assert.equal(aimdEx.exhausted, true);
    assert.equal(aimdEx.currentLimit, 0);
    checks.push('backtest-audit-regression-hardening');

    // 7d. Provider calibration (gentle + stress 429 ceiling + write-back to provider.json/okf.md + full-output maxTokens="auto")
    api.resetMetrics();
    api.setExhaustKey2(false);
    const calReport = await calibrateProvider({
      providerId: 'hackathon-cloud',
      mode: 'gentle',
      model: 'Qwen3-32B',
      docMaxOutputTokens: 32768,
      docTimeoutMs: 240000,
      dataDir: isolatedDataDir,
      envFile: envPath,
      env: {},
      allowWindowsRegistry: false
    });
    assert.equal(calReport.ok, true);
    assert.equal(calReport.calibratedLimits.omitMaxTokensSupported, true);
    assert.equal(calReport.calibratedLimits.maxOutputTokens, null);
    assert.equal(calReport.calibratedLimits.structuredJsonSupported, true);
    const persistedManifest = JSON.parse(readFileSync(join(isolatedDataDir, 'hackathon-cloud', 'provider.json'), 'utf8'));
    assert.ok(persistedManifest.calibratedLimits?.verifiedAt);
    const persistedOkf = readFileSync(join(isolatedDataDir, 'hackathon-cloud', 'okf.md'), 'utf8');
    assert.ok(persistedOkf.includes('实测校准口径'));

    // Verify stress mode stops immediately when 429 is encountered at concurrency >= 2
    api.setConcurrent429Threshold(2);
    const stressCal = await calibrateProvider({
      providerId: 'hackathon-cloud',
      mode: 'stress',
      model: 'Qwen3-32B',
      maxStressConcurrency: 4,
      writeBack: false,
      dataDir: isolatedDataDir,
      envFile: envPath,
      env: {},
      allowWindowsRegistry: false
    });
    api.setConcurrent429Threshold(0);
    assert.equal(stressCal.calibratedLimits.stressResult.firstRateLimitAt, 2);

    // Verify full-output default ("auto") omits artificial low max_tokens cap
    api.resetMetrics();
    await runFleetBatch({
      manifest: {
        jobName: 'full-output-auto-test',
        providerId: 'hackathon-cloud',
        minJitterMs: 5,
        maxJitterMs: 10,
        slots: [{ id: 'auto-out-1', envVar: 'TEAM_KEY_1', envFile: envPath }],
        model: 'Qwen3-32B',
        items: [{ custom_id: 'fo-1', inputText: 'full output check' }]
      },
      baseDir: sandbox,
      outDir: join(sandbox, 'run-full-out'),
      dataDir: isolatedDataDir,
      env: {},
      allowWindowsRegistry: false
    });
    assert.equal('max_tokens' in api.received[0].body, false, 'Default auto maxTokens must omit artificial low cap when supported');
    checks.push('provider-calibration-and-full-output-auto');

    // 8. AIMD unit transition + recipe scaffold + ASC offline steps
    const aimd = new AimdSlotController({ maxConcurrency: 4, minConcurrency: 1, recoveryStreak: 2, cooldownMs: 500 });
    aimd.onRateLimit(500, 1000);
    assert.equal(aimd.currentLimit, 2);
    aimd.onSuccess();
    aimd.onSuccess();
    assert.equal(aimd.currentLimit, 3);
    assert.ok(listRecipes().length >= 4);
    const scaffolded = scaffoldProjectTask({ recipeId: 'text-batch', targetDir: join(sandbox, 'task-demo') });
    assert.ok(existsSync(scaffolded.manifestPath));
    const sampleBuf = readFileSync(join(import.meta.dirname, 'fixtures', 'sample-fleet-task.json'));
    const step1 = runValidateFleet(sampleBuf, { rules });
    const step2 = runCompilePlan(Buffer.from(step1, 'utf8'), { rules });
    assert.equal(verify(Buffer.from(step2, 'utf8')), true);
    checks.push('aimd-recipes-and-asc-offline-pipeline');
  } finally {
    await Promise.all([api.close(), proxy1.close(), proxy2.close()]);
    rmSync(sandbox, { recursive: true, force: true });
  }

  return checks;
}
