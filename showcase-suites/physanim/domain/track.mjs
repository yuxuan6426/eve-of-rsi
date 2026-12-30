// Pendulum metrology. Pixel coordinates refer to the displayed, upright frame.
import { execFile, spawn, spawnSync } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";

const ffmpeg = () => process.env.PHYSANIM_FFMPEG || "ffmpeg";
const ffprobe = () => process.env.PHYSANIM_FFPROBE || "ffprobe";

async function metadata(file) {
  if (!(await stat(file)).isFile()) throw new Error("请选择本地视频文件");
  const { stdout } = await promisify(execFile)(
    ffprobe(),
    [
      "-v",
      "error",
      "-protocol_whitelist",
      "file,pipe",
      "-select_streams",
      "v:0",
      "-read_intervals",
      "%+#12002",
      "-show_entries",
      "stream=width,height,sample_aspect_ratio,avg_frame_rate:stream_side_data=rotation:frame=best_effort_timestamp_time",
      "-of",
      "json",
      file,
    ],
    { windowsHide: true, timeout: 120000, maxBuffer: 8 * 1024 * 1024 },
  );
  const { streams, frames } = JSON.parse(stdout),
    s = streams?.[0];
  if (!s || !frames?.length) throw new Error("视频中缺少可解码的图像");
  if (frames.length > 12000) throw new Error("请选择不超过 12000 帧的视频片段");
  if (s.sample_aspect_ratio && s.sample_aspect_ratio !== "1:1")
    throw new Error("请先将输入转换成方形像素并重新标定转轴");
  const rotation =
    s.side_data_list?.find((v) => Number.isFinite(v.rotation))?.rotation || 0;
  if (rotation % 90) throw new Error("请先将画面转正并重新标定转轴");
  const [width, height] =
    rotation % 180 ? [s.height, s.width] : [s.width, s.height];
  if (width * height > 4096 * 2160)
    throw new Error("测量分辨率上限为 4096 × 2160 像素");
  const pts = frames.map((v) => Number(v.best_effort_timestamp_time));
  if (pts.some((v, i) => !Number.isFinite(v) || (i && v <= pts[i - 1])))
    throw new Error("源视频的时间戳缺失或重复，请先校正时间轴");
  return { width, height, rotation, pts, avgFrameRate: s.avg_frame_rate };
}

// Reuse the frame buffer, mask and queue across all frames. A connected
// component clipped by the ROI has a biased centroid, so omit it explicitly.
function detector(width, height, { roi, pivot, color, tolerance, minArea }) {
  const [x0, y0, w, h] = roi;
  const [r, g, b] = color
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
  const mask = new Uint8Array(w * h),
    queue = new Int32Array(w * h);
  const [px, py] = pivot;
  const limit = tolerance ** 2;
  function add(i, end) {
    if (mask[i]) {
      mask[i] = 0;
      queue[end++] = i;
    }
    return end;
  }
  return function locate(rgb) {
    let at = 0,
      clipped = false;
    for (let y = y0; y < y0 + h; y++) {
      let pos = (width * y + x0) * 3;
      for (let x = 0; x < w; x++, pos += 3)
        mask[at++] =
          (rgb[pos] - r) ** 2 +
            (rgb[pos + 1] - g) ** 2 +
            (rgb[pos + 2] - b) ** 2 <=
          limit
            ? 1
            : 0;
    }
    let best = null,
      second = 0;
    for (let i = 0; i < w * h; i++) {
      if (!mask[i]) continue;
      let sx = 0,
        sy = 0,
        edge = false,
        end = add(i, 0);
      for (let k = 0; k < end; k++) {
        const p = queue[k],
          x = p % w,
          y = Math.floor(p / w);
        sx += x;
        sy += y;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
        if (x > 0) end = add(p - 1, end);
        if (x < w - 1) end = add(p + 1, end);
        if (y > 0) end = add(p - w, end);
        if (y < h - 1) end = add(p + w, end);
      }
      if (end < minArea) continue;
      if (edge) {
        clipped = true;
        continue;
      }
      const x = sx / end + x0,
        y = sy / end + y0;
      const radius = Math.hypot(x - px, y - py);
      if (radius < 5) continue;
      if (best && best.area >= end) {
        second = Math.max(second, end);
        continue;
      }
      second = best?.area || 0;
      best = { x, y, radius, area: end, theta: Math.atan2(x - px, y - py) };
    }
    if (!best)
      return { missing: clipped ? "目标越出选区" : "颜色或面积未命中" };
    if (second > best.area * 0.55) return { missing: "存在多个同色目标" };
    return best;
  };
}

