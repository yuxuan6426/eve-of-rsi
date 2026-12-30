# Authoring & Verification Workflow (MATLAB PRL Scientific Figure Kit)

## Step 1: Load the Reusable MATLAB Kit

```matlab
addpath('D:/matlab-prl-figure-kit/matlab');
kit = prl_fig_kit();
```

Run the standalone bilingual smoke test to verify MATLAB and Pillow WebP support on the current machine:

```matlab
clear functions; rehash;
addpath('D:/matlab-prl-figure-kit/matlab');
prl_demo('', true);
```

## Step 2: Two-Phase Render Pipeline

1. **Flush MATLAB function cache**: In persistent MATLAB sessions (such as MATLAB MCP), always execute `clear functions; rehash;` after editing any `.m` file.
2. **Phase A (Fast static audit)**: Export 300 DPI PNG + vector SVG at the representative state first and inspect every chart visually for pure-black sharpness, strict font separation, zero bilingual overflow, and zero TeX fallback errors.
3. **Phase B (Static linter + lossless animation export)**:
   - Run `node D:/matlab-prl-figure-kit/scripts/audit-matlab-prl.mjs <script.m>` to confirm zero rule violations.
   - Render all animation frames at `-r200 -painters` and pack **24-bit lossless `.webp`** + compatible `.gif` via `kit.exportAnim`.

## Step 3: Multi-Frame Edge Audit

Extract start, mid, and extreme-geometry frames (e.g., $\alpha = 0^\circ$, $\alpha = 5^\circ$, rotated azimuth frames) from each `.webp` using Pillow and visually verify zero text collisions and pure white `(255, 255, 255)` corners at 2x resolution.

## Step 4: Frontend & Report Integration

1. **Frontend (`index.html`)**: Default gallery `<img>` elements to `.webp` for 2x lossless playback; expose `WebP / GIF / SVG / PNG` links; align CSS font stack (`"Times New Roman", SimSun, serif` for Chinese and pure `"Times New Roman", serif` for English); use full-width cards for multi-panel widescreen figures.
2. **HTML & PDF reports**: Reference pure vector `.svg` in HTML reports and compute exact image aspect ratios dynamically from 300 DPI `.png` files in PDF generators.
3. **Live browser verification**: Reload the local preview server, verify HTTP 200 across both Chinese and English `.webp` galleries with zero console errors, and confirm typography crispness matches native HTML text.
