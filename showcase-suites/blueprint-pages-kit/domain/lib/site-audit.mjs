import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ALLOWED_RULE_KEYS = new Set(['requireBilingual', 'forbidVanityMetrics', 'maxAssetBytes']);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8'
};

export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export function resolvePolicy(rules = {}) {
  const policy = { requireBilingual: false, forbidVanityMetrics: false, maxAssetBytes: 524288 };
  for (const [id, rule] of Object.entries(rules || {})) {
    if (!rule || typeof rule !== 'object' || Array.isArray(rule)) {
      throw new Error(`Invalid rule object for ${id}`);
    }
    const keys = Object.keys(rule);
    if (!keys.length) throw new Error(`Empty rule for ${id}`);
    for (const key of keys) {
      if (!ALLOWED_RULE_KEYS.has(key)) throw new Error(`Unsupported rule key "${key}" in ${id}`);
    }
    if ('requireBilingual' in rule) {
      if (typeof rule.requireBilingual !== 'boolean') throw new Error(`requireBilingual must be boolean in ${id}`);
      if (rule.requireBilingual) policy.requireBilingual = true;
    }
    if ('forbidVanityMetrics' in rule) {
      if (typeof rule.forbidVanityMetrics !== 'boolean') throw new Error(`forbidVanityMetrics must be boolean in ${id}`);
      if (rule.forbidVanityMetrics) policy.forbidVanityMetrics = true;
    }
    if ('maxAssetBytes' in rule) {
      if (!Number.isInteger(rule.maxAssetBytes) || rule.maxAssetBytes < 4096 || rule.maxAssetBytes > 5242880) {
        throw new Error(`maxAssetBytes must be an integer between 4096 and 5242880 in ${id}`);
      }
      policy.maxAssetBytes = Math.min(policy.maxAssetBytes, rule.maxAssetBytes);
    }
  }
  return policy;
}

