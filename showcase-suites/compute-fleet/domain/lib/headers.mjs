import { randomInt } from 'node:crypto';

export const HEADER_PROFILE_POOL = Object.freeze([
  Object.freeze({
    id: 'openai-python-1',
    headers: Object.freeze({
      'User-Agent': 'OpenAI/Python 1.68.2',
      Accept: 'application/json',
      'Accept-Encoding': 'gzip, deflate'
    })
  }),
  Object.freeze({
    id: 'openai-js-4',
    headers: Object.freeze({
      'User-Agent': 'OpenAI/JS 4.89.0',
      Accept: 'application/json',
      'Accept-Encoding': 'gzip, deflate'
    })
  }),
  Object.freeze({
    id: 'python-httpx',
    headers: Object.freeze({
      'User-Agent': 'python-httpx/0.28.1',
      Accept: 'application/json',
      'Accept-Encoding': 'gzip, deflate'
    })
  }),
  Object.freeze({
    id: 'python-requests',
    headers: Object.freeze({
      'User-Agent': 'python-requests/2.32.3',
      Accept: '*/*',
      'Accept-Encoding': 'gzip, deflate'
    })
  }),
  Object.freeze({
    id: 'node-undici',
    headers: Object.freeze({
      'User-Agent': 'undici/7.4.0',
      Accept: 'application/json',
      'Accept-Encoding': 'gzip, deflate'
    })
  }),
  Object.freeze({
    id: 'go-http',
    headers: Object.freeze({
      'User-Agent': 'Go-http-client/2.0',
      Accept: 'application/json',
      'Accept-Encoding': 'gzip'
    })
  }),
  Object.freeze({
    id: 'curl-cli',
    headers: Object.freeze({
      'User-Agent': 'curl/8.11.1',
      Accept: '*/*'
    })
  }),
  Object.freeze({
    id: 'minimal-accept',
    headers: Object.freeze({
      Accept: 'application/json'
    })
  })
]);

export function randomBetween(min, max, randIntFn = (lo, hi) => randomInt(lo, hi)) {
  const lo = Math.max(0, Math.floor(Number(min) || 0));
  const hi = Math.max(lo, Math.floor(Number(max) || lo));
  if (hi <= lo) return lo;
  return randIntFn(lo, hi + 1);
}

function shuffledCopy(list, randIntFn) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randIntFn(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function selectHeaderProfile({
  mode = 'per-slot',
  profileId,
  randIntFn = (lo, hi) => randomInt(lo, hi)
} = {}) {
  if (profileId) {
    const found = HEADER_PROFILE_POOL.find(p => p.id === profileId);
    if (found) return { id: found.id, headers: { ...found.headers } };
  }
  if (mode === 'minimal') {
    const minimal = HEADER_PROFILE_POOL.find(p => p.id === 'minimal-accept') || HEADER_PROFILE_POOL[0];
    return { id: minimal.id, headers: { ...minimal.headers } };
  }
  if (mode === 'fixed') {
    const first = HEADER_PROFILE_POOL[0];
    return { id: first.id, headers: { ...first.headers } };
  }
  const idx = randIntFn(0, HEADER_PROFILE_POOL.length);
  const picked = HEADER_PROFILE_POOL[idx] || HEADER_PROFILE_POOL[0];
  return { id: picked.id, headers: { ...picked.headers } };
}

export function allocateSlotHeaderProfiles(slotIds, {
  mode = 'per-slot',
  randIntFn = (lo, hi) => randomInt(lo, hi)
} = {}) {
  const out = new Map();
  if (!Array.isArray(slotIds) || slotIds.length === 0) return out;
  if (mode === 'minimal' || mode === 'fixed') {
    for (const id of slotIds) out.set(id, selectHeaderProfile({ mode, randIntFn }));
    return out;
  }
  const shuffled = shuffledCopy(HEADER_PROFILE_POOL, randIntFn);
  slotIds.forEach((slotId, index) => {
    const picked = shuffled[index % shuffled.length];
    out.set(slotId, { id: picked.id, headers: { ...picked.headers } });
  });
  return out;
}

export function buildProfileHeaders(profile, {
  apiKey,
  jsonBody = false,
  authHeader = 'Authorization',
  authPrefix = 'Bearer ',
  extraHeaders = {},
  acceptOverride
} = {}) {
  const headers = { ...(profile?.headers || {}) };
  if (acceptOverride) headers.Accept = acceptOverride;
  if (jsonBody) headers['Content-Type'] = 'application/json';
  for (const [k, v] of Object.entries(extraHeaders || {})) {
    if (v !== undefined && v !== null && v !== '') headers[k] = String(v);
  }
  if (apiKey) headers[authHeader] = `${authPrefix}${apiKey}`;
  return headers;
}

const WIN_USER_PATH_RE = /[A-Za-z]:\\Users\\[^\\\s"'<>|]+/g;
const WIN_USER_SLASH_RE = /[A-Za-z]:\/Users\/[^/\s"'<>|]+/g;
const MAC_USER_PATH_RE = /\/Users\/[^/\s"'<>|]+/g;
const LINUX_HOME_PATH_RE = /\/home\/[^/\s"'<>|]+/g;

export function sanitizeLocalPaths(text) {
  if (typeof text !== 'string' || !text) return text;
  return text
    .replace(WIN_USER_PATH_RE, '<LOCAL_HOME>')
    .replace(WIN_USER_SLASH_RE, '<LOCAL_HOME>')
    .replace(MAC_USER_PATH_RE, '<LOCAL_HOME>')
    .replace(LINUX_HOME_PATH_RE, '<LOCAL_HOME>');
}

export function sanitizeMessagesPaths(messages) {
  if (!Array.isArray(messages)) return messages;
  return messages.map(msg => {
    if (!msg || typeof msg !== 'object') return msg;
    if (typeof msg.content === 'string') {
      return { ...msg, content: sanitizeLocalPaths(msg.content) };
    }
    if (Array.isArray(msg.content)) {
      return {
        ...msg,
        content: msg.content.map(part => {
          if (part && part.type === 'text' && typeof part.text === 'string') {
            return { ...part, text: sanitizeLocalPaths(part.text) };
          }
          return part;
        })
      };
    }
    return msg;
  });
}
