import { createHash } from 'node:crypto';

const ALLOWED_RULE_KEYS = new Set([
  'requireCodebaseScan',
  'requireZeroOpenBlockers',
  'enforceSingleQuestionPerTurn',
  'maxOptionsPerQuestion'
]);

export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export function resolvePolicy(rules = {}) {
  const policy = {
    requireCodebaseScan: false,
    requireZeroOpenBlockers: false,
    enforceSingleQuestionPerTurn: false,
    maxOptionsPerQuestion: 6
  };
  for (const [id, rule] of Object.entries(rules || {})) {
    if (!rule || typeof rule !== 'object' || Array.isArray(rule)) {
      throw new Error(`Invalid rule object for ${id}`);
    }
    const keys = Object.keys(rule);
    if (!keys.length) throw new Error(`Empty rule for ${id}`);
    for (const key of keys) {
      if (!ALLOWED_RULE_KEYS.has(key)) throw new Error(`Unsupported rule key "${key}" in ${id}`);
    }
    if ('requireCodebaseScan' in rule) {
      if (typeof rule.requireCodebaseScan !== 'boolean') throw new Error(`requireCodebaseScan must be boolean in ${id}`);
      if (rule.requireCodebaseScan) policy.requireCodebaseScan = true;
    }
    if ('requireZeroOpenBlockers' in rule) {
      if (typeof rule.requireZeroOpenBlockers !== 'boolean') throw new Error(`requireZeroOpenBlockers must be boolean in ${id}`);
      if (rule.requireZeroOpenBlockers) policy.requireZeroOpenBlockers = true;
    }
    if ('enforceSingleQuestionPerTurn' in rule) {
      if (typeof rule.enforceSingleQuestionPerTurn !== 'boolean') throw new Error(`enforceSingleQuestionPerTurn must be boolean in ${id}`);
      if (rule.enforceSingleQuestionPerTurn) policy.enforceSingleQuestionPerTurn = true;
    }
    if ('maxOptionsPerQuestion' in rule) {
      if (!Number.isInteger(rule.maxOptionsPerQuestion) || rule.maxOptionsPerQuestion < 2 || rule.maxOptionsPerQuestion > 8) {
        throw new Error(`maxOptionsPerQuestion must be an integer between 2 and 8 in ${id}`);
      }
      policy.maxOptionsPerQuestion = Math.min(policy.maxOptionsPerQuestion, rule.maxOptionsPerQuestion);
    }
  }
  return policy;
}

