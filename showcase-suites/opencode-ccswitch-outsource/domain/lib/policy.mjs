import assert from 'node:assert/strict';

export class PolicyViolationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'PolicyViolationError';
    this.code = code;
  }
}

export const DEFAULT_POLICY = Object.freeze({
  defaultModel: null,
  requireConfiguredProvider: true,
  defaultConcurrency: 2,
  defaultTimeoutSec: 300,
  titlePrefix: '[outsource]',
  blockedModelPatterns: []
});

const ALLOWED_RULE_KEYS = new Set([
  'defaultModel',
  'requireConfiguredProvider',
  'defaultConcurrency',
  'defaultTimeoutSec',
  'titlePrefix',
  'blockedModelPatterns'
]);

export function validateRuleEntry(rule) {
  assert.ok(rule && typeof rule === 'object' && !Array.isArray(rule), 'Rule must be an object');
  const keys = Object.keys(rule);
  assert.ok(keys.length > 0, 'Rule cannot be empty');
  for (const key of keys) {
    assert.ok(ALLOWED_RULE_KEYS.has(key), `Unsupported rule key: ${key}`);
  }
  if ('defaultModel' in rule) {
    assert.equal(typeof rule.defaultModel, 'string');
    assert.match(rule.defaultModel, /^[A-Za-z0-9._-]+\/[A-Za-z0-9._:#-]+$/);
  }
  if ('requireConfiguredProvider' in rule) {
    assert.equal(typeof rule.requireConfiguredProvider, 'boolean');
  }
  if ('defaultConcurrency' in rule) {
    assert.ok(Number.isInteger(rule.defaultConcurrency) && rule.defaultConcurrency >= 1 && rule.defaultConcurrency <= 8);
  }
  if ('defaultTimeoutSec' in rule) {
    assert.ok(Number.isInteger(rule.defaultTimeoutSec) && rule.defaultTimeoutSec >= 30 && rule.defaultTimeoutSec <= 1800);
  }
  if ('titlePrefix' in rule) {
    assert.equal(typeof rule.titlePrefix, 'string');
    assert.ok(rule.titlePrefix.trim().length >= 2 && rule.titlePrefix.trim().length <= 40);
  }
  if ('blockedModelPatterns' in rule) {
    assert.ok(Array.isArray(rule.blockedModelPatterns));
    for (const pat of rule.blockedModelPatterns) {
      assert.equal(typeof pat, 'string');
      assert.ok(pat.trim().length > 0);
      new RegExp(pat, 'i');
    }
  }
}

export function resolvePolicy(rules = {}) {
  const policy = {
    ...DEFAULT_POLICY,
    blockedModelPatterns: []
  };
  for (const rule of Object.values(rules || {})) {
    validateRuleEntry(rule);
    if ('defaultModel' in rule) policy.defaultModel = rule.defaultModel.trim();
    if ('requireConfiguredProvider' in rule) policy.requireConfiguredProvider = rule.requireConfiguredProvider;
    if ('defaultConcurrency' in rule) policy.defaultConcurrency = rule.defaultConcurrency;
    if ('defaultTimeoutSec' in rule) policy.defaultTimeoutSec = rule.defaultTimeoutSec;
    if ('titlePrefix' in rule) policy.titlePrefix = rule.titlePrefix.trim();
    if ('blockedModelPatterns' in rule) {
      for (const pat of rule.blockedModelPatterns) {
        if (!policy.blockedModelPatterns.includes(pat)) policy.blockedModelPatterns.push(pat);
      }
    }
  }
  return policy;
}

export function assertModelFormat(modelId) {
  if (typeof modelId !== 'string' || !/^[A-Za-z0-9._-]+\/[A-Za-z0-9._:#-]+$/.test(modelId.trim())) {
    throw new PolicyViolationError(
      'INVALID_MODEL_FORMAT',
      `Model must use OpenCode "provider/model" format, received: ${String(modelId)}`
    );
  }
  return modelId.trim();
}

export function resolveTargetModel({
  requestedModel,
  discovery,
  policy,
  allowUnconfigured = false
}) {
  const candidate = requestedModel || policy.defaultModel || discovery?.defaultModel || discovery?.configuredModels?.[0];
  if (!candidate) {
    throw new PolicyViolationError(
      'NO_CONFIGURED_MODEL',
      'No target model specified and no configured OpenCode model found in opencode.json. Configure a provider in CC Switch first.'
    );
  }
  const normalized = assertModelFormat(candidate);

  for (const pat of policy.blockedModelPatterns || []) {
    if (new RegExp(pat, 'i').test(normalized)) {
      throw new PolicyViolationError(
        'MODEL_BLOCKED_BY_RULE',
        `Model "${normalized}" is blocked by rule pattern /${pat}/i.`
      );
    }
  }

  const [providerId] = normalized.split('/');
  const configuredProviders = new Set((discovery?.configuredProviders || []).map(p => p.id));
  const configuredModels = new Set(discovery?.configuredModels || []);
  const availableModels = new Set(discovery?.availableModels || []);

  const isConfigured = configuredModels.has(normalized) || configuredProviders.has(providerId);
  if (policy.requireConfiguredProvider && !allowUnconfigured && !isConfigured) {
    throw new PolicyViolationError(
      'UNCONFIGURED_PROVIDER',
      `Model "${normalized}" is not configured in CC Switch / opencode.json (configured: ${[...configuredModels].join(', ') || 'none'}). Pass --allow-unconfigured only if intentionally targeting a built-in OpenCode model.`
    );
  }

  if (availableModels.size > 0 && !availableModels.has(normalized) && !configuredModels.has(normalized)) {
    throw new PolicyViolationError(
      'MODEL_NOT_IN_OPENCODE',
      `Model "${normalized}" was not found in live "opencode models" output or opencode.json.`
    );
  }

  return {
    model: normalized,
    providerId,
    isConfiguredInOpencodeJson: isConfigured
  };
}

export function formatSessionTitle({ titlePrefix = '[outsource]', taskName = 'task', itemId = '' } = {}) {
  const cleanPrefix = titlePrefix.replace(/\]$/, '');
  const tag = cleanPrefix.startsWith('[') ? `${cleanPrefix}:${taskName}]` : `[${cleanPrefix}:${taskName}]`;
  return itemId ? `${tag} ${itemId}` : tag;
}
