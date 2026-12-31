import { createHash, randomInt } from 'node:crypto';
import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  writeFileSync,
  writeSync
} from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { redactSecrets } from './env.mjs';
import { buildProfileHeaders, randomBetween, sanitizeMessagesPaths } from './headers.mjs';
import { planFleetIsolation } from './isolation.mjs';
import { AimdSlotController, assertAllowedModel, PolicyViolationError, resolvePolicy } from './policy.mjs';
import { probeSlotBalance } from './probe.mjs';
import { loadProvider, resolveProviderSlots } from './providers.mjs';
import { createSlotTransport, redactProxyUrl } from './proxy.mjs';
import { expandManifestItems } from './recipes.mjs';

export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export function atomicWriteFile(filePath, content) {
  mkdirSync(resolve(filePath, '..'), { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  writeFileSync(tmpPath, content, 'utf8');
  renameSync(tmpPath, filePath);
}

export function appendJsonlSync(filePath, obj) {
  mkdirSync(resolve(filePath, '..'), { recursive: true });
  const line = JSON.stringify(obj) + '\n';
  const fd = openSync(filePath, 'a');
  try {
    writeSync(fd, line, undefined, 'utf8');
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

export function readJsonl(filePath) {
  if (!existsSync(filePath)) return [];
  const raw = readFileSync(filePath, 'utf8');
  const out = [];
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    try {
      out.push(JSON.parse(t));
    } catch {
      // Ignore partial trailing line from an abrupt crash
    }
  }
  return out;
}

function guessMime(imagePath) {
  const ext = extname(imagePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return 'image/png';
}

export function encodeImageDataUrl(imagePath) {
  const abs = resolve(imagePath);
  const bytes = readFileSync(abs);
  return `data:${guessMime(abs)};base64,${bytes.toString('base64')}`;
}

export function isQuotaExhaustedError(status, bodyText) {
  if (status === 402) return true;
  if (status === 401 || status === 403) {
    return /insufficient|quota|credit|balance|exceeded|expired|exhausted/i.test(bodyText || '');
  }
  if (status === 429) {
    return /insufficient_quota|quota\s*exceeded|credit\s*balance|balance\s*not\s*enough/i.test(bodyText || '');
  }
  return false;
}

export function isTransientStatus(status) {
  return status === 408 || status === 409 || status === 429 || (status >= 500 && status <= 599);
}

function parseRetryAfterMs(headers) {
  const raw = headers?.get?.('retry-after');
  if (!raw) return null;
  const secs = Number(raw);
  if (Number.isFinite(secs) && secs > 0) return Math.round(secs * 1000);
  const dt = Date.parse(raw);
  if (Number.isFinite(dt)) return Math.max(500, dt - Date.now());
  return null;
}

export function buildChatMessages(item, manifest, baseDir = process.cwd()) {
  if (Array.isArray(item.messages) && item.messages.length > 0) return item.messages;
  const messages = [];
  const systemPrompt = item.systemPrompt ?? manifest.systemPrompt;
  if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });

  const template = item.promptTemplate || manifest.promptTemplate || '{{input}}';
  let userText = item.prompt;
  if (!userText) {
    const inputText = item.inputText ?? item.text ?? '';
    const filename = item.sourceFile ? basename(item.sourceFile) : (item.custom_id || 'item');
    userText = template
      .replaceAll('{{input}}', String(inputText))
      .replaceAll('{{filename}}', String(filename));
  }

  const imagePaths = Array.isArray(item.imagePaths) ? item.imagePaths : (item.imagePath ? [item.imagePath] : []);
  const imageUrls = Array.isArray(item.imageUrls) ? item.imageUrls : [];
  if (imagePaths.length > 0 || imageUrls.length > 0) {
    const parts = [{ type: 'text', text: userText }];
    for (const p of imagePaths) {
      const resolvedPath = resolve(baseDir, p);
      parts.push({ type: 'image_url', image_url: { url: encodeImageDataUrl(resolvedPath) } });
    }
    for (const u of imageUrls) {
      parts.push({ type: 'image_url', image_url: { url: u } });
    }
    messages.push({ role: 'user', content: parts });
  } else {
    messages.push({ role: 'user', content: userText });
  }
  return messages;
}

function sleep(ms) {
  if (!ms || ms <= 0) return Promise.resolve();
  return new Promise(r => setTimeout(r, ms));
}

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function resolveModelForItem(item, itemIndex, manifest, providerManifest, policy) {
  const candidates = [];
  if (item.model) {
    candidates.push(item.model);
  } else if (Array.isArray(manifest.models) && manifest.models.length > 0) {
    candidates.push(manifest.models[itemIndex % manifest.models.length]);
    for (const m of manifest.models) {
      if (!candidates.includes(m)) candidates.push(m);
    }
  } else if (manifest.model) {
    candidates.push(manifest.model);
  } else {
    const poolKey = manifest.taskType === 'vision'
      ? 'vision'
      : (manifest.taskType === 'structured' ? 'structured' : 'text');
    const rec = providerManifest.recommendedModels?.[poolKey] || providerManifest.recommendedModels?.text || [];
    if (rec.length > 0) candidates.push(rec[itemIndex % rec.length]);
  }

  for (const fb of (item.fallbackModels || manifest.fallbackModels || [])) {
    if (!candidates.includes(fb)) candidates.push(fb);
  }

  if (candidates.length === 0) {
    throw new PolicyViolationError(
      `No model specified for item "${item.custom_id}" and provider "${providerManifest.id}" has no default recommended model`,
      'EMPTY_MODEL'
    );
  }
  return candidates.map(m => assertAllowedModel(m, policy));
}

function extractChatContent(json) {
  const msg = json?.choices?.[0]?.message;
  if (!msg) return '';
  if (typeof msg.content === 'string') return msg.content;
  if (Array.isArray(msg.content)) {
    return msg.content.map(p => (typeof p === 'string' ? p : (p?.text || ''))).join('');
  }
  return '';
}

function tryParseJsonContent(text) {
  const trimmed = String(text || '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return { valid: true, parsed: JSON.parse(candidate) };
  } catch {
    return { valid: false, parsed: null };
  }
}

export async function runFleetBatch({
  manifest,
  baseDir = process.cwd(),
  outDir,
  dataDir,
  rules = {},
  dryRun = false,
  limit = null,
  trackBalance = false,
  isolationMode,
  perKeyConcurrency,
  maxTotalConcurrency,
  maxTokensBudget = null,
  maxSpend = null,
  timeoutMs,
  maxRetries = 3,
  envFile,
  envVars,
  proxyUrls,
  env = process.env,
  allowWindowsRegistry = true,
  fetchImplOverride = null,
  randIntFn = (lo, hi) => randomInt(lo, hi)
} = {}) {
  const effectiveTimeoutMs = Number(timeoutMs ?? manifest.timeoutMs ?? 240000);
  const policy = resolvePolicy(rules);
  const absOutDir = resolve(outDir);
  mkdirSync(absOutDir, { recursive: true });

  const items = expandManifestItems(manifest, baseDir);
  if (items.length === 0) {
    throw new Error('Batch manifest produced 0 items to process');
  }

  const fleetDefs = Array.isArray(manifest.fleet) && manifest.fleet.length > 0
    ? manifest.fleet
    : [{
      providerId: manifest.providerId || 'aiping',
      slots: manifest.slots,
      envFile: manifest.envFile || envFile,
      envVars: manifest.envVars || envVars,
      proxyUrls: manifest.proxyUrls || proxyUrls
    }];

  const providerBundles = new Map();
  const rawSlots = [];
  const missingSlots = [];

  for (const def of fleetDefs) {
    const bundle = await loadProvider(def.providerId, { dataDir });
    providerBundles.set(bundle.manifest.id, bundle);
    const { slots, missing } = resolveProviderSlots(bundle.manifest, {
      slotConfigs: def.slots,
      envFile: def.envFile || envFile,
      envVars: def.envVars || envVars,
      proxyUrls: def.proxyUrls || proxyUrls,
      env,
      allowWindowsRegistry
    });
    rawSlots.push(...slots);
    missingSlots.push(...missing.map(m => ({ providerId: bundle.manifest.id, ...m })));
  }

  const isolation = planFleetIsolation(rawSlots, {
    isolationMode: isolationMode || manifest.isolationMode || policy.isolationMode,
    perKeyConcurrency: perKeyConcurrency || manifest.perKeyConcurrency || policy.perKeyConcurrency,
    maxTotalConcurrency: maxTotalConcurrency || manifest.maxTotalConcurrency || policy.maxTotalConcurrency,
    minJitterMs: manifest.minJitterMs ?? policy.minJitterMs,
    maxJitterMs: manifest.maxJitterMs ?? policy.maxJitterMs,
    sharedGapMinMs: manifest.sharedGapMinMs ?? policy.sharedGapMinMs,
    sharedGapMaxMs: manifest.sharedGapMaxMs ?? policy.sharedGapMaxMs,
    headerProfileMode: manifest.headerProfileMode || policy.headerProfileMode,
    randIntFn
  });

  // Validate model selections upfront so policy violations fail before any spend
  const validatedPlans = items.map((item, idx) => {
    const preferredProviderId = item.providerId || isolation.slots[idx % isolation.slots.length].providerId;
    const bundle = providerBundles.get(preferredProviderId) || providerBundles.values().next().value;
    const modelChain = resolveModelForItem(item, idx, manifest, bundle.manifest, policy);
    return { item, index: idx, preferredProviderId, modelChain };
  });

  const resultsPath = join(absOutDir, 'results.jsonl');
  const errorsPath = join(absOutDir, 'errors.jsonl');
  const summaryPath = join(absOutDir, 'summary.json');
  const runConfigPath = join(absOutDir, 'run-config.json');

  const priorResults = readJsonl(resultsPath);
  const completedIds = new Set(priorResults.filter(r => r.status === 'ok').map(r => r.custom_id));
  const pendingAll = validatedPlans.filter(p => !completedIds.has(p.item.custom_id));
  const targetBatch = limit && limit > 0 ? pendingAll.slice(0, limit) : pendingAll;

  if (dryRun) {
    const preview = {
      dryRun: true,
      jobName: manifest.jobName || 'batch-job',
      outDir: absOutDir,
      totalItems: items.length,
      alreadyCompleted: completedIds.size,
      pendingCount: pendingAll.length,
      scheduledCount: targetBatch.length,
      isolationMode: isolation.isolationMode,
      effectiveTotalConcurrency: isolation.effectiveTotalConcurrency,
      providerPlans: isolation.providerPlans,
      warnings: isolation.warnings,
      slots: isolation.slots.map(s => ({
        slotId: s.slotId,
        providerId: s.providerId,
        apiKeyMasked: s.apiKeyMasked,
        egressMode: s.egressMode,
        proxyRedacted: s.proxyRedacted,
        headerProfile: s.headerProfile.id,
        effectiveConcurrency: s.effectiveConcurrency
      })),
      sampleItems: targetBatch.slice(0, 5).map(p => ({
        custom_id: p.item.custom_id,
        providerId: p.preferredProviderId,
        modelChain: p.modelChain
      }))
    };
    return preview;
  }

function sanitizeManifestForPersistence(manifest) {
  const cleanSlots = list => (Array.isArray(list) ? list.map(s => {
    if (!s || typeof s !== 'object') return s;
    const copy = { ...s };
    delete copy.apiKey;
    if (copy.proxyUrl) copy.proxyUrl = redactProxyUrl(copy.proxyUrl);
    return copy;
  }) : list);
  const copy = { ...manifest };
  if (Array.isArray(copy.slots)) copy.slots = cleanSlots(copy.slots);
  if (Array.isArray(copy.fleet)) {
    copy.fleet = copy.fleet.map(entry => (entry && typeof entry === 'object'
      ? { ...entry, ...(Array.isArray(entry.slots) ? { slots: cleanSlots(entry.slots) } : {}) }
      : entry));
  }
  if (Array.isArray(copy.proxyUrls)) copy.proxyUrls = copy.proxyUrls.map(redactProxyUrl);
  return copy;
}

  // Persist sanitized run-config for zero-argument `resume`
  atomicWriteFile(runConfigPath, JSON.stringify({
    manifest: sanitizeManifestForPersistence(manifest),
    baseDir: resolve(baseDir),
    dataDir: dataDir ? resolve(dataDir) : null,
    trackBalance,
    isolationMode: isolation.isolationMode,
    perKeyConcurrency: perKeyConcurrency || manifest.perKeyConcurrency || policy.perKeyConcurrency,
    maxTotalConcurrency: maxTotalConcurrency || manifest.maxTotalConcurrency || policy.maxTotalConcurrency,
    maxTokensBudget: maxTokensBudget ?? manifest.maxTokensBudget ?? null,
    maxSpend: maxSpend ?? manifest.maxSpend ?? policy.defaultMaxSpend ?? null,
    timeoutMs: effectiveTimeoutMs,
    maxRetries
  }, null, 2) + '\n');

  const allSecrets = isolation.slots.map(s => s.apiKey);
  const slotRuntime = isolation.slots.map(slot => {
    const transport = createSlotTransport({
      proxyUrl: slot.proxyUrl,
      keepAlive: slot.keepAlive,
      maxSockets: slot.effectiveConcurrency + 2,
      fetchImplOverride
    });
    const controller = new AimdSlotController({
      maxConcurrency: slot.effectiveConcurrency,
      minConcurrency: policy.aimdMinConcurrency,
      recoveryStreak: policy.aimdRecoveryStreak,
      cooldownMs: policy.aimdCooldownMs
    });
    return {
      ...slot,
      transport,
      controller,
      inFlight: 0,
      nextAllowedAt: 0,
      stats: {
        requests: 0,
        succeeded: 0,
        failed: 0,
        rateLimitHits: 0,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        latenciesMs: []
      }
    };
  });

  // Per-provider gate for `shared-soft-isolated` mode so sibling keys never fire simultaneously
  const providerGates = new Map();
  for (const [pid, plan] of Object.entries(isolation.providerPlans)) {
    providerGates.set(pid, {
      siblingSerialize: plan.siblingSerialize,
      inFlight: 0,
      nextAllowedAt: 0,
      gapMinMs: plan.gapMinMs,
      gapMaxMs: plan.gapMaxMs
    });
  }

  const preBalances = {};
  const postBalances = {};

  const startedAt = Date.now();
  let runPromptTokens = 0;
  let runCompletionTokens = 0;
  let runTotalTokens = 0;
  let budgetStopped = false;
  let stopReason = null;

  try {
    if (trackBalance) {
      for (const s of slotRuntime) {
        preBalances[s.slotId] = await probeSlotBalance(s, providerBundles.get(s.providerId), {
          fetchImpl: s.transport.fetchImpl
        });
      }
    }

    const queue = [...targetBatch];
    const effectiveTokenBudget = maxTokensBudget ?? manifest.maxTokensBudget ?? null;
    const activeWorkers = new Set();

    function pickReadySlot(preferredProviderId, now) {
      const candidates = slotRuntime.filter(s => {
        if (preferredProviderId && manifest.strictProviderPin && s.providerId !== preferredProviderId) return false;
        if (!s.controller.isReady(s.inFlight, now)) return false;
        if (now < s.nextAllowedAt) return false;
        const gate = providerGates.get(s.providerId);
        if (gate?.siblingSerialize && (gate.inFlight > 0 || now < gate.nextAllowedAt)) return false;
        return true;
      });
      if (candidates.length === 0) return null;

      // Prefer matching provider when specified, otherwise weighted random across ready slots
      const matching = preferredProviderId
        ? candidates.filter(c => c.providerId === preferredProviderId)
        : candidates;
      const pool = matching.length > 0 ? matching : candidates;
      const totalWeight = pool.reduce((sum, s) => sum + (s.weight || 1), 0);
      let roll = randIntFn(0, Math.max(1, totalWeight));
      for (const slot of pool) {
        roll -= (slot.weight || 1);
        if (roll < 0) return slot;
      }
      return pool[0];
    }

    function nextWakeupMs(now) {
      let earliest = now + 200;
      for (const s of slotRuntime) {
        if (s.controller.exhausted) continue;
        if (s.controller.cooldownUntil > now) earliest = Math.min(earliest, s.controller.cooldownUntil);
        if (s.nextAllowedAt > now) earliest = Math.min(earliest, s.nextAllowedAt);
        const gate = providerGates.get(s.providerId);
        if (gate?.siblingSerialize && gate.nextAllowedAt > now) {
          earliest = Math.min(earliest, gate.nextAllowedAt);
        }
      }
      return Math.max(15, Math.min(500, earliest - now));
    }

    async function executeOne(plan, slot) {
      const bundle = providerBundles.get(slot.providerId);
      const { manifest: pManifest, adapter } = bundle;
      const chatPath = pManifest.endpoints?.chat || '/chat/completions';
      const url = /^https?:\/\//i.test(chatPath)
        ? chatPath
        : `${slot.baseUrl}${chatPath.startsWith('/') ? chatPath : '/' + chatPath}`;

      let messages = buildChatMessages(plan.item, manifest, baseDir);
      if (policy.sanitizeLocalPaths && manifest.sanitizeLocalPaths !== false) {
        messages = sanitizeMessagesPaths(messages);
      }

      const headers = buildProfileHeaders(slot.headerProfile, {
        apiKey: slot.apiKey,
        jsonBody: true,
        authHeader: pManifest.auth?.header || 'Authorization',
        authPrefix: pManifest.auth?.prefix ?? 'Bearer ',
        extraHeaders: slot.extraHeaders
      });

function resolveEffectiveMaxTokens(item, manifest, providerManifest) {
  const explicit = item.maxTokens !== undefined ? item.maxTokens : manifest.maxTokens;
  if (explicit !== undefined && explicit !== null && explicit !== 'auto') {
    const n = Number(explicit);
    if (Number.isFinite(n) && n > 0) return Math.floor(n);
  }
  const cal = providerManifest?.calibratedLimits;
  if (cal) {
    if (cal.omitMaxTokensSupported && cal.maxOutputTokens === null) return null;
    if (Number.isFinite(Number(cal.maxOutputTokens)) && Number(cal.maxOutputTokens) > 0) {
      return Math.floor(Number(cal.maxOutputTokens));
    }
  }
  // Default "auto" omits artificial low caps so reasoning and long-output models run to their full native capacity
  return null;
}

      const modelChain = plan.modelChain;
      let lastError = null;
      let succeededRecord = null;
      const effectiveMaxTokens = resolveEffectiveMaxTokens(plan.item, manifest, pManifest);
      const slotTimeoutMs = Number(
        timeoutMs ?? manifest.timeoutMs ?? pManifest?.calibratedLimits?.recommendedTimeoutMs ?? 240000
      );

      modelLoop:
      for (const model of modelChain) {
        for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
          const reqStart = Date.now();
          let body = {
            model,
            messages,
            ...(effectiveMaxTokens !== null ? { max_tokens: effectiveMaxTokens } : {}),
            temperature: plan.item.temperature ?? manifest.temperature ?? 0.3
          };
          if (plan.item.responseFormat || manifest.responseFormat) {
            body.response_format = plan.item.responseFormat || manifest.responseFormat;
          }
          if (typeof adapter.formatRequestBody === 'function') {
            body = adapter.formatRequestBody(body, { item: plan.item, manifest, slot, providerManifest: pManifest });
          }

          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), slotTimeoutMs);
          try {
            slot.stats.requests += 1;
            const res = await slot.transport.fetchImpl(url, {
              method: 'POST',
              headers,
              body: JSON.stringify(body),
              signal: controller.signal
            });
            const rawText = await res.text();
            const latencyMs = Date.now() - reqStart;

            if (res.ok) {
              const json = JSON.parse(rawText);
              const content = extractChatContent(json);
              const usage = json.usage || {};
              const promptTokens = Number(usage.prompt_tokens) || 0;
              const completionTokens = Number(usage.completion_tokens) || 0;
              const totalTokens = Number(usage.total_tokens) || (promptTokens + completionTokens);

              slot.controller.onSuccess();
              slot.stats.succeeded += 1;
              slot.stats.promptTokens += promptTokens;
              slot.stats.completionTokens += completionTokens;
              slot.stats.totalTokens += totalTokens;
              slot.stats.latenciesMs.push(latencyMs);

              runPromptTokens += promptTokens;
              runCompletionTokens += completionTokens;
              runTotalTokens += totalTokens;

              const structured = (manifest.taskType === 'structured' || manifest.responseFormat || plan.item.expectJson)
                ? tryParseJsonContent(content)
                : null;

              succeededRecord = {
                custom_id: plan.item.custom_id,
                status: 'ok',
                providerId: slot.providerId,
                slotId: slot.slotId,
                headerProfile: slot.headerProfile.id,
                egressMode: slot.egressMode,
                model: json.model || model,
                requestedModel: model,
                latencyMs,
                usage: { prompt_tokens: promptTokens, completion_tokens: completionTokens, total_tokens: totalTokens },
                content,
                ...(structured ? { jsonValid: structured.valid, parsedJson: structured.parsed } : {}),
                completedAt: new Date().toISOString()
              };
              break modelLoop;
            }

            const scrubbed = redactSecrets(rawText.slice(0, 500), allSecrets);
            if (isQuotaExhaustedError(res.status, rawText)) {
              slot.controller.onQuotaExhausted();
              slot.stats.failed += 1;
              return { ok: false, requeue: true, reason: `HTTP ${res.status} quota exhausted: ${scrubbed}` };
            }

            if (res.status === 429) {
              slot.stats.rateLimitHits += 1;
              const delay = slot.controller.onRateLimit(parseRetryAfterMs(res.headers));
              lastError = `HTTP 429 rate limited (backoff ${delay}ms): ${scrubbed}`;
              if (slotRuntime.some(other => other !== slot && !other.controller.exhausted && (!manifest.strictProviderPin || other.providerId === slot.providerId))) {
                return { ok: false, requeue: true, reason: lastError };
              }
              await sleep(delay);
              continue;
            }

            if (isTransientStatus(res.status) && attempt < maxRetries) {
              lastError = `HTTP ${res.status}: ${scrubbed}`;
              await sleep(Math.min(1000 * attempt, 5000));
              continue;
            }

            lastError = `HTTP ${res.status}: ${scrubbed}`;
            break;
          } catch (err) {
            lastError = redactSecrets(err.message || String(err), allSecrets);
            if (attempt < maxRetries) {
              await sleep(Math.min(800 * attempt, 4000));
              continue;
            }
          } finally {
            clearTimeout(timer);
          }
        }
      }

      if (succeededRecord) {
        // Persist outside the upstream HTTP retry loop so disk errors never trigger duplicate API calls
        appendJsonlSync(resultsPath, succeededRecord);
        return { ok: true, record: succeededRecord };
      }

      slot.stats.failed += 1;
      appendJsonlSync(errorsPath, {
        custom_id: plan.item.custom_id,
        status: 'error',
        providerId: slot.providerId,
        slotId: slot.slotId,
        modelChain,
        error: lastError || 'Unknown error',
        failedAt: new Date().toISOString()
      });
      return { ok: false, requeue: false, reason: lastError };
    }

    const requeueCounts = new Map();

    while (queue.length > 0 || activeWorkers.size > 0) {
      if (effectiveTokenBudget && runTotalTokens >= effectiveTokenBudget && !budgetStopped) {
        budgetStopped = true;
        stopReason = `Reached maxTokensBudget (${runTotalTokens} >= ${effectiveTokenBudget})`;
        queue.length = 0;
      }

      // Fail-fast any queued items whose eligible slots are all exhausted (prevents strictProviderPin deadlock)
      if (queue.length > 0) {
        for (let i = queue.length - 1; i >= 0; i -= 1) {
          const plan = queue[i];
          const eligible = manifest.strictProviderPin && plan.preferredProviderId
            ? slotRuntime.filter(s => s.providerId === plan.preferredProviderId)
            : slotRuntime;
          if (eligible.length === 0 || eligible.every(s => s.controller.exhausted)) {
            const reason = manifest.strictProviderPin && plan.preferredProviderId
              ? `All slots for pinned provider "${plan.preferredProviderId}" exhausted quota`
              : 'All active key slots exhausted quota (402/insufficient_quota)';
            stopReason = stopReason || reason;
            queue.splice(i, 1);
            appendJsonlSync(errorsPath, {
              custom_id: plan.item.custom_id,
              status: 'error',
              providerId: plan.preferredProviderId || null,
              error: reason,
              failedAt: new Date().toISOString()
            });
          }
        }
      }

      if (queue.length === 0 && activeWorkers.size > 0) {
        await Promise.allSettled([...activeWorkers]);
        continue;
      }

      let dispatched = false;
      while (queue.length > 0 && activeWorkers.size < isolation.effectiveTotalConcurrency) {
        const now = Date.now();
        let pickedIdx = -1;
        let slot = null;
        for (let qIdx = 0; qIdx < queue.length; qIdx += 1) {
          const candidateSlot = pickReadySlot(queue[qIdx].preferredProviderId, now);
          if (candidateSlot) {
            pickedIdx = qIdx;
            slot = candidateSlot;
            break;
          }
        }
        if (!slot || pickedIdx < 0) break;

        const nextPlan = queue.splice(pickedIdx, 1)[0];
        slot.inFlight += 1;
        const gate = providerGates.get(slot.providerId);
        if (gate) gate.inFlight += 1;

        const jitter = randomBetween(slot.gapMinMs, slot.gapMaxMs, randIntFn);
        slot.nextAllowedAt = now + jitter;
        if (gate?.siblingSerialize) {
          gate.nextAllowedAt = now + randomBetween(gate.gapMinMs, gate.gapMaxMs, randIntFn);
        }

        const p = (async () => {
          try {
            const outcome = await executeOne(nextPlan, slot);
            if (!outcome.ok && outcome.requeue) {
              const count = (requeueCounts.get(nextPlan.item.custom_id) || 0) + 1;
              requeueCounts.set(nextPlan.item.custom_id, count);
              if (count <= Math.max(3, slotRuntime.length * 2)) {
                queue.push(nextPlan);
              } else {
                appendJsonlSync(errorsPath, {
                  custom_id: nextPlan.item.custom_id,
                  status: 'error',
                  error: `Exceeded failover requeue limit: ${outcome.reason}`,
                  failedAt: new Date().toISOString()
                });
              }
            }
          } finally {
            slot.inFlight -= 1;
            const doneAt = Date.now();
            if (gate) {
              gate.inFlight -= 1;
              if (gate.siblingSerialize) {
                gate.nextAllowedAt = Math.max(
                  gate.nextAllowedAt,
                  doneAt + randomBetween(gate.gapMinMs, gate.gapMaxMs, randIntFn)
                );
              }
            }
          }
        })();

        activeWorkers.add(p);
        p.finally(() => activeWorkers.delete(p));
        dispatched = true;
      }

      if (!dispatched && (queue.length > 0 || activeWorkers.size > 0)) {
        const waitMs = nextWakeupMs(Date.now());
        if (activeWorkers.size > 0) {
          await Promise.race([...activeWorkers, sleep(waitMs)]);
        } else {
          await sleep(waitMs);
        }
      }
    }

    if (trackBalance) {
      for (const s of slotRuntime) {
        postBalances[s.slotId] = await probeSlotBalance(s, providerBundles.get(s.providerId), {
          fetchImpl: s.transport.fetchImpl
        });
      }
    }
  } finally {
    for (const s of slotRuntime) s.transport.close();
  }

  const elapsedMs = Math.max(1, Date.now() - startedAt);
  const allResults = readJsonl(resultsPath);
  const allErrors = readJsonl(errorsPath);
  const uniqueOkIds = new Set(allResults.filter(r => r.status === 'ok').map(r => r.custom_id));
  const allLatencies = slotRuntime.flatMap(s => s.stats.latenciesMs);
  const byModel = {};
  for (const r of allResults) {
    if (r.status !== 'ok') continue;
    const m = r.requestedModel || r.model || 'unknown';
    if (!byModel[m]) byModel[m] = { count: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 };
    byModel[m].count += 1;
    byModel[m].promptTokens += Number(r.usage?.prompt_tokens) || 0;
    byModel[m].completionTokens += Number(r.usage?.completion_tokens) || 0;
    byModel[m].totalTokens += Number(r.usage?.total_tokens) || 0;
  }

  const balanceDelta = {};
  if (trackBalance) {
    for (const s of slotRuntime) {
      const before = preBalances[s.slotId]?.totalRemain;
      const after = postBalances[s.slotId]?.totalRemain;
      balanceDelta[s.slotId] = {
        currency: preBalances[s.slotId]?.currency || postBalances[s.slotId]?.currency || 'USD',
        before: before ?? null,
        after: after ?? null,
        spent: (typeof before === 'number' && typeof after === 'number')
          ? Number((before - after).toFixed(6))
          : null
      };
    }
  }

  const summary = {
    jobName: manifest.jobName || 'batch-job',
    outDir: absOutDir,
    status: uniqueOkIds.size === items.length ? 'completed' : (stopReason ? 'stopped' : 'partial'),
    stopReason,
    totalItems: items.length,
    completedItems: uniqueOkIds.size,
    remainingItems: Math.max(0, items.length - uniqueOkIds.size),
    errorCount: allErrors.length,
    thisRunScheduled: targetBatch.length,
    elapsedMs,
    throughput: {
      rpm: Number(((allLatencies.length / elapsedMs) * 60000).toFixed(2)),
      outputTokensPerSec: Number(((runCompletionTokens / elapsedMs) * 1000).toFixed(2)),
      totalTokensPerSec: Number(((runTotalTokens / elapsedMs) * 1000).toFixed(2)),
      p50LatencyMs: percentile(allLatencies, 50),
      p95LatencyMs: percentile(allLatencies, 95)
    },
    tokensThisRun: {
      prompt: runPromptTokens,
      completion: runCompletionTokens,
      total: runTotalTokens
    },
    isolationMode: isolation.isolationMode,
    effectiveTotalConcurrency: isolation.effectiveTotalConcurrency,
    providerPlans: isolation.providerPlans,
    warnings: isolation.warnings,
    byModel,
    slots: slotRuntime.map(s => ({
      slotId: s.slotId,
      providerId: s.providerId,
      apiKeyMasked: s.apiKeyMasked,
      egressMode: s.egressMode,
      proxyRedacted: s.proxyRedacted,
      headerProfile: s.headerProfile.id,
      exhausted: s.controller.exhausted,
      finalAimdLimit: s.controller.currentLimit,
      requests: s.stats.requests,
      succeeded: s.stats.succeeded,
      failed: s.stats.failed,
      rateLimitHits: s.stats.rateLimitHits,
      totalTokens: s.stats.totalTokens
    })),
    ...(trackBalance ? { balanceDelta } : {}),
    updatedAt: new Date().toISOString()
  };

  atomicWriteFile(summaryPath, JSON.stringify(summary, null, 2) + '\n');
  return summary;
}
