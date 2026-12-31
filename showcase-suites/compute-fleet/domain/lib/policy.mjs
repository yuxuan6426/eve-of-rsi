export class PolicyViolationError extends Error {
  constructor(message, code = 'POLICY_VIOLATION') {
    super(message);
    this.name = 'PolicyViolationError';
    this.code = code;
  }
}

const VALID_ISOLATION_MODES = new Set(['auto', 'strict-proxy', 'soft']);
const VALID_HEADER_MODES = new Set(['per-slot', 'minimal', 'fixed']);

export function resolvePolicy(rules = {}) {
  const policy = {
    isolationMode: 'auto',
    perKeyConcurrency: 2,
    maxTotalConcurrency: 16,
    minJitterMs: 350,
    maxJitterMs: 1400,
    sharedGapMinMs: 900,
    sharedGapMaxMs: 2400,
    headerProfileMode: 'per-slot',
    sanitizeLocalPaths: true,
    blockedModelPatterns: [],
    aimdMinConcurrency: 1,
    aimdRecoveryStreak: 4,
    aimdCooldownMs: 3000,
    defaultMaxSpend: null
  };

  if (!rules || typeof rules !== 'object') return policy;

  for (const [ruleId, rule] of Object.entries(rules)) {
    if (!rule || typeof rule !== 'object') {
      throw new PolicyViolationError(`Invalid rule entry "${ruleId}": expected object`, 'INVALID_RULE');
    }
    if ('isolationMode' in rule) {
      if (!VALID_ISOLATION_MODES.has(rule.isolationMode)) {
        throw new PolicyViolationError(`Rule "${ruleId}": isolationMode must be auto|strict-proxy|soft`, 'INVALID_RULE');
      }
      policy.isolationMode = rule.isolationMode;
    }
    if ('perKeyConcurrency' in rule) {
      const n = Number(rule.perKeyConcurrency);
      if (!Number.isInteger(n) || n < 1 || n > 16) {
        throw new PolicyViolationError(`Rule "${ruleId}": perKeyConcurrency must be integer 1..16`, 'INVALID_RULE');
      }
      policy.perKeyConcurrency = n;
    }
    if ('maxTotalConcurrency' in rule) {
      const n = Number(rule.maxTotalConcurrency);
      if (!Number.isInteger(n) || n < 1 || n > 64) {
        throw new PolicyViolationError(`Rule "${ruleId}": maxTotalConcurrency must be integer 1..64`, 'INVALID_RULE');
      }
      policy.maxTotalConcurrency = n;
    }
    if ('minJitterMs' in rule) {
      const n = Number(rule.minJitterMs);
      if (!Number.isInteger(n) || n < 0 || n > 10000) {
        throw new PolicyViolationError(`Rule "${ruleId}": minJitterMs must be integer 0..10000`, 'INVALID_RULE');
      }
      policy.minJitterMs = n;
    }
    if ('maxJitterMs' in rule) {
      const n = Number(rule.maxJitterMs);
      if (!Number.isInteger(n) || n < 0 || n > 30000) {
        throw new PolicyViolationError(`Rule "${ruleId}": maxJitterMs must be integer 0..30000`, 'INVALID_RULE');
      }
      policy.maxJitterMs = n;
    }
    if ('sharedGapMinMs' in rule) {
      const n = Number(rule.sharedGapMinMs);
      if (!Number.isInteger(n) || n < 0 || n > 15000) {
        throw new PolicyViolationError(`Rule "${ruleId}": sharedGapMinMs must be integer 0..15000`, 'INVALID_RULE');
      }
      policy.sharedGapMinMs = n;
    }
    if ('sharedGapMaxMs' in rule) {
      const n = Number(rule.sharedGapMaxMs);
      if (!Number.isInteger(n) || n < 0 || n > 30000) {
        throw new PolicyViolationError(`Rule "${ruleId}": sharedGapMaxMs must be integer 0..30000`, 'INVALID_RULE');
      }
      policy.sharedGapMaxMs = n;
    }
    if ('headerProfileMode' in rule) {
      if (!VALID_HEADER_MODES.has(rule.headerProfileMode)) {
        throw new PolicyViolationError(`Rule "${ruleId}": headerProfileMode must be per-slot|minimal|fixed`, 'INVALID_RULE');
      }
      policy.headerProfileMode = rule.headerProfileMode;
    }
    if ('sanitizeLocalPaths' in rule) {
      if (typeof rule.sanitizeLocalPaths !== 'boolean') {
        throw new PolicyViolationError(`Rule "${ruleId}": sanitizeLocalPaths must be boolean`, 'INVALID_RULE');
      }
      policy.sanitizeLocalPaths = rule.sanitizeLocalPaths;
    }
    if ('blockedModelPatterns' in rule) {
      if (!Array.isArray(rule.blockedModelPatterns)) {
        throw new PolicyViolationError(`Rule "${ruleId}": blockedModelPatterns must be string[]`, 'INVALID_RULE');
      }
      for (const pat of rule.blockedModelPatterns) {
        if (typeof pat !== 'string' || !pat.trim()) {
          throw new PolicyViolationError(`Rule "${ruleId}": blockedModelPatterns entries must be non-empty strings`, 'INVALID_RULE');
        }
        try {
          policy.blockedModelPatterns.push(new RegExp(pat, 'i'));
        } catch {
          throw new PolicyViolationError(`Rule "${ruleId}": invalid regex "${pat}"`, 'INVALID_RULE');
        }
      }
    }
    if ('aimdMinConcurrency' in rule) {
      const n = Number(rule.aimdMinConcurrency);
      if (!Number.isInteger(n) || n < 1 || n > 16) {
        throw new PolicyViolationError(`Rule "${ruleId}": aimdMinConcurrency must be integer 1..16`, 'INVALID_RULE');
      }
      policy.aimdMinConcurrency = n;
    }
    if ('aimdCooldownMs' in rule) {
      const n = Number(rule.aimdCooldownMs);
      if (!Number.isInteger(n) || n < 500 || n > 60000) {
        throw new PolicyViolationError(`Rule "${ruleId}": aimdCooldownMs must be integer 500..60000`, 'INVALID_RULE');
      }
      policy.aimdCooldownMs = n;
    }
    if ('defaultMaxSpend' in rule) {
      if (rule.defaultMaxSpend !== null) {
        const n = Number(rule.defaultMaxSpend);
        if (!Number.isFinite(n) || n <= 0) {
          throw new PolicyViolationError(`Rule "${ruleId}": defaultMaxSpend must be positive number or null`, 'INVALID_RULE');
        }
        policy.defaultMaxSpend = n;
      } else {
        policy.defaultMaxSpend = null;
      }
    }
  }

  if (policy.maxJitterMs < policy.minJitterMs) {
    throw new PolicyViolationError('maxJitterMs must be >= minJitterMs', 'INVALID_RULE');
  }
  if (policy.sharedGapMaxMs < policy.sharedGapMinMs) {
    throw new PolicyViolationError('sharedGapMaxMs must be >= sharedGapMinMs', 'INVALID_RULE');
  }
  if (policy.aimdMinConcurrency > policy.perKeyConcurrency) {
    policy.aimdMinConcurrency = policy.perKeyConcurrency;
  }
  return policy;
}

