import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { invoke } from './unit.mjs';
export { install } from './python.mjs';

function inspect(_bytes, { runtime }) {
  const run = invoke('voice', ['doctor'], { runtime: runtime.dir });
  assert.equal(run.status, 0, run.stderr);
  return run.stdout;
}
export const steps = [{ name: 'check-voice-settings', run: inspect }];
export function verify(bytes) {
  const config = JSON.parse(bytes);
  assert.equal(config.api_called, false);
  assert.ok(config.tts_model && config.asr_model);
}
export function test({ runtime }) {
  verify(inspect(null, { runtime }));
  const work = mkdtempSync(join(tmpdir(), 'asc-narration-'));
  try {
    const audio = join(work, 'voice.wav');
    execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=duration=0.25', audio]);
    const manifest = join(work, 'manifest.json');
    writeFileSync(manifest, JSON.stringify({ segments: [{ id: 'one', text: '音频', audio, lead_ms: 100 }] }));
    const out = join(work, 'out');
    const result = invoke('voice', ['assemble', manifest, out], { runtime: runtime.dir });
    assert.equal(result.status, 0, result.stderr);
    const placement = JSON.parse(readFileSync(join(out, 'placement.json')));
    const [segment] = placement.segments;
    assert.equal(segment.speech_start_frame, Math.round(placement.sample_rate / 10));
    assert.equal(segment.speech_frames, Math.round(placement.sample_rate / 4));
    return ['offline-narration-pcm', 'sample-accurate-placement'];
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
