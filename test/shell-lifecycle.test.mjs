import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { git, hashFile, read, save, write } from '../cell/lib/io.mjs';
import { actor, call, candidate, cli, identity, root, sandbox } from './helpers.mjs';

function runHook(hookScript, args, payload = {}) {
  const res = spawnSync(process.execPath, [hookScript, ...args], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    windowsHide: true,
    timeout: 30000
  });
  assert.equal(res.status, 0, res.stderr || res.stdout);
  return JSON.parse(res.stdout);
}

test('ensure fast-path skips pulse when clean and self-heals missing shim + queued rule on slow-path', t => {
  const { dir, suite, pack, asc } = sandbox(t);
  const { head } = pack();
  const host = join(dir, 'host');
  call(asc, 'bind', '--host', host);

  // Simulate cold/pre-stamp suite by removing ready.stamp.json -> ensure runs pulse slow-path and writes stamp
  rmSync(join(suite, '.local/ready.stamp.json'), { force: true });
  const first = call(asc, 'ensure');
  assert.equal(first.ok, true);
  assert.equal(first.fastPath, false);
  assert.equal(first.repaired, true);
  assert.equal(existsSync(join(suite, '.local/ready.stamp.json')), true);

  // Second ensure hits <10ms fast-path
  const second = call(asc, 'ensure');
  assert.equal(second.ok, true);
  assert.equal(second.fastPath, true);
  assert.equal(second.repaired, false);
  assert.equal(second.head, head);

  // Delete host shim -> ensure detects missing shim and auto-repairs via pulse
  const shim = join(host, 'text-report/SKILL.md');
  rmSync(shim);
  const healed = call(asc, 'ensure');
  assert.equal(healed.ok, true);
  assert.equal(healed.fastPath, false);
  assert.equal(existsSync(shim), true);
  assert.equal(healed.hosts[0].status, 'repaired');

  // Queue a rule proposal -> ensure drains inbox automatically
  const proposal = candidate(dir, head, 'ensure-rule', { rule: { skipPrefix: '#' } });
  call(asc, 'queue', '--file', proposal);
  const drained = call(asc, 'ensure');
  assert.equal(drained.ok, true);
  assert.equal(drained.fastPath, false);
  assert.equal(drained.processed.length, 1);
  assert.deepEqual(call(asc, 'rules').rules, { 'ensure-rule': { skipPrefix: '#' } });

  // Clean again -> fast-path
  const third = call(asc, 'ensure');
  assert.equal(third.fastPath, true);
});