export function assertAllowedModel(modelId, policyOrRules = {}) {
  const model = String(modelId || '').trim();
  if (!model) throw new PolicyViolationError('Model ID must be non-empty', 'EMPTY_MODEL');
  const policy = Array.isArray(policyOrRules.blockedModelPatterns)
    ? policyOrRules
    : resolvePolicy(policyOrRules);
  for (const rx of policy.blockedModelPatterns) {
    if (rx.test(model)) {
      throw new PolicyViolationError(`Model "${model}" is blocked by active rule pattern ${rx}`, 'MODEL_BLOCKED');
    }
  }
  return model;
}

export class AimdSlotController {
  constructor({ maxConcurrency = 2, minConcurrency = 1, recoveryStreak = 4, cooldownMs = 3000 } = {}) {
    this.maxConcurrency = Math.max(1, maxConcurrency);
    this.minConcurrency = Math.max(1, Math.min(minConcurrency, this.maxConcurrency));
    this.recoveryStreak = Math.max(1, recoveryStreak);
    this.baseCooldownMs = Math.max(200, cooldownMs);
    this.currentLimit = this.maxConcurrency;
    this.cleanStreak = 0;
    this.rateLimitHits = 0;
    this.cooldownUntil = 0;
    this.exhausted = false;
  }

  onSuccess() {
    if (this.exhausted) return;
    this.cleanStreak += 1;
    if (this.cleanStreak >= this.recoveryStreak) {
      if (this.currentLimit < this.maxConcurrency) {
        this.currentLimit += 1;
      }
      if (this.rateLimitHits > 0) this.rateLimitHits -= 1;
      this.cleanStreak = 0;
    }
  }

  onRateLimit(retryAfterMs = null, now = Date.now()) {
    this.rateLimitHits += 1;
    this.cleanStreak = 0;
    this.currentLimit = Math.max(this.minConcurrency, Math.floor(this.currentLimit / 2));
    const delay = retryAfterMs && retryAfterMs > 0
      ? Math.min(retryAfterMs, 60000)
      : Math.min(this.baseCooldownMs * Math.pow(2, Math.min(this.rateLimitHits - 1, 4)), 60000);
    this.cooldownUntil = Math.max(this.cooldownUntil, now + delay);
    return delay;
  }

  onQuotaExhausted() {
    this.exhausted = true;
    this.currentLimit = 0;
  }

  isReady(inFlight, now = Date.now()) {
    if (this.exhausted) return false;
    if (now < this.cooldownUntil) return false;
    return inFlight < this.currentLimit;
  }
}
