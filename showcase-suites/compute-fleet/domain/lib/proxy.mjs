import { execFileSync } from 'node:child_process';
import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import zlib from 'node:zlib';

export function normalizeProxyUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  let parsed;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error(`Invalid proxy URL: ${trimmed}`);
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(`Unsupported proxy protocol "${parsed.protocol}" (expected http:// or https://)`);
  }
  if (!parsed.hostname) throw new Error(`Proxy URL missing hostname: ${trimmed}`);
  return parsed.toString().replace(/\/$/, '');
}

export function redactProxyUrl(proxyUrl) {
  if (!proxyUrl) return null;
  try {
    const u = new URL(proxyUrl);
    if (u.username || u.password) {
      u.username = '***';
      u.password = '***';
    }
    return u.toString().replace(/\/$/, '');
  } catch {
    return '***';
  }
}

export function parseWindowsProxyServer(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!trimmed.includes('=')) return normalizeProxyUrl(trimmed);
  const map = {};
  for (const part of trimmed.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim().toLowerCase();
    const val = part.slice(eq + 1).trim();
    if (key && val) map[key] = val;
  }
  const chosen = map.https || map.http || null;
  return chosen ? normalizeProxyUrl(chosen) : null;
}

export function readWindowsSystemProxy() {
  if (process.platform !== 'win32') return null;
  const regKey = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings';
  try {
    const enableOut = execFileSync('reg', ['query', regKey, '/v', 'ProxyEnable'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    });
    const mEnable = enableOut.match(/ProxyEnable\s+REG_DWORD\s+0x([0-9a-fA-F]+)/i);
    if (!mEnable || Number.parseInt(mEnable[1], 16) !== 1) return null;
    const serverOut = execFileSync('reg', ['query', regKey, '/v', 'ProxyServer'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    });
    const mServer = serverOut.match(/ProxyServer\s+REG_SZ\s+(.+)/i);
    return mServer ? parseWindowsProxyServer(mServer[1]) : null;
  } catch {
    return null;
  }
}

function makeProxyAuthHeader(proxyParsed) {
  if (!proxyParsed.username && !proxyParsed.password) return null;
  const cred = `${decodeURIComponent(proxyParsed.username)}:${decodeURIComponent(proxyParsed.password)}`;
  return `Basic ${Buffer.from(cred, 'utf8').toString('base64')}`;
}

function decodeBodyBuffer(buf, contentEncoding) {
  const enc = String(contentEncoding || '').toLowerCase().trim();
  if (!enc || enc === 'identity') return buf;
  if (enc.includes('gzip')) return zlib.gunzipSync(buf);
  if (enc.includes('deflate')) return zlib.inflateSync(buf);
  if (enc.includes('br')) return zlib.brotliDecompressSync(buf);
  return buf;
}

function buildHeadersObject(initHeaders) {
  const out = {};
  if (!initHeaders) return out;
  if (initHeaders instanceof Headers) {
    for (const [k, v] of initHeaders.entries()) out[k] = v;
    return out;
  }
  if (Array.isArray(initHeaders)) {
    for (const [k, v] of initHeaders) out[k] = String(v);
    return out;
  }
  for (const [k, v] of Object.entries(initHeaders)) {
    if (v !== undefined && v !== null) out[k] = String(v);
  }
  return out;
}

function toResponse(statusCode, rawHeaders, bodyBuf) {
  const headerMap = new Map();
  for (const [k, v] of Object.entries(rawHeaders || {})) {
    if (v === undefined) continue;
    headerMap.set(k.toLowerCase(), Array.isArray(v) ? v.join(', ') : String(v));
  }
  const decoded = decodeBodyBuffer(bodyBuf, headerMap.get('content-encoding'));
  return {
    ok: statusCode >= 200 && statusCode < 300,
    status: statusCode,
    headers: {
      get: name => headerMap.get(String(name).toLowerCase()) ?? null
    },
    async text() {
      return decoded.toString('utf8');
    },
    async json() {
      return JSON.parse(decoded.toString('utf8'));
    },
    async arrayBuffer() {
      return decoded.buffer.slice(decoded.byteOffset, decoded.byteOffset + decoded.byteLength);
    }
  };
}

async function normalizeBodyBuffer(body) {
  if (body === undefined || body === null) return null;
  if (Buffer.isBuffer(body)) return body;
  if (typeof body === 'string') return Buffer.from(body, 'utf8');
  if (body instanceof Uint8Array) return Buffer.from(body);
  return Buffer.from(String(body), 'utf8');
}