export function validateInterview(record, rules = {}) {
  const policy = resolvePolicy(rules);
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { ok: false, policy, errors: ['Interview payload must be a JSON object'], warnings };
  }

  if (typeof record.goal !== 'string' || !record.goal.trim()) {
    errors.push('Missing non-empty "goal"');
  }

  const facts = Array.isArray(record.codebaseFacts) ? record.codebaseFacts : [];
  if (policy.requireCodebaseScan && facts.length === 0) {
    errors.push('Active rule requireCodebaseScan: record must include at least one explored fact in codebaseFacts');
  } else if (facts.length === 0) {
    warnings.push('No codebaseFacts recorded; confirm all codebase-answerable questions were checked first');
  }

  const blockers = Array.isArray(record.openBlockers) ? record.openBlockers.filter(b => typeof b === 'string' && b.trim()) : [];
  if (policy.requireZeroOpenBlockers && blockers.length > 0) {
    errors.push(`Active rule requireZeroOpenBlockers: ${blockers.length} unresolved blocker(s) remain`);
  }

  const decisions = Array.isArray(record.decisions) ? record.decisions : [];
  if (decisions.length === 0) {
    errors.push('Interview must contain at least one resolved decision');
    return { ok: false, policy, errors, warnings, decisionCount: 0, order: [] };
  }

  const byId = new Map();
  const seenTurns = new Set();
  for (let i = 0; i < decisions.length; i++) {
    const item = decisions[i];
    const label = `decisions[${i}]`;
    if (!item || typeof item !== 'object') {
      errors.push(`${label} must be an object`);
      continue;
    }
    if (typeof item.id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,48}$/i.test(item.id)) {
      errors.push(`${label} has invalid id`);
      continue;
    }
    if (byId.has(item.id)) {
      errors.push(`Duplicate decision id "${item.id}"`);
      continue;
    }
    byId.set(item.id, item);

    if (typeof item.question !== 'string' || !item.question.trim()) {
      errors.push(`Decision "${item.id}" missing non-empty question`);
    }
    if (!Array.isArray(item.options) || item.options.length < 2) {
      errors.push(`Decision "${item.id}" must provide at least 2 concrete options`);
    } else if (item.options.length > policy.maxOptionsPerQuestion) {
      errors.push(`Decision "${item.id}" has ${item.options.length} options (exceeds limit ${policy.maxOptionsPerQuestion})`);
    }
    if (typeof item.recommended !== 'string' || !item.recommended.trim()) {
      errors.push(`Decision "${item.id}" must declare a recommended default option`);
    } else if (Array.isArray(item.options) && !item.options.includes(item.recommended)) {
      errors.push(`Decision "${item.id}" recommended option must match one of its options`);
    }
    if (typeof item.chosen !== 'string' || !item.chosen.trim()) {
      errors.push(`Decision "${item.id}" missing chosen answer`);
    }
    if (typeof item.rationale !== 'string' || !item.rationale.trim()) {
      errors.push(`Decision "${item.id}" missing rationale`);
    }
    if (policy.enforceSingleQuestionPerTurn) {
      if (!Number.isInteger(item.turn) || item.turn < 1) {
        errors.push(`Active rule enforceSingleQuestionPerTurn: decision "${item.id}" requires positive integer turn`);
      } else if (seenTurns.has(item.turn)) {
        errors.push(`Active rule enforceSingleQuestionPerTurn: duplicate turn ${item.turn} on "${item.id}"`);
      } else {
        seenTurns.add(item.turn);
      }
    }
  }

  // Validate dependency DAG (missing refs, cycles, and upstream-before-downstream turn order)
  const state = new Map(); // 0=unvisited, 1=visiting, 2=visited
  const order = [];
  function visit(id, stack) {
    const cur = state.get(id) || 0;
    if (cur === 2) return;
    if (cur === 1) {
      errors.push(`Circular dependency in decision tree: ${[...stack, id].join(' -> ')}`);
      return;
    }
    state.set(id, 1);
    const node = byId.get(id);
    const deps = Array.isArray(node?.dependsOn) ? node.dependsOn : [];
    for (const dep of deps) {
      if (!byId.has(dep)) {
        errors.push(`Decision "${id}" depends on unknown decision "${dep}"`);
        continue;
      }
      const parent = byId.get(dep);
      if (Number.isInteger(node.turn) && Number.isInteger(parent.turn) && parent.turn >= node.turn) {
        errors.push(`Decision "${id}" (turn ${node.turn}) was asked before its upstream dependency "${dep}" (turn ${parent.turn})`);
      }
      visit(dep, [...stack, id]);
    }
    state.set(id, 2);
    order.push(id);
  }

  for (const id of byId.keys()) visit(id, []);

  return {
    ok: errors.length === 0,
    policy,
    goal: record.goal || '',
    harness: record.harness || 'any',
    factCount: facts.length,
    decisionCount: decisions.length,
    openBlockers: blockers,
    order,
    errors,
    warnings
  };
}

export function renderAlignmentMarkdown(record, validation) {
  const byId = new Map((record.decisions || []).map(d => [d.id, d]));
  const lines = [
    `# Design Alignment Brief — ${record.goal}`,
    '',
    `- **Harness**: ${record.harness || 'cross-harness'}`,
    `- **Resolved Decisions**: ${validation.decisionCount}`,
    `- **Explored Codebase Facts**: ${validation.factCount}`,
    `- **Open Blockers**: ${validation.openBlockers.length}`,
    ''
  ];

  if (Array.isArray(record.codebaseFacts) && record.codebaseFacts.length) {
    lines.push('## Verified Context (Explored Before Asking)', '');
    for (const fact of record.codebaseFacts) {
      lines.push(`- ${fact}`);
    }
    lines.push('');
  }

  lines.push('## Resolved Decision Tree (Upstream → Downstream)', '');
  for (let i = 0; i < validation.order.length; i++) {
    const d = byId.get(validation.order[i]);
    const deps = Array.isArray(d.dependsOn) && d.dependsOn.length ? d.dependsOn.join(', ') : 'root';
    lines.push(`### ${i + 1}. \`${d.id}\` — ${d.question}`);
    lines.push(`- **Turn**: ${d.turn ?? i + 1} | **Depends On**: ${deps}`);
    lines.push(`- **Recommended Default**: ${d.recommended}`);
    lines.push(`- **Chosen Decision**: **${d.chosen}**`);
    lines.push(`- **Rationale**: ${d.rationale}`);
    lines.push('');
  }

  if (validation.openBlockers.length) {
    lines.push('## Remaining Open Blockers', '');
    for (const b of validation.openBlockers) lines.push(`- [ ] ${b}`);
    lines.push('');
  }

  return lines.join('\n').trimEnd() + '\n';
}
