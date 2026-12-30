/**
 * Deterministic local Canvas renderer. Only the suite supplies draw() code.
 * Scene and solver inputs cross the browser boundary as inert JSON.
 */
import { createRequire } from "node:module";
import { dirname, extname, isAbsolute, join, resolve } from "node:path";
import { mkdir, readFile, writeFile, unlink, link, copyFile, constants } from "node:fs/promises";
import { spawn, execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";

const execute = promisify(execFile);
const require = createRequire(import.meta.url);
const env = process.env;
const windows = process.platform === "win32";
const ffmpeg = () => env.PHYSANIM_FFMPEG || "ffmpeg";
const ffprobe = () => env.PHYSANIM_FFPROBE || "ffprobe";
const runtime = () =>
  resolve(
    env.PHYSANIM_PLAYWRIGHT_RUNTIME ||
      (windows
        ? "C:/ProgramData/PlaywrightRuntime"
        : "/opt/playwright-runtime"),
  );

function automation() {
  env.PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = "1";
  env.PLAYWRIGHT_BROWSERS_PATH ||= windows
    ? "C:/ProgramData/ms-playwright"
    : "/opt/ms-playwright";
  const root = join(runtime(), "node_modules", "playwright");
  try {
    return {
      chromium: require(root).chromium,
      version: require(join(root, "package.json")).version,
    };
  } catch (e) {
    throw new Error("固定 Playwright 运行时不可用 " + root + " · " + e.message);
  }
}

async function browserJob(work) {
  const { chromium, version } = automation();
  const browser = await chromium
    .launch({ headless: true, timeout: 30000 })
    .catch((e) => {
      throw new Error(
        "Playwright " +
          version +
          " · Chromium " +
          chromium.executablePath() +
          " · " +
          e.message,
      );
    });
  try {
    const page = await browser.newPage({
      offline: true,
      serviceWorkers: "block",
    });
    await page.route("**/*", (route) => route.abort());
    const errors = [];
    page.on("pageerror", (error) => errors.push(error));
    const result = await work(page, browser, version);
    if (errors.length) throw errors[0];
    return result;
  } finally {
    await browser.close();
  }
}

async function timed(pending, ms = 30000) {
  let timer;
  try {
    return await Promise.race([
      pending,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("绘制或验证超时")), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

const run = async (tool, args, timeout = 30000) =>
  (
    await execute(tool, args, {
      windowsHide: true,
      timeout,
      maxBuffer: 2 ** 22,
    })
  ).stdout;

export async function doctor() {
  const result = {
    ok: true,
    issues: [],
    runtime: runtime(),
    fonts: [],
    encoders: [],
  };
  for (const [name, tool] of [
    ["ffmpeg", ffmpeg()],
    ["ffprobe", ffprobe()],
  ]) {
    try {
      result[name] = (await run(tool, ["-version"])).split(/\r?\n/)[0];
      if (name === "ffmpeg") {
        const enc = await run(tool, ["-hide_banner", "-encoders"]);
        result.encoders = ["libx264", "libvpx-vp9", "gif"].filter((x) =>
          enc.includes(" " + x + " "),
        );
        if (!result.encoders.includes("libx264"))
          result.issues.push("FFmpeg 缺少 libx264");
      }
    } catch (e) {
      result.issues.push(name + " · " + e.message);
    }
  }
  try {
    await browserJob(async (page, browser, version) => {
      result.chromium = browser.version();
      result.playwright = version;
      await page.setContent(
        '<div lang="zh-CN" style="font:32px Times New Roman, SimSun">匀速圆周运动 P 0123</div>',
      );
      const session = await page.context().newCDPSession(page);
      await session.send("DOM.enable");
      await session.send("CSS.enable");
      const { root } = await session.send("DOM.getDocument");
      const { nodeId } = await session.send("DOM.querySelector", {
        nodeId: root.nodeId,
        selector: "div",
      });
      result.fonts = (
        await session.send("CSS.getPlatformFontsForNode", { nodeId })
      ).fonts.map((f) => f.familyName);
      for (const family of ["Times New Roman", "SimSun"]) {
        if (!result.fonts.includes(family))
          result.issues.push("检测到字体回退 · " + family);
      }
    });
  } catch (e) {
    result.issues.push(e.message);
  }
  result.ok = !result.issues.length;
  return result;
}

function validate({ scene, code }) {
  const { width, height, fps, duration, at = 0 } = scene;
  if (
    ![width, height].every(
      (x) => Number.isSafeInteger(x) && x > 0 && x <= 8192,
    ) ||
    width * height > 33554432
  )
    throw new Error("画布尺寸无效");
  if (
    !Number.isFinite(fps) ||
    fps <= 0 ||
    fps > 240 ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    duration > 3600 ||
    duration * fps < 0.5
  )
    throw new Error("帧率或时长超出范围");
  if (!Number.isFinite(at) || at < 0 || at > 1)
    throw new Error("静帧位置 at 取值为 0 到 1");
  if (typeof code !== "string" || !code.trim() || /<\/script/i.test(code))
    throw new Error("绘图函数格式有误");
}

export async function measureVisibility({scene,code,model}){
  validate({scene,code});
  const n=Math.round(scene.duration*scene.fps);
  return browserJob(async page=>{
    await page.setContent('<meta charset="utf-8"><canvas></canvas>');
    await page.addScriptTag({content:"window.paintScene=("+code+")"});
    await page.evaluate(({scene,model,n})=>{
      const c=document.querySelector('canvas');
      c.width=scene.width;c.height=scene.height;
      const g=c.getContext("2d");
      window.visibilitySlice=(i,end)=>{
        const rows=[];
        for(;i<end;i++){
          g.reset();
          const r=window.paintScene(c,i/Math.max(1,n-1),model,scene);
          rows.push({labels:r?.labels,lines:r?.lines?.length?[Math.min(...r.lines)]:[]});
        }
        return rows;
      };
    },{scene,model,n});
    const rows=[];
    for(let i=0;i<n;i+=240){
      rows.push(...await page.evaluate(([start,end])=>window.visibilitySlice(start,end),[i,Math.min(i+240,n)]));
    }
    return rows;
  });
}

export async function inspectComposition({scene,code,model}) {
  validate({scene,code});
  const count=Math.min(1201,1+Math.ceil(scene.duration*Math.min(20,scene.fps)));
  return browserJob(async page=>{
    await page.setContent('<meta charset="utf-8"><canvas></canvas>');
    await page.addScriptTag({content:"window.paintScene=("+code+")"});
    return page.evaluate(({scene,model,count})=>{
      const c=document.querySelector('canvas');
      c.width=scene.width;c.height=scene.height;
      const ctx=c.getContext('2d'), warnings=new Map();
      let measured=0,minSpan=Infinity;
      for(let i=0;i<count;i++){
        ctx.reset();
        const u=i/(count-1),r=window.paintScene(c,u,model,scene);
        if(!r || !Array.isArray(r.issues)||!Number.isFinite(r.span))continue;
        measured++;
        minSpan=Math.min(minSpan,r.span);
        for(const issue of r.issues){
          const id=issue.reason+" "+(issue.id||""),at=+(u*scene.duration).toFixed(3);
          const rec=warnings.get(id)||{id,first:at,count:0};
          rec.last=at;rec.count++;warnings.set(id,rec);
        }
      }
      return {count,measured,minSpan:measured?minSpan:null,warnings:[...warnings.values()],
        status:measured!==count?"unmeasured":warnings.size?"review":"clear"};
    },{scene,model,count});
  });
}

// Included as a function literal in the delivered HTML.
function player(draw, solve) {
  const $ = (id) => document.getElementById(id);
  let { scene, model } = JSON.parse($("data").textContent);
  const canvas = $("film"),
    seek = $("seek"),
    toggle = $("play");
  const frames = Math.max(1, Math.round(scene.fps * scene.duration));
  document.title = scene.title || scene.kind;
  canvas.width = scene.width;
  canvas.height = scene.height;
  let index = 0,
    playing = false,
    start = 0,
    generation = 0;
  seek.max = frames - 1;
  function present(frame) {
    index = Math.max(0, Math.min(frames - 1, Math.round(frame)));
    seek.value = index;
    $("clock").textContent =
      (index / scene.fps).toFixed(2) + " / " + scene.duration.toFixed(2) + " s";
    canvas.getContext("2d").reset();
    draw(canvas, index / Math.max(1, frames - 1), model, scene);
  }
  function pause() {
    generation++;
    playing = false;
    toggle.textContent = "播放";
  }
  function jump(frame) {
    pause();
    present(frame);
  }
  toggle.onclick = () => {
    if (playing) return pause();
    if (index === frames - 1) present(0);
    playing = true;
    toggle.textContent = "暂停";
    start = performance.now() - (index / scene.fps) * 1000;
    const token = ++generation;
    function tick(now) {
      if (token !== generation) return;
      const frame = Math.floor(((now - start) * scene.fps) / 1000);
      if (frame > index) present(frame);
      if (frame >= frames - 1) pause();
      else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  };
  $("prev").onclick = () => jump(index - 1);
  $("next").onclick = () => jump(index + 1);
  seek.oninput = () => jump(+seek.value);
  $("full").onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : canvas.requestFullscreen();
  canvas.onclick = () => toggle.click();
  for (const event of model.events || []) {
    if (!Number.isFinite(event.time) || event.time < 0 || event.time > 1)
      continue;
    const btn = document.createElement("button");
    btn.textContent = event.label;
    btn.onclick = () => jump(event.time * (frames - 1));
    $("events").append(btn);
  }
  if (solve) {
    const controls = $("params");
    const spec =
      {
        optics: [
          ["n1", "入射折射率", 0.05],
          ["n2", "透射折射率", 0.05],
          ["start", "起始角 °", 1],
          ["end", "终止角 °", 1],
        ],
        helix: [
          ["B", "磁场 T", 0.01],
          ["ratio", "平行 / 垂直", 0.05],
          ["L", "靶距 m", 0.1],
          ["E", "电场 V/m", 100],
        ],
        interference: [
          ["order", "级次", 0.5],
          ["wavelength", "波长 nm", 10, 1e9],
          ["d", "缝距 mm", 0.01, 1e3],
          ["L", "屏距 m", 0.1],
        ],
        pendulum: [
          ["length", "摆长 m", 0.05],
          ["theta0", "初角 rad", 0.05],
          ["g", "重力加速度", 0.1],
        ],
        motion: [
          ["radius", "动点半径", 1],
          ["traces", "残影", 1],
          ["zoom", "倍率", 0.05],
        ],
        rotor: [
          ["omega", "角速度 rad/s", 0.5],
          ["mark", "半径占比", 0.05],
        ],
      }[scene.kind] || [];
    const fields = [];
    for (const [key, title, step, factor = 1] of spec) {
      const label = document.createElement("label"),
        n = document.createElement("input");
      n.type = "number";
      n.step = step;
      n.value = Number((model.params[key] * factor).toPrecision(10));
      n.style.width = "76px";
      fields.push([key, n, factor, n.value]);
      label.append(title + " ", n);
      controls.append(label);
    }
    const err = document.createElement("span");
    err.style.color = "#b40000";
    const action = (title, fn) => {
      const b = document.createElement("button");
      b.textContent = title;
      b.onclick = fn;
      controls.append(b);
      return b;
    };
    if (fields.length) {
      const original = structuredClone(scene.params);
      const apply = () => {
        try {
          const next = { ...original };
          for (const [k, n, f, v] of fields) {
            if (!n.value) throw Error("请填写数值");
            if (n.value !== v) next[k] = Number(n.value) / f;
          }
          const candidate = solve(next, scene);
          scene.params = next;
          model = candidate;
          present(index);
          err.textContent = "";
        } catch (e) {
          err.textContent = e.message;
        }
      };
      action("重算", apply).id = "recalculate";
      for (const [, field] of fields) field.onchange = apply;
      action("复原", () => {
        for (const [, field, , v] of fields) field.value = v;
        apply();
      });
      action("另存工程", () => {
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(scene, null, 2)], {
            type: "application/json",
          }),
        );
        const a = document.createElement("a");
        a.href = url;
        a.download = scene.kind + ".json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      });
    }
    if (scene.kind !== "rotor") {
      const mode = action(scene.predict ? "揭晓" : "预测", () => {
        scene.predict = !scene.predict;
        mode.textContent = scene.predict ? "揭晓" : "预测";
        Array.from($("events").children).forEach(
          (b, i) =>
            (b.textContent = scene.predict
              ? "观察 " + (i + 1)
              : model.events[i].label),
        );
        jump(0);
      });
    }
    controls.append(err);
  }
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" && e.target.type === "number") return;
    if (!["Space", "ArrowLeft", "ArrowRight"].includes(e.code)) return;
    e.preventDefault();
    if (e.code === "Space") toggle.click();
    else jump(index + (e.code === "ArrowLeft" ? -1 : 1));
  });
  present((scene.at ?? 0) * (frames - 1));
  document.body.dataset.ready = "yes";
}

function html({ scene, model, code, solver }) {
  const data = JSON.stringify({ scene, model }).replaceAll("<", "\\u003c");
  const nonce = randomUUID();
  const ready =
    '<script nonce="' +
    nonce +
    '">(' +
    player.toString() +
    ")((" +
    code +
    ")," +
    (solver ? "(" + solver + ")" : "null") +
    ")</script>";
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; img-src data:; base-uri 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>PhysAnim</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f4f4f4;color:#181818;font:15px system-ui;display:grid;grid-template-rows:minmax(0,1fr) auto;height:100dvh}
main{display:flex;align-items:center;justify-content:center;min-height:0}canvas{object-fit:contain;width:100%;height:100%;cursor:pointer;background:white}
footer{background:white;padding:8px;box-shadow:0 -1px 0 #ddd}nav{display:flex;align-items:center;gap:8px;max-width:900px;margin:auto;flex-wrap:wrap}
button{background:white;color:inherit;border:1px solid #ccc;padding:7px 10px;border-radius:5px;cursor:pointer;font:inherit}
#play{background:#151515;color:white}button:hover{border-color:#b11}input{flex:1;min-width:80px;accent-color:#bb131a}
#clock{font-variant-numeric:tabular-nums;font-size:13px}#events{margin-top:6px;max-height:20dvh;overflow:auto}
#events button{font-size:13px;border:0}#events button:hover{color:#b11;text-decoration:underline}
</style><main><canvas id="film"></canvas></main>
<footer><nav><button id="play">播放</button><button id="prev">−1 帧</button><button id="next">+1 帧</button>
<input aria-label="定位" id="seek" type="range" min="0" step="1"><output id="clock"></output><button id="full">全屏</button></nav>
<nav id="events"></nav><nav id="params"></nav></footer><script type="application/json" id="data">${data}</script>${ready}</html>`;
}

function sheet(width, height) {
  const cols = width > height ? 2 : 4,
    rows = 8 / cols;
  const ratio = Math.min(1440 / (width * cols), 1350 / (height * rows));
  const w = Math.max(1, Math.round(width * ratio)),
    h = Math.max(1, Math.round(height * ratio));
  return { cols, rows, w, h, width: w * cols, height: h * rows };
}

async function checkHtml(file) {
  const source = await readFile(file, "utf8");
  if (!source.includes('id="film"') || !source.includes('id="events"'))
    throw new Error("不是 PhysAnim 演示页");
  return browserJob(async (page) => {
    await page.setContent(source, { timeout: 15000 });
    return timed(
      page.evaluate(() => {
        const c = document.querySelector("#film");
        if (document.body.dataset.ready !== "yes" || !c?.width)
          throw Error("演示画面初始化失败");
        const seek = document.querySelector("#seek");
        document.querySelector("#prev").click();
        const before = +seek.value;
        document.querySelector("#next").click();
        if (+seek.value !== Math.min(before + 1, +seek.max))
          throw Error("逐帧复验失败");
        const events = document.querySelectorAll("#events button");
        const recalc=document.querySelector("#recalculate");
        if(recalc){
          recalc.click();
          const warning=document.querySelector("#params span")?.textContent;
          if(warning)throw Error("初值重算失败 "+warning);
        }
        for (const btn of events) btn.click();
        return {
          width: c.width,
          height: c.height,
          frames: 1 + Number(seek.max),
          events: events.length,
        };
      }),
    );
  });
}

export async function verifyFile(file, scene) {
  const format = extname(file).toLowerCase().slice(1);
  let info;
  if (format === "html") info = await checkHtml(file);
  else {
    const { streams } = JSON.parse(
      await run(
        ffprobe(),
        [
          "-v",
          "error",
          "-count_frames",
          "-select_streams",
          "v:0",
          "-show_entries",
          "stream=width,height,codec_name,nb_read_frames,avg_frame_rate,duration:stream_tags=alpha_mode",
          "-of",
          "json",
          resolve(file),
        ],
        120000,
      ),
    );
    const s = streams[0];
    const expected = { mp4: "h264", png: "png", gif: "gif", webm: "vp9" }[
      format
    ];
    if (!expected || !s || s.codec_name !== expected)
      throw new Error("编码格式不匹配 · " + format);
    const [num, den] = s.avg_frame_rate.split("/").map(Number);
    info = {
      width: s.width,
      height: s.height,
      frames: Number(s.nb_read_frames),
      codec: s.codec_name,
    };
    if (format !== "png" && den > 0) info.fps = num / den;
    if (s.duration) info.duration = Number(s.duration);
    if (format === "webm") info.alpha = Number(s.tags?.alpha_mode) === 1;
  }
  if (!Number.isInteger(info.frames) || info.frames < 1)
    throw new Error("解码帧数无效");
  if (scene) {
    const dims = scene.proof ? sheet(scene.width, scene.height) : scene;
    if (info.width !== dims.width || info.height !== dims.height)
      throw new Error(
        "输出尺寸不匹配 · " +
          info.width +
          " × " +
          info.height +
          " / " +
          dims.width +
          " × " +
          dims.height,
      );
    const expected =
      format === "png" ? 1 : Math.round(scene.fps * scene.duration);
    if (info.frames !== expected)
      throw new Error("解码帧数不符 · " + info.frames + " / " + expected);
    if (
      ["mp4", "webm"].includes(format) &&
      Math.abs((info.fps || 0) - scene.fps) > 0.01
    )
      throw new Error("导出帧率不符 · " + info.fps);
  }
  return { format, ...info };
}

// A bounded stream of PNGs avoids keeping the whole movie in memory.
function encoder(path, format, fps) {
  const encode = {
    mp4: [
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "15",
      "-threads",
      "6",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
    ],
    webm: [
      "-c:v",
      "libvpx-vp9",
      "-b:v",
      "0",
      "-crf",
      "21",
      "-threads",
      "6",
      "-row-mt",
      "1",
      "-auto-alt-ref",
      "0",
      "-deadline",
      "good",
      "-cpu-used",
      "4",
      "-pix_fmt",
      "yuva420p",
    ],
    gif: [
      "-filter_complex",
      "[0:v]split[a][b];[a]palettegen=stats_mode=single[p];[b][p]paletteuse=new=1:dither=bayer",
      "-loop",
      "0",
    ],
  };
  const child = spawn(
    ffmpeg(),
    [
      "-nostdin",
      "-loglevel",
      "error",
      "-n",
      "-f",
      "image2pipe",
      "-framerate",
      String(fps),
      "-vcodec",
      "png",
      "-i",
      "pipe:0",
      ...encode[format],
      path,
    ],
    { stdio: ["pipe", "ignore", "pipe"], windowsHide: true },
  );
  let error,
    log = "";
  child.stderr.on("data", (chunk) => {
    log = (log + chunk).slice(-3000);
  });
  child.stdin.on("error", (e) => {
    error = e;
  });
  child.on("error", (e) => {
    error = e;
  });
  const complete = new Promise((resolve) => child.once("close", resolve));
  return {
    async push(png) {
      if (error || child.exitCode !== null)
        throw new Error(log || error?.message || "FFmpeg 提前退出");
      await timed(
        new Promise((res, rej) =>
          child.stdin.write(png, (e) =>
            e ? rej(new Error(log || e.message)) : res(),
          ),
        ),
      );
    },
    async finish() {
      child.stdin.end();
      const code = await timed(complete, 120000);
      if (code !== 0 || error)
        throw new Error(log || error?.message || "FFmpeg 返回 " + code);
    },
    async stop() {
      if (child.exitCode === null && child.pid) child.kill();
      await timed(complete, 5000);
    },
  };
}

async function paint(payload, path, format, opts) {
  const { scene, model, code } = payload;
  const { width, height, fps, duration, at = 0.5 } = scene;
  const proof = opts.proof ? sheet(width, height) : null;
  const count = proof ? 8 : format === "png" ? 1 : Math.round(fps * duration);
  await browserJob(async (page) => {
    await page.setContent('<meta charset="utf-8"><canvas></canvas>');
    await page.addScriptTag({ content: "window.drawPhysAnim=(" + code + ")" });
    await page.evaluate(
      ({ scene, model, proof, video }) => {
        const c = document.querySelector("canvas");
        c.width = scene.width;
        c.height = scene.height;
        const out = proof ? document.createElement("canvas") : c;
        if (proof) {
          out.width = proof.width;
          out.height = proof.height;
        }
        const n = video && scene.shutter > 0 ? (scene.samples || 1) : 1;
        const sub = n > 1 ? document.createElement("canvas") : c;
        if(n>1){ sub.width=c.width; sub.height=c.height; }
        window.getPNG = (u, index) => {
          const ctx = c.getContext("2d");
          ctx.reset();
          if (n===1) window.drawPhysAnim(c, u, model, scene);
          else {
            const src = sub.getContext("2d");
            for(let j=0;j<n;j++){
              const dt=((j+.5)/n-.5)*scene.shutter/(360*scene.fps*scene.duration);
              src.reset();
              window.drawPhysAnim(sub,Math.max(0,Math.min(1,u+dt)),model,scene);
              ctx.globalCompositeOperation=scene.transparent?"lighter":"source-over";
              ctx.globalAlpha=scene.transparent?1/n:1/(j+1);
              ctx.drawImage(sub,0,0);
            }
            ctx.globalAlpha=1;
            ctx.globalCompositeOperation="source-over";
          }
          if (proof) {
            const { w, h, cols } = proof;
            out
              .getContext("2d")
              .drawImage(
                c,
                (index % cols) * w,
                Math.floor(index / cols) * h,
                w,
                h,
              );
            if (index !== 7) return null;
          }
          return out.toDataURL("image/png").split(",")[1];
        };
      },
      { scene, model, proof, video: !proof && format !== "png" },
    );
    const video = format === "png" ? null : encoder(path, format, fps);
    try {
      for (let index = 0; index < count; index++) {
        opts.signal?.throwIfAborted();
        const u = proof
          ? (index + 0.5) / 8
          : format === "png"
            ? at
            : index / Math.max(1, count - 1);
        const data = await timed(
          page.evaluate(([u, i]) => window.getPNG(u, i), [u, index]),
        );
        if (data !== null) {
          const png = Buffer.from(data, "base64");
          if (video) await video.push(png);
          else await writeFile(path, png, { flag: "wx" });
        }
        opts.onProgress?.((index + 1) / count);
      }
      await video?.finish();
    } finally {
      await video?.stop();
    }
  });
}

export async function render(payload, file, opts = {}) {
  validate(payload);
  if (!isAbsolute(file)) throw new Error("渲染目标应为绝对路径");
  const { scene } = payload;
  const format = extname(file).toLowerCase().slice(1);
  if (!["mp4", "html", "png", "webm", "gif"].includes(format))
    throw new Error("不支持的渲染格式 · " + format);
  if (opts.proof && format !== "png") throw new Error("拼图应使用 PNG");
  if (["mp4", "webm"].includes(format) && (scene.width % 2 || scene.height % 2))
    throw new Error("视频宽高需为偶数");
  await mkdir(dirname(file), { recursive: true });
  const path = join(dirname(file), ".physanim-" + randomUUID() + "." + format);
  try {
    opts.signal?.throwIfAborted();
    if (format === "html") await writeFile(path, html(payload), { flag: "wx" });
    else await paint(payload, path, format, opts);
    const info = await verifyFile(path, { ...scene, proof: !!opts.proof });
    opts.signal?.throwIfAborted();
    try { await link(path, file); }
    catch (err) {
      if (!["EPERM","EACCES","EXDEV","ENOTSUP","ENOSYS"].includes(err.code)) throw err;
      await copyFile(path, file, constants.COPYFILE_EXCL);
    }
    if (format === "html") opts.onProgress?.(1);
    return info;
  } finally {
    await unlink(path).catch((e) => {
      if (e.code !== "ENOENT") throw e;
    });
  }
}
