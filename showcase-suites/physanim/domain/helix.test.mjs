import test from "node:test";
import assert from "node:assert/strict";
import { solve, validateMatlab } from "./helix.mjs";
import { tmpdir } from "node:os";

const near = (x, y, tolerance) =>
  assert.ok(Math.abs(x - y) < tolerance, x + " vs " + y);
test("正电荷经选速器入射，9π/2 相位命中第四象限", () => {
  const { answer: a, events, samples } = solve();
  near(a.turns, 2.25, 1e-10);
  near(a.time, 45e-6 * Math.PI, 1e-13);
  near(a.pitch, 0.6 * Math.PI, 1e-10);
  near(a.radius, 0.4, 1e-12);
  near(a.omega, 1e5, 1e-9);
  const target = [0.4, -0.4, (27 * Math.PI) / 20, 0, -4e4, 3e4];
  [...a.position, ...a.velocity].forEach((x, i) => near(x, target[i], 1e-8));
  assert.equal(samples.length, 3601);
  assert.ok(
    events.every(
      (e, i) =>
        e.time >= 0 && e.time <= 1 && (!i || e.time > events[i - 1].time),
    ),
  );
  for (const [t, x, y, z, vx, vy, vz] of samples) {
    near(z, 3e4 * t, 1e-9);
    near(Math.hypot(x, y + 0.4), 0.4, 1e-10);
    near(Math.hypot(vx, vy, vz), 5e4, 1e-8);
    near(vx, a.omega * (y + 0.4), 1e-8);
    near(vy, -a.omega * x, 1e-8);
  }
});
test("改变纵向速度后重新生成轨道、圈数和交点", () => {
  const { answer: a } = solve({ ratio: 0.5625 });
  near(a.turns, 3, 1e-12);
  near(Math.hypot(...a.position.slice(0, 2)), 0, 1e-10);
  near(a.radius, 0.4, 1e-12);
  const { answer: b } = solve({
    B: 0.2,
    E: 8000,
    ratio: 0.5,
    L: Math.PI / 10,
    qm: 1e6,
  });
  near(b.turns, 0.5, 1e-12);
  near(b.position[1], -0.4, 1e-12);
  near(b.velocity[0], -40000, 1e-8);
});
test("无效参数诊断", () => {
  for (const p of [
    { B: 0 },
    { E: Infinity },
    { L: -1 },
    { qm: "1e6" },
    { typo: 2 },
    { ratio: 0 },
    { L: 1e8 },
    { E: 1e8 },
  ])
    assert.throws(() => solve(p));
});
if (process.env.PHYSANIM_MATLAB_TEST === "1")
  test("MATLAB ode45 复核", () => {
    const report = validateMatlab(solve(), tmpdir());
    assert.equal(report.passed, true);
    assert.equal(report.count, 3601);
  });
