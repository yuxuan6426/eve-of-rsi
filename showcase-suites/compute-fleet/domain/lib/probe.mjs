import { redactSecrets } from './env.mjs';
import { buildProfileHeaders } from './headers.mjs';
import { planFleetIsolation } from './isolation.mjs';
import { resolvePolicy } from './policy.mjs';
import { loadProvider, resolveProviderSlots } from './providers.mjs';
import { createSlotTransport } from './proxy.mjs';

async function fetchJson(url, headers, { fetchImpl, timeoutMs = 15000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  try {
    const res = await fetchImpl(url, { method: 'GET', headers, signal: controller.signal });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* plain text */ }
    return { ok: res.ok, status: res.status, latencyMs: Date.now() - started, json, text };
  } finally {
    clearTimeout(timer);
  }
}

export async function probeSlotBalance(slot, providerBundle, { fetchImpl, timeoutMs = 15000 } = {}) {
  const { manifest, adapter } = providerBundle;
  const balancePath = manifest.endpoints?.balance;
  if (!balancePath) {
    return { supported: false, totalRemain: null, currency: manifest.currency || 'USD' };
  }
  const url = /^https?:\/\//i.test(balancePath)
    ? balancePath
    : `${slot.baseUrl}${balancePath.startsWith('/') ? balancePath : '/' + balancePath}`;
  const headers = buildProfileHeaders(slot.headerProfile, {
    apiKey: slot.apiKey,
    authHeader: manifest.auth?.header || 'Authorization',
    authPrefix: manifest.auth?.prefix ?? 'Bearer ',
    extraHeaders: slot.extraHeaders
  });
  const tryOnce = async activeFetch => {
    const res = await fetchJson(url, headers, { fetchImpl: activeFetch, timeoutMs });
    if (!res.ok) {
      return {
        supported: true,
        ok: false,
        status: res.status,
        latencyMs: res.latencyMs,
        error: redactSecrets(res.text.slice(0, 240), slot.apiKey)
      };
    }
    const parsed = typeof adapter.parseBalanceResponse === 'function'
      ? adapter.parseBalanceResponse(res.json, manifest)
      : { totalRemain: null, currency: manifest.currency || 'USD', raw: res.json };
    return {
      supported: true,
      ok: true,
      status: res.status,
      latencyMs: res.latencyMs,
      ...parsed
    };
  };
  try {
    return await tryOnce(fetchImpl);
  } catch (err) {
    // Retry once on a fresh non-keep-alive transport in case an idle keep-alive socket was reset by the server
    if (!slot.disableFreshRetry) {
      const fresh = createSlotTransport({ proxyUrl: slot.proxyUrl || null, keepAlive: false, maxSockets: 1 });
      try {
        return await tryOnce(fresh.fetchImpl);
      } catch (retryErr) {
        return {
          supported: true,
          ok: false,
          error: redactSecrets(retryErr.message, slot.apiKey)
        };
      } finally {
        fresh.close();
      }
    }
    return {
      supported: true,
      ok: false,
      error: redactSecrets(err.message, slot.apiKey)
    };
  }
}

export async function probeSlotModels(slot, providerBundle, { fetchImpl, timeoutMs = 15000, modelFilter } = {}) {
  const { manifest, adapter } = providerBundle;
  const modelsPath = manifest.endpoints?.models || '/models';
  const url = /^https?:\/\//i.test(modelsPath)
    ? modelsPath
    : `${slot.baseUrl}${modelsPath.startsWith('/') ? modelsPath : '/' + modelsPath}`;
  const headers = buildProfileHeaders(slot.headerProfile, {
    apiKey: slot.apiKey,
    authHeader: manifest.auth?.header || 'Authorization',
    authPrefix: manifest.auth?.prefix ?? 'Bearer ',
    extraHeaders: slot.extraHeaders
  });
  try {
    const res = await fetchJson(url, headers, { fetchImpl, timeoutMs });
    if (!res.ok) {
      return { ok: false, status: res.status, latencyMs: res.latencyMs, count: 0, models: [] };
    }
    const rawList = Array.isArray(res.json?.data)
      ? res.json.data
      : (Array.isArray(res.json) ? res.json : []);
    const allIds = rawList
      .map(item => (typeof item === 'string' ? item : (item?.id || item?.name || '')))
      .filter(Boolean)
      .sort();
    const rx = modelFilter ? new RegExp(modelFilter, 'i') : null;
    const matched = rx ? allIds.filter(id => rx.test(id)) : allIds;
    const classified = typeof adapter.classifyModels === 'function'
      ? adapter.classifyModels(allIds, manifest)
      : { vision: allIds.filter(id => /vl|vision|omni/i.test(id)), total: allIds.length };
    return {
      ok: true,
      status: res.status,
      latencyMs: res.latencyMs,
      totalCount: allIds.length,
      matchedCount: matched.length,
      sample: matched.slice(0, 40),
      classified
    };
  } catch (err) {
    return { ok: false, error: redactSecrets(err.message, slot.apiKey), count: 0, models: [] };
  }
}