async function decode(file, width, height, consume) {
  const proc = spawn(
    ffmpeg(),
    [
      "-v",
      "error",
      "-nostdin",
      "-protocol_whitelist",
      "file,pipe",
      "-i",
      file,
      "-map",
      "0:v:0",
      "-frames:v",
      "12001",
      "-fps_mode",
      "passthrough",
      "-pix_fmt",
      "rgb24",
      "-f",
      "rawvideo",
      "pipe:1",
    ],
    {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 300000,
    },
  );
  let log = "",
    error = null;
  proc.stderr.on("data", (chunk) => (log = (log + chunk).slice(-1600)));
  proc.on("error", (e) => {
    error = e;
  });
  const done = new Promise((ok) => proc.once("close", ok));
  const frame = Buffer.allocUnsafe(width * height * 3);
  let used = 0,
    index = 0;
  try {
    for await (const chunk of proc.stdout) {
      for (let from = 0; from < chunk.length; ) {
        const count = chunk.copy(
          frame,
          used,
          from,
          from + Math.min(frame.length - used, chunk.length - from),
        );
        used += count;
        from += count;
        if (used === frame.length) {
          consume(frame, index++);
          used = 0;
        }
      }
    }
    const code = await done;
    if (error) throw error;
    if (code !== 0 || used !== 0) throw new Error("视频解码中断 " + log);
    return index;
  } finally {
    if (proc.exitCode === null) proc.kill();
    await done;
  }
}

function trace(rgb, width, height, report, file) {
  const dot = (x, y, r, col) => {
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        const X = Math.round(x) + i,
          Y = Math.round(y) + j;
        if (
          i * i + j * j > r * r ||
          X < 0 ||
          Y < 0 ||
          X >= width ||
          Y >= height
        )
          continue;
        rgb.set(col, (Y * width + X) * 3);
      }
  };
  const black = [12, 12, 12],
    red = [216, 16, 23],
    white = [255, 255, 255];
  const [x, y] = report.settings.pivot;
  const r = Math.max(1, Math.round(Math.min(width, height) / 450));
  const samples = report.frames.filter((p) => !p.missing),
    p = samples[0];
  if (p) {
    for (let i = 0; i < p.radius; i += r * 5)
      dot(
        x + (i / p.radius) * (p.x - x),
        y + (i / p.radius) * (p.y - y),
        r,
        black,
      );
  }
  dot(x, y, 4 * r, white);
  dot(x, y, 3 * r, black);
  for (const a of samples) dot(a.x, a.y, r + 1, white);
  for (const a of samples) dot(a.x, a.y, r, red);
  if (p) {
    dot(p.x, p.y, 4 * r, black);
    dot(p.x, p.y, 3 * r, red);
  }
  const result = spawnSync(
    ffmpeg(),
    [
      "-v",
      "error",
      "-n",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "-s",
      width + "x" + height,
      "-i",
      "pipe:0",
      "-frames:v",
      "1",
      "-update",
      "1",
      file,
    ],
    { input: rgb, windowsHide: true, timeout: 30000 },
  );
  if (result.error || result.status !== 0)
    throw result.error || new Error(String(result.stderr));
}

