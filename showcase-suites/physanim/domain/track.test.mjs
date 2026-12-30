import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { track } from "./track.mjs";
import { solve } from "./pendulum.mjs";

// Controlled video fixture: 2 periods, deliberate occlusion at frames 17–18.
// The detector has no access to the angular reference.
function fixture(file) {
  const W = 320,
    H = 240,
    N = 60,
    all = Buffer.alloc(W * H * N * 3, 255),
    angles = [];
  for (let i = 0; i < N; i++) {
    const a = 0.58 * Math.cos((i * 4 * Math.PI) / N);
    angles.push(a);
    if (i === 17 || i === 18) continue;
    const cx = 160 + 170 * Math.sin(a),
      cy = 28 + 170 * Math.cos(a);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (Math.hypot(x - cx, y - cy) < 9 || Math.hypot(x - 20, y - 18) < 14)
          all.set([216, 16, 23], 3 * (i * W * H + y * W + x));
      }
  }
  const out = spawnSync(
    process.env.PHYSANIM_FFMPEG || "ffmpeg",
    [
      "-v",
      "error",
      "-n",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "-s",
      "320x240",
      "-r",
      "30",
      "-i",
      "pipe:0",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "15",
      file,
    ],
    { windowsHide: true, input: all, timeout: 30000 },
  );
  assert.equal(out.status, 0, String(out.stderr));
  return angles;
}

test("track: video to measured angles with missing frames and ROI", async (t) => {
  const root = resolve(tmpdir());
  const dir = await mkdtemp(join(root, "physanim-video-"));
  t.after(async () => {
    if (dirname(dir) === root && dir.startsWith(join(root, "physanim-video-")))
      await rm(dir, { recursive: true });
  });
  const file = join(dir, "摆球 fixture.mp4"),
    angles = fixture(file);
  const dest = join(dir, "result");
  const cfg = {
    pivot: [160, 28],
    length: 1,
    roi: [40, 50, 240, 175],
    synthetic: true,
  };
  const report = await track(file, dest, cfg);
  assert.equal(report.ok, true);
  assert.equal(report.kind, "synthetic-video");
  assert.deepEqual(
    report.frames.filter((p) => p.missing).map((p) => p.index),
    [17, 18],
  );
  const csv = (await readFile(join(dest, "observations.csv"), "utf8"))
    .trim()
    .split("\n");
  assert.equal(csv.shift(), "t,theta");
  const data = csv.map((l) => l.split(",").map(Number));
  assert.equal(data.length, 58);
  const error = Math.max(
    ...data.map(([t, a]) => Math.abs(angles[Math.round(30 * t)] - a)),
  );
  t.diagnostic("max angle error (rad): " + error);
  assert.ok(error < 0.005);
  assert.ok(Math.abs(report.metersPerPixel - 1 / 170) < 1e-5);
  assert.equal(solve({ length: 1, data }).observations.length, 58);
  const png = await readFile(join(dest, "trace.png"));
  assert.equal(png.readUInt32BE(16), 320);
  assert.equal(png.readUInt32BE(20), 240);
  await assert.rejects(() => track(file, dest, cfg), /空交付目录/);
  const failed = join(dir, "failed");
  await assert.rejects(
    () => track(file, failed, { ...cfg, color: "#00ff00" }),
    /数据不足/,
  );
  const failure = JSON.parse(
    await readFile(join(failed, "quality.json"), "utf8"),
  );
  assert.equal(failure.ok, false);
  assert.equal(failure.validCount, 0);
  assert.ok(failure.frames.every((p) => p.missing));
});