export async function probeFleet({
  providerId,
  fleetProviders,
  slotConfigs,
  envFile,
  envVars,
  proxyUrls,
  dataDir,
  rules = {},
  isolationMode,
  includeModels = false,
  modelFilter = null,
  fetchImplOverride = null,
  env = process.env,
  allowWindowsRegistry = true
} = {}) {
  const policy = resolvePolicy(rules);
  const targets = Array.isArray(fleetProviders) && fleetProviders.length > 0
    ? fleetProviders
    : [{ providerId, slots: slotConfigs, envFile, envVars, proxyUrls }];

  const bundles = new Map();
  const allSlots = [];
  const missingSlots = [];

  for (const target of targets) {
    const bundle = await loadProvider(target.providerId, { dataDir });
    bundles.set(bundle.manifest.id, bundle);
    const { slots, missing } = resolveProviderSlots(bundle.manifest, {
      slotConfigs: target.slots,
      envFile: target.envFile || envFile,
      envVars: target.envVars || envVars,
      proxyUrls: target.proxyUrls || proxyUrls,
      env,
      allowWindowsRegistry
    });
    allSlots.push(...slots);
    missingSlots.push(...missing.map(m => ({ providerId: bundle.manifest.id, ...m })));
  }

  if (allSlots.length === 0) {
    return {
      ok: false,
      errorCode: 'NO_ACTIVE_SLOTS',
      message: 'No API keys resolved for requested provider(s)',
      missingSlots
    };
  }

  const isolation = planFleetIsolation(allSlots, {
    isolationMode: isolationMode || policy.isolationMode,
    perKeyConcurrency: policy.perKeyConcurrency,
    maxTotalConcurrency: policy.maxTotalConcurrency,
    minJitterMs: policy.minJitterMs,
    maxJitterMs: policy.maxJitterMs,
    sharedGapMinMs: policy.sharedGapMinMs,
    sharedGapMaxMs: policy.sharedGapMaxMs,
    headerProfileMode: policy.headerProfileMode
  });

  const slotReports = [];
  const modelCatalogs = {};

  for (const slot of isolation.slots) {
    const bundle = bundles.get(slot.providerId);
    const transport = createSlotTransport({
      proxyUrl: slot.proxyUrl,
      keepAlive: slot.keepAlive,
      maxSockets: slot.effectiveConcurrency + 1,
      fetchImplOverride
    });
    try {
      const balance = await probeSlotBalance(slot, bundle, { fetchImpl: transport.fetchImpl });
      if (includeModels && (!modelCatalogs[slot.providerId] || !modelCatalogs[slot.providerId].ok)) {
        modelCatalogs[slot.providerId] = await probeSlotModels(slot, bundle, {
          fetchImpl: transport.fetchImpl,
          modelFilter
        });
      }
      slotReports.push({
        slotId: slot.slotId,
        label: slot.label,
        providerId: slot.providerId,
        baseUrl: slot.baseUrl,
        apiKeyMasked: slot.apiKeyMasked,
        keySource: slot.keySource,
        egressMode: slot.egressMode,
        proxyRedacted: slot.proxyRedacted,
        headerProfile: slot.headerProfile.id,
        effectiveConcurrency: slot.effectiveConcurrency,
        balance
      });
    } finally {
      transport.close();
    }
  }

  return {
    ok: slotReports.some(r => !r.balance.supported || r.balance.ok),
    checkedAt: new Date().toISOString(),
    isolationMode: isolation.isolationMode,
    effectiveTotalConcurrency: isolation.effectiveTotalConcurrency,
    providerPlans: isolation.providerPlans,
    warnings: isolation.warnings,
    slots: slotReports,
    missingSlots,
    ...(includeModels ? { models: modelCatalogs } : {})
  };
}
