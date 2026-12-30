# PRL Style Contract & Anti-Regression Gates (MATLAB PRL Scientific Figure Kit)

This suite standardizes MATLAB scientific figures and animations to a **Physical Review Letters (PRL) / APS minimal blue-red-black publication standard**: pure white canvas, razor-sharp pure black ink, zero muddy region fills, zero text-line collisions, and 2x lossless TrueColor WebP animations.

## 1. Color & Canvas Contract

| Semantic Role | HEX | MATLAB RGB | Usage |
| --- | --- | --- | --- |
| Canvas & axes ground | `#FFFFFF` | `[1.000 1.000 1.000]` | Entire canvas pure white; zero gray status pills, zero muted pastel fills |
| Primary ink & frame | `#000000` | `[0.000 0.000 0.000]` | Titles, state readouts, 4-sided boxes, inward ticks, borders, leaders, velocity vectors |
| Navy blue (structure) | `#1F4E79` | `[0.122 0.306 0.475]` | Magnetic field `B`, equality / phase boundaries, neutral baseline |
| Bright physics blue | `#0072B2` | `[0.000 0.447 0.698]` | `+e` cations, primary curves, magnetic force series |
| Vermilion red | `#D62728` | `[0.839 0.153 0.157]` | `-e` electrons/anions, contrast series, screened pair forces, active cursors |
| Crisp amber-orange | `#E69F00` | `[0.902 0.624 0.000]` | Electric field `E`, electrostatic force series (`#C27000` for crisp small text) |
| Whisper-light major grid | `#E2E6EA` | `[0.886 0.902 0.918]` | Major ticks only; minor grid disabled (`MinorGridLineStyle = 'none'`) |

## 2. Bilingual Font & Sizing Contract

1. **Chinese figures (`zh-en`)**: Every CJK glyph and punctuation mark uses **SimSun (`宋体`)**; every Latin letter, digit, unit, Greek letter, subscript/superscript, and math symbol (`char(8722)` `−`, `char(215)` `×`, `char(176)` `°`) uses **Times New Roman**. Set default fonts to `Times New Roman` with `Interpreter = 'tex'` and wrap CJK runs exclusively via `kit.fmtText`. Never hardcode `'FontName', 'SimSun'` on an entire axes or text box.
2. **English figures (`en`)**: 100% pure **Times New Roman** everywhere with zero SimSun leakage.
3. **Typography scale (`1080 × 560` px canvas, pure black `#000000`)**: Title `18.5 pt`, state line `12.2 pt` (with `0.75 pt` black divider rule below), panel titles `13.5 pt`, axis labels `13.0 pt`, ticks `12.2 pt`, callouts & legends `11.0–11.5 pt`, footer `11.0 pt`.

## 3. Closed PRL Box & Zero-Overlap Rules

1. **Closed inward-tick box**: Every 2D axes uses `Box = 'on'`, `LineWidth = 1.2`, `TickDir = 'in'`, pure black spines.
2. **White-boxed black-bordered leader callouts**: Keep plot interiors uncluttered; place key numeric readouts in guaranteed-empty corners or outside the top axis spine (`Clipping = 'off'`) with `kit.drawLeaderCallout`.
3. **Full-frame collision immunity**: Constrain animated sweep lines strictly outside legend boxes, place 3D field arrows outside trajectory bounding volumes, and dynamically right-shift labels near log left spines.
4. **Custom geometric arrows**: Replace MATLAB `quiver` with `kit.makeArrow2D` / `kit.updateArrow2D`.

## 4. High-Sharpness Export & Gates

1. **Static outputs**: Export **300 DPI PNG** (`-dpng -r300 -painters`) and pure vector **SVG** (`-dsvg -painters`).
2. **Animated outputs**: Render 2x TrueColor frames (`-dpng -r200 -painters`) and pack into **24-bit lossless animated WebP** (`.webp`) via `python/pack_animation.py` for razor-sharp frontend playback, alongside adaptive `.gif` fallback.
3. **Pre-delivery gates**: Run `node scripts/audit-matlab-prl.mjs <script.m>` on MATLAB scripts and `npm run audit` on ASC variants.