export async function track(file, dir, settings = {}) {
  dir = resolve(dir);
  file = resolve(file);
  await mkdir(dir, { recursive: true });
  if ((await readdir(dir)).length) throw new Error("请选择全新的空交付目录");
  const report = {
    ok: false,
    source: basename(file),
    method: "RGB 连通区域质心，原帧时间戳，缺失帧不插值",
    assumptions: [
      "相机固定，摆动平面平行于成像面，视频竖直向下对应重力方向。",
      "图像按旋转元数据转正，以左上角为原点。角度由竖直向下向右为正。",
      "输入摆长用于估算米每像素，实际角度直接来自像素坐标。",
    ],
    frames: [],
    warnings: [],
  };
  const save = () =>
    writeFile(join(dir, "quality.json"), JSON.stringify(report, null, 2), {
      flag: "wx",
    });
  try {
    const { pts, width, height, rotation, avgFrameRate } = await metadata(file);
    const {
      pivot,
      length,
      color = "#d81017",
      roi = [0, 0, width, height],
      tolerance = 60,
      minArea = 12,
      synthetic = false,
    } = settings;
    if (
      !Array.isArray(pivot) ||
      pivot.length !== 2 ||
      !pivot.every(Number.isFinite) ||
      pivot[0] < 0 ||
      pivot[0] >= width ||
      pivot[1] < 0 ||
      pivot[1] >= height
    )
      throw new Error("pivot 需要原画面内转轴的 [x,y] 像素坐标");
    if (!Number.isFinite(length) || length <= 0)
      throw new Error("length 为正数，单位米");
    if (
      !Array.isArray(roi) ||
      roi.length !== 4 ||
      !roi.every(Number.isInteger) ||
      roi[0] < 0 ||
      roi[1] < 0 ||
      roi[2] < 3 ||
      roi[3] < 3 ||
      roi[0] + roi[2] > width ||
      roi[1] + roi[3] > height
    )
      throw new Error("roi 需要画面内的 [x,y,宽,高] 像素整数");
    if (
      typeof color !== "string" ||
      !/^#[0-9a-f]{6}$/i.test(color) ||
      !Number.isFinite(tolerance) ||
      tolerance <= 0 ||
      tolerance > 200 ||
      !Number.isInteger(minArea) ||
      minArea < 1
    )
      throw new Error(
        "颜色格式 #RRGGBB，RGB 欧氏容差取 (0,200]，最小面积为正整数",
      );
    if (typeof synthetic !== "boolean") throw new Error("synthetic 应为布尔值");
    report.kind = synthetic ? "synthetic-video" : "video-observations";
    report.video = {
      width,
      height,
      rotation,
      avgFrameRate,
      startTime: pts[0],
      frameCount: pts.length,
    };
    report.settings = { pivot, length, color, roi, tolerance, minArea };
    let first = null;
    const detect = detector(width, height, report.settings);
    const count = await decode(file, width, height, (rgb, i) => {
      const point = detect(rgb);
      if (first === null && !point.missing) first = Buffer.from(rgb);
      report.frames.push({ index: i, time: pts[i] - pts[0], ...point });
    });
    if (count !== pts.length)
      throw new Error("时间戳与解码帧数不一致，请裁短或检查视频");
    const valid = report.frames.filter((p) => !p.missing);
    report.validCount = valid.length;
    report.coverage = valid.length / count;
    report.missingCount = count - valid.length;
    if (first) trace(first, width, height, report, join(dir, "trace.png"));
    if (valid.length < 12 || report.coverage < 0.7)
      throw new Error(
        "有效数据不足。至少需要 12 帧且覆盖率达到 70%，请检查颜色、选区和遮挡",
      );
    const radius = valid.reduce((s, p) => s + p.radius, 0) / valid.length;
    report.metersPerPixel = length / radius;
    report.relativeRadiusSpread =
      Math.sqrt(
        valid.reduce((s, p) => s + (p.radius - radius) ** 2, 0) / valid.length,
      ) / radius;
    if (report.relativeRadiusSpread > 0.1)
      throw new Error("投影摆长波动超过 10%，请检查转轴、透视与跟踪目标");
    if (report.relativeRadiusSpread > 0.03)
      report.warnings.push("摆长波动超过 3%，请检查视角和透视误差");
    if (report.missingCount)
      report.warnings.push("有缺失帧，CSV 仅保留有效时间戳");
    report.firstValidTime = valid[0].time;
    await writeFile(
      join(dir, "observations.csv"),
      "t,theta\n" +
        valid
          .map((p) => p.time.toFixed(6) + "," + p.theta.toFixed(10))
          .join("\n") +
        "\n",
      { flag: "wx" },
    );
    report.ok = true;
  } catch (e) {
    report.error = e.message;
    await save();
    throw e;
  }
  await save();
  return report;
}

if (import.meta.main) {
  try {
    const [file, dir, config] = process.argv.slice(2);
    if (!config)
      throw new Error("node track.mjs <视频文件> <新目录> <设置.json>");
    const { frames, ...summary } = await track(
      file,
      dir,
      JSON.parse(await readFile(config, "utf8")),
    );
    console.log(JSON.stringify(summary, null, 2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
