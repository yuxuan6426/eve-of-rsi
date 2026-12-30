/** Binary STL adapter. Mesh units are declared as millimetres, shaft along +Z.
 * Render opaque front-facing triangles with orthographic projection.
 */
export function readStl(bytes) {
  if (
    bytes.length < 84 ||
    bytes.readUInt32LE(80) * 50 + 84 !== bytes.length ||
    bytes.length > 2000084
  )
    throw Error("请提供 1 至 40000 个三角面的二进制 STL");
  const out = [];
  for (let a = 96; a < bytes.length; a += 50)
    out.push(Array.from({ length: 9 }, (_, i) => bytes.readFloatLE(a + 4 * i)));
  return out;
}
export function solve({ mesh, omega = 4, seconds = 3, mark = 0.85 } = {}) {
  if (
    !Array.isArray(mesh) ||
    !mesh.length ||
    mesh.length > 40000 ||
    mesh.some(
      (q) =>
        !Array.isArray(q) ||
        q.length !== 9 ||
        !q.every((v) => Number.isFinite(v) && Math.abs(v) < 1e6),
    )
  )
    throw Error("请先导入 STL 形成 mesh");
  if (
    ![omega, seconds, mark].every(Number.isFinite) ||
    seconds <= 0 ||
    seconds > 300 ||
    Math.abs(omega * seconds) > 200 ||
    mark < 0 ||
    mark > 1
  )
    throw Error("转动参数越界");
  let r = 0,
    low = Infinity,
    high = -Infinity;
  for (const q of mesh)
    for (let k = 0; k < 9; k += 3) {
      r = Math.max(r, Math.hypot(q[k], q[k + 1]));
      low = Math.min(low, q[k + 2]);
      high = Math.max(high, q[k + 2]);
    }
  if (r < 1e-6 || high - low > 10 * r) throw Error("请检查模型 Z 轴及长度单位");
  const samples = Array.from({ length: 601 }, (_, i) => {
    let t = (seconds * i) / 600;
    return [
      t,
      omega * t,
      r * mark * Math.cos(omega * t),
      r * mark * Math.sin(omega * t),
    ];
  });
  return {
    params: { omega, seconds, mark },
    mesh,
    r,
    low,
    high,
    events: [
      { time: 0, label: "角速度" },
      { time: 0.5, label: "切向速度" },
      { time: 0.8, label: "向心加速度" },
    ],
    assumptions: [
      "STL 单位 mm，转轴为通过原点的 z 轴，红点是给定半径上的参考点。",
    ],
    columns: ["t_s", "phi_rad", "x_mm", "y_mm"],
    samples,
    answer: {
      radius_mm: r * mark,
      speed_m_s: (Math.abs(omega) * r * mark) / 1000,
      acceleration_m_s2: (omega ** 2 * r * mark) / 1000,
      turns: (omega * seconds) / (2 * Math.PI),
    },
  };
}
export function draw(canvas, u, model, options = {}) {
  const { mesh, r, low, high, params, answer } = model;
  const g = canvas.getContext("2d"),
    W = canvas.width,
    H = canvas.height,
    s = Math.min(W, H) / 720;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "white";
  if (!options.transparent) g.fillRect(0, 0, W, H);
  g.translate(W / 2, H / 2);
  g.scale(s, s);
  const { sin, cos, PI } = Math,
    el = 0.56 + 0.88 * sin(PI * u) ** 2,
    a = params.omega * params.seconds * u,
    scale = 271 / Math.max(r, (high - low) * 0.65);
  const project = (x, y, z) => {
    let X = x * cos(a) - y * sin(a),
      Y = x * sin(a) + y * cos(a),
      Z = z - (high + low) / 2;
    return [
      X * scale,
      -(Z * cos(el) + Y * sin(el)) * scale,
      Z * sin(el) - Y * cos(el),
    ];
  };
  const stroke = (a, b, color = "#111", width = 2) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  };
  const red = "#ce1014";
  g.setLineDash([7, 7]);
  stroke([0, 0], [0, 292]);
  g.setLineDash([]);
  const faces = [];
  for (const f of mesh) {
    const p = project(...f.slice(0, 3)),
      q = project(...f.slice(3, 6)),
      b = project(...f.slice(6));
    const x = q[0] - p[0],
      y = q[1] - p[1],
      z = (q[2] - p[2]) * scale,
      h = b[0] - p[0],
      j = b[1] - p[1],
      k = (b[2] - p[2]) * scale;
    const area = x * j - y * h;
    if (area >= 0) continue;
    const nx = y * k - z * j,
      ny = z * h - x * k;
    const c = Math.round(
      140 +
        (90 * (0.94 * -area + 0.25 * nx - 0.14 * ny)) /
          Math.hypot(area, nx, ny),
    );
    faces.push([
      p[2] + q[2] + b[2],
      p,
      q,
      b,
      "rgb(" + c + "," + c + "," + c + ")",
    ]);
  }
  faces.sort((x, y) => x[0] - y[0]);
  for (const [, p, q, b, c] of faces) {
    g.fillStyle = g.strokeStyle = c;
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(p[0], p[1]);
    g.lineTo(q[0], q[1]);
    g.lineTo(b[0], b[1]);
    g.closePath();
    g.fill();
    g.stroke();
  }
  const C = project(0, 0, high),
    P = project(r * params.mark, 0, high),
    V = project(r * params.mark, Math.sign(params.omega) * r * 0.43, high);
  stroke(C, [0, -287]);
  stroke(C, P);
  g.beginPath();
  g.ellipse(
    C[0],
    C[1],
    r * params.mark * scale,
    r * params.mark * scale * sin(el),
    0,
    0,
    PI * 2,
  );
  g.setLineDash([6, 5]);
  g.strokeStyle = "#555";
  g.lineWidth = 1.4;
  g.stroke();
  g.setLineDash([]);
  function arrow(b, c) {
    const d = Math.atan2(b[1] - P[1], b[0] - P[0]);
    stroke(P, b, c, 3.5);
    for (let i of [-0.4, 0.4])
      stroke(b, [b[0] - 14 * cos(d + i), b[1] - 14 * sin(d + i)], c, 3.5);
  }
  if (u > 0.2 && params.omega && params.mark) arrow(V, red);
  if (u > 0.58 && params.omega && params.mark)
    arrow([C[0] * 0.61 + P[0] * 0.39, C[1] * 0.61 + P[1] * 0.39], "#111");
  g.fillStyle = red;
  g.beginPath();
  g.arc(P[0], P[1], 9, 0, PI * 2);
  g.fill();
  g.font = '30px "Times New Roman",SimSun';
  g.textAlign = "center";
  g.fillStyle = "#111";
  g.fillText(
    "ω = " +
      params.omega +
      " rad/s      r = " +
      answer.radius_mm.toFixed(1) +
      " mm",
    0,
    -308,
  );
  if (!options.predict && u > 0.2) {
    g.fillStyle = red;
    g.fillText(
      u < 0.6
        ? "v = |ω| r = " + answer.speed_m_s.toPrecision(3) + " m/s"
        : "a = ω² r = " + answer.acceleration_m_s2.toPrecision(3) + " m/s²",
      0,
      330,
    );
  }
}
