import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { redactSecrets } from './env.mjs';
import { buildProfileHeaders } from './headers.mjs';
import { planFleetIsolation } from './isolation.mjs';
import { resolvePolicy } from './policy.mjs';
import { probeSlotBalance, probeSlotModels } from './probe.mjs';
import { loadProvider, resolveProviderSlots } from './providers.mjs';
import { createSlotTransport } from './proxy.mjs';

const DEFAULT_OUTPUT_LADDER = [null, 32768, 16384, 8192, 4096];

async function postChatProbe(url, headers, body, { fetchImpl, timeoutMs = 45000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* ignore */ }
    return { ok: res.ok, status: res.status, latencyMs: Date.now() - started, json, text };
  } catch (err) {
    return { ok: false, status: 0, latencyMs: Date.now() - started, error: err.message || String(err), text: '' };
  } finally {
    clearTimeout(timer);
  }
}

function pickCalibrationModel(manifest, modelsReport, explicitModel) {
  if (explicitModel) return explicitModel;
  const rec = manifest.recommendedModels?.text?.[0]
    || manifest.recommendedModels?.structured?.[0]
    || modelsReport?.sample?.[0]
    || null;
  return rec;
}

function upsertCalibrationInOkf(okfPath, summary) {
  const markerStart = '<!-- compute-fleet:calibration:start -->';
  const markerEnd = '<!-- compute-fleet:calibration:end -->';
  const lines = [
    markerStart,
    '## 实测校准口径（自动回写）',
    '',
    `- **校准时间**：\`${summary.verifiedAt}\`（模式：\`${summary.mode}\`）`,
    `- **探针模型**：\`${summary.model || 'n/a'}\``,
    `- **默认输出上限策略**：${summary.maxOutputTokens === null ? '支持省略 `max_tokens`（释放模型原生完整输出上限）' : `最大可接受 \`max_tokens = ${summary.maxOutputTokens}\``}`,
    `- **实测推荐超时**：\`${summary.recommendedTimeoutMs}ms\`（短探针延迟 \`${summary.chatLatencyMs ?? 'n/a'}ms\`）`,
    `- **安全并发建议**：单 Key \`${summary.safeConcurrency}\`${summary.stressResult ? `（阶梯压测最高无 429 并发：\`${summary.stressResult.maxCleanConcurrency}\`，首遇限流：\`${summary.stressResult.firstRateLimitAt ?? '未触发'}\`）` : '（温和校准未做压测，可传 `--mode stress` 探顶）'}`,
    `- **JSON 模式实测**：${summary.structuredJsonSupported ? '支持 `response_format: json_object`' : '未通过或不支持 `json_object`'}`,
    ...(summary.docReconciliationNotes?.length
      ? [`- **文档口径核对**：${summary.docReconciliationNotes.join('；')}`]
      : []),
    markerEnd
  ].join('\n');

  const existing = existsSync(okfPath) ? readFileSync(okfPath, 'utf8') : `# ${summary.providerId} 平台隔离档案\n`;
  const startIdx = existing.indexOf(markerStart);
  const endIdx = existing.indexOf(markerEnd);
  let next;
  if (startIdx >= 0 && endIdx > startIdx) {
    next = existing.slice(0, startIdx) + lines + existing.slice(endIdx + markerEnd.length);
  } else {
    next = existing.trimEnd() + '\n\n' + lines + '\n';
  }
  writeFileSync(okfPath, next, 'utf8');
}

