#!/usr/bin/env node
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  lstatSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { resolve, dirname, join, basename, extname } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import {
  version,
  lib,
  formats,
  normalize,
  prepare,
  summary,
  sha,
  read,
  save,
  json,
  deliver,
  csv,
} from "./core.mjs";
import { doctor, verifyFile, inspectComposition, measureVisibility } from "./render.mjs";
import { projection, summarize } from "./projector.mjs";
import { ingest } from "./materials.mjs";
import {plan as soundPlan,mix,verifySound,soundPack,mux} from "./sound.mjs";

import {scoreMovie} from "./score.mjs";
const home = import.meta.dirname,
  examples = join(home, "examples");
const help = [
  "PhysAnim " + version + " · node domain/cli.mjs",
  "doctor | list | init KIND PROJECT.json [--size 1080x1440]",
  "ingest MATERIAL NEW_DIR | track VIDEO NEW_DIR SETTINGS.json",
  "import CSV_OR_STL PROJECT.json [PARAMS.json]",
  "solve PROJECT.json [--matlab] | render PROJECT.json OUT.ext [--at 0.5] [--set JSON] [--predict]",
  "proof PROJECT.json SHEET.png | bundle PROJECT.json NEW_DIR [--formats mp4,html,png,csv,json,srt]",
  "vary PROJECT.json NEW_DIR --key PARAMETER --values 0.5,1,2 [--formats html,png,json]",
  "verify FILE_OR_BUNDLE | custom TRUSTED.mjs PROJECT.json OUT.ext",
  "pair PROJECT.json NEW_DIR [--module TRUSTED.mjs] [--formats mp4,html]",
  "projector PROJECT.json NEW_DIR [--module TRUSTED.mjs] [--screen 3 --distance 12]",
  "soundplan SCENE.json PLAN.json [--module TRUSTED.mjs]",
  "score SILENT.mp4 PLAN.json NEW_DIR (--brief BRIEF.json | --score PROJECT.json | --music FILE.wav [--provider wav|sound]) [--studio SUITE] [--config FILE]",
  "mix SILENT.mp4 PLAN.json NEW_DIR (--music SCORE.wav | --effects-only) [--effects FOLEY.wav]",
  "dub SILENT.mp4 MASTER.wav NEW.mp4 | soundpack SILENT.mp4 MASTER.wav ASC.json",
  "verify-sound NEW.mp4 [SILENT.mp4]",
  "渲染覆盖选项 --size 1080x1920 --fps 60 --duration 16 --at 0.6 --set JSON --predict --transparent",
  "视频时间采样 --samples 1|2|4|8|16 --shutter 144",
  "输出 " + formats.join(" ") + " · SVG 限 construction",
].join("\n");
const [cmd, ...args] = process.argv.slice(2),
  pos = [],
  flags = Object.create(null);
