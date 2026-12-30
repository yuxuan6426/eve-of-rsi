import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rmdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { render, doctor, verifyFile } from "./render.mjs";

function draw(c, u, model, scene) {
  const g = c.getContext("2d");
  g.fillStyle = "#db1116";
  g.beginPath();
  g.arc(25 + u * (c.width - 50), 60, 10, 0, 2 * Math.PI);
  g.fill();
  g.font = '24px "Times New Roman",SimSun';
  g.fillText("动点 P", 20, 136);
}
const scene = {
  kind: "test",
  width: 320,
  height: 180,
  fps: 24,
  duration: 0.5,
  title: "</script><script>alert(1)</script>",
};
const payload = {
  scene,
  model: { events: [{ time: 0.5, label: "<img src=x onerror=alert(1)>" }] },
  code: draw.toString(),
};

test("Chromium 字体及编码器", async () => {
  const info = await doctor();
  assert.equal(info.ok, true, info.issues.join("\n"));
});
test("导出、解码、保护原文件与故障清理", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "验收 PhysAnim-"));
  t.after(async () => {
    for (const name of await readdir(dir)) await unlink(join(dir, name));
    await rmdir(dir);
  });
  for (const ext of ["html", "mp4", "png", "webm", "gif"]) {
    const file = join(dir, "动点 P." + ext);
    const progress = [];
    const info = await render(payload, file, {
      onProgress: (n) => progress.push(n),
    });
    assert.equal(info.frames, ext === "png" ? 1 : 12);
    assert.equal(info.width, 320);
    assert.equal(progress.at(-1), 1);
    if (ext === "html") {
      assert.equal(info.events, 1);
      assert.doesNotMatch(
        await readFile(file, "utf8"),
        /<script>alert|<img src=x/,
      );
    }
    if (ext === "mp4")
      await assert.rejects(verifyFile(file, { ...scene, duration: 1 }), /帧数/);
  }
  const proof = join(dir, "抽帧.png");
  const result = await render(payload, proof, { proof: true });
  assert.notEqual(result.width, scene.width);
  const first = await readFile(proof);
  await assert.rejects(render(payload, proof), /EEXIST/);
  assert.deepEqual(await readFile(proof), first);
  await assert.rejects(
    render(
      { ...payload, code: "function draw(){throw Error('绘图失败')}" },
      join(dir, "broken.mp4"),
    ),
    /绘图失败/,
  );
  const controller = new AbortController();
  await assert.rejects(
    render(payload, join(dir, "stop.mp4"), {
      onProgress: () => controller.abort(),
      signal: controller.signal,
    }),
    /abort/i,
  );
  assert.equal((await readdir(dir)).length, 6);
});
