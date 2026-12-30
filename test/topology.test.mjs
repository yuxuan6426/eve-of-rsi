import assert from 'node:assert/strict';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { save } from '../cell/lib/io.mjs';
import { actor, call, cli, commit, fail, root, sandbox } from './helpers.mjs';

function buildDomainFixture(baseExample, targetDir, { name, description, exportsList = [], consumesList = [], extraFiles = {} }) {
  cpSync(baseExample, targetDir, { recursive: true });
  const builtins = new Set(['skill.json', 'adapter.mjs', 'guide.md', 'okf/index.md']);
  const files = ['okf/prefix.md', ...Object.keys(extraFiles).filter(f => !builtins.has(f))];
  for (const [rel, content] of Object.entries(extraFiles)) {
    const out = join(targetDir, rel);
    mkdirSync(join(out, '..'), { recursive: true });
    writeFileSync(out, content, 'utf8');
  }
  save(join(targetDir, 'skill.json'), {
    name,
    description: description || `${name} fixture`,
    ...(exportsList.length ? { exports: exportsList } : {}),
    ...(consumesList.length ? { consumes: consumesList } : {}),
    files
  });
}

test('contract cards, allowlisted capability resolution, portable ASC_SUITE_MAP, and graceful fallback', t => {
  const { dir, creator } = sandbox(t);
  const sample = join(creator, 'example');
  const hub = join(dir, 'workspace');
  call(join(root, 'create.mjs'), 'hub', '--out', hub, ...actor);
  mkdirSync(join(hub, 'suites'), { recursive: true });
  const beat = join(hub, 'heartbeat.mjs');

  // 1. Pack atomic provider B with CLI + artifact contract exports
  const srcB = join(dir, 'src-b');
  buildDomainFixture(sample, srcB, {
    name: 'audio-synth',
    exportsList: [
      { contract: 'asc.audio.wav-48k@1', kind: 'artifact', summary: '48kHz stereo PCM WAV master' },
      { contract: 'asc.audio.cue-cli@1', kind: 'cli', entry: 'domain/cue.mjs', usage: 'node <entry> render', summary: 'Render cue brief to WAV' }
    ],
    extraFiles: {
      'cue.mjs': 'console.log(JSON.stringify({ ok: true }));\n'
    }
  });
  const suiteB = join(hub, 'suites', 'audio-synth');
  call(cli(creator), 'pack', '--source', srcB, '--out', suiteB, ...actor);

  // Verify <500B contract card
  const cardB = call(cli(suiteB), 'contract');
  assert.equal(cardB.suite, 'audio-synth');
  assert.equal(cardB.exports.length, 2);
  assert.ok(JSON.stringify(cardB).length < 500, 'Contract card stays compact (<500B)');

  // 2. Pack consumer A that declares optional consumption of B
  const srcA = join(dir, 'src-a');
  buildDomainFixture(sample, srcA, {
    name: 'lesson-film',
    consumesList: [
      {
        contract: 'asc.audio.cue-cli@1',
        provider: 'audio-synth',
        optional: true,
        fallback: 'Supply pre-rendered WAV via --music'
      }
    ],
    extraFiles: {
      'guide.md': '# Lesson Film\n\nOptionally collaborates with audio-synth via public cue contract.\n'
    }
  });
  const suiteA = join(hub, 'suites', 'lesson-film');
  call(cli(creator), 'pack', '--source', srcA, '--out', suiteA, ...actor);

  // Before B is registered in hub, optional resolution degrades cleanly
  call(beat, 'register', '--suite', suiteA);
  const degraded = call(cli(suiteA), 'resolve', '--contract', 'asc.audio.cue-cli@1');
  assert.equal(degraded.available, false);
  assert.equal(degraded.optional, true);
  assert.match(degraded.fallback, /--music/);

  // Register B in hub -> resolution succeeds via production registry.json
  call(beat, 'register', '--suite', suiteB);
  const resolved = call(cli(suiteA), 'resolve', '--contract', 'asc.audio.cue-cli@1');
  assert.equal(resolved.available, true);
  assert.equal(resolved.provider, 'audio-synth');
  assert.ok(resolved.entryPath.endsWith('cue.mjs'));

  // Unlisted contract consumption is blocked at runtime
  fail(/Unlisted capability consumption/, cli(suiteA), 'resolve', '--contract', 'asc.unknown.port@1');

  // Portable ASC_SUITE_MAP works even outside a registered workspace
  const standaloneA = join(dir, 'standalone-lesson');
  call(cli(creator), 'pack', '--source', srcA, '--out', standaloneA, ...actor);
  const prevMap = process.env.ASC_SUITE_MAP;
  process.env.ASC_SUITE_MAP = JSON.stringify({ 'audio-synth': suiteB });
  try {
    const portableResolved = call(cli(standaloneA), 'resolve', '--contract', 'asc.audio.cue-cli@1');
    assert.equal(portableResolved.available, true);
    assert.equal(portableResolved.provider, 'audio-synth');
  } finally {
    if (prevMap === undefined) delete process.env.ASC_SUITE_MAP;
    else process.env.ASC_SUITE_MAP = prevMap;
  }

  // Healthy graph passes with 1 clean edge and accurate blast radius
  const graph = call(beat, 'graph');
  assert.equal(graph.ok, true);
  assert.equal(graph.edgeCount, 1);
  const synthNode = graph.nodes.find(n => n.name === 'audio-synth');
  assert.deepEqual(synthNode.blastRadius, ['lesson-film']);
});

