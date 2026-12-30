// Two coherent monochromatic point slits, equal amplitudes at the screen.
// Positive x points towards S1. The ordinate is I/Imax.
export function solve(params = {}) {
  const { wavelength = 6e-7, d = 3e-4, L = 1.5, order = 1.5 } = params;
  for (const [key, x] of Object.entries({ wavelength, d, L })) {
    if (!Number.isFinite(x) || x < 1e-12 || x > 1e8)
      throw new RangeError(key + " 必须是 1e-12 至 1e8 米之间的有限数");
  }
  if (d < 4 * wavelength)
    throw new RangeError("展示 ±3.5 级条纹需要缝距 d ≥ 4λ");
  if (!Number.isInteger(2 * order) || Math.abs(order) > 3)
    throw new RangeError("order 取 −3 到 3 之间的整数或半整数");
  const position = (m) => {
    const b = m * wavelength;
    return (b / 2) * Math.hypot(1, (2 * L) / Math.sqrt((d - b) * (d + b)));
  };
  const measure = (x) => {
    const r1 = Math.hypot(L, x - d / 2),
      r2 = Math.hypot(L, x + d / 2);
    // Rationalized difference avoids cancellation for small slit separations.
    const delta = (2 * d * x) / (r1 + r2),
      phase = (2 * Math.PI * delta) / wavelength;
    return [x, r1, r2, delta, phase, Math.cos(phase / 2) ** 2];
  };
  const limit = position(3.5),
    samples = Array.from({ length: 841 }, (_, i) =>
      measure((limit * (i - 420)) / 420),
    );
  const [x, r1, r2, delta, phase, intensity] = measure(position(order));
  const bright = Number.isInteger(order);
  if (
    Math.abs(delta / wavelength - order) > 1e-9 ||
    Math.abs(intensity - Number(bright)) > 1e-9
  )
    throw new Error("双缝光程差与相位核验失败");
  return {
    params: { wavelength, d, L, order },
    answer: {
      x,
      r1,
      r2,
      delta,
      phase,
      intensity,
      bright,
      firstBrightX: position(1),
    },
    assumptions: [
      "同相单色双点源，屏上等振幅，忽略单缝衍射包络。",
      "横向与纵向独立缩放，波前间距作示意。",
    ],
    events: [
      { time: 0, label: "平面波" },
      { time: 0.22, label: "双缝次波" },
      { time: 0.4, label: "扫描屏幕" },
      { time: 0.74, label: "相量合成" },
      { time: 0.93, label: "明暗判定" },
    ],
    columns: ["x_m", "r1_m", "r2_m", "delta_m", "phase_rad", "I_over_Imax"],
    samples,
  };
}

