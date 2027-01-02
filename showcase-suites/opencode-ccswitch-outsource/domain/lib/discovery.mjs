import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

export function redactSecrets(text) {
  if (typeof text !== 'string' || !text) return '';
  return text
    .replace(/\b(sk-[A-Za-z0-9._-]{8,})\b/g, 'sk-***REDACTED***')
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, '$1***REDACTED***')
    .replace(/("(?:apiKey|api_key|authorization|token|secret)"\s*:\s*")([^"]+)(")/gi, '$1***REDACTED***$3');
}

export function defaultOpenCodeConfigPath() {
  return process.env.OPENCODE_CONFIG_PATH || join(homedir(), '.config', 'opencode', 'opencode.json');
}

export function defaultOpenCodeDbPath() {
  return process.env.OPENCODE_DB_PATH || join(homedir(), '.local', 'share', 'opencode', 'opencode.db');
}

export function defaultCcSwitchDbPath() {
  return process.env.CC_SWITCH_DB_PATH || join(homedir(), '.cc-switch', 'cc-switch.db');
}

export function resolveOpenCodeBinary(explicitBin) {
  if (explicitBin) return explicitBin;
  if (process.env.OPENCODE_BIN) return process.env.OPENCODE_BIN;
  if (process.platform === 'win32') {
    const nativeExe = join(homedir(), 'AppData', 'Roaming', 'npm', 'node_modules', '@opencode', 'cli', 'bin', 'opencode.exe');
    if (existsSync(nativeExe)) return nativeExe;
    const npmCmd = join(homedir(), 'AppData', 'Roaming', 'npm', 'opencode.CMD');
    if (existsSync(npmCmd)) return npmCmd;
    return 'opencode.exe';
  }
  return 'opencode';
}

export function spawnOpenCodeSync(args, { bin, cwd, timeoutMs = 15000 } = {}) {
  const command = resolveOpenCodeBinary(bin);
  const needsShell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(command);
  const res = spawnSync(command, args, {
    cwd: cwd || process.cwd(),
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    timeout: timeoutMs,
    windowsHide: true,
    shell: needsShell
  });
  return {
    status: res.status ?? (res.error ? 1 : 0),
    stdout: res.stdout || '',
    stderr: res.stderr || '',
    error: res.error ? res.error.message : null
  };
}

export function parseOpenCodeConfig(rawConfig) {
  const cfg = typeof rawConfig === 'string' ? JSON.parse(rawConfig.replace(/^\uFEFF/, '')) : (rawConfig || {});
  const providersMap = new Map();

  for (const key of ['provider', 'providers']) {
    const section = cfg[key];
    if (!section || typeof section !== 'object' || Array.isArray(section)) continue;
    for (const [providerId, entry] of Object.entries(section)) {
      if (!entry || typeof entry !== 'object') continue;
      const existing = providersMap.get(providerId) || {
        id: providerId,
        displayName: entry.name || providerId,
        baseURL: entry.options?.baseURL || entry.baseURL || null,
        npm: entry.npm || null,
        models: new Set(),
        sourceKey: key
      };
      if (entry.name && existing.displayName === providerId) existing.displayName = entry.name;
      if (!existing.baseURL && (entry.options?.baseURL || entry.baseURL)) {
        existing.baseURL = entry.options?.baseURL || entry.baseURL;
      }
      const modelsObj = entry.models;
      if (modelsObj && typeof modelsObj === 'object' && !Array.isArray(modelsObj)) {
        for (const modelId of Object.keys(modelsObj)) {
          if (modelId.trim()) existing.models.add(modelId.trim());
        }
      }
      providersMap.set(providerId, existing);
    }
  }

  const configuredProviders = [];
  const configuredModels = [];
  for (const item of providersMap.values()) {
    const models = [...item.models].sort();
    configuredProviders.push({
      id: item.id,
      displayName: item.displayName,
      baseURL: item.baseURL,
      npm: item.npm,
      models
    });
    for (const m of models) {
      configuredModels.push(`${item.id}/${m}`);
    }
  }

  const defaultModel = typeof cfg.model === 'string' && cfg.model.trim() ? cfg.model.trim() : null;
  if (defaultModel && !configuredModels.includes(defaultModel) && defaultModel.includes('/')) {
    configuredModels.unshift(defaultModel);
  }

  return {
    defaultModel,
    smallModel: typeof cfg.small_model === 'string' && cfg.small_model.trim() ? cfg.small_model.trim() : null,
    configuredProviders: configuredProviders.sort((a, b) => a.id.localeCompare(b.id)),
    configuredModels: [...new Set(configuredModels)].sort()
  };
}

export async function readCcSwitchOpenCodeProviders(ccDbPath = defaultCcSwitchDbPath()) {
  if (!existsSync(ccDbPath)) return [];
  try {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(ccDbPath, { readOnly: true });
    try {
      const rows = db.prepare(
        "SELECT id, name, website_url, is_current, notes FROM providers WHERE app_type = 'opencode' ORDER BY sort_index ASC, id ASC"
      ).all();
      return rows.map(r => ({
        id: r.id,
        name: r.name,
        websiteUrl: r.website_url || null,
        isCurrent: Boolean(r.is_current)
      }));
    } finally {
      db.close();
    }
  } catch {
    return [];
  }
}

export async function discoverOpenCodeEnvironment({
  configPath = defaultOpenCodeConfigPath(),
  ccDbPath = defaultCcSwitchDbPath(),
  bin,
  includeLiveModels = true,
  execSyncFn = spawnOpenCodeSync
} = {}) {
  const configExists = existsSync(configPath);
  const parsed = configExists
    ? parseOpenCodeConfig(readFileSync(configPath, 'utf8'))
    : { defaultModel: null, smallModel: null, configuredProviders: [], configuredModels: [] };

  let cliVersion = null;
  let availableModels = [];
  if (includeLiveModels) {
    const verRes = execSyncFn(['--version'], { bin, timeoutMs: 10000 });
    if (verRes.status === 0 && verRes.stdout.trim()) {
      cliVersion = verRes.stdout.trim().split(/\r?\n/)[0].trim();
    }
    const modRes = execSyncFn(['models'], { bin, timeoutMs: 15000 });
    if (modRes.status === 0) {
      availableModels = modRes.stdout
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(line => line && line.includes('/') && !line.startsWith('ERROR'));
    }
  }

  const ccSwitchProviders = await readCcSwitchOpenCodeProviders(ccDbPath);
  const ccMap = new Map(ccSwitchProviders.map(p => [p.id, p]));
  for (const p of parsed.configuredProviders) {
    const cc = ccMap.get(p.id);
    if (cc) {
      p.ccSwitchName = cc.name;
      p.ccSwitchCurrent = cc.isCurrent;
    }
  }

  return {
    executionChannel: 'opencode-cli',
    opencodeBinary: resolveOpenCodeBinary(bin),
    opencodeVersion: cliVersion,
    configPath,
    configExists,
    defaultModel: parsed.defaultModel,
    smallModel: parsed.smallModel,
    configuredProviders: parsed.configuredProviders,
    configuredModels: parsed.configuredModels,
    ccSwitchProviders,
    availableModelsCount: availableModels.length,
    availableModels
  };
}