test('cell and workspace gates block hardcoded paths, relative escapes, triangles, cycles, undeclared links, and dev leaks', t => {
  const { dir, creator } = sandbox(t);
  const sample = join(creator, 'example');

  // 1. Cell-level gate blocks hardcoded D:/ASC/suites/... and ../../other-suite escapes
  const badHardPath = join(dir, 'bad-hard-path');
  buildDomainFixture(sample, badHardPath, {
    name: 'bad-path',
    extraFiles: { 'guide.md': 'Run node D:/ASC/suites/other-suite/domain/cli.mjs probe\n' }
  });
  fail(/Hardcoded local workspace path/, cli(creator), 'pack', '--source', badHardPath, '--out', join(dir, 'out-bad1'), ...actor);

  const badEscape = join(dir, 'bad-escape');
  buildDomainFixture(sample, badEscape, {
    name: 'bad-escape',
    extraFiles: { 'helper.mjs': "import { join } from 'node:path';\nexport const p = join(import.meta.dirname, '../../music-production/domain/cue.mjs');\n" }
  });
  fail(/Cross-suite relative path escape/, cli(creator), 'pack', '--source', badEscape, '--out', join(dir, 'out-bad2'), ...actor);

  // 2. Workspace graph gate blocks transitive triangle (C -> A -> B and C -> B)
  const hub = join(dir, 'hub-tri');
  call(join(root, 'create.mjs'), 'hub', '--out', hub, ...actor);
  mkdirSync(join(hub, 'suites'), { recursive: true });
  const beat = join(hub, 'heartbeat.mjs');

  const srcB = join(dir, 'tri-b');
  buildDomainFixture(sample, srcB, {
    name: 'fig-svg',
    exportsList: [{ contract: 'asc.svg.blueprint@1', kind: 'artifact', summary: 'Vector SVG blueprint' }]
  });
  const suiteB = join(hub, 'suites', 'fig-svg');
  call(cli(creator), 'pack', '--source', srcB, '--out', suiteB, ...actor);

  const srcA = join(dir, 'tri-a');
  buildDomainFixture(sample, srcA, {
    name: 'pages-site',
    exportsList: [{ contract: 'asc.web.pages@1', kind: 'artifact', summary: 'Static site' }],
    consumesList: [{ contract: 'asc.svg.blueprint@1', provider: 'fig-svg', optional: true, fallback: 'Plain text' }]
  });
  const suiteA = join(hub, 'suites', 'pages-site');
  call(cli(creator), 'pack', '--source', srcA, '--out', suiteA, ...actor);

  const srcC = join(dir, 'tri-c');
  buildDomainFixture(sample, srcC, {
    name: 'oss-conductor',
    consumesList: [
      { contract: 'asc.web.pages@1', provider: 'pages-site', optional: true, fallback: 'Skip site' },
      { contract: 'asc.svg.blueprint@1', provider: 'fig-svg', optional: true, fallback: 'Skip figure' }
    ]
  });
  const suiteC = join(hub, 'suites', 'oss-conductor');
  call(cli(creator), 'pack', '--source', srcC, '--out', suiteC, ...actor);

  call(beat, 'register', '--suite', suiteB);
  call(beat, 'register', '--suite', suiteA);
  call(beat, 'register', '--suite', suiteC);

  fail(/transitive_triangle/, beat, 'graph');

  // 3. Undeclared link & dev-isolated identifier leak blocked
  const srcDev = join(dir, 'dev-src');
  buildDomainFixture(sample, srcDev, { name: 'draft-experimental' });
  const suiteDev = join(hub, 'suites', 'draft-experimental');
  call(cli(creator), 'pack', '--source', srcDev, '--out', suiteDev, ...actor);
  call(beat, 'register-dev', '--suite', suiteDev);

  writeFileSync(join(suiteB, 'domain', 'guide.md'), '# Fig\n\nMentions draft-experimental and pages-site without declaration.\n', 'utf8');
  commit(suiteB, 'Inject dev leak and undeclared link');
  fail(/dev_leak/, beat, 'graph');
});