export function draw(canvas, u, model, options = {}) {
  const g = canvas.getContext("2d"),
    W = canvas.width,
    H = canvas.height;
  const { d, L, wavelength } = model.params,
    { samples, answer } = model;
  const wide = W / H > 1.12,
    predict = !!options.predict;
  const ink = "#111111",
    red = "#ce1017",
    tau = 2 * Math.PI;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const r = (a, b) => ease((u - a) / (b - a));
  const lim = samples.at(-1)[0];
  const scan =
    -0.8 + 1.6 * r(0.18, 0.62) + (answer.x / lim - 0.8) * r(0.62, 0.83);
  const x = lim * scan;
  const m =
    (2 * d * x) /
    (Math.hypot(L, x - d / 2) + Math.hypot(L, x + d / 2)) /
    wavelength;
  const value = Math.cos(Math.PI * m) ** 2;
  function box(cx, cy, w, h) {
    const s = Math.min(w / 720, h / 1280);
    g.setTransform(s, 0, 0, s, cx - 360 * s, cy - 640 * s);
  }
  function text(
    label,
    x,
    y,
    n = 28,
    color = ink,
    italic = false,
    align = "center",
  ) {
    g.font = (italic ? "italic " : "") + n + 'px "Times New Roman",SimSun';
    g.textAlign = align;
    g.textBaseline = "middle";
    g.fillStyle = color;
    g.fillText(label, x, y);
  }
  function path(q, c = ink, w = 2, dash = []) {
    g.beginPath();
    q.forEach(([a, b], j) => (j ? g.lineTo(a, b) : g.moveTo(a, b)));
    g.setLineDash(dash);
    g.strokeStyle = c;
    g.lineWidth = w;
    g.stroke();
    g.setLineDash([]);
  }
  function arrow(a, b, c = ink, w = 2) {
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 2) return;
    const q = (t) => [b[0] - 12 * Math.cos(t), b[1] - 12 * Math.sin(t)];
    path([a, b], c, w);
    path([q(angle - 0.36), b, q(angle + 0.36)], c, w);
  }
  function dot([a, b], rad, c = red) {
    g.beginPath();
    g.arc(a, b, rad, 0, tau);
    g.fillStyle = c;
    g.fill();
  }
  function fmt(x) {
    const p = Math.abs(x);
    for (const [s, k] of [
      ["m", 1],
      ["mm", 1e3],
      ["μm", 1e6],
      ["nm", 1e9],
      ["pm", 1e12],
    ])
      if (p * k >= 0.99999 || x === 0)
        return Number((x * k).toPrecision(4)) + " " + s;
    return x.toExponential(2) + " m";
  }
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "white";
  g.fillRect(0, 0, W, H);
  g.lineJoin = "round";
  g.lineCap = "round";
  if (wide) {
    const s = Math.min((0.59 * W) / 720, H / 870);
    g.setTransform(s, 0, 0, s, W * 0.303 - 360 * s, H * 0.5 - 463 * s);
  } else box(W / 2, H / 2, W, H);
  const Y = 268,
    F = 652,
    P = [360 + 282 * scan, F],
    Lx = 247,
    Rx = 473;
  text(
    "λ = " + fmt(wavelength) + "     d = " + fmt(d) + "     L = " + fmt(L),
    360,
    91,
    26,
  );
  g.save();
  g.beginPath();
  g.rect(78, 128, 564, F - 128);
  g.clip();
  const phase = 22 * u;
  for (let j = -24; j <= 1; j++) {
    const y = Y + 49 * (j + phase - 1.45);
    if (y < Y)
      path(
        [
          [76, y],
          [644, y],
        ],
        "#11111178",
        2,
      );
  }
  for (const q of [Lx, Rx]) {
    for (let j = -24; j <= 1; j++) {
      const radius = 49 * (j + phase - 1.45);
      if (radius <= 0) continue;
      g.beginPath();
      g.arc(q, Y, radius, 0, Math.PI);
      g.lineWidth = 1.6;
      g.strokeStyle = "#11111180";
      g.stroke();
    }
  }
  g.restore();
  for (const [l, h] of [
    [78, Lx - 6],
    [Lx + 6, Rx - 6],
    [Rx + 6, 642],
  ])
    path(
      [
        [l, Y],
        [h, Y],
      ],
      ink,
      6,
    );
  for (const [q, k] of [
    [Lx, 2],
    [Rx, 1],
  ]) {
    dot([q, Y], 4, ink);
    text("S", q - 13, Y - 26, 30, ink, true);
    text(k, q + 1, Y - 19, 18);
  }
  path(
    [
      [360, Y + 2],
      [360, F],
    ],
    "#11111196",
    1.6,
    [7, 7],
  );
  path(
    [
      [78, F],
      [642, F],
    ],
    ink,
    4,
  );
  g.save();
  g.globalAlpha = r(0.17, 0.28);
  path([[Lx, Y], P], ink, 2.8);
  path([[Rx, Y], P], ink, 2.8);
  dot(P, 13, "white");
  dot(P, 9);
  text("P", P[0] + 21, F - 22, 32, red, true);
  g.restore();
  if (!predict) {
    g.save();
    g.globalAlpha = r(0.32, 0.44);
    const limit = Math.round(840 * r(0.32, 0.66));
    const curve = [];
    for (let j = 0; j <= limit; j++) {
      const v = samples[j][5],
        xp = 78 + (j * 564) / 840;
      g.fillStyle = "rgba(0,0,0," + 0.87 * v + ")";
      g.fillRect(xp, 676, 1.3, 27);
      curve.push([xp, 829 - v * 102]);
    }
    arrow([69, 829], [656, 829]);
    text("x", 664, 849, 27, ink, true);
    arrow([78, 829], [78, 722]);
    text("I", 54, 723, 27, ink, true);
    path(curve, ink, 2.6);
    if (limit >= (scan + 1) * 420) {
      const z = [P[0], 829 - value * 102];
      path([P, z], red, 1.8, [4, 6]);
      dot(z, 6);
    }
    g.restore();
  }
  if (wide) {
    const s = Math.min((0.39 * W) / 615, H / 580);
    g.setTransform(s, 0, 0, s, 0.794 * W - 360 * s, H * 0.5 - 1056 * s);
  }
  if (predict) {
    text("x = " + fmt(x), 360, 992, 38);
    text("P 处是亮纹还是暗纹？", 360, 1078, 34, red);
  } else {
    g.save();
    g.globalAlpha = r(0.25, 0.4);
    const phi = -(u - r(0.81, 0.98) * 0.03) * tau * 3;
    const offset = tau * m;
    const A = [360, 978];
    const B = [A[0] + 72 * Math.cos(phi), A[1] + 72 * Math.sin(phi)];
    const C = [
      B[0] + 72 * Math.cos(phi + offset),
      B[1] + 72 * Math.sin(phi + offset),
    ];
    // Midpoint centering keeps both rotating phasors inside the local view.
    const shift = [360 - (A[0] + C[0]) / 2, 978 - (A[1] + C[1]) / 2];
    for (const q of [A, B, C]) {
      q[0] += shift[0];
      q[1] += shift[1];
    }
    arrow(A, B, ink, 2.4);
    arrow(B, C, ink, 2.4);
    arrow(A, C, red, 3.5);
    dot(A, 3.5, ink);
    dot(C, 5.5);
    text(
      "Δr / λ = " + (Math.abs(m) < 0.0001 ? 0 : m).toFixed(2),
      360,
      1102,
      35,
    );
    g.restore();
    g.save();
    g.globalAlpha = r(0.815, 0.899);
    text(
      "x = " + fmt(answer.x) + "     " + (answer.bright ? "亮纹" : "暗纹"),
      360,
      1170,
      35,
      red,
    );
    g.restore();
  }
  g.restore();
}
