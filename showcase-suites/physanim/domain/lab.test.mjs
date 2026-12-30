import { test } from "node:test";
import assert from "node:assert/strict";
import { solve as light } from "./interference.mjs";
import { solve as pendulum } from "./pendulum.mjs";

function near(a, b, tol = 1e-9) {
  assert.ok(Math.abs(a - b) <= tol, `${a} and ${b} differ by more than ${tol}`);
}

test("double slit: symmetry, dark minima and central maximum", () => {
  const bright = light({ order: 0 }).answer;
  near(bright.intensity, 1);
  near(bright.x, 0);
  const { answer, samples } = light();
  near(answer.x, 0.0045, 3e-8);
  near(answer.delta, 9e-7, 1e-15);
  near(answer.intensity, 0);
  const opposite = light({ order: -1.5 }).answer;
  near(opposite.x, -answer.x);
  near(opposite.phase, -answer.phase);
  samples.forEach(([x, r1, r2, dr, p, v], i) => {
    assert.ok(v >= 0 && v <= 1);
    near(r2 - r1, dr, 1e-14);
    near(v, samples[samples.length - 1 - i][5]);
  });
});
test("double slit: exact geometry retains accuracy outside small-angle limit", () => {
  const {
    answer: { r1, r2, bright },
  } = light({ d: 0.04, wavelength: 0.01, L: 0.1, order: 3 });
  near(r2 - r1, 0.03, 1e-14);
  assert.ok(bright);
  assert.throws(() => light({ d: 0 }));
  assert.throws(() => light({ order: 1.23 }));
});
test("nonlinear pendulum: large angle returns to starting point after two periods", () => {
  const { answer, samples } = pendulum({ theta0: Math.PI / 2 });
  near(answer.period, (4 * 1.8540746773013719) / Math.sqrt(9.81));
  near(samples.at(-1)[1], Math.PI / 2, 1e-7);
  assert.ok(answer.maxEnergyError < 1e-7);
  assert.ok(answer.period > answer.smallAnglePeriod);
  near(
    pendulum({ theta0: 0.0001 }).answer.period,
    (2 * Math.PI) / Math.sqrt(9.81),
    2e-9,
  );
  assert.equal(pendulum({ theta0: 0 }).answer.period, null);
});
test("observations: preserve time origin and compare at irregular timestamps", () => {
  const data = [
    [50, 0],
    [50.1, 0.2],
    [50.36, -0.1],
    [50.94, 0.3],
  ];
  const m = pendulum({ data });
  near(m.answer.origin, 50);
  near(m.answer.rmse, Math.sqrt(0.14 / 4));
  near(m.observations[2][0], 0.36);
  near(m.observations[2][3], -0.1);
  assert.equal(m.params.data.length, 4);
  assert.throws(() => pendulum({ data, seconds: 0.2 }));
  assert.throws(() =>
    pendulum({
      data: [
        [0, 0],
        [0, 1],
      ],
    }),
  );
  assert.throws(() => pendulum({ length: -1 }));
  assert.throws(() => pendulum({ omega0: 10 }));
});
test("JSON roundtrip leaves finite, uniform sample tables", () => {
  for (const sim of [light(), pendulum()]) {
    const m = JSON.parse(JSON.stringify(sim));
    assert.ok(
      m.samples.every(
        (row) => row.length === m.columns.length && row.every(Number.isFinite),
      ),
    );
    assert.ok(m.events.every((e) => e.time >= 0 && e.time <= 1));
  }
});
