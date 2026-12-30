/** A time-indexed geometry graph. Expressions are data, not JS source.
 * prefix notation can reference a named definition, a parameter, t or u.
 * All positions are in Cartesian (y up) units. The model stores sampled frames.
 */
const ops = {
  "+": (x, y) => x + y,
  "-": (x, y) => x - y,
  "*": (x, y) => x * y,
  "/": (x, y) => x / y,
  pow: Math.pow,
  hypot: (x, y) => Math.hypot(x, y),
  atan2: Math.atan2,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  exp: Math.exp,
  log: Math.log,
  min: (a, b) => Math.min(a, b),
  max: (a, b) => Math.max(a, b),
  mix: (a, b, f) => a + (b - a) * f,
  clamp: (x, a, b) => Math.max(a, Math.min(b, x)),
  smooth: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)),
};
export function solve(params = {}, scene = { fps: 30, duration: 8 }) {
  const {
    view = [0, 0, 12, 9],
    vars = {},
    layers = [],
    events = [{ time: 0, label: "开始" }],
    constants = {},
    answer = {},
    stop = 1,
  } = params;
  let seconds = params.seconds ?? 4;
  if (Array.isArray(seconds)) {
    const f = (v, depth = 0) => {
      if (depth > 16) throw Error("时长公式过长");
      if (Number.isFinite(v)) return v;
      if (typeof v === "string" && Object.hasOwn(constants, v))
        return constants[v];
      if (
        !Array.isArray(v) ||
        typeof v[0] !== "string" ||
        !Object.hasOwn(ops, v[0]) ||
        v.length - 1 !== ops[v[0]].length
      )
        throw Error("时长只可引用常量与白名单运算");
      return ops[v[0]](...v.slice(1).map((x) => f(x, depth + 1)));
    };
    seconds = f(seconds);
  }
  if (!Number.isFinite(stop) || stop < 0 || stop > 1)
    throw Error("stop 在 0..1 之间");
  if (
    !Array.isArray(view) ||
    view.length !== 4 ||
    !view.every(Number.isFinite) ||
    view[2] <= 0 ||
    view[3] <= 0 ||
    !Number.isFinite(seconds) ||
    seconds <= 0
  )
    throw Error("view 应为中心坐标及正宽高，seconds 为正数");
  const frames = Math.max(2, Math.ceil(scene.duration * scene.fps));
  if (
    !Array.isArray(layers) ||
    !layers.length ||
    layers.length > 128 ||
    frames * layers.length > 240000
  )
    throw Error("图层数量或采样规模超限");
  const names = Object.keys(vars);
  if (
    names.length > 128 ||
    !Object.values(constants).every(Number.isFinite) ||
    [...Object.keys(constants), ...names].some(
      (x) =>
        !/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(x) || ["pi", "t", "u"].includes(x),
    ) ||
    names.some((x) => Object.hasOwn(constants, x))
  )
    throw Error("变量、常量重复或命名有误");
  let cost = 0;
  const deps = new Set(),
    plan = new Map();
  function variable(k) {
    if (
      ["pi", "t", "u"].includes(k) ||
      Object.hasOwn(constants, k) ||
      plan.has(k)
    )
      return;
    if (!Object.hasOwn(vars, k)) throw Error("未定义变量 " + k);
    if (deps.has(k)) throw Error("循环依赖 " + [...deps, k].join(" → "));
    deps.add(k);
    const value = compile(vars[k]);
    plan.set(k, value);
    deps.delete(k);
  }
  function compile(e, depth = 0) {
    if (depth > 36 || ++cost > 3500) throw Error("表达式过长");
    if (Number.isFinite(e)) return () => e;
    if (typeof e === "string") {
      variable(e);
      return (env) => env[e];
    }
    if (
      !Array.isArray(e) ||
      typeof e[0] !== "string" ||
      !Object.hasOwn(ops, e[0])
    )
      throw Error("不支持的运算 " + JSON.stringify(e)?.slice(0, 80));
    const f = ops[e[0]],
      args = e.slice(1).map((v) => compile(v, depth + 1));
    if (f.length !== args.length) throw Error("参数个数错误 " + e[0]);
    return (env) => f(...args.map((a) => a(env)));
  }
  names.forEach(variable);
  const all = layers.map((l) => {
    const {
      type,
      points,
      red = false,
      dash = false,
      text = "",
      size = type === "text" ? 28 : type === "dot" ? 8 : 2.5,
      from = 0,
      to = 1,
      reveal = false,
    } = l;
    const count = {
      dot: 1,
      text: 1,
      path: 2,
      arrow: 2,
      polygon: 3,
      circle: 2,
      trail: 1,
    };
    if (
      !Object.hasOwn(count, type) ||
      !Array.isArray(points) ||
      points.length < count[type] ||
      points.length > 256 ||
      typeof text !== "string" ||
      text.length > 160 ||
      ![size, from, to].every(Number.isFinite) ||
      size < 0.2 ||
      size > 120 ||
      from < 0 ||
      to > 1 ||
      to <= from
    )
      throw Error("图层参数无效 " + type);
    const coordinates = points.flatMap((a) => {
      if (!Array.isArray(a) || a.length !== 2) throw Error("坐标应为二维数组");
      return a.map((x) => compile(x));
    });
    return {
      style: {
        type,
        red: !!red,
        dash: !!dash,
        text,
        size,
        from,
        to,
        reveal: !!reveal,
      },
      coordinates,
    };
  });
  if (frames * (cost + layers.length) > 7000000) throw Error("请降低采样规模");
  const rows = [],
    samples = [],
    values = Object.create(null);
  const answerFns = Object.entries(answer).map(([k, e]) => [k, compile(e)]);
  const good = (q) => {
    if (!Number.isFinite(q) || Math.abs(q) > 1e12)
      throw Error("计算越界，t = " + values.t);
    return q;
  };
  for (let i = 0; i <= frames; i++) {
    Object.assign(values, constants, {
      t: (seconds * i) / frames,
      u: i / frames,
      pi: Math.PI,
    });
    for (const [k, fn] of plan) values[k] = good(fn(values));
    samples.push([values.t, ...names.map((k) => values[k])]);
    rows.push(
      all.map(({ coordinates }) => coordinates.map((f) => good(f(values)))),
    );
  }
  return {
    params,
    view,
    events,
    answer: Object.fromEntries(answerFns.map(([k, f]) => [k, good(f(values))])),
    columns: ["clock_s", ...names],
    samples,
    rows,
    styles: all.map((v) => v.style),
  };
}
// This function also drives vector output via a recording Canvas2D subset.
export function draw(canvas, u, model, options = {}) {
  if (options.predict) u = Math.min(u, model.params.stop ?? 1);
  const { rows, styles, view } = model,
    g = canvas.getContext("2d"),
    W = canvas.width,
    H = canvas.height,
    scale = Math.min(W / view[2], H / view[3]),
    z = Math.min(W, H) / 720,
    index = Math.min(rows.length - 1, Math.round(u * (rows.length - 1)));
  const xy = ([x, y]) => [
    W / 2 + (x - view[0]) * scale,
    H / 2 - (y - view[1]) * scale,
  ];
  g.fillStyle = "#fff";
  if (!options.transparent) g.fillRect(0, 0, W, H);
  for (let j = 0; j < styles.length; j++) {
    const { type, text, red, dash, size, from, to, reveal } = styles[j];
    if ((reveal && options.predict) || u < from || u > to) continue;
    let v = rows[index][j];
    let points =
      type === "trail"
        ? rows
            .slice(Math.ceil(from * (rows.length - 1)), index + 1)
            .map((r) => xy(r[j]))
        : Array.from({ length: v.length / 2 }, (_, a) => xy(v.slice(2 * a)));
    if (!points.length) continue;
    const [x, y] = points[0],
      c = red ? "#d71016" : "#111111",
      r = size * z;
    g.lineJoin = g.lineCap = "round";
    g.fillStyle = g.strokeStyle = c;
    g.lineWidth = r;
    g.setLineDash(dash ? [8 * z, 7 * z] : []);
    if (type === "text") {
      g.font = r + 'px "Times New Roman",SimSun';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, x, y);
      continue;
    }
    g.beginPath();
    if (type === "dot" || type === "circle") {
      g.arc(
        x,
        y,
        type === "dot" ? r : Math.hypot(points[1][0] - x, points[1][1] - y),
        0,
        Math.PI * 2,
      );
      if (type === "dot") g.fill();
      else g.stroke();
      continue;
    }
    points.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b)));
    if (type === "polygon") {
      g.closePath();
      g.fillStyle = c + "20";
      g.fill();
    }
    g.stroke();
    if (type === "arrow") {
      const [a, b] = points.at(-1),
        [d, h] = points.at(-2),
        angle = Math.atan2(b - h, a - d);
      g.beginPath();
      g.moveTo(a, b);
      for (const o of [-0.37, 0.37])
        g.lineTo(
          a - 16 * z * Math.cos(angle + o),
          b - 16 * z * Math.sin(angle + o),
        );
      g.closePath();
      g.fill();
    }
  }
}
export function svg(model, scene) {
  const { width, height } = scene,
    parts = [];
  let d = "",
    dash = [];
  const esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const path = (color, stroke) =>
    parts.push(
      '<path d="' +
        d +
        '" fill="' +
        (stroke ? "none" : color) +
        '" stroke="' +
        (stroke ? color : "none") +
        '" stroke-width="' +
        ctx.lineWidth +
        '" stroke-dasharray="' +
        (dash.join(" ") || "none") +
        '"/>',
    );
  const ctx = {
    fillRect() {
      parts.push('<rect width="100%" height="100%" fill="#fff"/>');
    },
    setLineDash(a) {
      dash = a;
    },
    fillText(s, x, y) {
      parts.push(
        '<text x="' +
          x +
          '" y="' +
          y +
          '" text-anchor="middle" dominant-baseline="central" font-family="Times New Roman, SimSun" font-size="' +
          parseFloat(this.font) +
          '" fill="' +
          this.fillStyle +
          '">' +
          esc(s) +
          "</text>",
      );
    },
    beginPath() {
      d = "";
    },
    moveTo(x, y) {
      d += "M" + x + " " + y;
    },
    lineTo(x, y) {
      d += "L" + x + " " + y;
    },
    closePath() {
      d += "Z";
    },
    arc(x, y, r) {
      d =
        "M" +
        (x - r) +
        " " +
        y +
        "a" +
        r +
        " " +
        r +
        " 0 1 0 " +
        2 * r +
        " 0a" +
        r +
        " " +
        r +
        " 0 1 0 " +
        -2 * r +
        " 0";
    },
    fill() {
      path(this.fillStyle, false);
    },
    stroke() {
      path(this.strokeStyle, true);
    },
  };
  draw({ width, height, getContext: () => ctx }, scene.at, model, scene);
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    width +
    " " +
    height +
    '" stroke-linecap="round" stroke-linejoin="round">' +
    parts.join("") +
    "</svg>"
  );
}
