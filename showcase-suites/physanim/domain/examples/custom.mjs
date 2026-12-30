// Trusted plug-in example. The browser receives only draw and JSON.
export function solve({ cycles = 2 } = {}) {
  if (!Number.isFinite(cycles) || cycles <= 0 || cycles > 50)
    throw Error("cycles 应在 0..50");
  const samples = Array.from({ length: 721 }, (_, i) => [
    i / 720,
    Math.cos((Math.PI * 2 * cycles * i) / 720),
  ]);
  return {
    params: { cycles },
    samples,
    columns: ["progress", "x"],
    answer: { cycles },
    events: [{ time: 0, label: "起振" }],
  };
}
export function draw(canvas, u, m, s) {
  const g = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  g.fillStyle = "white";
  g.fillRect(0, 0, w, h);
  const x = w * (0.5 + 0.38 * m.samples[Math.round(u * 720)][1]);
  g.fillStyle = "#111";
  g.fillRect(w * 0.1, h / 2, w * 0.8, 2);
  g.fillStyle = "#d71016";
  g.beginPath();
  g.arc(x, h / 2, w * 0.02, 0, Math.PI * 2);
  g.fill();
}
