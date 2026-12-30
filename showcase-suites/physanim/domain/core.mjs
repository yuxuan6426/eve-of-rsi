import * as optics from "./optics.mjs";
import * as helix from "./helix.mjs";
import * as interference from "./interference.mjs";
import * as pendulum from "./pendulum.mjs";
import * as motion from "./motion.mjs";
import * as rotor from "./rotor.mjs";
import * as construction from "./construction.mjs";
import * as sequence from "./sequence.mjs";
import { render } from "./render.mjs";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, extname } from "node:path";
import { createHash } from "node:crypto";

import { cinema } from "./cinema.mjs";
export const version = "0.6.0-dev.1";
export const lib = {
  optics,
  helix,
  interference,
  pendulum,
  motion,
  rotor,
  construction,
  sequence,
};
export const allowed = {
  optics: "n1 n2 start end",
  helix: "B E L ratio qm",
  motion: "shade radius traces zoom lengths",
  interference: "wavelength d L order",
  pendulum: "theta0 omega0 seconds g length data",
  rotor: "omega seconds mark mesh",
  construction: "seconds view vars layers events constants answer stop",
  sequence: "clips",
};
export const defaults = {
  version: 1,
  width: 1080,
  height: 1920,
  duration: 12,
  fps: 60,
  samples: 1,
  shutter: 144,
  at: 0.63,
  predict: false,
  transparent: false,
  format: "mp4",
  title: "",
  params: {},
  sources: [],
};
export const formats = [
  "mp4",
  "html",
  "png",
  "gif",
  "webm",
  "svg",
  "csv",
  "json",
  "srt",
];
export const sha = (b) => createHash("sha256").update(b).digest("hex");
export function parse(b) {
  if (b.length > 32 * 1024 * 1024) throw Error("输入超过 32 MiB");
  return JSON.parse(b.toString().replace(/^\uFEFF/, ""));
}
export const read = (f) => parse(readFileSync(f));
export const json = (x) => JSON.stringify(x, null, 2) + "\n";
export function save(file, bytes) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, bytes, { flag: "wx" });
}
export function object(x, label) {
  if (!x || typeof x !== "object" || Array.isArray(x))
    throw Error(label + " 必须是对象");
}
function only(x, keys) {
  for (const k of Object.keys(x))
    if (!keys.includes(k)) throw Error("未知字段 " + k);
}
export function normalize(x) {
  object(x, "工程");
  only(x, [...Object.keys(defaults), "kind"]);
  if (x.version !== 1 || !Object.hasOwn(lib, x.kind))
    throw Error("工程需要 version=1 与有效 kind");
  const s = { ...defaults, ...x };
  if (![1,2,4,8,16].includes(s.samples) || !Number.isFinite(s.shutter) ||
      s.shutter < 0 || s.shutter > 360) throw Error("采样数取 1/2/4/8/16，快门角在 0 至 360 度内");
  object(s.params, "params");
  only(s.params, allowed[s.kind].split(" "));
  if (
    typeof s.title !== "string" ||
    s.title.length > 160 ||
    typeof s.predict !== "boolean" ||
    typeof s.transparent !== "boolean"
  )
    throw Error("标题或布尔选项不正确");
  if (!Array.isArray(s.sources) || s.sources.length > 80)
    throw Error("sources 必须是资料描述数组");
  for (const src of s.sources) {
    object(src, "来源");
    only(src, ["name", "role", "sha256", "note"]);
    if (
      ![
        "given",
        "reference",
        "answer",
        "measurement",
        "asset",
        "timing",
        "synthetic",
      ].includes(src.role) ||
      typeof src.name !== "string" ||
      !src.name.trim() ||
      src.name.length > 512 ||
      (src.sha256 !== undefined && !/^[0-9a-f]{64}$/.test(src.sha256)) ||
      (src.note !== undefined && typeof src.note !== "string")
    )
      throw Error("资料角色、指纹或名称无效");
  }
  if (
    ![s.width, s.height].every(
      (k) => Number.isInteger(k) && k >= 64 && k <= 4096 && !(k % 2),
    ) ||
    s.width * s.height > 9e6
  )
    throw Error("画幅须为偶数，64 至 4096，最多 900 万像素");
  if (
    !Number.isInteger(s.fps) ||
    s.fps < 1 ||
    s.fps > 120 ||
    !Number.isFinite(s.duration) ||
    s.duration <= 0 ||
    s.duration > 600 ||
    s.duration * s.fps < 1 ||
    !Number.isFinite(s.at) ||
    s.at < 0 ||
    s.at > 1
  )
    throw Error("fps 1–120，时长最多 600 秒，at 0–1");
  if (
    !formats.includes(s.format) ||
    (s.format === "svg" && s.kind !== "construction")
  )
    throw Error("格式不适用于本场景 " + s.format);
  if (s.transparent && !["rotor", "construction"].includes(s.kind))
    throw Error("透明底仅限 rotor、construction");
  return s;
}
export function prepare(x, custom) {
  const scene = custom
    ? normalize({ ...x, kind: "construction", params: {} })
    : normalize(x);
  if (custom) {
    object(x.params || {}, "自定义参数");
    scene.kind = "custom";
    scene.params = x.params || {};
  }
  const module = custom || lib[scene.kind];
  if (!custom && scene.kind === "sequence")
    return sequence.compileSequence(scene, prepare);
  const model = module.solve(scene.params, scene);
  object(model, "求解结果");
  object(model.answer, "答案");
  if (
    !Array.isArray(model.events) ||
    !model.events.length ||
    model.events.some(
      (v, i, ev) =>
        typeof v.label !== "string" ||
        v.label.length > 120 ||
        !Number.isFinite(v.time) ||
        v.time < 0 ||
        v.time > 1 ||
        (i && ev[i - 1].time > v.time),
    )
  )
    throw Error("事件按 0..1 递增，并包含 label");
  if (
    !Array.isArray(model.samples) ||
    !model.samples.length ||
    !Array.isArray(model.columns) ||
    model.columns.some(
      (s) => typeof s !== "string" || !/^[a-zA-Z_][\w/]*$/.test(s),
    ) ||
    model.samples.some(
      (row) =>
        row.length !== model.columns.length || !row.every(Number.isFinite),
    )
  )
    throw Error("数值样本或列名有误");
  JSON.stringify(model, (_, v) => {
    if (typeof v === "number" && !Number.isFinite(v))
      throw Error("模型存在非有限值");
    return v;
  });
  if (scene.predict)
    model.events = model.events.map((e, i) => ({
      ...e,
      label: "观察 " + (i + 1),
    }));
  return {
    scene,
    model,
    code: custom ? "function(c,u,m,s){return ("+module.draw.toString()+")(c,u,m,s,("+cinema.toString()+")(u*s.duration))}" : module.draw.toString(),
    solver:
      !custom && scene.kind !== "construction" ? module.solve.toString() : null,
  };
}
export function summary({ scene, model }) {
  const { kind, width, height, duration, fps, sources, predict } = scene;
  const { params, events, answer, columns, units, assumptions, samples } =
    model;
  return {
    version,
    kind,
    width,
    height,
    duration,
    fps,
    predict,
    sources,
    params: Object.fromEntries(
      Object.entries(params || {}).map(([k, v]) => [
        k,
        Array.isArray(v) && v.length > 20 ? { length: v.length } : v,
      ]),
    ),
    events,
    answer,
    columns,
    units,
    assumptions,
    sampleCount: samples.length,
  };
}
export function csv(cols, samples) {
  return [cols, ...samples].map((row) => row.join(",")).join("\r\n") + "\r\n";
}
export function srt({ model, scene }) {
  const stamp = (x) =>
    new Date(Math.round(1000 * x * scene.duration))
      .toISOString()
      .slice(11, 23)
      .replace(".", ",");
  return model.events
    .filter((v) => v.time < 1)
    .map((e, i) =>
      [
        i + 1,
        stamp(e.time) + " --> " + stamp(model.events[i + 1]?.time ?? 1),
        e.label,
        "\n",
      ].join("\n"),
    )
    .join("");
}
export async function deliver(payload, file, opts = {}) {
  const { model, scene } = payload,
    ext = extname(file).slice(1).toLowerCase();
  if (!formats.includes(ext)) throw Error("扩展名不支持 " + ext);
  if (
    scene.transparent &&
    !["png", "svg", "webm", "html"].includes(ext) &&
    !["json", "csv", "srt"].includes(ext)
  )
    throw Error("透明底请导出 WebM、SVG 或 PNG");
  if (ext === "svg") {
    if (scene.kind !== "construction") throw Error("SVG 需要 construction");
    save(file, construction.svg(model, scene));
  } else if (ext === "json") save(file, json(summary(payload)));
  else if (ext === "srt") save(file, srt(payload));
  else if (ext === "csv") save(file, csv(model.columns, model.samples));
  else return render(payload, file, opts);
  return { format: ext, bytes: readFileSync(file).length };
}
