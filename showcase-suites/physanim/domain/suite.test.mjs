import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { read, prepare, lib, deliver } from "./core.mjs";
import { steps, verify } from "./adapter.mjs";
const file = (name) => join(import.meta.dirname, "examples", name + ".json");
const fixture = (name) => read(file(name));
const temp = (t) => {
  let dir = mkdtempSync(join(tmpdir(), "课堂 验收-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};
test("全库工程与格式校验", () => {
  for (const k of [
    ...Object.keys(lib).filter((x) => x !== "construction"),
    "projectile",
  ]) {
    const p = prepare(fixture(k));
    assert.ok(p.model.samples.length && p.model.events.length);
    assert.equal(p.scene.kind, k === "projectile" ? "construction" : k);
  }
  for (const x of [
    { version: 2 },
    { kind: "__proto__" },
    { params: { B: 0 } },
    { params: { ratioo: 4 } },
    { width: 187 },
    { fps: -1 },
    { duration: 1e6 },
    { format: "bat" },
    { code: "alert(1)" },
  ])
    assert.throws(() => prepare({ ...fixture("helix"), ...x }));
});
test("几何依赖、公式与安全边界", () => {
  const x = fixture("projectile");
  const m = prepare(x).model;
  assert.ok(Math.abs(m.answer.range_m - 14 * Math.SQRT2) < 1e-10);
  assert.ok(Math.abs(m.samples.at(-1)[4]) < 1e-8);
  x.params.vars.z = "a";
  x.params.vars.a = "z";
  assert.throws(() => prepare(x), /循环/);
  x.params.vars.a = ["process.exit", 0];
  assert.throws(() => prepare(x), /不支持/);
  x.params.vars.a = "missing";
  assert.throws(() => prepare(x), /未定义/);
  x.params.vars.a = ["/", 1, 0];
  assert.throws(() => prepare(x), /越界/);
});
test("折射、临界角与全反射", () => {
  const { solve } = lib.optics;
  assert.ok(Math.abs(solve().answer.critical_deg - 41.8103149) < 1e-6);
  assert.equal(solve().answer.isTIR, true);
  assert.ok(
    Math.abs(solve({ n1: 1, n2: 1.5, end: 30 }).answer.exit_deg - 19.47122063) <
      1e-6,
  );
  assert.equal(solve({ n1: 1, n2: 1.5 }).events.length, 1);
});
test("网格导入与速度量纲", () => {
  assert.throws(() => lib.rotor.readStl(Buffer.alloc(83)));
  const p = prepare(fixture("rotor"));
  assert.equal(p.model.mesh.length, 1232);
  assert.ok(Math.abs(p.model.answer.speed_m_s - 0.1632) < 1e-7);
});
test("多分镜停顿、倒放；检测嵌套课程", () => {
  const s = fixture("sequence"),
    m = prepare(s).model;
  assert.equal(m.events[2].time, 5 / 18);
  assert.ok(m.clips[3].from > m.clips[3].to);
  s.params.clips[0].scene.kind = "sequence";
  assert.throws(() => prepare(s));
});
test("ASC 真实编码并检查输出", async (t) => {
  let x = Buffer.from(
    JSON.stringify({
      ...fixture("helix"),
      width: 180,
      height: 320,
      duration: 0.5,
      fps: 12,
    }),
  );
  const dir = temp(t);
  for (const stage of steps)
    x = Buffer.from(await stage.run(x, { temp: dir, rules: {} }));
  assert.ok(verify(x));
  assert.equal(x.subarray(4, 8).toString(), "ftyp");
});
test("MCP stdio 初始化、求解、出图与跨项目路径保护", (t) => {
  const dir = temp(t),
    scene = fixture("optics");
  const req = [
    ["initialize", { protocolVersion: "2025-06-18" }],
    ["tools/list", {}],
    ["tools/call", { name: "physanim_solve", arguments: { scene } }],
    ...["shot.png", "../escape.mp4"].map((output) => [
      "tools/call",
      { name: "physanim_render", arguments: { scene, output } },
    ]),
  ];
  const input =
    req
      .map(([method, params], i) =>
        JSON.stringify({ id: i, method, params, jsonrpc: "2.0" }),
      )
      .join("\n") + "\n";
  const answers = execFileSync(
    process.execPath,
    [join(import.meta.dirname, "mcp.mjs"), dir],
    { input, encoding: "utf8", windowsHide: true },
  )
    .trim()
    .split("\n")
    .map((s) => JSON.parse(s).result);
  assert.equal(answers[0].protocolVersion, "2025-06-18");
  assert.equal(answers[1].tools.length, 4);
  assert.ok(JSON.parse(answers[2].content[0].text).answer.isTIR);
  assert.ok(readFileSync(join(dir, "shot.png")).length > 512);
  assert.ok(answers[4].isError);
});
test("交付物完整性与重复写保护", (t) => {
  const root = temp(t),
    dest = join(root, "示例"),
    cli = join(import.meta.dirname, "cli.mjs");
  const call = (...a) =>
    execFileSync(process.execPath, [cli, ...a], {
      windowsHide: true,
      encoding: "utf8",
      stdio: "pipe",
    });
  call("bundle", file("projectile"), dest, "--formats", "mp4,svg,json,csv",
    "--size","320x180","--duration","0.5","--fps","12");
  assert.ok(JSON.parse(call("verify", dest)).passed);
  assert.throws(() => call("bundle", file("projectile"), dest));
  appendFileSync(join(dest, "lesson.csv"), "a");
  assert.throws(() => call("verify", dest), /校验失败/);
});