function openConnectTunnel(proxyParsed, targetHost, targetPort, signal) {
  return new Promise((resolvePromise, rejectPromise) => {
    const proxyPort = Number(proxyParsed.port) || (proxyParsed.protocol === 'https:' ? 443 : 80);
    const transport = proxyParsed.protocol === 'https:' ? https : http;
    const headers = { Host: `${targetHost}:${targetPort}` };
    const auth = makeProxyAuthHeader(proxyParsed);
    if (auth) headers['Proxy-Authorization'] = auth;

    const req = transport.request({
      host: proxyParsed.hostname,
      port: proxyPort,
      method: 'CONNECT',
      path: `${targetHost}:${targetPort}`,
      headers
    });

    const onAbort = () => {
      req.destroy(new Error('Aborted'));
      rejectPromise(Object.assign(new Error('Request aborted'), { name: 'AbortError' }));
    };
    if (signal) {
      if (signal.aborted) return onAbort();
      signal.addEventListener('abort', onAbort, { once: true });
    }

    req.on('connect', (res, socket, head) => {
      if (signal) signal.removeEventListener('abort', onAbort);
      if (res.statusCode !== 200) {
        socket.destroy();
        rejectPromise(new Error(`Proxy CONNECT failed with HTTP ${res.statusCode}`));
        return;
      }
      if (head && head.length > 0) socket.unshift(head);
      resolvePromise(socket);
    });
    req.on('error', err => {
      if (signal) signal.removeEventListener('abort', onAbort);
      rejectPromise(new Error(`Proxy unreachable (${redactProxyUrl(proxyParsed.toString())}): ${err.message}`));
    });
    req.end();
  });
}

export function createDirectSlotFetch({ keepAlive = true, maxSockets = 4 } = {}) {
  const httpAgent = new http.Agent({ keepAlive, maxSockets });
  const httpsAgent = new https.Agent({ keepAlive, maxSockets, maxCachedSessions: keepAlive ? 16 : 0 });

  async function slotFetch(url, init = {}) {
    const target = new URL(url);
    const method = (init.method || 'GET').toUpperCase();
    const headers = buildHeadersObject(init.headers);
    const signal = init.signal;
    const bodyBuf = await normalizeBodyBuffer(init.body);
    if (bodyBuf && !Object.keys(headers).some(k => k.toLowerCase() === 'content-length')) {
      headers['Content-Length'] = String(bodyBuf.length);
    }

    const isHttps = target.protocol === 'https:';
    const mod = isHttps ? https : http;
    const agent = isHttps ? httpsAgent : httpAgent;

    return new Promise((resolvePromise, rejectPromise) => {
      const req = mod.request({
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port ? Number(target.port) : (isHttps ? 443 : 80),
        path: `${target.pathname}${target.search}`,
        method,
        headers,
        agent
      }, res => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => {
          if (signal) signal.removeEventListener('abort', onAbort);
          try {
            resolvePromise(toResponse(res.statusCode || 0, res.headers, Buffer.concat(chunks)));
          } catch (err) {
            rejectPromise(err);
          }
        });
      });

      const onAbort = () => {
        req.destroy(new Error('Aborted'));
        rejectPromise(Object.assign(new Error('Request aborted'), { name: 'AbortError' }));
      };
      if (signal) {
        if (signal.aborted) return onAbort();
        signal.addEventListener('abort', onAbort, { once: true });
      }
      req.on('error', err => {
        if (signal) signal.removeEventListener('abort', onAbort);
        rejectPromise(err);
      });
      if (bodyBuf) req.write(bodyBuf);
      req.end();
    });
  }

  return {
    fetchImpl: slotFetch,
    close() {
      httpAgent.destroy();
      httpsAgent.destroy();
    }
  };
}

