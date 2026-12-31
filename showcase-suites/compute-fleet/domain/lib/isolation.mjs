import { allocateSlotHeaderProfiles } from './headers.mjs';
import { PolicyViolationError } from './policy.mjs';
import { normalizeProxyUrl, redactProxyUrl } from './proxy.mjs';

export function planFleetIsolation(slots, {
  isolationMode = 'auto',
  perKeyConcurrency = 2,
  maxTotalConcurrency = 16,
  minJitterMs = 350,
  maxJitterMs = 1400,
  sharedGapMinMs = 900,
  sharedGapMaxMs = 2400,
  headerProfileMode = 'per-slot',
  randIntFn
} = {}) {
  if (!Array.isArray(slots) || slots.length === 0) {
    throw new PolicyViolationError('No active key slots configured for fleet execution', 'NO_ACTIVE_SLOTS');
  }

  const seenSlotIds = new Set();
  for (const slot of slots) {
    if (!slot.slotId || seenSlotIds.has(slot.slotId)) {
      throw new PolicyViolationError(`Duplicate or empty slotId "${slot.slotId}"`, 'DUPLICATE_SLOT_ID');
    }
    seenSlotIds.add(slot.slotId);
  }

  const byProvider = new Map();
  for (const slot of slots) {
    const pid = slot.providerId;
    if (!byProvider.has(pid)) byProvider.set(pid, []);
    byProvider.get(pid).push(slot);
  }

  const providerPlans = {};
  const plannedSlots = [];
  const warnings = [];

  for (const [providerId, group] of byProvider.entries()) {
    const profileMap = allocateSlotHeaderProfiles(
      group.map(s => s.slotId),
      { mode: headerProfileMode, randIntFn }
    );

    const normalizedProxies = group.map(s => (s.proxyUrl ? normalizeProxyUrl(s.proxyUrl) : null));
    const configuredProxies = normalizedProxies.filter(Boolean);
    const uniqueProxies = new Set(configuredProxies);
    const hasDuplicateProxy = uniqueProxies.size < configuredProxies.length;
    const allHaveDistinctProxies = configuredProxies.length === group.length && !hasDuplicateProxy;

    let egressMode = 'single-slot';
    let siblingSerialize = false;
    let effectivePerKeyCap = perKeyConcurrency;
    let gapMinMs = minJitterMs;
    let gapMaxMs = maxJitterMs;
    let keepAlive = true;

    if (group.length >= 2) {
      if (hasDuplicateProxy && isolationMode !== 'soft') {
        throw new PolicyViolationError(
          `Provider "${providerId}" has multiple key slots bound to the same proxy URL; assign distinct proxies per slot or switch to soft isolation.`,
          'DUPLICATE_SLOT_PROXY'
        );
      }

      if (allHaveDistinctProxies && isolationMode !== 'soft') {
        egressMode = 'distinct-proxies';
        siblingSerialize = false;
        effectivePerKeyCap = perKeyConcurrency;
        gapMinMs = minJitterMs;
        gapMaxMs = maxJitterMs;
        keepAlive = true;
      } else if (isolationMode === 'strict-proxy') {
        throw new PolicyViolationError(
          `Provider "${providerId}" has ${group.length} active key slots without distinct per-slot proxies (isolationMode=strict-proxy).`,
          'DISTINCT_PROXY_REQUIRED'
        );
      } else {
        egressMode = 'shared-soft-isolated';
        siblingSerialize = true;
        effectivePerKeyCap = 1;
        gapMinMs = Math.max(minJitterMs, sharedGapMinMs);
        gapMaxMs = Math.max(gapMinMs, sharedGapMaxMs);
        keepAlive = false;
        warnings.push(
          `Provider "${providerId}" has ${group.length} slots sharing egress; engaged enhanced soft-isolation (per-slot concurrency=1, serialized cross-slot dispatch with ${gapMinMs}-${gapMaxMs}ms randomized gap, mutually exclusive client profiles, isolated sockets). Bind distinct proxyUrl per slot to unlock parallel per-slot egress.`
        );
      }
    } else if (configuredProxies.length === 1) {
      egressMode = 'single-slot-proxy';
    } else {
      egressMode = 'single-slot-direct';
    }

    providerPlans[providerId] = {
      providerId,
      slotCount: group.length,
      egressMode,
      siblingSerialize,
      effectivePerKeyCap,
      gapMinMs,
      gapMaxMs
    };

    group.forEach((slot, idx) => {
      const proxyUrl = normalizedProxies[idx];
      const requestedSlotCap = Number(slot.maxConcurrency);
      const slotCap = siblingSerialize
        ? 1
        : (Number.isInteger(requestedSlotCap) && requestedSlotCap >= 1
          ? Math.min(16, requestedSlotCap)
          : effectivePerKeyCap);
      const headerProfile = profileMap.get(slot.slotId);
      plannedSlots.push({
        ...slot,
        proxyUrl,
        proxyRedacted: proxyUrl ? redactProxyUrl(proxyUrl) : null,
        headerProfile,
        effectiveConcurrency: slotCap,
        egressMode,
        siblingSerialize,
        keepAlive,
        gapMinMs,
        gapMaxMs
      });
    });
  }

  const rawTotalCap = Object.values(providerPlans).reduce((sum, pPlan) => {
    if (pPlan.siblingSerialize) return sum + 1;
    return sum + plannedSlots
      .filter(s => s.providerId === pPlan.providerId)
      .reduce((acc, s) => acc + s.effectiveConcurrency, 0);
  }, 0);
  const effectiveTotalConcurrency = Math.max(1, Math.min(maxTotalConcurrency, rawTotalCap));

  return {
    isolationMode,
    effectiveTotalConcurrency,
    providerPlans,
    slots: plannedSlots,
    warnings
  };
}
