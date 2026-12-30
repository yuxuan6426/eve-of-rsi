# MATLAB PRL Templates & Pitfall Reference (`prl_fig_kit`)

## 1. Standard Figure Bootstrap

```matlab
kit = prl_fig_kit();
C = kit.C; SYM = kit.SYM;
tr = @(zh, en) kit.fmtText(zh, en, lang);

fig = kit.initFigure(1080, 560);
cleanup = onCleanup(@() close(fig));

kit.addHeader(fig, tr('主标题示例 (1 T)', 'Main Title Example (1 T)'));
state = kit.addStateLine(fig, '');
kit.addFooter(fig, tr('纯黑底部说明脚注。', 'Pure-black bottom footnote.'));

ax = axes(fig, 'Position', [0.095 0.175 0.865 0.580]);
kit.styleAxes(ax);
```

## 2. Layout Patterns by Chart Family

- **Dual-panel curve + log sweep**: Leave 20% headroom above the normalized peak for boxed leader callouts; reserve a 2–3 decade white band below the lowest log curve for a boxed legend and stop vertical sweep lines strictly above that box.
- **Log-log regime phase map**: Pure white ground, navy dashed equality boundary, species vertical reference markers labeled outside the top spine (`Clipping = 'off'`), fixed corner regime boxes outside the moving boundary envelope.
- **Grouped horizontal log lollipop**: Reserve ≥ 2.5 decades of right margin for direct value labels and boxed group badges; retain open circles at peak states during animated sweeps.
- **3-panel 3D trajectories**: Equal panel heights, field vector arrows placed strictly outside trajectory envelopes, single centered horizontal black-framed legend below the panels.
- **Shared log-scale multi-force comparison**: Dynamically switch low-value moving labels to `HorizontalAlignment = 'left'` offset right of the marker so small-angle values never clip into the left spine.

## 3. Verified MATLAB R2021b Pitfalls

| Pitfall | Symptom | Fix |
| --- | --- | --- |
| `\varepsilon` in TeX | Entire string falls back to raw literal `{\fontname{...}}` | Use `\epsilon` |
| `\\times` inside nested `sprintf` | Renders as `1.60 imes 10^{-17}` (tab escape) | Use `char(215)` (`kit.SYM.times`) |
| Nested `fmtText` calls | Wraps `宋体` inside `\fontname{...}` | Format raw string once (`kit.fmtText` also guards against re-entry) |
| SimSun missing math glyphs | Blank gaps for `−` or superscripts | Render `char(8722)` and `10^{n}` in `Times New Roman` |
| `ax.Layer = 'top'` with fills | Gridlines slice over text and markers | Omit pastel fills; keep `ax.Layer = 'bottom'` |
| Cached `.m` in MATLAB MCP | Edits silently ignored on rerun | Always run `clear functions; rehash;` before rerun |
| 256-color GIF quantization | Fuzzy thin SimSun horizontal strokes | Export `-r200 -painters` PNG frames -> lossless WebP via `pack_animation.py` |
