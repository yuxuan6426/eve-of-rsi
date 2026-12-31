export const DEFAULT_POLICY = {
  defaultPreset: 'general',
  requirePureChineseIds: false,
  requireEvenFigures: false,
  defaultArchiveMode: 'minimal',
  stripHeadersAndMeta: true,
  extraBannedTerms: []
};

export const VALID_PRESETS = new Set(['handout', 'paper', 'spec', 'general']);

export function resolvePolicy(rules = {}) {
  const policy = {
    ...DEFAULT_POLICY,
    extraBannedTerms: [...DEFAULT_POLICY.extraBannedTerms]
  };
  if (!rules || typeof rules !== 'object') return policy;

  const entries = Object.entries(rules).sort(([a], [b]) => a.localeCompare(b));
  for (const [, r] of entries) {
    if (!r || typeof r !== 'object') continue;
    if (r.defaultPreset !== undefined) {
      if (!VALID_PRESETS.has(r.defaultPreset)) {
        throw new Error(`Invalid defaultPreset rule: ${String(r.defaultPreset)}`);
      }
      policy.defaultPreset = r.defaultPreset;
    }
    if (r.requirePureChineseIds !== undefined) {
      if (typeof r.requirePureChineseIds !== 'boolean') {
        throw new Error('requirePureChineseIds must be boolean');
      }
      policy.requirePureChineseIds = r.requirePureChineseIds;
    }
    if (r.requireEvenFigures !== undefined) {
      if (typeof r.requireEvenFigures !== 'boolean') {
        throw new Error('requireEvenFigures must be boolean');
      }
      policy.requireEvenFigures = r.requireEvenFigures;
    }
    if (r.defaultArchiveMode !== undefined) {
      if (r.defaultArchiveMode !== 'minimal' && r.defaultArchiveMode !== 'keep-workspace') {
        throw new Error(`Invalid defaultArchiveMode rule: ${String(r.defaultArchiveMode)}`);
      }
      policy.defaultArchiveMode = r.defaultArchiveMode;
    }
    if (r.stripHeadersAndMeta !== undefined) {
      if (typeof r.stripHeadersAndMeta !== 'boolean') {
        throw new Error('stripHeadersAndMeta must be boolean');
      }
      policy.stripHeadersAndMeta = r.stripHeadersAndMeta;
    }
    if (r.extraBannedTerms !== undefined) {
      if (!Array.isArray(r.extraBannedTerms) || !r.extraBannedTerms.every(x => typeof x === 'string' && x.trim().length > 0)) {
        throw new Error('extraBannedTerms must be a non-empty string array');
      }
      for (const term of r.extraBannedTerms) {
        if (!policy.extraBannedTerms.includes(term)) policy.extraBannedTerms.push(term);
      }
    }
  }
  return policy;
}