const controller = new AbortController();
process.once("SIGINT", () => controller.abort(Error("用户取消")));
function options(allowed = "") {
  const valid = allowed.split(" ");
  for (const k in flags)
    if (!valid.includes(k)) throw Error("当前命令不支持 --" + k);
}
function arity(a, b = a) {
  if (pos.length < a || pos.length > b) throw Error("参数数量有误\n" + help);
}
function project(f) {
  const x = read(f);
  if (flags.size) {
    if (!/^\d+x\d+$/.test(flags.size)) throw Error("尺寸示例 1080x1920");
    [x.width, x.height] = flags.size.split("x").map(Number);
  }
  for (const k of ["fps", "duration", "at", "samples", "shutter"])
    if (k in flags) x[k] = Number(flags[k]);
  for (const k of ["predict", "transparent"]) if (flags[k]) x[k] = true;
  if (flags.set) {
    let patch = JSON.parse(flags.set);
    if (!patch || Array.isArray(patch) || typeof patch !== "object")
      throw Error("--set 接受 JSON 对象");
    x.params = { ...x.params, ...patch };
  }
  return x;
}
const mime = (f) => extname(f).toLowerCase().slice(1);
const newDir = (dir) => {
  mkdirSync(dirname(dir), { recursive: true });
  mkdirSync(dir);
};
const basic = "size fps duration at set predict transparent samples shutter";
function probe(exe, args) {
  const x = spawnSync(exe, args, {
    encoding: "utf8",
    timeout: 8000,
    windowsHide: true,
  });
  return x.status === 0 ? x.stdout.trim().split(/\r?\n/)[0] : null;
}
function metadata() {
  return {
    version,
    revision: existsSync(join(home, "../.git"))
      ? probe("git", ["-C", dirname(home), "rev-parse", "HEAD"])
      : null,
    node: process.version,
    platform: process.platform,
  };
}
function progress(file) {
  let last = -1;
  return {
    signal: controller.signal,
    onProgress: (f) => {
      const next = Math.floor(10 * f);
      if (next !== last) {
        process.stderr.write(basename(file) + " " + next * 10 + "%\n");
        last = next;
      }
    },
  };
}
const record = (file, info) => ({
  name: basename(file),
  bytes: statSync(file).size,
  sha256: sha(readFileSync(file)),
  ...info,
});
async function exportOne(p, file, extra = {}) {
  const info = await deliver(p, file, { ...progress(file), ...extra });
  return record(file, info);
}
function computeMatlab({ scene, model }) {
  if (scene.kind !== "helix") throw Error("MATLAB 复核适用于 helix");
  const tmp = mkdtempSync(join(tmpdir(), "physanim-matlab-"));
  try {
    return lib.helix.validateMatlab(model, tmp);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
async function bundle(p, dir, types) {
  const { scene, model } = p;
  if (
    types.some((t) => !formats.includes(t)) ||
    new Set(types).size !== types.length
  )
    throw Error("格式未支持或重复");
  if (scene.predict && types.some((t) => ["json", "csv"].includes(t)))
    throw Error("预测版请单独导出学生用媒体，计算数据会透露答案");
  newDir(dir);
  const files = [];
  const put = (name, value) => {
    const f = join(dir, name);
    save(f, value);
    files.push(record(f, {}));
  };
  put("scene.json", json(scene));
  if (flags.matlab) put("matlab.json", json(computeMatlab(p)));
  if (model.observations?.length && !scene.predict)
    put("residuals.csv", csv(model.observationColumns, model.observations));
  for (const t of types)
    files.push(await exportOne(p, join(dir, "lesson." + t)));
  files.push(await exportOne(p, join(dir, "proof.png"), { proof: true }));
  const report = { ...metadata(), kind: scene.kind, files };
  save(join(dir, "manifest.json"), json(report));
  return report;
}
async function verify(f) {
  if (!statSync(f).isDirectory()) return verifyFile(f);
  const m = read(join(f, "manifest.json"));
  if (
    !Array.isArray(m.files) ||
    !m.files.some((x) => x.name === "scene.json") ||
    !m.files.some((x) => x.name === "proof.png")
  )
    throw Error("缺少交付清单");
  const accepted = new Set(["scene.json", "proof.png", "matlab.json",
    "residuals.csv", ...formats.map(ext=>"lesson."+ext)]);
  for (const r of m.files) {
    if (!accepted.delete(r.name)) throw Error("清单文件名无效或重复 "+r.name);
    const child = join(f, r.name);
    if (!lstatSync(child).isFile() || sha(readFileSync(child)) !== r.sha256)
      throw Error("校验失败 " + r.name);
  }
  const project = read(join(f, "scene.json")),
    payload = prepare(project);
  for (const r of m.files) {
    const ext = mime(r.name),
      file = join(f, r.name);
    if (["mp4", "png", "gif", "webm", "html"].includes(ext))
      await verifyFile(file, { ...project, proof: r.name === "proof.png" });
    if (
      r.name === "lesson.json" &&
      JSON.stringify(read(file).answer) !== JSON.stringify(payload.model.answer)
    )
      throw Error("答案与重算结果不同");
  }
  return { passed: true, files: m.files.length, kind: project.kind };
}
function convert(file, dest, settings) {
  const b = readFileSync(file);
  const s = {
    version: 1,
    params: settings || {},
    sources: [{ role: "asset", name: basename(file), sha256: sha(b) }],
  };
  if (mime(file) === "stl") {
    s.kind = "rotor";
    s.params.mesh = lib.rotor.readStl(b);
  } else if (mime(file) === "csv") {
    const lines = b
      .toString("utf8")
      .replace(/^\uFEFF/, "")
      .trim()
      .split(/\r?\n/);
    if (!/^(t|t_s),(theta|theta_rad)$/.test(lines.shift().trim()))
      throw Error("CSV 文件头应为 t,theta 或 t_s,theta_rad");
    s.kind = "pendulum";
    s.sources[0].role = "measurement";
    const report = join(dirname(file), "quality.json");
    if (basename(file) === "observations.csv" && existsSync(report)) {
      const q = read(report);
      if (q.kind === "synthetic-video") s.sources[0].role = "synthetic";
      if (q.ok && Number.isFinite(q.settings?.length))
        s.params.length ??= q.settings.length;
    }
    s.params.data = lines.map((l) =>
      l.split(",").map((x) => (x.trim() ? Number(x) : NaN)),
    );
    if (s.params.data.length < 2) throw Error("观测数据不足");
  } else throw Error("import 需要二进制 STL 或单摆 CSV");
  const p = prepare(s);
  save(dest, json(p.scene));
  return { file: dest, answer: p.model.answer };
}
async function main() {
  for (let i = 0; i < args.length; i++) {
    const x = args[i];
    if (!x.startsWith("--")) {
      pos.push(x);
      continue;
    }
    const k = x.slice(2);
    if (!k || Object.hasOwn(flags, k)) throw Error("重复或空选项");
    if (["matlab", "predict", "transparent","effects-only"].includes(k)) flags[k] = true;
    else {
      if (!args[i + 1] || args[i + 1].startsWith("--"))
        throw Error("缺少参数 " + x);
      flags[k] = args[++i];
    }
  }
  if (!cmd || cmd === "help" || cmd === "--help") return help;
  const [a, b, c] = pos;
  if (cmd==="soundplan"){
    options("module");arity(2);
    if(flags.module&&!flags.module.endsWith(".mjs"))throw Error("请指定可信自编模块");
    const mod=flags.module?await import(pathToFileURL(resolve(flags.module))):undefined;
    const draft=soundPlan(prepare(read(a),mod));
    save(b,json(draft));return draft;
  }
  if(cmd==="score"){options("brief score music provider studio config effects");arity(3);return scoreMovie(a,read(b),resolve(c),flags)}
  if(cmd==="mix"){
    options("music effects effects-only");arity(3);
    return mix(a,read(b),resolve(c),{music:flags.music,effects:flags.effects,effectsOnly:flags["effects-only"]});
  }
  if(cmd==="verify-sound"){options();arity(1,2);return verifySound(a,b)}
  if(cmd==="soundpack"){options();arity(3);return soundPack(a,b,c)}
  if(cmd==="dub"){
    options();arity(3);
    if(extname(c).toLowerCase()!==".mp4")throw Error("输出应为 MP4");
    return mux(a,b,resolve(c));
  }
  if (cmd === "list") {
    options();
    arity(0);
    return {
      version,
      scenes: Object.keys(lib),
      examples: readdirSync(examples),
      formats,
    };
  }
  if (cmd === "doctor") {
    options();
    arity(0);
    const d = await doctor();
    if (!d.ok) process.exitCode = 1;
    return {
      ...metadata(),
      ...d,
      optional: {
        matlab: probe(process.platform === "win32" ? "where.exe" : "which", [
          "matlab",
        ]),
        python: probe(process.env.PHYSANIM_PYTHON || "python", ["--version"]),
        pdf: probe(process.platform === "win32" ? "where.exe" : "which", [
          process.env.PHYSANIM_PDFTOPPM || "pdftoppm",
        ]),
      },
    };
  }
  if (cmd === "init") {
    options("size");
    arity(2);
    if (!/^[a-z0-9-]+$/.test(a)) throw Error("请输入示例名");
    const f = join(examples, a + ".json"), raw=normalize(project(f));
    if (!flags.size && raw.height>raw.width) {
      raw.width=1080;
      raw.height=1440;
    }
    const s = normalize(raw);
    prepare(s);
    save(b, json(s));
    return { project: resolve(b), kind: s.kind };
  }
  if (cmd === "ingest") {
    options();
    arity(2);
    return ingest(resolve(a), resolve(b));
  }
  if (cmd === "track") {
    options();
    arity(3);
    const { frames, ...r } = await (
      await import("./track.mjs")
    ).track(resolve(a), resolve(b), read(c));
    return r;
  }
  if (cmd === "import") {
    options();
    arity(2, 3);
    return convert(a, b, c ? read(c) : null);
  }
  if (cmd === "verify") {
    options();
    arity(1);
    return verify(resolve(a));
  }
  if(cmd==="projector"){
    arity(2);
    options("module screen distance");
    if(flags.module&&!flags.module.endsWith(".mjs"))throw Error("请指定可信的 .mjs 模块");
    const trusted=flags.module?await import(pathToFileURL(resolve(flags.module))):undefined;
    const p=prepare(read(a),trusted), screen=Number(flags.screen??3),distance=Number(flags.distance??12);
    const html=projection(p,screen,distance);
    const dir=resolve(b);
    newDir(dir);
    const report=summarize(await measureVisibility(p),p.scene,screen,distance);
    save(join(dir,"preview.html"),html);
    save(join(dir,"visibility.json"),json(report));
    return report;
  }
  if (cmd === "pair") {
    arity(2);
    options("module formats fps duration samples shutter at set predict");
    const types=(flags.formats??"mp4,html").split(",");
    if(types.some(x=>!["mp4","html","png"].includes(x)) || new Set(types).size!==types.length)
      throw Error("双画幅格式可用 mp4、html、png，不能重复");
    if(flags.module && !flags.module.endsWith(".mjs")) throw Error("请指定可信的 .mjs 模块");
    const trusted=flags.module ? await import(pathToFileURL(resolve(flags.module))) : undefined;
    const source=project(a);
    const shots=[["portrait",1080,1440],["wide",1920,1080]].map(([name,width,height])=>
      [name,prepare({...structuredClone(source),width,height},trusted)]);
    if(JSON.stringify(shots[0][1].model.answer)!==JSON.stringify(shots[1][1].model.answer))
      throw Error("两种画幅的求解答案不同");
    const dir=resolve(b);
    newDir(dir);
    const report={...metadata(),layouts:{},files:[]};
    for(const [name,p] of shots){
      report.layouts[name]=await inspectComposition(p);
      for(const ext of types)report.files.push(await exportOne(p,join(dir,name+"."+ext)));
    }
    save(join(dir,"composition.json"),json(report));
    return report;
  }
  if (cmd === "custom") {
    arity(3);
    options(basic);
    if (!a.endsWith(".mjs"))
      throw Error("仅可调用主动指定并审阅的本地 .mjs 模块");
    const trusted = await import(pathToFileURL(resolve(a)));
    return exportOne(prepare(project(b), trusted), resolve(c));
  }
  if (cmd === "vary") {
    options(basic + " key values formats");
    arity(2);
    const values = flags.values
      ?.split(",")
      .map((x) => (x.trim() ? Number(x) : NaN));
    if (
      !values?.length ||
      values.length > 32 ||
      !values.every(Number.isFinite) ||
      !flags.key
    )
      throw Error("请给出 --key 与最多 32 个数字组成的 --values");
    const s = project(a),
      dir = resolve(b),
      summary = [];
    newDir(dir);
    for (const [i, v] of values.entries()) {
      const p = prepare({ ...s, params: { ...s.params, [flags.key]: v } }),
        id = "case-" + (i + 1);
      await bundle(
        p,
        join(dir, id),
        (flags.formats || "html,png,json").split(","),
      );
      summary.push({ id, value: v, answer: p.model.answer });
    }
    save(join(dir, "comparison.json"), json(summary));
    return summary;
  }
  if (cmd === "solve") {
    options(basic + " matlab");
    arity(1);
    const p = prepare(project(a));
    return { ...summary(p), ...(flags.matlab && { matlab: computeMatlab(p) }) };
  }
  if (cmd === "bundle") {
    options(basic + " formats matlab");
    arity(2);
    const p = prepare(project(a));
    return bundle(
      p,
      resolve(b),
      (
        flags.formats ||
        (p.scene.predict ? "mp4,html,png" : "mp4,html,png,csv,json,srt")
      ).split(","),
    );
  }
  if (["render", "proof"].includes(cmd)) {
    options(basic);
    arity(2);
    if (cmd === "proof" && mime(b) !== "png") throw Error("预览拼图使用 PNG");
    return exportOne(prepare(project(a)), resolve(b), {
      proof: cmd === "proof",
    });
  }
  throw Error(help);
}
try {
  const v = await main();
  console.log(typeof v === "string" ? v : json(v));
} catch (e) {
  console.error(JSON.stringify({ ok: false, action: cmd, error: e.message }));
  process.exitCode = 1;
}
