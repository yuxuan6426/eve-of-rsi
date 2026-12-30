export function draw(canvas, progress, model, options = {}) {
  // Construction space: 720 × 1280, origin at the optical centre.
  const { sin, cos, PI: pi, sqrt } = Math,
    tau = 2 * pi,
    O = [0, 0];
  const mix = (x, y, u) => x + (y - x) * u,
    clamp = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
    ramp = (x, a, b) => ease((x - a) / (b - a));
  const add = ([x, y], [a, b]) => [x + a, y + b],
    mul = ([x, y], n) => [x * n, y * n];
  const sub = (a, b) => add(a, mul(b, -1)),
    lerp = (a, b, u) => add(a, mul(sub(b, a), u));
  const sample = (f, a, b, n = 100) =>
    Array.from({ length: n + 1 }, (_, i) => f(mix(a, b, i / n)));
  const polar = (r, t) => [r * cos(t), r * sin(t)];
  const ink = "#111111",
    fog = "#999",
    silver = "#666";
  let g, opt, red;
  function alpha(a, f) {
    g.save();
    g.globalAlpha *= clamp(a);
    f();
    g.restore();
  }
  function path(q) {
    g.beginPath();
    q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  }
  function line(q, c = ink, w = 2.7, dash = []) {
    path(q);
    g.strokeStyle = c;
    g.lineWidth = w;
    g.setLineDash(dash);
    g.stroke();
    g.setLineDash([]);
  }
  const seg = (a, b, c, w) => line([a, b], c, w),
    aux = (a, b, c = silver) => line([a, b], c, 1.85, [9, 7]);
  function area(q, hatch = false) {
    g.save();
    path(q);
    g.closePath();
    g.clip();
    g.fillStyle = "rgba(90,90,90," + opt.shade + ")";
    g.fill();
    if (hatch)
      for (let i = -1100; i < 1100; i += 13)
        seg([i - 550, -550], [i + 550, 550], "#8e929a", 1.25);
    g.restore();
  }
  function dot(p, r = 4, c = ink) {
    g.beginPath();
    g.arc(...p, r, 0, tau);
    g.fillStyle = c;
    g.fill();
  }
  function text(p, s, dx = 0, dy = 0, n = 31, c = ink) {
    g.fillStyle = c;
    g.font = "italic " + n + 'px "Times New Roman"';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(s, p[0] + dx, p[1] + dy);
  }
  function axis(a, b, s) {
    seg(a, b, ink, 2);
    const d = sub(a, b),
      v = mul(d, 15 / Math.hypot(...d)),
      z = mul([-v[1], v[0]], 0.29);
    path([b, add(add(b, v), z), sub(add(b, v), z)]);
    g.fillStyle = ink;
    g.fill();
    text(b, s, -18, s === "x" ? 25 : 8);
  }
  function marker(p, t) {
    const r = opt.radius;
    alpha(0.32, () => {
      g.beginPath();
      g.arc(...p, r + 5 + 4 * sin(3 * pi * t), 0, tau);
      g.strokeStyle = red;
      g.lineWidth = 2;
      g.stroke();
    });
    dot(p, r + 2, "white");
    dot(p, r, red);
    text(p, "P", -0.5, 1, r * 1.53, "white");
  }
  function box(q, amount = 1) {
    const [a, b, c, d, e, f, h, k] = q;
    line([a, b, c, h, k, e, a]);
    line([e, f, h]);
    seg(f, b);
    aux(a, d, ink);
    aux(d, c, ink);
    aux(d, k, ink);
    alpha(amount, () =>
      q.forEach((p, i) =>
        text(
          p,
          ["A", "B", "C", "D", "A₁", "B₁", "C₁", "D₁"][i],
          [-20, 12, 23, -15, -27, -9, 24, -11][i],
          [22, 26, 11, -19, -5, -24, -8, -22][i],
        ),
      ),
    );
  }
  const base = [
    [-235, 170],
    [88, 170],
    [222, 54],
    [-101, 54],
  ];
  const top = base.map((p) => add(p, [0, -323]));
  function heading(opacity) {
    alpha(opacity, () => {
      g.font = "36px SimSun";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = ink;
      g.fillText("如图，", -159, -347);
      g.fillText("为", -26, -347);
      g.fillText("上的动点", 138, -347);
      text(O, "P", -78, -347, 42, red);
      text(O, "B₁C", 30, -347, 38);
    });
  }
  function cube(t) {
    const u = ramp(t, 1.12, 2.94),
      s = ramp(t, 1.62, 2.54);
    const X = lerp([323, 0], [225, 130], u),
      Y = lerp([134, -116], [225, -130], u),
      Z = lerp([0, -323], [0, -260], u);
    const center = lerp([-6.5, -49.5], [0, 0], u);
    const q = [
      [-1, -1, -1],
      [1, -1, -1],
      [1, 1, -1],
      [-1, 1, -1],
      [-1, -1, 1],
      [1, -1, 1],
      [1, 1, 1],
      [-1, 1, 1],
    ].map(([a, b, c]) =>
      add(center, mul(add(add(mul(X, a), mul(Y, b)), mul(Z, c)), 0.5)),
    );
    const [A, B, C, D, E, F, H, K] = q;
    const hex = [
      [B, C],
      [A, B],
      [A, E],
      [E, K],
      [K, H],
      [H, C],
    ].map(([a, b]) => lerp(a, b, 0.5));
    const M = lerp(F, C, 0.5),
      P = lerp(lerp(F, M, ramp(t, 0, 1.42)), hex[0], s);
    heading(1 - ramp(t, 0.25, 1.08));
    alpha(1 - ramp(t, 1.54, 2.4), () => {
      aux(K, B);
      aux(D, F);
      seg(F, C);
      alpha(ramp(t, 0.28, 1.15), () => {
        area([E, H, B]);
        line([E, H, B, E]);
        seg(P, B, red, 2);
        aux(P, E);
        seg(P, H);
      });
    });
    alpha(1 - ramp(t, 2.48, 3.01), () => box(q, 1 - ramp(t, 1.48, 2.14)));
    alpha(ramp(t, 1.56, 2.28), () => {
      area(hex);
      line([...hex, hex[0]], red, 3.1);
      hex.forEach((v) => {
        dot(v);
        seg(center, v, silver, 1.3);
      });
    });
    return P;
  }
  function circle(t) {
    const a = pi / 3 - 4.19 * ramp(t, 3.02, 4.62),
      R = 225;
    const pt = (x) => polar(R, x),
      P = pt(a),
      L = pt(pi),
      B = pt(0),
      Q = pt(-a);
    const rise = ramp(t, 3.16, 3.63),
      fall = 1 - ramp(t, 4.12, 4.72);
    const angle = 0.14 * sin(3 * (t - 3.35)) * rise,
      zoom = 1 + 0.27 * ramp(t, 3.6, 4.08) - 0.75 * ramp(t, 4.15, 4.83);
    g.rotate(angle);
    g.scale(zoom, zoom);
    line(sample(pt, 0, tau, 200));
    axis([-326, 0], [324, 0], "x");
    axis([0, 282], [0, -293], "y");
    text(O, "O", -20, 24);
    alpha(1 - rise, () => {
      let q = sample(pt, pi / 3, pi / 3 + tau, 6);
      line(q, red);
      q.forEach((v) => seg(O, v, silver, 1.4));
    });
    alpha(rise, () => {
      const tangent = (a, d) => add(pt(a), polar(d, a + pi / 2));
      for (let i = 1; i <= opt.traces; i++) {
        const b = a + i * 0.059;
        alpha((1 - i / (opt.traces + 1)) * 0.74, () =>
          seg(tangent(b, -114), tangent(b, 114), silver, 1.55),
        );
      }
      seg(tangent(a, -154), tangent(a, 154));
      seg(P, O);
      seg(L, P);
      seg(B, P);
      area([L, P, B]);
      text(L, "A", -10, 25);
      text(B, "B", 10, 25);
      alpha(fall, () => {
        aux(P, Q);
        seg(Q, B);
        seg(Q, O);
        dot(Q);
        text(Q, "Q", 13, 23);
        area([P, Q, B], true);
        line(sample(pt, a, a + 0.68), red, 4);
      });
    });
    return polar(R * zoom, a + angle);
  }
  function wave(t) {
    const u = clamp((t - 4.58) / 2.82),
      a = tau * u;
    const R = 116,
      scale = 81,
      x0 = mix(-116, 24, ramp(t, 4.47, 5.31)) - 287 * ramp(t, 5.26, 6.6);
    const f = (b) => [x0 + b * scale, -R * sin(b)],
      P = f(a),
      C = [x0 - R, 0],
      Q = add(C, polar(R, -a));
    const end = [P[0], 0];
    axis([-344, 0], [341, 0], "x");
    axis([x0, 224], [x0, -220], "y");
    line(sample((b) => add(C, polar(R, b)), 0, tau, 160));
    seg(C, Q);
    aux(Q, P);
    aux(P, end);
    aux([x0, -R], [P[0], -R]);
    aux([x0, R], [P[0], R]);
    dot(C);
    dot(Q);
    text(C, "O′", -12, 25);
    text([x0, -R], "1", -20, 0);
    text([x0, R], "−1", -30, 0);
    for (let j = 1; j <= 4; j++) {
      let x = x0 + (scale * pi * j) / 2;
      aux([x, 0], f((j * pi) / 2));
      text(
        [x, 0],
        ["", "π/2", "π", "3π/2", "2π"][j],
        0,
        j === 3 ? -26 : 27,
        26,
      );
    }
    line(sample(f, 0, tau, 170), fog, 2.1);
    line(sample(f, 0, a, 160));
    line(
      sample((b) => [x0 + b * scale, -R * cos(b)], 0, tau, 140),
      silver,
      1.9,
      [8, 6],
    );
    area([...sample(f, 0, a, 160), end, [x0, 0]], true);
    const tangent = (b, d) => add(f(b), [d, (-R * cos(b) * d) / scale]);
    for (let j = 1; j <= opt.traces; j++)
      alpha(0.62 * (1 - j / opt.traces), () =>
        seg(
          tangent(a - j * 0.042, -96),
          tangent(a - j * 0.042, 96),
          silver,
          1.45,
        ),
      );
    seg(tangent(a, -145), tangent(a, 145));
    line(sample(f, Math.max(0, a - 0.44), a), red, 4);
    return P;
  }
  function parabola(t) {
    const u = ramp(t, 7.2, 9.62),
      a = 2.72 - 2.07 * u,
      p = 55;
    const f = (b) => [p * b * b, -2 * p * b],
      P = f(a),
      Q = f(-1 / a),
      F = [p, 0],
      T = [-p, -p * (a - 1 / a)];
    const zoom = 1 + 0.46 * ramp(t, 8.59, 9.55),
      ang = -0.14 * ramp(t, 8.3, 9.56);
    const offset = [-122 + 55 * u, 68 - 94 * u];
    g.translate(...offset);
    g.rotate(ang);
    g.scale(zoom, zoom);
    axis([-176, 0], [455, 0], "x");
    axis([0, 314], [0, -340], "y");
    seg([-p, -320], [-p, 320]);
    text([-p, -320], "l", -16, 0);
    line(sample(f, -3.12, 3.12, 180));
    area([T, P, Q]);
    line([P, T, Q, P]);
    line(sample(f, a, a + 0.38), red, 3.4);
    const H = [-p, P[1]],
      N = [-p, Q[1]];
    aux(H, P);
    aux(N, Q);
    seg(H, F, silver, 1.5);
    aux(T, F);
    const radius = Math.hypot(...sub(F, T));
    line(
      sample((b) => add(T, polar(radius, b)), -pi / 2, pi / 2),
      silver,
      1.6,
      [6, 6],
    );
    for (const [v, name, x, y] of [
      [F, "F", 18, 23],
      [T, "T", -23, 9],
      [H, "M", -24, -3],
      [N, "N", -21, 2],
      [Q, "Q", 12, 24],
    ]) {
      dot(v, 3.5);
      text(v, name, x, y, 28);
    }
    const d = mul(sub(P, T), 15 / Math.hypot(...sub(P, T))),
      e = mul(sub(Q, T), 15 / Math.hypot(...sub(Q, T)));
    line([add(T, d), add(add(T, d), e), add(T, e)], ink, 1.6);
    return add(
      offset,
      mul(
        [P[0] * cos(ang) - P[1] * sin(ang), P[0] * sin(ang) + P[1] * cos(ang)],
        zoom,
      ),
    );
  }
  function ellipse(t) {
    const u = ramp(t, 9.39, 11.98),
      v = ramp(t, 10.99, 11.99),
      a = -2.58 + 4.15 * u;
    const A = mix(241, 270, v),
      B = mix(151, 93, v),
      C = [0, 116 * v],
      c = sqrt(A * A - B * B);
    const f = (b) => add(C, [A * cos(b), B * sin(b)]),
      P = f(a),
      L = [-c, 0],
      R = [c, 0];
    const tangent = (b, d) => add(f(b), mul([-A * sin(b), B * cos(b)], d));
    line(sample(f, 0, tau, 240));
    alpha(1 - v, () => {
      axis([-326, 0], [324, 0], "x");
      axis([0, 288], [0, -295], "y");
      line(
        sample((b) => polar(A, b), 0, tau, 180),
        silver,
        1.6,
        [8, 6],
      );
      seg(P, L);
      seg(P, R);
      area([L, P, R]);
      dot(L);
      dot(R);
      text(L, "F₁", -12, 25);
      text(R, "F₂", 15, 25);
      text(O, "O", -18, 24);
      const H = add(
        P,
        mul(sub(P, L), Math.hypot(...sub(P, R)) / Math.hypot(...sub(P, L))),
      );
      const K = lerp(R, H, 0.5);
      aux(P, H);
      aux(R, H);
      seg(O, K, silver, 1.7);
      dot(K);
      text(K, "K", 12, -20);
      area([P, R, K], true);
      for (let i = 1; i <= opt.traces; i++)
        alpha(0.53 * (1 - i / opt.traces), () =>
          seg(
            tangent(a - i * 0.047, -0.73),
            tangent(a - i * 0.047, 0.73),
            fog,
            1.25,
          ),
        );
      seg(tangent(a, -1.54), tangent(a, 1.54));
    });
    line(sample(f, a - 0.46, a), red, 3.5);
    return P;
  }
  function solid(t) {
    const u = ramp(t, 12.14, 12.99),
      v = ramp(t, 13.53, 14.79),
      h = ramp(t, 12.69, 13.55);
    const S = [-12, -248],
      C = [0, 116],
      f = (b) => add(C, [270 * cos(b), 93 * sin(b)]);
    const a = pi / 2 + 1.1 * ramp(t, 11.85, 12.88);
    const upper = top.map((p) => lerp(S, p, v));
    const [A, B, D, E] = base;
    const P = lerp(lerp(lerp(f(a), A, u), S, h), top[1], v);
    heading(ramp(t, 14.43, 15));
    alpha(1 - u, () => {
      const edge = -Math.asin(93 / 364);
      line(sample(f, edge, pi - edge, 120));
      line(sample(f, pi - edge, tau + edge, 100), ink, 2, [8, 7]);
      seg(f(edge), S);
      seg(S, f(pi - edge));
      aux(C, S);
      aux(C, P);
      for (let i = 0; i < opt.traces; i++)
        alpha(0.46 * (1 - i / opt.traces), () =>
          seg(S, f(a - i * 0.046), fog, 1.6),
        );
      line(sample(f, a - 0.64, a), red, 3.4);
      seg(S, P, red, 2.5);
    });
    alpha(1 - ramp(t, 13.45, 13.92), () => text(S, "S", 0, -24));
    alpha(u, () => {
      line([A, B, D]);
      aux(D, E, ink);
      aux(E, A, ink);
      base.forEach((p, i) => {
        if (i === 3) aux(p, upper[i], ink);
        else seg(p, upper[i]);
        text(p, "ABCD"[i], [-20, 12, 23, -15][i], [22, 26, 11, -19][i]);
      });
      alpha(1 - v, () => {
        area([P, D, B]);
        seg(P, D);
        seg(P, B);
        aux(P, E);
        aux(A, D);
        aux(B, E);
        dot(lerp(A, D, 0.5), 3);
        text(lerp(A, D, 0.5), "O", 0, 21);
      });
      alpha(ramp(t, 13.52, 13.99), () => {
        line([...upper, upper[0]]);
        upper.forEach((p, i) =>
          text(
            p,
            ["A₁", "B₁", "C₁", "D₁"][i],
            [-27, -9, 24, -11][i],
            [-5, -24, -8, -22][i],
          ),
        );
      });
      alpha(v, () => {
        aux(upper[3], B);
        aux(E, upper[1]);
        seg(upper[1], D);
      });
    });
    return P;
  }
  const cuts = [0, 3, 4.69, 7.31, 9.5, 11.84, 15],
    draws = [cube, circle, wave, parabola, ellipse, solid];
  const drawAt = (canvas, time, settings = {}) => {
    opt = {
      shade: 0.18,
      radius: 17,
      traces: 26,
      zoom: 1,
      color: "#d81114",
      ...settings,
    };
    red = opt.color;
    g = canvas.getContext("2d");
    g.save();
    const z = Math.min(canvas.width / 720, canvas.height / 1280);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#fff";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(
      z,
      0,
      0,
      z,
      (canvas.width - 720 * z) / 2,
      (canvas.height - 1280 * z) / 2,
    );
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 720, 1280);
    g.translate(360, 640);
    g.scale(opt.zoom, opt.zoom);
    g.lineJoin = g.lineCap = "round";
    const t = time % 15;
    let i = draws.findIndex((f, j) => t < cuts[j + 1]);
    const render = (j, opacity, offset = O) => {
      g.save();
      g.translate(...offset);
      g.globalAlpha = opacity;
      let p = draws[j](t);
      g.restore();
      return p;
    };
    let P;
    const j = cuts.findIndex(
      (s, k) => k > 0 && k < 6 && Math.abs(s - t) < (k === 2 ? 0.32 : 0.235),
    );
    if (j > 0) {
      const span = j === 2 ? 0.32 : 0.235,
        u = ramp(t, cuts[j] - span, cuts[j] + span);
      const a = render(j - 1, 0),
        b = render(j, 0);
      P = lerp(a, b, u);
      render(j - 1, 1 - u, sub(P, a));
      render(j, u, sub(P, b));
    } else P = render(i, 1);
    marker(P, t);
    g.restore();
    return P;
  };
  const times = [...model.events.map((e) => e.time), 1];
  const idx = Math.max(
    0,
    times.findLastIndex((x) => x <= Math.min(progress, 0.999999)),
  );
  const phase = mix(
    cuts[idx],
    cuts[idx + 1],
    (progress - times[idx]) / (times[idx + 1] - times[idx]),
  );
  return drawAt(
    canvas,
    options.predict ? Math.min(phase, 1.1) : phase,
    model.params,
  );
}

