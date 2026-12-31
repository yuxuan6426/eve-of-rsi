export function parseBalanceResponse(payload, manifest) {
  const data = payload?.data || payload || {};
  const candidates = [
    data.total_remain,
    data.remaining,
    data.balance,
    data.available_balance,
    data.credits
  ];
  const found = candidates.map(Number).find(n => Number.isFinite(n));
  return {
    currency: manifest?.currency || 'USD',
    totalRemain: found !== undefined ? Number(found.toFixed(6)) : null,
    raw: payload
  };
}

export function classifyModels(modelIds = []) {
  const vision = modelIds.filter(id => /(?:^|[-_])vl(?:[-_]|$)|vision|omni|4o/i.test(id));
  return {
    total: modelIds.length,
    visionCount: vision.length,
    visionModels: vision.slice(0, 12)
  };
}

export function formatRequestBody(body, { item, manifest, slot } = {}) {
  const extra = { ...(manifest?.extraBody || {}), ...(slot?.extraBody || {}), ...(item?.extraBody || {}) };
  return { ...body, ...extra };
}