export function lintSite(siteDir, rules = {}) {
  const policy = resolvePolicy(rules);
  const root = resolve(siteDir);
  const errors = [];
  const warnings = [];
  const checkedAssets = [];

  if (!existsSync(root) || !statSync(root).isDirectory()) {
    errors.push(`Site directory not found: ${root}`);
    return { ok: false, root, errors, warnings, checkedAssets, policy };
  }

  const indexFile = join(root, 'index.html');
  const cssFile = join(root, 'styles.css');
  const jsFile = join(root, 'app.js');

  for (const [label, file] of [['index.html', indexFile], ['styles.css', cssFile], ['app.js', jsFile]]) {
    if (!existsSync(file)) errors.push(`Missing required static file: ${label}`);
  }
  if (errors.length) return { ok: false, root, errors, warnings, checkedAssets, policy };

  const html = readFileSync(indexFile, 'utf8');
  const css = readFileSync(cssFile, 'utf8');
  const js = readFileSync(jsFile, 'utf8');

  if (!/<meta\s+name=["']viewport["']/i.test(html)) {
    errors.push('index.html missing responsive viewport meta tag');
  }
  if (!/data-theme=["'](?:light|dark)["']/i.test(html) || !/\[data-theme=["']dark["']\]/i.test(css)) {
    errors.push('Blueprint A2 site must support light/dark theme switching via data-theme');
  }

  // Reject external CDN resources on link/script/img tags
  for (const match of html.matchAll(/<(?:link|script|img)\b[^>]+?\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) {
    const ref = match[1].trim();
    if (/^https?:\/\//i.test(ref) || ref.startsWith('//')) {
      errors.push(`External CDN asset forbidden in zero-dependency Pages site: ${ref}`);
      continue;
    }
    if (ref.startsWith('#') || ref.startsWith('data:')) continue;
    const cleanRef = ref.split(/[?#]/)[0];
    const target = resolve(root, cleanRef);
    if (!target.startsWith(root) || !existsSync(target)) {
      errors.push(`Broken local asset reference in index.html: ${ref}`);
    } else {
      const size = statSync(target).size;
      checkedAssets.push({ ref: cleanRef, bytes: size });
      if (size > policy.maxAssetBytes) {
        errors.push(`Asset ${cleanRef} (${size} bytes) exceeds limit ${policy.maxAssetBytes}`);
      }
    }
  }

  if (/url\(\s*["']?https?:\/\//i.test(css) || /@import\s+["']?https?:\/\//i.test(css)) {
    errors.push('External CSS @import or url() assets are forbidden');
  }
  if (!/background-size\s*:\s*24px\s+24px/i.test(css)) {
    warnings.push('A2 blueprint convention expects a 24px 24px Swiss drafting grid');
  }

  const hasBilingual = /\bdata-i18n\b/.test(html) && /\ben\s*:\s*\{/.test(js);
  if (policy.requireBilingual && !hasBilingual) {
    errors.push('Active rule requireBilingual: site must provide bilingual data-i18n switching');
  }

  const heroSection = html.match(/<section[^>]*class=["'][^"']*hero[^"']*["'][^>]*>[\s\S]*?<\/section>/i)?.[0] ?? html.slice(0, 3500);
  const vanityHit = /LIVE TELEMETRY|11\/11|\b33\s*\+\s*1\b|tests passed/i.test(heroSection);
  if (policy.forbidVanityMetrics && vanityHit) {
    errors.push('Active rule forbidVanityMetrics: hero section must lead with user value, not internal test counts');
  }

  // Basic JS syntax validation via node --check
  const syntax = spawnSync(process.execPath, ['--check', jsFile], { encoding: 'utf8', windowsHide: true });
  if (syntax.status !== 0) {
    errors.push(`app.js syntax error: ${syntax.stderr || syntax.stdout}`);
  }

  return {
    ok: errors.length === 0,
    root,
    indexSha256: sha256(Buffer.from(html, 'utf8')),
    hasBilingual,
    vanityHit,
    checkedAssets,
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
      : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error('No headless Chromium/Chrome/Edge found. Set ASC_BROWSER to the executable path.');
}

export function readPngMeta(pngBytes) {
  if (pngBytes.length < 24 || !pngBytes.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error('Captured file is not a valid PNG');
  }
  if (pngBytes.subarray(12, 16).toString('ascii') !== 'IHDR') {
    throw new Error('Captured PNG missing IHDR chunk');
  }
  return {
    pixelWidth: pngBytes.readUInt32BE(16),
    pixelHeight: pngBytes.readUInt32BE(20),
    pngBytes: pngBytes.length,
    pngSha256: sha256(pngBytes)
  };
}

export async function captureSite(siteDir, outputPath, { width = 1440, height = 1900, scale = 2, tempDir } = {}) {
  const root = resolve(siteDir);
  const outFile = resolve(outputPath);
  const browser = findBrowser();
  const ownTemp = !tempDir;
  const work = tempDir || mkdtempSync(join(tmpdir(), 'asc-pages-capture-'));
  const profileDir = join(work, 'profile');
  mkdirSync(profileDir, { recursive: true });

  const server = createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = resolve(root, '.' + reqPath);
    if (!file.startsWith(root)) { res.writeHead(403); res.end('Forbidden'); return; }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end('Not Found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(readFileSync(file));
  });

  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', ok);
  });

  try {
    const { port } = server.address();
    const url = `http://127.0.0.1:${port}/`;
    const args = [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-scrollbars',
      `--user-data-dir=${profileDir}`,
      `--force-device-scale-factor=${scale}`,
      `--window-size=${width},${height}`,
      `--screenshot=${outFile}`,
      url
    ];
    const result = await new Promise((resolveRun, rejectRun) => {
      const child = spawn(browser, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
      let stdout = '';
      let stderr = '';
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        child.kill();
        rejectRun(new Error(`Headless site capture timed out after 45s for ${url}`));
      }, 45000);
      child.stdout.on('data', (chunk) => { stdout += chunk.toString('utf8'); });
      child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8'); });
      child.once('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        rejectRun(err);
      });
      child.once('close', (status) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolveRun({ status, stdout, stderr });
      });
    });
    if (result.status !== 0 || !existsSync(outFile)) {
      throw new Error(`Headless site capture failed (exit ${result.status}): ${result.stderr || result.stdout}`);
    }
    const meta = readPngMeta(readFileSync(outFile));
    return { browser, url, scale, output: outFile, ...meta };
  } finally {
    await new Promise(done => server.close(done));
    if (ownTemp) rmSync(work, { recursive: true, force: true, maxRetries: 4 });
  }
}