export function solve(params = {}) {
  const p = {
    radius: 17,
    traces: 26,
    zoom: 1,
    shade: 0.18,
    lengths: [3, 1.69, 2.62, 2.19, 2.34, 3.16],
    ...params,
  };
  for (const [k, min, max] of [
    ["radius", 8, 35],
    ["traces", 1, 60],
    ["zoom", 0.5, 1.5],
    ["shade", 0, 0.65],
  ])
    if (!Number.isFinite(p[k]) || p[k] < min || p[k] > max)
      throw Error("动点参数越界 " + k);
  if (
    !Number.isInteger(p.traces) ||
    !Array.isArray(p.lengths) ||
    p.lengths.length !== 6 ||
    !p.lengths.every((n) => Number.isFinite(n) && n > 0.05 && n <= 120)
  )
    throw Error("需要六个有效分镜时长和整数残影数");
  const total = p.lengths.reduce((a, b) => a + b, 0);
  const events = [
    "空间截面",
    "圆与切线",
    "正弦曲线",
    "抛物线",
    "椭圆",
    "圆锥与棱锥",
  ].map((label, j) => ({
    label,
    time: p.lengths.slice(0, j).reduce((a, b) => a + b, 0) / total,
  }));
  return {
    params: p,
    events,
    columns: ["section", "start_fraction"],
    samples: events.map((e, i) => [i + 1, e.time]),
    answer: { segments: 6 },
    assumptions: ["镜头之间按动点屏幕位置配准，构成六段几何演示。"],
  };
}