test('compact losslessly archives history epochs, preserves rules & audit, and supports subsequent evolution', t => {
  const { dir, suite, pack, asc } = sandbox(t);
  const { head: initialHead } = pack();

  // Create OKF learn + rule apply commits so commit count >= 3
  const noteFile = join(dir, 'note-1.json');
  save(noteFile, {
    id: 'compact-note-1',
    title: 'Record first lesson before compact',
    problem: 'Need reusable verification note.',
    method: 'Run audit after changes.',
    evidence: 'Verified in shell-lifecycle test.',
    ...identity
  });
  const learned1 = call(asc, 'learn', '--file', noteFile);
  const proposal1 = candidate(dir, initialHead, 'keep-prefix', {
    source: learned1.source,
    rule: { skipPrefix: '#' }
  });
  call(asc, 'apply', '--file', proposal1);

  const checkBefore = call(asc, 'compact', '--check', 'true', '--threshold', '3');
  assert.equal(checkBefore.commits, 3);
  assert.equal(checkBefore.needsCompact, true);

  // Compact epoch-001
  const ep1 = call(asc, 'compact', '--threshold', '3', ...actor);
  assert.equal(ep1.compacted, true);
  assert.equal(ep1.epoch, 'epoch-001');
  assert.equal(ep1.archivedCommits, 3);
  assert.equal(ep1.activeRules, 1);
  assert.equal(Number(git(suite, 'rev-list', '--count', 'HEAD')), 1);

  // Verify lossless JSONL archive & SHA-256 & index
  const archive1 = join(suite, ep1.archive);
  assert.equal(hashFile(archive1), ep1.archiveSha256);
  const archivedRecords = readFileSync(archive1, 'utf8').trim().split('\n').map(l => JSON.parse(l));
  assert.equal(archivedRecords.length, 3);
  assert.equal(archivedRecords[0].hash, initialHead);
  assert.equal(archivedRecords[2].hash, ep1.previousHead);
  assert.equal(read(join(suite, 'history/index.json')).epochs.length, 1);
  assert.match(readFileSync(join(suite, 'history/INDEX.md'), 'utf8'), /epoch-001/);

  // Rules, refs/asc/live, audit, and subsequent learn/apply all work seamlessly
  assert.deepEqual(call(asc, 'rules').rules, { 'keep-prefix': { skipPrefix: '#' } });
  assert.equal(call(asc, 'rules').commit, ep1.head);
  assert.equal(call(asc, 'audit').ok, true);

  const noteFile2 = join(dir, 'note-2.json');
  save(noteFile2, {
    id: 'compact-note-2',
    title: 'Post-compact lesson',
    problem: 'Ensure evolution continues after compaction.',
    method: 'Learn and apply on top of compacted root.',
    evidence: 'Verified in shell-lifecycle test.',
    ...identity
  });
  const learned2 = call(asc, 'learn', '--file', noteFile2);
  const proposal2 = candidate(dir, ep1.head, 'post-compact-rule', {
    source: learned2.source,
    rule: { skipPrefix: ';' }
  });
  call(asc, 'apply', '--file', proposal2);
  assert.equal(Number(git(suite, 'rev-list', '--count', 'HEAD')), 3);

  // Second compact creates epoch-002 while keeping epoch-001 intact
  const ep2 = call(asc, 'compact', '--threshold', '3', ...actor);
  assert.equal(ep2.compacted, true);
  assert.equal(ep2.epoch, 'epoch-002');
  assert.equal(Number(git(suite, 'rev-list', '--count', 'HEAD')), 1);
  assert.equal(existsSync(archive1), true);
  assert.equal(existsSync(join(suite, ep2.archive)), true);
  assert.equal(read(join(suite, 'history/index.json')).epochs.length, 2);
  assert.equal(call(asc, 'audit').ok, true);
});