export async function calibrateProvider({
  providerId,
  mode = 'gentle',
  model = null,
  maxStressConcurrency = 8,
  docMaxConcurrency = null,
  docTimeoutMs = null,
  docMaxOutputTokens = null,
  writeBack = true,
  dataDir,
  envFile,
  envVars,
  proxyUrls,
  rules = {},
  env = process.env,
  allowWindowsRegistry = true,
  fetchImplOverride = null
} = {}) {
  const policy = resolvePolicy(rules);
  const bundle = await loadProvider(providerId, { dataDir });
  const { manifest, adapter } = bundle;
  const { slots, missing } = resolveProviderSlots(manifest, {
    envFile,
    envVars,
    proxyUrls,
    env,
    allowWindowsRegistry
  });
  if (slots.length === 0) {
    return { ok: false, errorCode: 'NO_ACTIVE_SLOTS', providerId: manifest.id, missing };
  }

  const isolation = planFleetIsolation([slots[0]], {
    isolationMode: policy.isolationMode,
    perKeyConcurrency: Math.max(policy.perKeyConcurrency, maxStressConcurrency),
    headerProfileMode: policy.headerProfileMode
  });
  const slot = isolation.slots[0];
  const transport = createSlotTransport({
    proxyUrl: slot.proxyUrl,
    keepAlive: true,
    maxSockets: Math.max(4, maxStressConcurrency + 2),
    fetchImplOverride
  });

  try {
    const balance = await probeSlotBalance(slot, bundle, { fetchImpl: transport.fetchImpl });
    const modelsReport = await probeSlotModels(slot, bundle, { fetchImpl: transport.fetchImpl });
    const targetModel = pickCalibrationModel(manifest, modelsReport, model);
    if (!targetModel) {
      return {
        ok: false,
        errorCode: 'NO_CALIBRATION_MODEL',
        providerId: manifest.id,
        balance,
        modelsReport
      };
    }

    const chatPath = manifest.endpoints?.chat || '/chat/completions';
    const chatUrl = /^https?:\/\//i.test(chatPath)
      ? chatPath
      : `${slot.baseUrl}${chatPath.startsWith('/') ? chatPath : '/' + chatPath}`;
    const headers = buildProfileHeaders(slot.headerProfile, {
      apiKey: slot.apiKey,
      jsonBody: true,
      authHeader: manifest.auth?.header || 'Authorization',
      authPrefix: manifest.auth?.prefix ?? 'Bearer ',
      extraHeaders: slot.extraHeaders
    });

    const buildBody = (overrides = {}) => {
      const base = {
        model: targetModel,
        messages: [{ role: 'user', content: 'Reply with OK only.' }],
        temperature: 0,
        ...overrides
      };
      return typeof adapter.formatRequestBody === 'function'
        ? adapter.formatRequestBody(base, { item: { enableThinking: false }, manifest, slot, providerManifest: manifest })
        : base;
    };

    // 1. Output-cap ladder: verify omitting max_tokens OR highest accepted max_tokens so long models run unclipped
    let acceptedMaxOutput = 4096;
    let omitMaxTokensAccepted = false;
    let chatLatencyMs = null;
    const ladderAttempts = [];

    for (const cap of DEFAULT_OUTPUT_LADDER) {
      const body = cap === null ? buildBody() : buildBody({ max_tokens: cap });
      const res = await postChatProbe(chatUrl, headers, body, { fetchImpl: transport.fetchImpl });
      ladderAttempts.push({
        maxTokens: cap === null ? 'omitted' : cap,
        ok: res.ok,
        status: res.status,
        latencyMs: res.latencyMs
      });
      if (res.ok) {
        chatLatencyMs = chatLatencyMs ?? res.latencyMs;
        if (cap === null) {
          omitMaxTokensAccepted = true;
          acceptedMaxOutput = null;
        } else {
          acceptedMaxOutput = cap;
        }
        break;
      }
      if (res.status === 401 || res.status === 402 || res.status === 403) break;
    }

    // 2. Structured JSON mode check
    const jsonRes = await postChatProbe(
      chatUrl,
      headers,
      buildBody({
        messages: [{ role: 'user', content: 'Return JSON {"ok":true} only.' }],
        response_format: { type: 'json_object' },
        ...(acceptedMaxOutput ? { max_tokens: Math.min(acceptedMaxOutput, 512) } : {})
      }),
      { fetchImpl: transport.fetchImpl }
    );
    const structuredJsonSupported = Boolean(jsonRes.ok);

    // 3. Optional step-up concurrency probe (--mode stress): 2 -> 4 -> 8, stop immediately at first HTTP 429
    let stressResult = null;
    let safeConcurrency = Math.min(policy.perKeyConcurrency, docMaxConcurrency || policy.perKeyConcurrency);
    if (mode === 'stress') {
      const levels = [2, 4, 8].filter(n => n <= Math.max(2, Number(maxStressConcurrency) || 8));
      let maxClean = 1;
      let firstRateLimitAt = null;
      const steps = [];
      for (const level of levels) {
        const batch = await Promise.all(
          Array.from({ length: level }, () => postChatProbe(
            chatUrl,
            headers,
            buildBody({ ...(acceptedMaxOutput ? { max_tokens: Math.min(acceptedMaxOutput, 64) } : {}) }),
            { fetchImpl: transport.fetchImpl }
          ))
        );
        const hit429 = batch.some(r => r.status === 429);
        const allOk = batch.every(r => r.ok);
        const maxMs = Math.max(...batch.map(r => r.latencyMs));
        steps.push({ level, allOk, hit429, maxLatencyMs: maxMs });
        if (hit429) {
          firstRateLimitAt = level;
          break;
        }
        if (allOk) maxClean = level;
        else break;
      }
      stressResult = { maxCleanConcurrency: maxClean, firstRateLimitAt, steps };
      safeConcurrency = maxClean;
    }

    // Reconcile measured calibration against documented limits
    const recommendedTimeoutMs = Math.max(
      240000,
      Number(docTimeoutMs) || 0,
      chatLatencyMs ? Math.min(360000, Math.max(240000, chatLatencyMs * 40)) : 240000
    );

    const docReconciliationNotes = [];
    if (docMaxOutputTokens && acceptedMaxOutput !== null && acceptedMaxOutput < docMaxOutputTokens) {
      docReconciliationNotes.push(`文档标称 max_tokens=${docMaxOutputTokens}，实测接口最大接受 ${acceptedMaxOutput}`);
    }
    if (docMaxConcurrency && stressResult && stressResult.maxCleanConcurrency < docMaxConcurrency) {
      docReconciliationNotes.push(`文档标称并发=${docMaxConcurrency}，实测无 429 稳定并发为 ${stressResult.maxCleanConcurrency}`);
    }
    if (docReconciliationNotes.length === 0) {
      docReconciliationNotes.push('实测接口行为与文档口径一致，可按校准上限满额释放模型输出');
    }

    const verifiedAt = new Date().toISOString();
    const calibratedLimits = {
      verifiedAt,
      mode,
      model: targetModel,
      omitMaxTokensSupported: omitMaxTokensAccepted,
      maxOutputTokens: acceptedMaxOutput,
      recommendedTimeoutMs,
      safeConcurrency,
      structuredJsonSupported,
      chatLatencyMs,
      ...(docTimeoutMs || docMaxConcurrency || docMaxOutputTokens ? {
        docLimits: {
          ...(docTimeoutMs ? { timeoutMs: Number(docTimeoutMs) } : {}),
          ...(docMaxConcurrency ? { maxConcurrency: Number(docMaxConcurrency) } : {}),
          ...(docMaxOutputTokens ? { maxOutputTokens: Number(docMaxOutputTokens) } : {})
        }
      } : {}),
      ...(stressResult ? { stressResult } : {})
    };

    const writeTargetDir = manifest.userDir || manifest.dir;
    let persistedPaths = null;
    if (writeBack && writeTargetDir && existsSync(join(writeTargetDir, 'provider.json'))) {
      const diskManifest = JSON.parse(readFileSync(join(writeTargetDir, 'provider.json'), 'utf8'));
      diskManifest.calibratedLimits = calibratedLimits;
      diskManifest.capabilities = {
        ...(diskManifest.capabilities || {}),
        structuredJson: structuredJsonSupported,
        balanceProbe: Boolean(balance.supported && balance.ok)
      };
      writeFileSync(join(writeTargetDir, 'provider.json'), JSON.stringify(diskManifest, null, 2) + '\n', 'utf8');
      const okfPath = join(writeTargetDir, 'okf.md');
      upsertCalibrationInOkf(okfPath, {
        providerId: manifest.id,
        ...calibratedLimits,
        docReconciliationNotes
      });
      persistedPaths = {
        providerJson: join(writeTargetDir, 'provider.json'),
        okfMd: okfPath
      };
    }

    return {
      ok: ladderAttempts.some(a => a.ok),
      providerId: manifest.id,
      model: targetModel,
      balance,
      modelsCount: modelsReport.totalCount || 0,
      ladderAttempts,
      calibratedLimits,
      docReconciliationNotes,
      persistedPaths
    };
  } catch (err) {
    return {
      ok: false,
      providerId: manifest.id,
      error: redactSecrets(err.message || String(err), slot.apiKey)
    };
  } finally {
    transport.close();
  }
}
