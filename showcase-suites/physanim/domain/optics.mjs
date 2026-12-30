export function solve(params = {}) {
  const { n1 = 1.5, n2 = 1, start = 18, end = 68 } = params;
  if (
    ![n1, n2, start, end].every(Number.isFinite) ||
    Math.min(n1, n2) < 1 ||
    Math.max(n1, n2) > 4 ||
    Math.min(start, end) < 0 ||
    Math.max(start, end) > 89
  )
    throw Error("折射率 1..4，入射角 0..89 度");
  const rad = Math.PI / 180,
    critical = n1 > n2 ? Math.asin(n2 / n1) / rad : null;
  const samples = Array.from({ length: 901 }, (_, i) => {
    const deg = start + ((end - start) * i) / 900,
      x = (n1 * Math.sin(deg * rad)) / n2;
    const tir = x > 1 + 1e-12;
    return [
      i / 900,
      deg,
      tir ? -1 : Math.asin(Math.min(1, x)) / rad,
      Number(tir),
    ];
  });
  const last = samples.at(-1);
  const at = critical == null ? NaN : (critical - start) / (end - start);
  const events = [{ time: 0, label: "入射与反射" }];
  if (at > 0 && at < 1) events.push({ time: at, label: "临界角" });
  return {
    params: { n1, n2, start, end },
    events,
    columns: [
      "progress",
      "incidence_deg",
      "refraction_deg",
      "total_reflection",
    ],
    samples,
    answer: {
      critical_deg: critical,
      isTIR: !!last[3],
      exit_deg: last[3] ? null : last[2],
    },
    assumptions: [
      "各向同性透明介质，角度从法线量起，全反射时表中折射角用 −1 标记。光线宽度不代表光功率。",
    ],
  };
}
export function draw(canvas, u, m, opts = {}) {
  const g = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height,
    z = Math.min(w, h) / 720;
  const { n1, n2 } = m.params,
    rad = Math.PI / 180;
  g.resetTransform();
  g.fillStyle = "white";
  g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2);
  g.scale(z, z);
  const black = "#111",
    red = "#d71016",
    pt = (a, r) => [r * Math.sin(rad * a), r * Math.cos(rad * a)];
  const line = (p, q, c = black, s = 2) => {
    g.beginPath();
    g.moveTo(...p);
    g.lineTo(...q);
    g.lineWidth = s;
    g.strokeStyle = c;
    g.stroke();
  };
  const label = (s, x, y, c = black, n = 26) => {
    g.fillStyle = c;
    g.font = n + 'px "Times New Roman",SimSun';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(s, x, y);
  };
  const beam = (p, q, c) => {
    line(p, q, c, 3);
    const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
    for (const j of [-0.36, 0.36])
      line(q, [q[0] - 16 * Math.cos(a + j), q[1] - 16 * Math.sin(a + j)], c, 3);
  };
  const O = [0, 0];
  const i = Math.round(900 * u),
    [, a, b, tir] = m.samples[i];
  g.fillStyle = "#00000007";
  g.fillRect(-337, 0, 674, 275);
  line([-337, 0], [337, 0]);
  g.setLineDash([8, 6]);
  line([0, -270], [0, 270], black, 1.5);
  const cr = m.answer.critical_deg;
  if (cr != null && !opts.predict) {
    line(O, pt(cr, -249), "#777", 1.6);
    line(O, pt(-cr, -249), "#777", 1.6);
  }
  g.setLineDash([]);
  for (let j = 1; j < 19; j++) {
    const [, e, f, s] = m.samples[Math.max(0, i - 6 * j)];
    line(O, pt(e, -245), "rgba(0,0,0," + 0.28 * (1 - j / 19) + ")", 1.2);
    if (!s && !opts.predict)
      line(O, pt(f, 245), "rgba(0,0,0," + 0.22 * (1 - j / 19) + ")", 1.2);
  }
  beam(pt(a, -248), O, black);
  beam(O, pt(-a, -248), tir && !opts.predict ? red : black);
  if (!tir && !opts.predict) beam(O, pt(b, 248), red);
  const arc = (r, start, end) => {
    g.beginPath();
    g.arc(0, 0, r, start, end);
    g.strokeStyle = red;
    g.lineWidth = 2;
    g.stroke();
  };
  arc(66, -Math.PI / 2 - a * rad, -Math.PI / 2);
  if (!tir && !opts.predict) arc(68, Math.PI / 2 - b * rad, Math.PI / 2);
  g.fillStyle = red;
  g.beginPath();
  g.arc(0, 0, 6, 0, 7);
  g.fill();
  label("n₁ = " + n1, -264, -234);
  label("n₂ = " + n2, -264, 230);
  label("i = " + a.toFixed(1) + "°", 0, -311, black, 33);
  if (!opts.predict)
    label(
      tir
        ? "全反射    i > " + cr.toFixed(2) + "°"
        : "r = " + b.toFixed(2) + "°",
      0,
      312,
      red,
      32,
    );
  if (h / w > 1.25) label("n₁ sin i = n₂ sin r", 0, -406, black, 33);
}
