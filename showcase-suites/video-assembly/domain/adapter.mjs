import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { invoke } from './unit.mjs';
export { install } from './python.mjs';

function mix(bytes, { runtime, temp }) {
  const { dialogue, cues } = JSON.parse(bytes);
  assert.ok(dialogue && cues);
  const out = join(temp, 'mix');
  const result = invoke('mix', ['create', '--dialogue', dialogue, '--cues', cues,
    '--output', out, '--no-music'], { runtime: runtime.dir });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return readFileSync(join(out, 'music-receipt.json'));
}
export const steps = [{ name: 'mix-narration', run: mix }];
export function verify(bytes) {
  const result = JSON.parse(bytes);
  assert.ok(result.voice_bytes_preserved && result.samples > 0);
  assert.equal(result.sample_rate, 48000);
}
export function test({ runtime }) {
  const work = mkdtempSync(join(tmpdir(), 'asc-mix-'));
  try {
    const dialogue = join(work, 'voice.wav');
    execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=duration=1',
      '-ar', '48000', dialogue]);
    const cues = join(work, 'cues.json');
    writeFileSync(cues, '[]');
    verify(mix(JSON.stringify({ dialogue, cues }), { runtime, temp: work }));
    const assembly = invoke('assemble', ['--help'], { runtime: runtime.dir });
    assert.equal(assembly.status, 0, assembly.stderr);
    assert.match(assembly.stdout, /--project/u);
    return ['pcm-mix-with-narration-preserved', 'assembly-cli-contract'];
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
