function toFiniteNumber(val) {
  const n = Number(val);
  return Number.isFinite(n) ? Number(n.toFixed(6)) : null;
}

export function parseBalanceResponse(payload, manifest) {
  const data = payload?.data || payload || {};
  const giftRemain = toFiniteNumber(data.gift_remain);
  const rechargeRemain = toFiniteNumber(data.recharge_remain);
  const totalRemain = toFiniteNumber(data.total_remain) ?? (
    giftRemain !== null && rechargeRemain !== null
      ? Number((giftRemain + rechargeRemain).toFixed(6))
      : (giftRemain ?? rechargeRemain)
  );
  return {
    currency: manifest?.currency || 'CNY',
    giftRemain,
    rechargeRemain,
    totalRemain,
    code: payload?.code ?? 0,
    msg: payload?.msg ?? 'OK'
  };
}

export function classifyModels(modelIds = []) {
  const vision = modelIds.filter(id => /(?:^|[-_])vl(?:[-_]|$)|vision|4\.5v|omni/i.test(id));
  const reasoning = modelIds.filter(id => /r1|qwq|thinking/i.test(id));
  const imageGen = modelIds.filter(id => /image|hailuo|kling/i.test(id));
  return {
    total: modelIds.length,
    visionCount: vision.length,
    visionModels: vision.slice(0, 12),
    reasoningCount: reasoning.length,
    reasoningSample: reasoning.slice(0, 12),
    mediaCount: imageGen.length
  };
}

export function formatRequestBody(body, { item, manifest, slot } = {}) {
  const out = { ...body };
  const routeProvider = item?.routeProvider ?? manifest?.routeProvider ?? slot?.extraBody?.provider;
  if (routeProvider) out.provider = routeProvider;

  const enableThinking = item?.enableThinking ?? manifest?.enableThinking ?? slot?.extraBody?.enable_thinking;
  if (typeof enableThinking === 'boolean') out.enable_thinking = enableThinking;

  const extra = { ...(manifest?.extraBody || {}), ...(slot?.extraBody || {}), ...(item?.extraBody || {}) };
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}
