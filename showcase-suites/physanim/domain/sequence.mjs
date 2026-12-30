/** A cut list maps normalized video progress to native model time. All
 * references are embedded before planning, so ASC can fingerprint the lesson.
 */
export function compileSequence(scene, prepare) {
  const { clips } = scene.params;
  if (!Array.isArray(clips) || !clips.length || clips.length > 24)
    throw Error("课程需要 1 至 24 段");
  let total = 0,
    cost = 0;
  const compiled = clips.map((c) => {
    if (
      !c ||
      typeof c !== "object" ||
      Array.isArray(c) ||
      !c.scene ||
      c.scene.kind === "sequence" ||
      Object.keys(c).some(
        (k) => !["scene", "from", "to", "seconds", "label"].includes(k),
      )
    )
      throw Error("剪辑需要单场景工程与时间范围");
    const {
      from = 0,
      to = 1,
      seconds = c.scene.duration ?? 6,
      label = c.scene.title || c.scene.kind,
    } = c;
    if (
      ![from, to, seconds].every(Number.isFinite) ||
      Math.min(from, to) < 0 ||
      Math.max(from, to) > 1 ||
      seconds <= 0 ||
      seconds > 600 ||
      typeof label !== "string" ||
      !label ||
      label.length > 100
    )
      throw Error("分镜时间或标签无效");
    const sum = total;
    total += seconds;
    const {
      model,
      scene: child,
      code,
    } = prepare({
      ...c.scene,
      format: "mp4",
      duration: seconds,
      fps: scene.fps,
      width: scene.width,
      height: scene.height,
      predict: scene.predict || c.scene.predict || false,
    });
    cost += JSON.stringify(model).length;
    if (cost > 50000000) throw Error("课程数据超过 50 MB，请分段渲染");
    return { from, to, seconds, label, sum, model, child, code };
  });
  const rows = compiled.map(({ code, ...r }) => ({
    ...r,
    start: r.sum / total,
    length: r.seconds / total,
  }));
  const model = {
    params: {},
    clips: rows,
    events: rows.map(({ start, label }, i) => ({
      time: start,
      label: scene.predict ? "观察 " + (i + 1) : label,
    })),
    columns: ["clip", "start_s", "end_s", "in_fraction", "out_fraction"],
    samples: rows.map(({ start, length, from, to }, i) => [
      i + 1,
      start * scene.duration,
      (start + length) * scene.duration,
      from,
      to,
    ]),
    answer: { sections: rows.map((r) => r.model.answer) },
  };
  const code =
    "function draw(canvas,u,m,s){const shots=[" +
    compiled.map((r) => "(" + r.code + ")").join(",") +
    "];const i=Math.max(0,m.clips.findLastIndex(c=>c.start<=u));const shot=m.clips[i];return shots[i](canvas,Math.min(1,Math.max(0,shot.from+(shot.to-shot.from)*((u-shot.start)/shot.length))),shot.model,shot.child)}";
  return { scene, model, code };
}
