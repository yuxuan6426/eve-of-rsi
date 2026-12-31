import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function parseDotEnv(text) {
  const out = {};
  for (const rawLine of String(text || '').split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const cleaned = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const eqIdx = cleaned.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = cleaned.slice(0, eqIdx).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let val = cleaned.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      const quote = val[0];
      val = val.slice(1, -1);
      if (quote === '"') {
        val = val
          .replace(/\\n/g, '\n')
          .replace(/\\r/g, '\r')
          .replace(/\\t/g, '\t')
          .replace(/\\"/g, '"')
          .replace(/\\\\/g, '\\');
      }
    } else {
      const hashIdx = val.indexOf(' #');
      if (hashIdx >= 0) val = val.slice(0, hashIdx).trim();
    }
    out[key] = val;
  }
  return out;
}

export function loadEnvFile(filePath, { required = false } = {}) {
  if (!filePath) return {};
  const abs = resolve(filePath);
  if (!existsSync(abs)) {
    if (required) throw new Error(`Env file not found: ${abs}`);
    return {};
  }
  return parseDotEnv(readFileSync(abs, 'utf8'));
}

export function readWindowsUserEnv(name) {
  if (process.platform !== 'win32' || !name) return '';
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return '';
  try {
    const out = execFileSync('reg', ['query', 'HKCU\\Environment', '/v', name], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    });
    const m = out.match(new RegExp(`\\b${name}\\s+REG_(?:EXPAND_)?SZ\\s+(.+)`));
    return m ? m[1].trim() : '';
  } catch {
    return '';
  }
}

export function resolveSecret({
  envVar,
  envFile,
  env = process.env,
  allowWindowsRegistry = true,
  readWinEnv = readWindowsUserEnv
} = {}) {
  if (!envVar) return { value: '', source: 'missing' };
  if (envFile) {
    const map = loadEnvFile(envFile, { required: false });
    const v = String(map[envVar] || '').trim();
    if (v) return { value: v, source: `env-file:${resolve(envFile)}` };
  }
  const direct = String(env[envVar] || '').trim();
  if (direct) return { value: direct, source: 'process-env' };
  if (allowWindowsRegistry) {
    const win = String(readWinEnv(envVar) || '').trim();
    if (win) return { value: win, source: 'windows-user-env' };
  }
  return { value: '', source: 'missing' };
}

export function maskKey(key) {
  if (!key || typeof key !== 'string') return '(missing)';
  if (key.length <= 10) return '***';
  return `${key.slice(0, 6)}...${key.slice(-4)}`;
}

export function redactSecrets(value, secrets) {
  const list = Array.isArray(secrets) ? secrets : (secrets ? [secrets] : []);
  const active = [...new Set(list.filter(s => typeof s === 'string' && s.length >= 6))];
  if (active.length === 0) return value;

  const scrubStr = str => {
    let out = str;
    for (const secret of active) {
      if (out.includes(secret)) out = out.split(secret).join(maskKey(secret));
    }
    return out;
  };

  if (typeof value === 'string') return scrubStr(value);
  if (Array.isArray(value)) return value.map(item => redactSecrets(item, active));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = redactSecrets(v, active);
    return out;
  }
  return value;
}
