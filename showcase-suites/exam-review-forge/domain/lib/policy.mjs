export const BASE_BANNED_TERMS = [
  'S级', 'A级', 'B级', 'C级', 'X级',
  'S 级', 'A 级', 'B 级', 'C 级', 'X 级',
  '撞库', '绝杀', '逆袭', '秒杀', '母题', '骨架', '套路', '硬核', '实锤', '雷区'
];

export const DEFAULT_POLICY = {
  defaultTrack: 'stem-physics',
  requireHundredPercentBanana: true,
  requirePureChineseIds: true,
  requireEvenOverviewFigures: false,
  defaultArchiveMode: 'minimal',
  extraBannedTerms: [],
  maxChunkChars: 11000
};

export function resolvePolicy(rules = {}) {
  const policy = {
    ...DEFAULT_POLICY,
    extraBannedTerms: [...DEFAULT_POLICY.extraBannedTerms]
  };
  if (!rules || typeof rules !== 'object') return policy;

  const entries = Object.entries(rules).sort(([a], [b]) => a.localeCompare(b));
  for (const [, r] of entries) {
    if (!r || typeof r !== 'object') continue;
    if (r.defaultTrack !== undefined) {
      if (r.defaultTrack !== 'stem-physics' && r.defaultTrack !== 'pedagogy-essay') {
        throw new Error(`Invalid defaultTrack rule: ${String(r.defaultTrack)}`);
      }
      policy.defaultTrack = r.defaultTrack;
    }
    if (r.requireHundredPercentBanana !== undefined) {
      if (typeof r.requireHundredPercentBanana !== 'boolean') {
        throw new Error('requireHundredPercentBanana must be boolean');
      }
      policy.requireHundredPercentBanana = r.requireHundredPercentBanana;
    }
    if (r.requirePureChineseIds !== undefined) {
      if (typeof r.requirePureChineseIds !== 'boolean') {
        throw new Error('requirePureChineseIds must be boolean');
      }
      policy.requirePureChineseIds = r.requirePureChineseIds;
    }
    if (r.requireEvenOverviewFigures !== undefined) {
      if (typeof r.requireEvenOverviewFigures !== 'boolean') {
        throw new Error('requireEvenOverviewFigures must be boolean');
      }
      policy.requireEvenOverviewFigures = r.requireEvenOverviewFigures;
    }
    if (r.defaultArchiveMode !== undefined) {
      if (r.defaultArchiveMode !== 'minimal' && r.defaultArchiveMode !== 'keep-workspace') {
        throw new Error(`Invalid defaultArchiveMode rule: ${String(r.defaultArchiveMode)}`);
      }
      policy.defaultArchiveMode = r.defaultArchiveMode;
    }
    if (r.extraBannedTerms !== undefined) {
      if (!Array.isArray(r.extraBannedTerms) || !r.extraBannedTerms.every(x => typeof x === 'string' && x.trim().length > 0)) {
        throw new Error('extraBannedTerms must be a non-empty string array');
      }
      for (const term of r.extraBannedTerms) {
        if (!policy.extraBannedTerms.includes(term)) policy.extraBannedTerms.push(term);
      }
    }
    if (r.maxChunkChars !== undefined) {
      if (!Number.isInteger(r.maxChunkChars) || r.maxChunkChars < 4000 || r.maxChunkChars > 24000) {
        throw new Error('maxChunkChars must be an integer in [4000, 24000]');
      }
      policy.maxChunkChars = r.maxChunkChars;
    }
  }
  return policy;
}

export function getEffectiveBannedTerms(policyOrRules = {}) {
  const p = policyOrRules && 'extraBannedTerms' in policyOrRules && 'defaultTrack' in policyOrRules
    ? policyOrRules
    : resolvePolicy(policyOrRules);
  return [...new Set([...BASE_BANNED_TERMS, ...(p.extraBannedTerms || [])])];
}
