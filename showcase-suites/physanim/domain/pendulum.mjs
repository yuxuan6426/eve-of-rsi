// Undamped simple pendulum. The screen and error report share one trajectory.
export function solve(params = {}) {
  const { length = 1, g = 9.81, omega0 = 0, data = [] } = params;
  if (!Array.isArray(data) || data.length === 1 || data.length > 12000)
    throw new RangeError("实测序列需包含 2 至 12000 组 [秒, 弧度]");
  for (let i = 0; i < data.length; i++) {
    const point = data[i];
    if (
      !Array.isArray(point) ||
      point.length !== 2 ||
      !point.every(Number.isFinite) ||
      (i && point[0] <= data[i - 1][0]) ||
      Math.abs(point[1]) > Math.PI
    )
      throw new RangeError(
        "第 " + (i + 1) + " 组数据应为递增时刻与 [−π,π] 以内的角度",
      );
  }
  const { theta0 = data[0]?.[1] ?? 0.55 } = params;
  if (
    ![length, g, theta0, omega0].every(Number.isFinite) ||
    length < 1e-4 ||
    length > 1e5 ||
    g < 0.01 ||
    g > 1e4 ||
    Math.abs(theta0) >= Math.PI
  )
    throw new RangeError(
      "摆长范围 0.0001 至 100000 m，g 范围 0.01 至 10000 m/s²，初角绝对值小于 π",
    );
  const k = g / length;
  const modulus2 = Math.sin(theta0 / 2) ** 2 + omega0 ** 2 / (4 * k);
  if (modulus2 > 1 - 1e-9)
    throw new RangeError("初始机械能过高，此处只演示有限周期的往复摆动");
  const amplitude = 2 * Math.asin(Math.sqrt(modulus2));
  // K(m) = pi / (2 AGM(1, sqrt(1-m))).
  let a = 1,
    b = Math.sqrt(1 - modulus2);
  for (let i = 0; i < 12; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  const smallAnglePeriod = (2 * Math.PI) / Math.sqrt(k),
    period = smallAnglePeriod / a;
  const origin = data[0]?.[0] ?? 0;
  const span = data.length ? data.at(-1)[0] - origin : 0;
  const { seconds = span || period * 2 } = params;
  if (
    !Number.isFinite(seconds) ||
    seconds < 1e-9 ||
    seconds > 24 * smallAnglePeriod ||
    seconds < span
  )
    throw new RangeError("时长须为正、覆盖实测数据且不超过 24 个小角度周期");
  const N = Math.max(1200, Math.ceil((seconds / smallAnglePeriod) * 512)),
    dt = seconds / N;
  const samples = [];
  let th = theta0,
    om = omega0,
    maxEnergyError = 0;
  const E0 = 0.5 * length * length * om ** 2 + g * length * (1 - Math.cos(th));
  for (let i = 0; i <= N; i++) {
    const E = 0.5 * length * length * om ** 2 + g * length * (1 - Math.cos(th));
    maxEnergyError = Math.max(maxEnergyError, Math.abs(E - E0));
    samples.push([
      i * dt,
      th,
      om,
      length * Math.sin(th),
      -length * Math.cos(th),
      E,
    ]);
    const k1 = om,
      z1 = -k * Math.sin(th);
    const k2 = om + (z1 * dt) / 2,
      z2 = -k * Math.sin(th + (k1 * dt) / 2);
    const k3 = om + (z2 * dt) / 2,
      z3 = -k * Math.sin(th + (k2 * dt) / 2);
    const k4 = om + z3 * dt,
      z4 = -k * Math.sin(th + k3 * dt);
    th += (dt * (k1 + 2 * k2 + 2 * k3 + k4)) / 6;
    om += (dt * (z1 + 2 * z2 + 2 * z3 + z4)) / 6;
  }
  if (maxEnergyError > Math.max(g * length, E0) * 1e-7)
    throw new Error("能量守恒误差过大");
  // Hermite interpolation uses the numerically integrated angular velocity.
  const observations = data.map(([timestamp, measured]) => {
    const time = timestamp - origin,
      s = time / dt,
      j = Math.min(N - 1, Math.floor(s)),
      f = s - j;
    const p = samples[j],
      q = samples[j + 1];
    const predicted =
      p[1] +
      (q[1] - p[1]) * f * f * (3 - 2 * f) +
      dt * f * (1 - f) * ((1 - f) * p[2] - f * q[2]);
    return [time, measured, predicted, measured - predicted];
  });
  const rmse = observations.length
    ? Math.sqrt(
        observations.reduce((sum, v) => sum + v[3] ** 2, 0) /
          observations.length,
      )
    : null;
  return {
    params: { length, g, theta0, omega0, seconds, data },
    answer: {
      period: amplitude === 0 ? null : period,
      smallAnglePeriod,
      amplitude,
      energyPerKg: E0,
      maxEnergyError,
      rmse,
      origin,
    },
    assumptions: [
      "点质量，无阻尼且绳长恒定。角度从向下竖直线向右为正。",
      "实测时间减去首时刻。未提供初角时使用第一条观测，未提供初角速度时取零。误差比较相同时间的数值解与观测，未拟合参数。",
    ],
    events: [
      { time: 0, label: "初始条件" },
      { time: 0.2, label: "切向速度" },
      { time: 0.52, label: "角度随时间" },
      { time: 0.91, label: data.length ? "误差比较" : "周期" },
    ],
    columns: [
      "t_s",
      "theta_rad",
      "omega_rad_s",
      "x_m",
      "y_m",
      "specific_energy_J_kg",
    ],
    samples,
    observationColumns: [
      "t_s",
      "measured_rad",
      "predicted_rad",
      "residual_rad",
    ],
    observations,
  };
}

export function draw(canvas, u, model, options = {}) {
  const g = canvas.getContext("2d"),
    W = canvas.width,
    H = canvas.height;
  const { samples, observations, answer, params } = model;
  const black = "#101010",
    red = "#d81017",
    tau = Math.PI * 2;
  const clamp = (x) => Math.max(0, Math.min(1, x)),
    ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const reveal = ease((u - 0.79) / 0.12),
    wide = W / H > 1.12;
  const max = Math.max(
    0.005,
    answer.amplitude,
    ...observations.map((o) => Math.abs(o[1])),
  );
  const scale = Math.min(W / 720, H / 1280);
  const d = clamp(u) * (samples.length - 1),
    j = Math.min(samples.length - 2, Math.floor(d)),
    v = d - j;
  const at = (i) => samples[j][i] + (samples[j + 1][i] - samples[j][i]) * v;
  const theta = at(1),
    time = at(0),
    omega = at(2);
  function text(s, x, y, n = 28, c = black, italic = false, align = "center") {
    g.font = (italic ? "italic " : "") + n + 'px "Times New Roman",SimSun';
    g.textAlign = align;
    g.textBaseline = "middle";
    g.fillStyle = c;
    g.fillText(s, x, y);
  }
  function line(q, c = black, n = 2, dash = []) {
    g.beginPath();
    q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.setLineDash(dash);
    g.strokeStyle = c;
    g.lineWidth = n;
    g.stroke();
    g.setLineDash([]);
  }
  function dot([x, y], r, c = black) {
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fillStyle = c;
    g.fill();
  }
  function arrow(p, q, c = black, n = 2.2) {
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 4) return;
    const angle = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const tip = (a) => [q[0] - 13 * Math.cos(a), q[1] - 13 * Math.sin(a)];
    line([p, q], c, n);
    line([tip(angle - 0.35), q, tip(angle + 0.35)], c, n);
  }
  function transform(cx, cy, originY, s) {
    g.setTransform(s, 0, 0, s, cx - 360 * s, cy - originY * s);
  }
  const fmt = (x, n = 4) => Number(x.toPrecision(n)).toString();
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "white";
  g.fillRect(0, 0, W, H);
  g.lineJoin = "round";
  g.lineCap = "round";
  if (wide)
    transform(0.261 * W, 0.5 * H, 405, Math.min((0.51 * W) / 720, H / 766));
  else transform(0.5 * W, 0.5 * H, 640, scale);
  const reach = Math.min(
    444,
    260 / Math.max(Math.sin(Math.min(Math.PI / 2, max)), 0.01),
  );
  const y0 = 405 - (reach * (1 + Math.min(0, Math.cos(max)))) / 2;
  const point = (a, r = reach) => [360 + r * Math.sin(a), y0 + r * Math.cos(a)];
  const arc = (a, b, r) =>
    Array.from({ length: 121 }, (_, i) => point(a + (i / 120) * (b - a), r));
  const bob = point(theta);
  text(
    "L = " + fmt(params.length) + " m      g = " + fmt(params.g) + " m/s²",
    360,
    74,
    28,
  );
  line(
    [
      [309, y0],
      [411, y0],
    ],
    black,
    3,
  );
  for (let i = 0; i < 9; i++)
    line(
      [
        [311 + i * 12, y0],
        [321 + i * 12, y0 - 11],
      ],
      black,
      1.4,
    );
  line(
    [
      [360, y0],
      [360, y0 + reach + 36],
    ],
    black,
    1.6,
    [7, 6],
  );
  line(arc(-answer.amplitude, answer.amplitude, reach), black, 1.75, [6, 6]);
  for (let i = 1; i <= 16; i++) {
    let k = Math.round(
      j -
        (((i * answer.smallAnglePeriod) / params.seconds) * samples.length) /
          100,
    );
    if (k < 0) break;
    g.globalAlpha = 0.36 * (1 - i / 17);
    const a = point(samples[k][1]);
    line([[360, y0], a], black, 1.3);
    dot(a, 4);
  }
  g.globalAlpha = 1;
  const marker = arc(0, theta, reach * 0.29);
  line([[360, y0], ...marker, [360, y0]], "#00000018", 1);
  g.fillStyle = "#00000009";
  g.fill();
  line(marker, red, 2.4);
  if (Math.abs(theta) > 0.12)
    text("θ", ...point(theta * 0.5, reach * 0.37), 27, red, true);
  line([[360, y0], bob], black, 3);
  dot([360, y0], 6);
  const norm =
    omega /
    (Math.sqrt(params.g / params.length) *
      2 *
      Math.max(0.01, Math.sin(answer.amplitude / 2)));
  const end = [
    bob[0] + 92 * norm * Math.cos(theta),
    bob[1] - 92 * norm * Math.sin(theta),
  ];
  if (!options.predict && Math.abs(norm) > 0.12) {
    arrow(bob, end, red, 3);
    text("v", end[0], end[1] - 19, 28, red, true);
  }
  dot(bob, 17, "#d810171f");
  dot(bob, 12, "white");
  dot(bob, 10, red);
  text("t = " + time.toFixed(2) + " s", 360, 730, 30);
  if (wide)
    transform(0.756 * W, 0.5 * H, 987, Math.min((0.48 * W) / 720, H / 604));
  if (options.predict) {
    text(
      observations.length ? "实测点偏向哪一侧？" : "最大速率出现在哪里？",
      360,
      975,
      32,
    );
    g.restore();
    return;
  }
  const graph = (t, a) => [
    89 + (t / params.seconds) * 530,
    954 - (123 * a) / max,
  ];
  const predicted = graph(time, theta);
  arrow([89, 1100], [89, 793]);
  arrow([60, 954], [655, 954]);
  text("t / s", 659, 926, 24, black, true);
  text("θ / rad", 89, 773, 25, black, true);
  for (const s of [-1, 1]) {
    const y = 954 - s * 123;
    text(fmt(s * max, 3), 78, y, 20, black, false, "right");
    line(
      [
        [89, y],
        [619, y],
      ],
      "#00000050",
      1.2,
      [6, 6],
    );
  }
  for (let i = 1; i <= 4; i++) {
    const x = 89 + (530 * i) / 4;
    line(
      [
        [x, 950],
        [x, 961],
      ],
      black,
      1.5,
    );
    text(fmt((params.seconds * i) / 4, 3), x, 980, 19);
  }
  const curve = [];
  for (let i = 0; i <= j; i += Math.max(1, Math.floor(samples.length / 1600)))
    curve.push(graph(samples[i][0], samples[i][1]));
  curve.push(predicted);
  line(curve, black, 2.65);
  line([[predicted[0], 954], predicted], black, 1.45, [5, 5]);
  dot(predicted, 6, red);
  const stride = Math.max(1, Math.ceil(observations.length / 300));
  for (let i = 0; i < observations.length; i += stride) {
    const [t, measured, fitted] = observations[i];
    if (t > time) break;
    line([graph(t, fitted), graph(t, measured)], red, 1.3);
    dot(graph(t, measured), 4, red);
  }
  g.globalAlpha = 1 - reveal;
  text(
    observations.length
      ? "黑线为理论值，红点为观测值"
      : "θ″ + (g / L) sin θ = 0",
    360,
    1172,
    31,
  );
  g.globalAlpha = reveal;
  if (observations.length)
    text("RMSE = " + fmt(answer.rmse, 3) + " rad", 360, 1172, 33, red);
  else
    text(
      answer.period === null
        ? "平衡位置"
        : "T = " + fmt(answer.period, 5) + " s",
      360,
      1172,
      37,
      red,
    );
  g.restore();
}
