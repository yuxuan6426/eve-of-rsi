import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ALLOWED_RULE_KEYS = new Set(['requireGrid', 'requireSignalAccent', 'maxBytes']);

export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export function resolvePolicy(rules = {}) {
  const policy = { requireGrid: false, requireSignalAccent: false, maxBytes: 131072 };
  for (const [id, rule] of Object.entries(rules || {})) {
    if (!rule || typeof rule !== 'object' || Array.isArray(rule)) {
      throw new Error(`Invalid rule object for ${id}`);
    }
    const keys = Object.keys(rule);
    if (!keys.length) throw new Error(`Empty rule for ${id}`);
    for (const key of keys) {
      if (!ALLOWED_RULE_KEYS.has(key)) throw new Error(`Unsupported rule key "${key}" in ${id}`);
    }
    if ('requireGrid' in rule) {
      if (typeof rule.requireGrid !== 'boolean') throw new Error(`requireGrid must be boolean in ${id}`);
      if (rule.requireGrid) policy.requireGrid = true;
    }
    if ('requireSignalAccent' in rule) {
      if (typeof rule.requireSignalAccent !== 'boolean') throw new Error(`requireSignalAccent must be boolean in ${id}`);
      if (rule.requireSignalAccent) policy.requireSignalAccent = true;
    }
    if ('maxBytes' in rule) {
      if (!Number.isInteger(rule.maxBytes) || rule.maxBytes < 512 || rule.maxBytes > 1048576) {
        throw new Error(`maxBytes must be an integer between 512 and 1048576 in ${id}`);
      }
      policy.maxBytes = Math.min(policy.maxBytes, rule.maxBytes);
    }
  }
  return policy;
}

