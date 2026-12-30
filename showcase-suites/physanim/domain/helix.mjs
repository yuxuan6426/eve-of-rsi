import { spawnSync } from "node:child_process";
import { writeFileSync, readFileSync, mkdtempSync } from "node:fs";
import { resolve } from "node:path";

// SI. Uniform E along +y in the selector, uniform B along +z throughout.
// The origin is the entry point into the pure magnetic field.
export function solve(params = {}) {
  const defaults = {
    B: 0.1,
    E: 4000,
    ratio: 0.75,
    L: (27 * Math.PI) / 20,
    qm: 1e6,
  };
  if (!params || typeof params !== "object" || Array.isArray(params))
    throw Error("helix 参数应为对象");
  for (const [k, v] of Object.entries(params)) {
    if (!Object.hasOwn(defaults, k)) throw Error("helix 参数未识别 " + k);
    if (!Number.isFinite(v) || v <= 0) throw Error(k + " 应为正数");
  }
  const input = { ...defaults, ...params };
  const { B, E, ratio, L, qm } = input;
  const vx = E / B,
    vz = vx * ratio,
    omega = qm * B,
    radius = vx / omega;
  const time = L / vz,
    phase = omega * time,
    pitch = (2 * Math.PI * vz) / omega,
    turns = phase / (2 * Math.PI);
  if (
    ![vx, vz, omega, radius, time, phase, pitch, turns].every(
      (v) => Number.isFinite(v) && v > 0,
    )
  )
    throw Error("参数超出计算范围");
  if (Math.hypot(vx, vz) > 3e6)
    throw Error("本场景采用经典近似，入射速率上限 3×10⁶ m/s");
  if (turns < 0.01 || turns > 40)
    throw Error("镜头适用范围为 0.01 至 40 圈，请调整 L 或 B");
  const count = Math.max(500, Math.ceil(turns * 1600 - 1e-10));
  const samples = Array.from({ length: count + 1 }, (_, i) => {
    const f = i / count,
      a = phase * f;
    return [
      time * f,
      radius * Math.sin(a),
      -2 * radius * Math.sin(a / 2) ** 2,
      L * f,
      vx * Math.cos(a),
      -vx * Math.sin(a),
      vz,
    ];
  });
  const last = samples.at(-1);
  const answer = {
    time,
    radius,
    pitch,
    omega,
    turns,
    position: last.slice(1, 4),
    velocity: last.slice(4),
  };
  const events = [
    [0, "预测落点"],
    [2.84, "通过选速区"],
    [4.35, "求回旋半径"],
    [7.9, "由螺距确定圈数"],
    [11.35, "沿磁场俯视"],
    [12.36, "命中靶面"],
    [14.6, "位置与速度"],
  ].map(([s, label]) => ({ time: s / 16, label }));
  return {
    params: input,
    answer,
    events,
    samples,
    columns: ["t", "x", "y", "z", "vx", "vy", "vz"],
    units: ["s", "m", "m", "m", "m/s", "m/s", "m/s"],
  };
}

/** Cross-check the analytic samples with an independent time-domain ODE solve. */
export function validateMatlab(model, dir) {
  const cwd = mkdtempSync(resolve(dir, "helix-"));
  writeFileSync(
    resolve(cwd, "inputs.json"),
    JSON.stringify({ params: model.params, count: model.samples.length }),
  );
  writeFileSync(
    resolve(cwd, "helix.m"),
    readFileSync(resolve(import.meta.dirname, "helix.m")),
  );
  const launch = () =>
    spawnSync("matlab", ["-wait", "-nojvm", "-batch", "helix"], {
      cwd,
      windowsHide: true,
      timeout: 180000,
      encoding: "utf8",
    });
  let r = launch();
  if (r.status && /addons_registry_core/.test(r.stdout + r.stderr))
    r = launch();
  if (r.error) throw r.error;
  if (r.status !== 0)
    throw Error("MATLAB 复算失败 " + (r.stdout + r.stderr).slice(-700));
  const result = JSON.parse(readFileSync(resolve(cwd, "numeric.json"), "utf8"));
  if (result.samples.length !== model.samples.length)
    throw Error("复算样本数量不符");
  let maxPositionError = 0,
    maxVelocityError = 0;
  for (const [i, row] of result.samples.entries()) {
    const delta = row.map((n, j) => n - model.samples[i][j]);
    maxPositionError = Math.max(
      maxPositionError,
      Math.hypot(...delta.slice(1, 4)),
    );
    maxVelocityError = Math.max(
      maxVelocityError,
      Math.hypot(...delta.slice(4)),
    );
    if (Math.abs(delta[0]) > 1e-10 * model.answer.time)
      throw Error("MATLAB 采样时刻与解析结果不符");
  }
  if (
    !(
      maxPositionError <= 1e-7 * model.answer.radius &&
      maxVelocityError <= 1e-7 * (model.params.E / model.params.B)
    )
  )
    throw Error("MATLAB 轨迹偏差超出容限");
  return {
    passed: true,
    solver: "MATLAB ode45",
    version: result.version,
    count: result.samples.length,
    maxPositionError,
    maxVelocityError,
  };
}