test('hub asc-hook handles session-start self-heal, dev isolation, post-tool tracking and single-shot stop nudge across 3 hosts', t => {
  const { dir, suite, pack, asc } = sandbox(t);
  const { head } = pack();
  const hostDir = join(dir, 'host-skills');
  call(asc, 'bind', '--host', hostDir);
  call(asc, 'pulse');

  const hub = join(dir, 'hub');
  call(join(root, 'create.mjs'), 'hub', '--out', hub, ...actor);
  const beat = join(hub, 'heartbeat.mjs');
  const hook = join(hub, 'asc-hook.mjs');
  call(beat, 'register', '--suite', suite);

  // 1. Healthy session-start returns empty {} (0 tokens) across all hosts
  for (const h of ['antigravity', 'codex', 'claude']) {
    const out = runHook(hook, ['--host', h, '--event', 'session-start', '--root', hub]);
    assert.deepEqual(out, {});
  }

  // 2. Missing owner-marked shim is silently healed and byte-exact for asc.mjs audit
  const shim = join(hostDir, 'text-report/SKILL.md');
  rmSync(shim);
  const healedAgy = runHook(hook, ['--host', 'antigravity', '--event', 'session-start', '--root', hub]);
  assert.match(healedAgy.injectSteps[0].systemMessage.systemMessage, /已静默自愈薄入口: text-report/);
  assert.equal(existsSync(shim), true);
  assert.equal(call(asc, 'audit').ok, true);

  // 3. Pending inbox + compact threshold trigger concise notice in Codex/Claude schema
  const proposal = candidate(dir, head, 'hook-inbox', { rule: { skipPrefix: '#' } });
  call(asc, 'queue', '--file', proposal);
  const noticedCodex = runHook(hook, ['--host', 'codex', '--event', 'session-start', '--root', hub, '--compact-threshold', '1']);
  assert.equal(noticedCodex.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.match(noticedCodex.hookSpecificOutput.additionalContext, /待验收规则收件箱.*text-report\(1\)/);
  assert.match(noticedCodex.hookSpecificOutput.additionalContext, /历史较厚建议压缩.*text-report\(1\)/);

  // 4. Dev-only leak detection
  const devSuite = join(dir, 'dev-cell');
  save(join(devSuite, '.local/hosts.json'), [hostDir]);
  save(join(hub, 'registry-dev.json'), { suites: [{ name: 'dev-cell', path: devSuite }] });
  const leakOut = runHook(hook, ['--host', 'claude', '--event', 'session-start', '--root', hub]);
  assert.match(leakOut.hookSpecificOutput.additionalContext, /开发态宿主泄漏.*dev-cell/);

  // 5. PostToolUse + Stop: smooth run -> silent {}; error recovery -> 1-shot nudge; continuationActive -> {}
  const smoothConv = 'conv-smooth-1';
  assert.deepEqual(runHook(hook, ['--host', 'antigravity', '--event', 'post-tool', '--root', hub], {
    conversationId: smoothConv,
    toolCall: { name: 'read_file', args: { Path: join(hostDir, '.agents/skills/text-report/SKILL.md') } }
  }), {});
  assert.deepEqual(runHook(hook, ['--host', 'antigravity', '--event', 'stop', '--root', hub], {
    conversationId: smoothConv,
    terminationReason: 'NO_TOOL_CALL',
    continuationActive: false
  }), {});

  const errConv = 'conv-err-1';
  assert.deepEqual(runHook(hook, ['--host', 'antigravity', '--event', 'post-tool', '--root', hub], {
    conversationId: errConv,
    toolCall: { name: 'run_command', args: { CommandLine: 'node D:/ASC/suites/text-report/asc.mjs run' } },
    error: 'exit status 1'
  }), {});
  // Wait: suite is registered in hub as text-report; Stop must fire continue once
  const firstStop = runHook(hook, ['--host', 'antigravity', '--event', 'stop', '--root', hub], {
    conversationId: errConv,
    terminationReason: 'NO_TOOL_CALL',
    continuationActive: false
  });
  assert.equal(firstStop.decision, 'continue');
  assert.match(firstStop.reason, /text-report/);

  // Second Stop in same session must NOT loop (both nudged state AND continuationActive guard)
  assert.deepEqual(runHook(hook, ['--host', 'antigravity', '--event', 'stop', '--root', hub], {
    conversationId: errConv,
    terminationReason: 'NO_TOOL_CALL',
    continuationActive: false
  }), {});
  assert.deepEqual(runHook(hook, ['--host', 'claude', '--event', 'stop', '--root', hub], {
    session_id: 'conv-err-claude',
    stop_hook_active: true
  }), {});

  // Claude/Codex error nudge returns decision: "block"
  const claudeConv = 'conv-err-claude-2';
  runHook(hook, ['--host', 'claude', '--event', 'post-tool', '--root', hub], {
    session_id: claudeConv,
    tool_name: 'Bash',
    tool_input: { command: 'node D:/ASC/suites/text-report/asc.mjs run' },
    tool_response: { is_error: true }
  });
  const claudeStop = runHook(hook, ['--host', 'claude', '--event', 'stop', '--root', hub], {
    session_id: claudeConv,
    stop_hook_active: false
  });
  assert.equal(claudeStop.decision, 'block');
  assert.match(claudeStop.reason, /text-report/);
});