export function lintSvg(svgInput, rules = {}) {
  const policy = resolvePolicy(rules);
  const bytes = Buffer.isBuffer(svgInput) ? svgInput : Buffer.from(String(svgInput), 'utf8');
  const text = bytes.toString('utf8').replace(/^\uFEFF/, '').trim();
  const errors = [];
  const warnings = [];

  if (!/^<svg\b/i.test(text) || !/<\/svg>\s*$/i.test(text)) {
    errors.push('Input must be a standalone <svg ...>...</svg> document');
  }
  if (bytes.length > policy.maxBytes) {
    errors.push(`SVG size ${bytes.length} bytes exceeds limit ${policy.maxBytes}`);
  }

  const openTag = text.match(/<svg\b[^>]*>/i)?.[0] ?? '';
  const viewBoxMatch = openTag.match(/\bviewBox\s*=\s*["']\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s*["']/i);
  const widthMatch = openTag.match(/\bwidth\s*=\s*["'](\d+(?:\.\d+)?)(?:px)?["']/i);
  const heightMatch = openTag.match(/\bheight\s*=\s*["'](\d+(?:\.\d+)?)(?:px)?["']/i);

  let width = widthMatch ? Math.round(Number(widthMatch[1])) : 0;
  let height = heightMatch ? Math.round(Number(heightMatch[1])) : 0;
  let viewBox = null;

  if (!viewBoxMatch) {
    errors.push('Missing explicit numeric viewBox on root <svg>');
  } else {
    viewBox = {
      x: Number(viewBoxMatch[1]),
      y: Number(viewBoxMatch[2]),
      width: Number(viewBoxMatch[3]),
      height: Number(viewBoxMatch[4])
    };
    if (!width) width = Math.round(viewBox.width);
    if (!height) height = Math.round(viewBox.height);
    if (viewBox.width <= 0 || viewBox.height <= 0) errors.push('viewBox width and height must be positive');
  }
  if (!widthMatch || !heightMatch) {
    warnings.push('Root <svg> should declare explicit width and height matching viewBox');
  }

  if (/<script\b/i.test(text) || /\son[a-z]+\s*=/i.test(text)) {
    errors.push('Embedded scripts or inline event handlers are forbidden in blueprint SVGs');
  }
  if (/<image\b/i.test(text) || /data:image\//i.test(text)) {
    errors.push('Embedded raster <image> elements violate pure-vector blueprint policy');
  }
  if (/<feDropShadow\b|drop-shadow\(|box-shadow\s*:/i.test(text)) {
    errors.push('Drop shadows violate Swiss blueprint drafting aesthetic');
  }
  const externalRefs = [...text.matchAll(/\b(?:href|xlink:href|src)\s*=\s*["'](https?:\/\/[^"']+)["']/gi)].map(m => m[1]);
  if (externalRefs.length) {
    errors.push('External network assets are forbidden: ' + externalRefs.join(', '));
  }

  const hasGrid = /<pattern\b[^>]*id\s*=\s*["'][^"']*grid[^"']*["']/i.test(text);
  const hasSignalAccent = /#(?:C2410C|F97316|EA580C)\b/i.test(text);
  const hasDarkCanvas = /#(?:0B1120|0A0E17|0F172A)\b/i.test(text.slice(0, 1600));
  const theme = hasDarkCanvas && !/fill\s*=\s*["']#FFFFFF["']/i.test(text.slice(0, 1400)) ? 'dark' : 'light';

  if (policy.requireGrid && !hasGrid) {
    errors.push('Active rule requireGrid: SVG must define a Swiss drafting <pattern id="...grid...">');
  }
  if (policy.requireSignalAccent && !hasSignalAccent) {
    errors.push('Active rule requireSignalAccent: SVG must include blueprint signal accent (#C2410C or #F97316)');
  }
  if (!hasGrid) warnings.push('No Swiss grid <pattern> detected');
  if (!/\brole\s*=\s*["']img["']/i.test(openTag) || !/\baria-label\s*=/i.test(openTag)) {
    warnings.push('Add role="img" and aria-label on root <svg> for accessibility');
  }

  return {
    ok: errors.length === 0,
    bytes: bytes.length,
    svgSha256: sha256(bytes),
    width,
    height,
    viewBox,
    theme,
    hasGrid,
    hasSignalAccent,
    policy,
    errors,
    warnings
  };
}

export function findBrowser() {
  const override = process.env.ASC_BROWSER?.trim();
  if (override) {
    if (!existsSync(override)) throw new Error(`ASC_BROWSER not found: ${override}`);
    return override;
  }
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
      ]
    : process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
        ]
      : [
          '/usr/bin/google-chrome',
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
          '/usr/bin/microsoft-edge'
        ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error('No headless Chromium/Chrome/Edge found. Set ASC_BROWSER to the browser executable path.');
}

export function readPngMeta(pngBytes) {
  if (pngBytes.length < 24 || !pngBytes.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error('Rendered output is not a valid PNG image');
  }
  if (pngBytes.subarray(12, 16).toString('ascii') !== 'IHDR') {
    throw new Error('Rendered PNG missing IHDR header');
  }
  return {
    pixelWidth: pngBytes.readUInt32BE(16),
    pixelHeight: pngBytes.readUInt32BE(20),
    pngBytes: pngBytes.length,
    pngSha256: sha256(pngBytes)
  };
}

export function renderSvgToPng(svgInput, outputPath, { scale = 2, background, tempDir } = {}) {
  const audit = lintSvg(svgInput);
  if (!audit.ok) throw new Error('SVG failed blueprint lint: ' + audit.errors.join('; '));
  const browser = findBrowser();
  const numericScale = Number(scale);
  if (!Number.isFinite(numericScale) || numericScale < 1 || numericScale > 4) {
    throw new Error(`Invalid scale: ${scale}`);
  }
  const bg = background || (audit.theme === 'dark' ? '#0B1120' : '#FFFFFF');
  const ownTemp = !tempDir;
  const work = tempDir || mkdtempSync(join(tmpdir(), 'asc-blueprint-'));
  try {
    mkdirSync(work, { recursive: true });
    const svgFile = join(work, 'diagram.svg');
    const htmlFile = join(work, 'render.html');
    const profileDir = join(work, 'browser-profile');
    const outFile = resolve(outputPath);
    const bytes = Buffer.isBuffer(svgInput) ? svgInput : Buffer.from(String(svgInput), 'utf8');
    writeFileSync(svgFile, bytes);
    writeFileSync(htmlFile, [
      '<!doctype html><html><head><meta charset="utf-8"/>',
      `<style>html,body{margin:0;padding:0;background:${bg};overflow:hidden;}img{display:block;width:${audit.width}px;height:${audit.height}px;}</style>`,
      '</head><body><img src="diagram.svg"/></body></html>'
    ].join(''));

    const args = [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-scrollbars',
      `--user-data-dir=${profileDir}`,
      `--force-device-scale-factor=${numericScale}`,
      `--window-size=${audit.width},${audit.height}`,
      `--screenshot=${outFile}`,
      pathToFileURL(htmlFile).href
    ];
    const result = spawnSync(browser, args, { encoding: 'utf8', windowsHide: true, timeout: 45000 });
    if (result.error) throw result.error;
    if (result.status !== 0 || !existsSync(outFile)) {
      throw new Error(`Headless render failed (exit ${result.status}): ${result.stderr || result.stdout}`);
    }
    const pngBytes = readFileSync(outFile);
    const meta = readPngMeta(pngBytes);
    return { browser, scale: numericScale, background: bg, output: outFile, ...meta };
  } finally {
    if (ownTemp) rmSync(work, { recursive: true, force: true, maxRetries: 4 });
  }
}
