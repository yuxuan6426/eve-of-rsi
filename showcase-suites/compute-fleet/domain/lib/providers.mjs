import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadEnvFile, maskKey, resolveSecret } from './env.mjs';
import { PolicyViolationError } from './policy.mjs';

export const BUILTIN_PROVIDERS_DIR = resolve(import.meta.dirname, '../providers');

export function resolveDefaultDataDir(overrideDir) {
  if (overrideDir) return resolve(overrideDir);
  if (process.env.COMPUTE_FLEET_DATA_DIR) return resolve(process.env.COMPUTE_FLEET_DATA_DIR);
  const suiteRoot = resolve(import.meta.dirname, '../..');
  return join(suiteRoot, 'data', 'providers');
}

function readJsonSafe(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

function sanitizeProviderId(raw) {
  const id = String(raw || '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,47}$/.test(id)) {
    throw new PolicyViolationError(
      `Invalid provider id "${raw}": use 1-48 lowercase letters, digits, or hyphens`,
      'INVALID_PROVIDER_ID'
    );
  }
  return id;
}

export function listProviders({ dataDir } = {}) {
  const userDir = resolveDefaultDataDir(dataDir);
  const entries = new Map();

  const scan = (baseDir, source) => {
    if (!existsSync(baseDir)) return;
    for (const dirent of readdirSync(baseDir, { withFileTypes: true })) {
      if (!dirent.isDirectory()) continue;
      const manifestPath = join(baseDir, dirent.name, 'provider.json');
      if (!existsSync(manifestPath)) continue;
      const manifest = readJsonSafe(manifestPath);
      const id = manifest.id || dirent.name;
      const prev = entries.get(id);
      entries.set(id, {
        ...(prev || {}),
        ...manifest,
        id,
        source: prev ? 'override' : source,
        dir: join(baseDir, dirent.name),
        hasCustomAdapter: existsSync(join(baseDir, dirent.name, 'adapter.mjs')) || Boolean(prev?.hasCustomAdapter),
        okfPath: existsSync(join(baseDir, dirent.name, 'okf.md'))
          ? join(baseDir, dirent.name, 'okf.md')
          : (prev?.okfPath || null)
      });
    }
  };

  scan(BUILTIN_PROVIDERS_DIR, 'builtin');
  scan(userDir, 'user');
  return [...entries.values()].sort((a, b) => a.id.localeCompare(b.id));
}

async function importAdapterIfExists(filePath) {
  if (!filePath || !existsSync(filePath)) return null;
  const mod = await import(pathToFileURL(filePath).href);
  return mod;
}

export async function loadProvider(providerId, { dataDir } = {}) {
  const id = sanitizeProviderId(providerId);
  const userDir = resolveDefaultDataDir(dataDir);
  const builtinPath = join(BUILTIN_PROVIDERS_DIR, id);
  const userPath = join(userDir, id);

  const hasBuiltin = existsSync(join(builtinPath, 'provider.json'));
  const hasUser = existsSync(join(userPath, 'provider.json'));
  if (!hasBuiltin && !hasUser) {
    throw new PolicyViolationError(
      `Unknown provider "${id}". Run "providers" to list available platforms or "onboard --provider ${id} --doc-url <url>" to add it.`,
      'UNKNOWN_PROVIDER'
    );
  }

  const builtinManifest = hasBuiltin ? readJsonSafe(join(builtinPath, 'provider.json')) : {};
  const userManifest = hasUser ? readJsonSafe(join(userPath, 'provider.json')) : {};
  const merged = {
    ...builtinManifest,
    ...userManifest,
    id,
    endpoints: {
      models: '/models',
      chat: '/chat/completions',
      ...(builtinManifest.endpoints || {}),
      ...(userManifest.endpoints || {})
    },
    auth: {
      header: 'Authorization',
      prefix: 'Bearer ',
      ...(builtinManifest.auth || {}),
      ...(userManifest.auth || {})
    },
    dir: hasUser ? userPath : builtinPath,
    builtinDir: hasBuiltin ? builtinPath : null,
    userDir: hasUser ? userPath : null,
    source: hasBuiltin && hasUser ? 'override' : (hasUser ? 'user' : 'builtin')
  };

  const genericAdapter = await importAdapterIfExists(join(BUILTIN_PROVIDERS_DIR, 'openai-compat', 'adapter.mjs'));
  const builtinAdapter = hasBuiltin ? await importAdapterIfExists(join(builtinPath, 'adapter.mjs')) : null;
  const userAdapter = hasUser ? await importAdapterIfExists(join(userPath, 'adapter.mjs')) : null;

  const adapter = {
    ...(genericAdapter || {}),
    ...(builtinAdapter || {}),
    ...(userAdapter || {})
  };

  return { manifest: merged, adapter };
}

export function resolveProviderSlots(providerManifest, {
  slotConfigs,
  envFile,
  envVars,
  proxyUrls,
  env = process.env,
  allowWindowsRegistry = true,
  readWinEnv
} = {}) {
  const effectiveEnvFile = envFile || providerManifest.envFile || null;
  const envFileVars = effectiveEnvFile ? loadEnvFile(effectiveEnvFile, { required: false }) : {};
  const requestedSlots = Array.isArray(slotConfigs) && slotConfigs.length > 0
    ? slotConfigs
    : (Array.isArray(providerManifest.slots) && providerManifest.slots.length > 0 ? providerManifest.slots : null);

  const rawDescriptors = [];
  if (requestedSlots) {
    requestedSlots.forEach((entry, idx) => {
      rawDescriptors.push({
        slotId: entry.id || entry.slotId || `${providerManifest.id}-slot-${idx + 1}`,
        label: entry.label || entry.owner || entry.id || `slot-${idx + 1}`,
        envVar: entry.envVar || providerManifest.defaultEnvVar,
        envFile: entry.envFile || effectiveEnvFile,
        apiKeyInline: entry.apiKey || null,
        proxyUrl: entry.proxyUrl || null,
        proxyEnvVar: entry.proxyEnvVar || null,
        weight: Math.max(1, Number(entry.weight) || 1),
        maxConcurrency: entry.maxConcurrency ? Number(entry.maxConcurrency) : null,
        extraBody: entry.extraBody || null,
        extraHeaders: entry.extraHeaders || null
      });
    });
  } else if (Array.isArray(envVars) && envVars.length > 0) {
    envVars.forEach((name, idx) => {
      rawDescriptors.push({
        slotId: `${providerManifest.id}-slot-${idx + 1}`,
        label: name,
        envVar: name.trim(),
        envFile: effectiveEnvFile,
        proxyUrl: Array.isArray(proxyUrls) ? (proxyUrls[idx] || null) : null,
        weight: 1
      });
    });
  } else {
    const baseVar = providerManifest.defaultEnvVar;
    const discovered = [];
    if (baseVar) {
      const numberedRe = new RegExp(`^${baseVar}_(\\d+)$`);
      const allKeys = new Set([...Object.keys(envFileVars), ...Object.keys(env || {})]);
      const numbered = [...allKeys]
        .map(k => ({ key: k, m: k.match(numberedRe) }))
        .filter(x => x.m)
        .sort((a, b) => Number(a.m[1]) - Number(b.m[1]))
        .map(x => x.key);

      const candidateVars = [];
      const primary = resolveSecret({
        envVar: baseVar,
        envFile: effectiveEnvFile,
        env,
        allowWindowsRegistry,
        readWinEnv
      });
      if (primary.value || numbered.length === 0) candidateVars.push(baseVar);
      for (const k of numbered) {
        if (!candidateVars.includes(k)) candidateVars.push(k);
      }
      candidateVars.forEach((k, idx) => discovered.push({
        slotId: `${providerManifest.id}-slot-${idx + 1}`,
        label: k,
        envVar: k,
        envFile: effectiveEnvFile,
        proxyEnvVar: `${k}_PROXY`,
        proxyUrl: Array.isArray(proxyUrls) ? (proxyUrls[idx] || null) : null,
        weight: 1
      }));
    }
    rawDescriptors.push(...discovered);
  }

  const resolved = [];
  const missing = [];

  for (const desc of rawDescriptors) {
    let apiKey = desc.apiKeyInline ? String(desc.apiKeyInline).trim() : '';
    let keySource = apiKey ? 'inline' : 'missing';
    if (!apiKey && desc.envVar) {
      const found = resolveSecret({
        envVar: desc.envVar,
        envFile: desc.envFile,
        env,
        allowWindowsRegistry,
        readWinEnv
      });
      apiKey = found.value;
      keySource = found.source;
    }

    let proxyUrl = desc.proxyUrl || null;
    if (!proxyUrl && desc.proxyEnvVar) {
      const p = resolveSecret({
        envVar: desc.proxyEnvVar,
        envFile: desc.envFile,
        env,
        allowWindowsRegistry,
        readWinEnv
      });
      if (p.value) proxyUrl = p.value;
    }

    if (!apiKey) {
      missing.push({ slotId: desc.slotId, envVar: desc.envVar, envFile: desc.envFile || null });
      continue;
    }

    resolved.push({
      slotId: desc.slotId,
      label: desc.label,
      providerId: providerManifest.id,
      baseUrl: String(providerManifest.baseUrl || '').replace(/\/$/, ''),
      apiKey,
      apiKeyMasked: maskKey(apiKey),
      keySource,
      envVar: desc.envVar || null,
      proxyUrl,
      weight: desc.weight || 1,
      maxConcurrency: desc.maxConcurrency || null,
      extraBody: desc.extraBody || null,
      extraHeaders: desc.extraHeaders || null
    });
  }

  return { slots: resolved, missing };
}

function guessBaseUrlFromDocHtml(html) {
  const m = String(html || '').match(/https:\/\/[a-z0-9.-]+\/(?:api\/)?v1\b/i);
  return m ? m[0] : null;
}

export async function onboardProvider({
  id,
  name,
  docUrl,
  baseUrl,
  envVar,
  envFile = null,
  currency = 'USD',
  balancePath = null,
  modelsPath = '/models',
  chatPath = '/chat/completions',
  notes = '',
  slots = [],
  dataDir,
  fetchDoc = false,
  fetchImpl = fetch
} = {}) {
  const cleanId = sanitizeProviderId(id);
  if (!docUrl || !/^https?:\/\//i.test(String(docUrl).trim())) {
    throw new PolicyViolationError('docUrl must be a valid http(s) developer documentation URL', 'INVALID_DOC_URL');
  }

  let detectedBaseUrl = baseUrl ? String(baseUrl).trim().replace(/\/$/, '') : null;
  let docFetchStatus = 'skipped';
  if (fetchDoc && !detectedBaseUrl) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const res = await fetchImpl(docUrl, { signal: controller.signal });
        if (res.ok) {
          const text = await res.text();
          detectedBaseUrl = guessBaseUrlFromDocHtml(text);
          docFetchStatus = detectedBaseUrl ? 'detected-base-url' : 'fetched-no-base-url';
        } else {
          docFetchStatus = `http-${res.status}`;
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      docFetchStatus = 'fetch-failed';
    }
  }

  const resolvedEnvVar = envVar || `${cleanId.toUpperCase().replace(/-/g, '_')}_API_KEY`;
  const rootDir = resolveDefaultDataDir(dataDir);
  const targetDir = join(rootDir, cleanId);
  const scriptsDir = join(targetDir, 'scripts');
  mkdirSync(scriptsDir, { recursive: true });

  const manifest = {
    id: cleanId,
    name: name || cleanId,
    docUrl: String(docUrl).trim(),
    baseUrl: detectedBaseUrl || 'https://api.example.com/v1',
    protocol: 'openai-compatible',
    defaultEnvVar: resolvedEnvVar,
    ...(envFile ? { envFile: resolve(envFile) } : {}),
    currency,
    endpoints: {
      models: modelsPath,
      chat: chatPath,
      ...(balancePath ? { balance: balancePath } : {})
    },
    auth: {
      header: 'Authorization',
      prefix: 'Bearer '
    },
    capabilities: {
      chat: true,
      structuredJson: true,
      vision: true,
      balanceProbe: Boolean(balancePath)
    },
    recommendedModels: {
      text: [],
      structured: [],
      vision: []
    },
    ...(Array.isArray(slots) && slots.length > 0 ? { slots } : {})
  };

  writeFileSync(join(targetDir, 'provider.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  const okfContent = [
    `# ${manifest.name} (${cleanId}) 平台隔离档案`,
    '',
    `- **开发文档**：${manifest.docUrl}`,
    `- **API Base URL**：\`${manifest.baseUrl}\``,
    `- **默认密钥变量**：\`${resolvedEnvVar}\`${envFile ? `（env 文件：\`${resolve(envFile)}\`）` : ''}`,
    `- **余额接口**：${balancePath ? `\`GET ${balancePath}\`` : '未配置（可在 provider.json 与 adapter.mjs 中按文档补充）'}`,
    '',
    '## 平台能力与接入备注',
    '',
    notes ? notes.trim() : '按开发文档核实 Base URL、模型列表与限流策略后，执行 `cli.mjs probe --provider ' + cleanId + ' --models` 完成零消耗验收。',
    '',
    '## 隔离脚本说明',
    '',
    '本目录独立保存该平台的 `provider.json`、`okf.md`、可选自定义 `adapter.mjs` 与 `scripts/`，与其他已接入平台物理隔离。',
    ''
  ].join('\n');
  writeFileSync(join(targetDir, 'okf.md'), okfContent, 'utf8');

  const envExample = [
    `# ${manifest.name} (${cleanId}) 密钥与可选多槽位配置模板（切勿提交真实密钥）`,
    `${resolvedEnvVar}=`,
    `# 多队员/多 Key 槽位可按序号扩展：`,
    `# ${resolvedEnvVar}_1=`,
    `# ${resolvedEnvVar}_1_PROXY=http://127.0.0.1:7897`,
    `# ${resolvedEnvVar}_2=`,
    `# ${resolvedEnvVar}_2_PROXY=http://127.0.0.1:7898`,
    ''
  ].join('\n');
  writeFileSync(join(targetDir, '.env.example'), envExample, 'utf8');

  const customScriptPath = join(scriptsDir, 'custom-hook.example.mjs');
  if (!existsSync(customScriptPath)) {
    writeFileSync(customScriptPath, [
      '// 如需针对该平台覆盖余额解析或扩展请求体参数，可将此模板重命名为 ../adapter.mjs 并导出对应函数。',
      'export function parseBalanceResponse(payload) {',
      '  return { raw: payload, totalRemain: null, currency: "USD" };',
      '}',
      'export function formatRequestBody(body, { item, slot }) {',
      '  return { ...body, ...(slot?.extraBody || {}), ...(item?.extraBody || {}) };',
      '}',
      ''
    ].join('\n'), 'utf8');
  }

  return {
    providerId: cleanId,
    dir: targetDir,
    manifestPath: join(targetDir, 'provider.json'),
    okfPath: join(targetDir, 'okf.md'),
    envExamplePath: join(targetDir, '.env.example'),
    docFetchStatus,
    manifest
  };
}
