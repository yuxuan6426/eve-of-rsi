import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderAlignmentMarkdown, resolvePolicy, sha256, validateInterview } from './lib/decision-tree.mjs';

function runValidate(input, { rules }) {
  const record = JSON.parse(input.toString('utf8').replace(/^\uFEFF/, ''));
  const validation = validateInterview(record, rules);
  assert.ok(validation.ok, 'Interview validation failed: ' + validation.errors.join('; '));
  return JSON.stringify({ record, validation });
}

function runRender(input) {
  const { record, validation } = JSON.parse(input.toString('utf8'));
  assert.ok(validation?.ok, 'Invalid validate stage payload');
  const markdown = renderAlignmentMarkdown(record, validation);
  return JSON.stringify({
    ok: true,
    goal: validation.goal,
    order: validation.order,
    decisionCount: validation.decisionCount,
    openBlockers: validation.openBlockers,
    markdownSha256: sha256(Buffer.from(markdown, 'utf8')),
    markdown
  }, null, 2) + '\n';
}

export const steps = [
  { name: 'validate', run: runValidate },
  { name: 'render', run: runRender }
];

export function verify(bytes) {
  const report = JSON.parse(bytes.toString('utf8'));
  assert.equal(report.ok, true);
  assert.ok(Array.isArray(report.order) && report.order.length > 0);
  assert.match(report.markdownSha256 ?? '', /^[a-f0-9]{64}$/);
  assert.ok(typeof report.markdown === 'string' && report.markdown.includes('# Design Alignment Brief'));
}

export function test({ rules }) {
  const policy = resolvePolicy(rules);
  const sampleBytes = readFileSync(join(import.meta.dirname, 'fixtures/sample-interview.json'));
  const sample = JSON.parse(sampleBytes.toString('utf8'));

  // 1. Sample interview passes active rules & topological sort
  const okRes = validateInterview(sample, rules);
  assert.equal(okRes.ok, true, 'Sample interview must pass active rules: ' + okRes.errors.join('; '));
  assert.deepEqual(okRes.order, ['scope', 'boundary', 'rollout']);

  // 2. Reject circular dependency in decision tree
  const cyclic = structuredClone(sample);
  cyclic.decisions[0].dependsOn = ['rollout'];
  assert.equal(validateInterview(cyclic, rules).ok, false);

  // 3. Reject decision missing recommended default option
  const noRec = structuredClone(sample);
  delete noRec.decisions[1].recommended;
  assert.equal(validateInterview(noRec, rules).ok, false);

  // 4. Reject downstream asked before upstream dependency
  const badOrder = structuredClone(sample);
  badOrder.decisions[0].turn = 5;
  assert.equal(validateInterview(badOrder, rules).ok, false);

  // 5. Honor active rule policy for open blockers & codebase scan
  const withBlocker = structuredClone(sample);
  withBlocker.openBlockers = ['Confirm production domain DNS'];
  assert.equal(validateInterview(withBlocker, rules).ok, !policy.requireZeroOpenBlockers);

  const withoutScan = structuredClone(sample);
  withoutScan.codebaseFacts = [];
  assert.equal(validateInterview(withoutScan, rules).ok, !policy.requireCodebaseScan);

  // 6. Full 2-step checkpoint validate -> render -> verify
  const validated = Buffer.from(runValidate(sampleBytes, { rules }));
  const rendered = Buffer.from(runRender(validated));
  verify(rendered);

  return [
    'valid-interview-compile',
    'reject-cyclic-dependencies',
    'reject-missing-recommendation',
    'reject-out-of-order-turns',
    'policy-gates-check',
    'checkpoint-validate-and-render'
  ];
}
