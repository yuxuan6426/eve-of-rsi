/**
 * Static PRL style gate for MATLAB plotting scripts (.m).
 * Flags typography, renderer, arrow, and animation anti-patterns before rendering.
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

const RULES = [
  {
    id: 'invalid-tex-varepsilon',
    pattern: /\\varepsilon/gu,
    message: 'MATLAB TeX 解释器不支持 \\varepsilon，会触发整句回退成原始字面量；请改用 \\epsilon。',
  },
  {
    id: 'sprintf-times-trap',
    pattern: /sprintf\([^)]*\\\\times/gu,
    message: '在嵌套 sprintf 格式串中使用 \\\\times 易被二次转义为制表符 + "imes"；请改用 char(215)（×）。',
  },
  {
    id: 'raw-simsun-fontname',
    pattern: /'FontName'\s*,\s*'SimSun'/gu,
    message: '禁止对整个坐标轴/文本框硬编码 SimSun（会污染英文和数字）；请设为 Times New Roman 并通过 fmtText 对汉字分段包裹 {\\fontname{宋体}...}。',
  },
  {
    id: 'default-quiver-blob',
    pattern: /\bquiver\s*\(/gu,
    message: '避免使用 MATLAB 默认 quiver 绘制矢量箭头（粗线宽下箭头畸变）；请使用 prl_fig_kit 的 makeArrow2D/updateArrow2D。',
  },
  {
    id: 'low-res-rgb-gif',
    pattern: /print\([^)]*'-RGBImage'[^)]*'-r0'/gu,
    message: '避免使用屏幕分辨率 -r0 直接量化为 256 色 GIF；请以 -r200 -painters 导出真彩帧并打包为 2× 无损 WebP。',
  },
];

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { help: { type: 'boolean', short: 'h' } },
});

if (values.help || positionals.length === 0) {
  console.log('Usage: node scripts/audit-matlab-prl.mjs <file1.m> [file2.m ...]');
  process.exit(values.help ? 0 : 1);
}

let totalFindings = 0;
for (const fileArg of positionals) {
  const absPath = resolve(fileArg);
  const src = await readFile(absPath, 'utf8');
  const lines = src.split(/\r?\n/u);
  const findings = [];

  lines.forEach((line, idx) => {
    if (line.trimStart().startsWith('%')) return;
    for (const rule of RULES) {
      rule.pattern.lastIndex = 0;
      if (rule.pattern.test(line)) {
        findings.push({ line: idx + 1, id: rule.id, message: rule.message, snippet: line.trim() });
      }
    }
  });

  if (findings.length === 0) {
    console.log(`PASS  ${absPath} · 0 PRL style violations`);
  } else {
    totalFindings += findings.length;
    for (const f of findings) {
      console.error(`FAIL  ${absPath}:${f.line} [${f.id}] ${f.message}\n      > ${f.snippet}`);
    }
  }
}

if (totalFindings > 0) process.exitCode = 1;