export function createProxiedSlotFetch(proxyUrl) {
  const normalized = normalizeProxyUrl(proxyUrl);
  const proxyParsed = new URL(normalized);
  const proxyPort = Number(proxyParsed.port) || (proxyParsed.protocol === 'https:' ? 443 : 80);

  async function proxiedFetch(url, init = {}) {
    const target = new URL(url);
    const method = (init.method || 'GET').toUpperCase();
    const headers = buildHeadersObject(init.headers);
    const signal = init.signal;
    const bodyBuf = await normalizeBodyBuffer(init.body);
    if (bodyBuf && !Object.keys(headers).some(k => k.toLowerCase() === 'content-length')) {
      headers['Content-Length'] = String(bodyBuf.length);
    }

    if (target.protocol === 'http:') {
      const auth = makeProxyAuthHeader(proxyParsed);
      if (auth) headers['Proxy-Authorization'] = auth;
      const transport = proxyParsed.protocol === 'https:' ? https : http;
      return new Promise((resolvePromise, rejectPromise) => {
        const req = transport.request({
          host: proxyParsed.hostname,
          port: proxyPort,
          method,
          path: target.toString(),
          headers: { ...headers, Host: target.host }
        }, res => {
          const chunks = [];
          res.on('data', c => chunks.push(c));
          res.on('end', () => {
            if (signal) signal.removeEventListener('abort', onAbort);
            try {
              resolvePromise(toResponse(res.statusCode || 0, res.headers, Buffer.concat(chunks)));
            } catch (err) {
              rejectPromise(err);
            }
          });
        });
        const onAbort = () => {
          req.destroy(new Error('Aborted'));
          rejectPromise(Object.assign(new Error('Request aborted'), { name: 'AbortError' }));
        };
        if (signal) {
          if (signal.aborted) return onAbort();
          signal.addEventListener('abort', onAbort, { once: true });
        }
        req.on('error', err => {
          if (signal) signal.removeEventListener('abort', onAbort);
          rejectPromise(new Error(`Proxy HTTP request failed: ${err.message}`));
        });
        if (bodyBuf) req.write(bodyBuf);
        req.end();
      });
    }

    const targetPort = Number(target.port) || 443;
    const tunnelSocket = await openConnectTunnel(proxyParsed, target.hostname, targetPort, signal);
    const tlsSocket = tls.connect({
      socket: tunnelSocket,
      servername: target.hostname,
      rejectUnauthorized: true
    });

    return new Promise((resolvePromise, rejectPromise) => {
      const req = https.request({
        host: target.hostname,
        port: targetPort,
        method,
        path: `${target.pathname}${target.search}`,
        headers: { ...headers, Host: target.host },
        createConnection: () => tlsSocket
      }, res => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => {
          if (signal) signal.removeEventListener('abort', onAbort);
          tlsSocket.destroy();
          try {
            resolvePromise(toResponse(res.statusCode || 0, res.headers, Buffer.concat(chunks)));
          } catch (err) {
            rejectPromise(err);
          }
        });
      });

      const onAbort = () => {
        req.destroy(new Error('Aborted'));
        tlsSocket.destroy();
        rejectPromise(Object.assign(new Error('Request aborted'), { name: 'AbortError' }));
      };
      if (signal) {
        if (signal.aborted) return onAbort();
        signal.addEventListener('abort', onAbort, { once: true });
      }
      req.on('error', err => {
        if (signal) signal.removeEventListener('abort', onAbort);
        tlsSocket.destroy();
        rejectPromise(err);
      });
      if (bodyBuf) req.write(bodyBuf);
      req.end();
    });
  }

  return {
    fetchImpl: proxiedFetch,
    close() {}
  };
}

export function createSlotTransport({
  proxyUrl = null,
  keepAlive = true,
  maxSockets = 4,
  fetchImplOverride = null
} = {}) {
  if (typeof fetchImplOverride === 'function') {
    return {
      mode: proxyUrl ? 'proxy' : 'direct',
      proxyUrl: proxyUrl ? normalizeProxyUrl(proxyUrl) : null,
      proxyRedacted: proxyUrl ? redactProxyUrl(normalizeProxyUrl(proxyUrl)) : null,
      fetchImpl: fetchImplOverride,
      close() {}
    };
  }
  if (proxyUrl) {
    const normalized = normalizeProxyUrl(proxyUrl);
    const { fetchImpl, close } = createProxiedSlotFetch(normalized);
    return {
      mode: 'proxy',
      proxyUrl: normalized,
      proxyRedacted: redactProxyUrl(normalized),
      fetchImpl,
      close
    };
  }
  const { fetchImpl, close } = createDirectSlotFetch({ keepAlive, maxSockets });
  return {
    mode: 'direct',
    proxyUrl: null,
    proxyRedacted: null,
    fetchImpl,
    close
  };
}
