import assert from "node:assert/strict";
import { join } from "node:path";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { normalize, prepare, parse, deliver, sha } from "./core.mjs";
// ASC stores user data only, never a runnable function in checkpoints.
export const steps = [
  {
    name: "normalize",
    run: (bytes) => JSON.stringify(normalize(parse(bytes))),
  },
  {
    name: "solve",
    run(bytes) {
      const { scene, model } = prepare(parse(bytes));
      return JSON.stringify({ scene, model });
    },
  },
  {
    name: "render",
    async run(bytes, { temp }) {
      const { scene, model } = JSON.parse(bytes.toString("utf8"));
      const payload = prepare(scene);
      assert.equal(
        sha(JSON.stringify(model)),
        sha(JSON.stringify(payload.model)),
        "重算结果与检查点不同",
      );
      const file = join(temp, "artifact." + scene.format);
      await deliver(payload, file);
      return readFileSync(file);
    },
  },
];
export function verify(bytes) {
  if (!bytes.length) throw Error("交付为空");
  const sig = bytes.subarray(0, 48).toString();
  if (
    sig.includes("ftyp") ||
    bytes.readUInt32BE(0) === 0x89504e47 ||
    bytes.readUInt32BE(0) === 0x1a45dfa3 ||
    sig.startsWith("GIF8")
  )
    return true;
  if (sig.startsWith("{")) return !!parse(bytes).answer;
  if (sig.startsWith("<!doctype html>")) return bytes.includes('id="film"');
  if (sig.startsWith("<svg ")) return bytes.includes("</svg>");
  return /^[a-zA-Z_]\w*,/.test(sig) || sig.includes(" --> ");
}
export async function test({ rules }) {
  assert.deepEqual(
    Object.keys(rules),
    [],
    "此版本规则由源码与工程参数共同确定",
  );
  const h = prepare({ version: 1, kind: "helix" });
  assert.ok(Math.abs(h.model.answer.turns - 2.25) < 1e-10);
  const v = prepare({ version: 1, kind: "helix", params: { ratio: 0.5625 } });
  assert.ok(Math.abs(v.model.answer.turns - 3) < 1e-10);
  assert.ok(
    prepare({ version: 1, kind: "pendulum" }).model.answer.maxEnergyError <
      1e-6,
  );
  assert.ok(
    prepare({ version: 1, kind: "interference" }).model.answer.intensity <
      1e-10,
  );
  assert.equal(prepare({ version: 1, kind: "motion" }).model.events.length, 6);
  const p = join(import.meta.dirname, "examples", "projectile.json");
  const temp = mkdtempSync(join(tmpdir(), "physanim-test-"));
  try {
    let bytes = Buffer.from(
      JSON.stringify({
        ...parse(readFileSync(p)),
        width: 256,
        height: 144,
        format: "png",
      }),
    );
    for (const stage of steps)
      bytes = Buffer.from(await stage.run(bytes, { temp, rules }));
    assert.ok(verify(bytes) && bytes.length > 400);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  return [
    "helix-quarter-and-full-turn",
    "pendulum-energy",
    "interference-minimum",
    "motion-six-shots",
    "construction-real-png",
  ];
}