/** Canvas director. One physical unit in the drawing equals 2.5 radii. */
export function draw(canvas, u, model, options = {}) {
  const { sin, cos, hypot, PI: pi } = Math,
    tau = 2 * pi;
  const { turns, position, velocity, radius } = model.answer;
  const { ratio, E, B } = model.params;
  const phase = tau * turns,
    R = 0.4,
    pitch = tau * R * ratio,
    L = R * ratio * phase;
  const vx = E / B,
    flight = model.samples;
  const predict = options.predict === true;
  const t = Math.max(0, Math.min(1, u)) * (predict ? 3.4 : 16);
  const ink = "#101010",
    red = "#d71016",
    gray = "#888";
  const clamp = (x) => Math.min(1, Math.max(0, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const plus = (a, b) => a.map((x, i) => x + b[i]),
    mul = (a, n) => a.map((x) => x * n),
    mix = (a, b, u) => a + (b - a) * u;
  const samples = (f, a, b, n = 100) =>
    Array.from({ length: n + 1 }, (_, i) => f(mix(a, b, i / n)));
  const O = [0, 0, 0];

  const g = canvas.getContext("2d"),
    k = Math.min(canvas.width / 720, canvas.height / 1280);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(
    k,
    0,
    0,
    k,
    (canvas.width - 720 * k) / 2,
    (canvas.height - 1280 * k) / 2,
  );
  g.lineJoin = g.lineCap = "round";
  const e = (a, b) => smooth((t - a) / (b - a)),
    w = (a, b) => e(a, a + 0.38) * (1 - e(b - 0.38, b));
  function fade(x, f) {
    if (x <= 0) return;
    g.save();
    g.globalAlpha *= clamp(x);
    f();
    g.restore();
  }
  function line(q, c = ink, n = 2, d = [], fill = null) {
    g.beginPath();
    q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (n) {
      g.strokeStyle = c;
      g.lineWidth = n;
      g.setLineDash(d);
      g.stroke();
      g.setLineDash([]);
    }
  }
  function dot([x, y], r, c) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fill();
  }
  function label(s, x, y, n = 26, c = ink, style = "sans", align = "center") {
    g.textBaseline = "middle";
    g.textAlign = align;
    g.font =
      (style === "i" ? "italic " : "") + n + 'px "Times New Roman",SimSun';
    if (s !== "+" && n >= 25) {
      g.strokeStyle = "white";
      g.lineWidth = n > 31 ? 11 : 6;
      g.strokeText(s, x, y, 670);
    }
    g.fillStyle = c;
    g.fillText(s, x, y, 670);
  }
  function arrow(a, b, c, n = 2.7) {
    let x = b[0] - a[0],
      y = b[1] - a[1],
      l = hypot(x, y);
    if (l < 3) return;
    x /= l;
    y /= l;
    let h = Math.min(15, l * 0.38),
      m = [b[0] - x * h, b[1] - y * h];
    line([a, m], c, n);
    line(
      [
        b,
        [m[0] - y * h * 0.36, m[1] + x * h * 0.36],
        [m[0] + y * h * 0.36, m[1] - x * h * 0.36],
      ],
      c,
      0,
      [],
      c,
    );
  }

  const state = (a) => {
    const s = clamp(a / phase) * (flight.length - 1),
      i = Math.min(flight.length - 2, Math.floor(s));
    return flight[i]
      .slice(1)
      .map((x, j) => mix(x, flight[i + 1][j + 1], s - i));
  };
  const H = (a) => mul(state(a).slice(0, 3), R / radius);
  const velocityAt = (a) =>
    mul(state(a).slice(3), 0.5 / Math.hypot(vx, vx * ratio));
  const intro = 1 - e(0.55, 1.78),
    select = e(0.7, 1.95) - e(3.35, 4.19);
  const spin = e(3.8, 5.26) - e(6.17, 7.73),
    top = e(9.98, 11.36) - e(13.28, 14.63);
  const revolutions =
    Math.abs(turns - Math.round(turns)) < 1e-10 ? Math.round(turns) : turns;
  const whole = Math.floor(revolutions),
    part = revolutions - whole;
  const approach =
    whole === 0
      ? phase * 0.58
      : part === 0
        ? (whole - 0.25) * tau
        : whole * tau;
  const first = Math.min(tau, approach * 0.57);
  const a =
    first * e(3.83, 6.1) +
    (approach - first) * e(6.1, 9.37) +
    (phase - approach) * e(10.6, 12.36);
  const point = H(a),
    v = velocityAt(a);
  const arrival = mul(velocityAt(0), -2.3);
  const incoming = 1 - e(0.37, 2.84);
  for (let i = 0; i < 3; i++) point[i] += arrival[i] * incoming;
  const az =
    (0.66 -
      1.24 * intro +
      2.38 * e(4, 6.87) -
      4.47 * e(6.53, 10.54) +
      2.47 * e(12.7, 16)) *
    (1 - top);
  const el =
    0.27 +
    0.23 * select +
    0.72 * spin +
    0.24 * sin(2 * t) * spin +
    0.14 * e(7.6, 9.1) +
    top * (pi / 2 - 0.41) +
    0.11 * e(14, 16);
  const zoom = e(3.35, 4.97) - e(6.24, 7.8);

  const wide = Math.min(235, 774 / Math.max(0.1, L));
  const desiredScale = mix(
    mix(mix(mix(wide, 270, select), 490, zoom), 315, e(13.3, 14.6)),
    514,
    top,
  );
  const track = e(0.47, 1.63) - e(6.27, 7.84);
  const mid = mix(
    mix(mix(L * 0.5, point[2], track), L - 0.19, e(13.15, 14.5)),
    point[2],
    top,
  );
  // Keep the tracked point inside the image during fast changes in pitch.
  const scale = Math.min(
    desiredScale,
    310 /
      Math.max(0.001, Math.abs(point[2] - mid) * Math.abs(cos(el)) * 0.31 + R),
    510 / Math.max(0.001, Math.abs(point[2] - mid) * Math.abs(cos(el)) + R),
  );
  const roll =
    0.26 * sin(3 * t) * zoom +
    0.18 * sin(2.5 * t) * intro -
    0.21 * sin(3 * t) * e(6, 7) * (1 - e(8, 9));
  function p([x, y, z]) {
    y += predict ? 0 : R;
    const U = (x * cos(az) - y * sin(az)) * scale,
      W =
        -scale * ((z - mid) * cos(el) + (x * sin(az) + y * cos(az)) * sin(el));
    return [
      360 + U * cos(roll) - W * sin(roll),
      616 + U * sin(roll) + W * cos(roll),
    ];
  }
  const path = (q, ...args) => line(q.map(p), ...args),
    seg = (a, b, ...args) => path([a, b], ...args);
  const tag = (q, s, dx, dy, c = ink, size = 30) => {
    const [x, y] = p(q);
    label(s, x + dx, y + dy, size, c, "i");
  };
  const vec = (q, d, s, dx, dy, c = ink) => {
    let b = plus(q, d);
    arrow(p(q), p(b), c, 3.2);
    if (s) tag(b, s, dx, dy, c);
  };
  const polar = (b, z, r = R) => [r * sin(b), r * cos(b) - R, z];
  const ring = (z, c = ink, n = 2, d = [], r = R) =>
    path(
      samples((b) => polar(b, z, r), 0, tau, 144),
      c,
      n,
      d,
    );
  const helix = (start, end, c = ink, n = 3, d = []) =>
    path(
      samples(H, start, end, Math.max(5, Math.ceil((end - start) * 28))),
      c,
      n,
      d,
    );
  const C = [0, -R, point[2]];
  function grid(z, r) {
    const offset = predict ? 0 : R;
    const square = [
      [-r, -r - offset, z],
      [r, -r - offset, z],
      [r, r - offset, z],
      [-r, r - offset, z],
      [-r, -r - offset, z],
    ];
    path(square, ink, 2, [], "#00000005");
    for (let j = -5; j <= 5; j++) {
      const b = (j * r) / 6;
      seg([b, -r - offset, z], [b, r - offset, z], "#00000030", 1.3);
      seg([-r, b - offset, z], [r, b - offset, z], "#00000030", 1.3);
    }
  }
  function ribbon() {
    const n = 42;
    for (let i = 0; i < n; i++) {
      const u = Math.max(0, a - 1.68 + i * 0.04),
        b = Math.max(0, u + 0.04);
      if (!u) continue;
      const f = (z) => [0, -R, z * R * ratio];
      path(
        [H(u), H(b), f(b), f(u)],
        ink,
        0,
        [],
        "rgba(0,0,0," + (0.13 * i) / n + ")",
      );
      if (i % 2 === 0) fade((0.6 * i) / n, () => seg(H(u), f(u), ink, 1.05));
    }
  }
  g.save();
  g.beginPath();
  g.rect(0, 0, 720, 1280);
  g.clip();
  fade(1 - top, () => {
    fade(1 - select, () => {
      fade(1 - zoom, () => grid(L, 0.85));
      if (!predict) ring(L, ink, 1.8, [6, 5]);
      fade(1 - zoom, () => {
        if (!predict)
          for (let j = 0; j < 10; j++) {
            const b = (tau * j) / 10;
            seg(polar(b, 0), polar(b, L), "#00000028", 1.45, [5, 8]);
          }
      });
    });
    fade((1 - zoom) * (1 - e(9.9, 10.39)), () => grid(0, 0.8));
    fade((1 - select) * Number(!predict), () =>
      seg([0, -R, -0.16], [0, -R, L + 0.24], ink, 1.65, [9, 7]),
    );
    fade(1 - e(0.74, 1.26) + w(7.24, 10.18), () => {
      const q = [-1.37 * cos(az), 1.37 * sin(az) - R, L * 0.4];
      vec(q, [0, 0, 1.06], "B", 0, -27);
    });
    fade(1 - select, () => {
      if (!predict) {
        helix(0, phase, "#00000032", 1.8, [6, 7]);
        if (a > 0) {
          helix(0, a, ink, 3.7);
          ribbon();
          helix(Math.max(0, a - 0.72), a, red, 4.3);
          ring(C[2], ink, 1.6, [6, 7]);
          seg(C, point, ink, 2.1);
        }
      }
    });
  });
  fade(1 - e(3.6, 4.05), () => {
    seg(arrival, O, ink, 2.8);
    vec(point, mul(v, 1.54), "v", 16, -10);
    fade(e(1.45, 2), () => {
      vec([-0.85, 0.25, -0.68], [0, 0, 1.05], "B", 0, -22);
      vec(point, [0, 0.85, 0], "qE", 14, -18);
      vec(point, [0, -0.85, 0], "F", 22, 20, red);
    });
  });
  fade(w(3.96, 7.3), () => {
    for (let j = 0; j < 24; j++) {
      const b = a - j * 0.045;
      if (b <= 0) continue;
      const q = H(b),
        d = mul(velocityAt(b), 0.6);
      fade(0.44 * (1 - j / 24), () => seg(q, plus(q, d), ink, 1.25));
    }
    vec(point, mul(v, 0.75), "v", 15, -11);
    vec(point, mul(plus(C, mul(point, -1)), 0.78), "F", -12, -17, red);
    dot(p(C), 4, ink);
  });
  fade(w(7.29, 10.44), () => {
    const f = (z) => [1.24 * cos(az), -R - 1.24 * sin(az), z];
    const step = Math.max(1, Math.floor(whole / 6));
    for (let j = 0; j < Math.ceil(revolutions); j += step) {
      const z = pitch * j,
        d = Math.min(pitch * step, L - z);
      ring(z, ink, 1.8, [7, 6]);
      const q = p(f(z)),
        b = p(f(z + d));
      line([q, b], ink, 1.5);
      for (const m of [q, b])
        line(
          [
            [m[0] - 9, m[1]],
            [m[0] + 9, m[1]],
          ],
          ink,
          1.6,
        );
      if (hypot(q[0] - b[0], q[1] - b[1]) > 33 && b[0] < 650) {
        const n = d / pitch;
        label(
          (Math.abs(n - 1) < 1e-7 ? "" : +n.toPrecision(3)) + "h",
          b[0] + 31,
          (q[1] + b[1]) / 2,
          23,
          ink,
          "i",
        );
      }
    }
  });
  fade(top, () => {
    const z = point[2],
      pt = (b) => polar(b, z),
      origin = pt(0);
    vec([-0.6, 0, z], [1.2, 0, 0], "x", -9, -26);
    vec([0, -0.96, z], [0, 1.18, 0], "y", -24, 0);
    ring(z, ink, 2.8);
    const k = a - tau * (part === 0 ? whole - 1 : whole);
    path([C, ...samples(pt, 0, k), C], ink, 1.7, [], "#00000010");
    for (let i = 0; i <= k; i += 0.067) seg(C, pt(i), gray, 1);
    path(samples(pt, 0, k), red, 4);
    dot(p(C), 5, ink);
    tag(C, "C", -23, 20);
    tag(origin, "O′", -25, -26);
    seg(point, [point[0], 0, z], ink, 1.8, [7, 6]);
    vec(point, [0.18 * cos(a), -0.18 * sin(a), 0], "v", 14, 14);
  });
  fade(e(13.55, 14.49), () => {
    vec(point, mul(v, 1.1), "v", 16, -9, red);
    seg(point, [point[0], point[1], 0], ink, 1.55, [6, 6]);
    tag(point, "P", 18, 29, red);
  });
  const xy = p(point);
  for (const start of [2.84, 6.1, 9.37, 12.36, 14.65]) {
    const u = clamp((t - start) / 0.52);
    if (u > 0 && u < 1)
      fade(1 - u, () =>
        line(
          samples(
            (r) => plus(xy, [(16 + 58 * u) * cos(r), (16 + 58 * u) * sin(r)]),
            0,
            tau,
          ),
          red,
          2,
        ),
      );
  }
  dot(xy, 22, "#da10161f");
  dot(xy, 16, "white");
  dot(xy, 13, red);
  label("+", xy[0], xy[1] + 1, 28, "white", "math");
  g.restore();
  const note = (u, b, s, c = ink, y = 1095, n = 38) =>
    fade(w(u, b), () =>
      label(s, 360, y + 13 * (1 - e(u, u + 0.45)), n, c, "math"),
    );

  const fmt = (x, n = 4) =>
    Number(x.toPrecision(n)).toString().replace("-", "−");
  const nearZero = (x, ref) => (Math.abs(x) < ref * 1e-11 ? 0 : x);
  const fraction =
    part === 0
      ? ""
      : [2, 3, 4, 5, 6, 8, 10, 12]
          .map((d) => [Math.round(d * part), d])
          .find(([n, d]) => Math.abs(part - n / d) < 1e-10);
  const count = fraction
    ? (whole ? whole + " + " : "") + fraction.join("/")
    : fmt(revolutions, 6);
  if (predict) {
    note(-0.38, 4, "正电荷落在哪里？", ink, 121, 42);
    note(
      0.16,
      4,
      "B = " + fmt(B) + " T    E = " + fmt(E) + " V/m",
      ink,
      1050,
      34,
    );
    note(
      0.54,
      4,
      "v∥ / v⊥ = " + fmt(ratio) + "    L = " + fmt(model.params.L, 7) + " m",
      red,
      1114,
      32,
    );
    note(0.92, 4, "q/m = " + fmt(model.params.qm, 6) + " C/kg", ink, 1170, 31);
  } else {
    note(-0.38, 1.68, "正电荷落在哪里？", ink, 121, 41);
    note(1.86, 4.26, "E = v⊥ B", ink, 1048, 42);
    note(2.48, 4.28, "v∥ / v⊥ = " + fmt(ratio), red, 1110, 36);
    note(4.36, 6.98, "R = mv⊥ / (qB) = " + fmt(radius) + " m", ink, 105, 36);
    note(7.35, 10.1, "L / h = " + count, ink, 1190, 42);
    note(
      10.65,
      13.58,
      part === 0 ? "投影回到 O′" : "余下 " + fmt(part * 360, 5) + "°",
      ink,
      216,
      42,
    );
    const pos = position.map((x, j) =>
      fmt(j === 2 ? x : nearZero(x, radius), 5),
    );
    const vel = velocity.map((x, j) => fmt(j === 2 ? x : nearZero(x, vx), 5));
    note(13.66, 16.48, "P ≈ (" + pos.join(", ") + ") m", ink, 164, 36);
    note(14.18, 16.5, "v ≈ (" + vel.join(", ") + ") m/s", red, 232, 35);
  }
  return xy;
}
