import { createHash } from 'node:crypto';
import { MissingCredentialsError, getCredentialService, sanitizeMessage } from './ima-api.js';

export const EMBEDDING_CREDENTIAL_REF = 'IMA_EMBEDDING_API_KEY';
const ENV_NAMES = ['IMA_EMBEDDING_API_KEY', 'IMA_EMBEDDING_APIKEY'];
const DEFAULTS = {
  enabled: false,
  baseUrl: '',
  model: '',
  dimensions: 0,
  batchSize: 10,
  timeoutMs: 30_000,
};
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

function nonEmpty(value) {
  if (value === undefined || value === null) return '';
  return String(value).trim();
}

function clampInt(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(number)));
}

export function isAllowedEmbeddingUrl(value) {
  let url;
  try {
    url = new URL(String(value));
  } catch {
    return false;
  }
  if (url.protocol === 'https:') return true;
  if (url.protocol === 'http:') return LOOPBACK_HOSTS.has(url.hostname.toLowerCase());
  return false;
}

export function normalizeEmbeddingConfig(config = {}) {
  const raw = config?.embedding && typeof config.embedding === 'object' && !Array.isArray(config.embedding) ? config.embedding : {};
  return {
    enabled: raw.enabled === true,
    baseUrl: nonEmpty(raw.baseUrl).replace(/\/+$/, ''),
    model: nonEmpty(raw.model),
    dimensions: clampInt(raw.dimensions, 0, 8192, DEFAULTS.dimensions),
    batchSize: clampInt(raw.batchSize, 1, 64, DEFAULTS.batchSize),
    timeoutMs: clampInt(raw.timeoutMs, 1_000, 120_000, DEFAULTS.timeoutMs),
  };
}

export function embeddingTag(config = {}) {
  const emb = normalizeEmbeddingConfig(config);
  return createHash('sha1').update(`${emb.baseUrl}|${emb.model}|${emb.dimensions}`).digest('hex');
}

export function embeddingEndpoint(baseUrl) {
  const trimmed = nonEmpty(baseUrl).replace(/\/+$/, '');
  return /\/embeddings$/i.test(trimmed) ? trimmed : `${trimmed}/embeddings`;
}

function maskSecret(value) {
  const text = String(value ?? '');
  if (!text) return null;
  if (text.length <= 4) return '…';
  if (text.length <= 8) return `${text.slice(0, 2)}…${text.slice(-2)}`;
  return `${text.slice(0, 3)}…${text.slice(-4)}`;
}

/**
 * Resolve the embedding API key:
 * DSH credential store (stored file) > config.embedding.apiKey > env > DSH env fallback.
 */
export async function resolveEmbeddingKey(ctx, config = {}) {
  const service = getCredentialService(ctx);
  let envFallback = null;
  if (service) {
    try {
      const hit = await service.resolve(EMBEDDING_CREDENTIAL_REF);
      const value = nonEmpty(hit?.value);
      if (value) {
        if (hit.source === 'file') return { value, source: 'credentials' };
        envFallback = { value, source: 'env' };
      }
    } catch {
      // An unavailable credential store falls through to the other sources.
    }
  }
  const fromConfig = nonEmpty(config?.embedding?.apiKey);
  if (fromConfig) return { value: fromConfig, source: 'config' };
  for (const name of ENV_NAMES) {
    const fromEnv = nonEmpty(process.env[name]);
    if (fromEnv) return { value: fromEnv, source: 'env' };
  }
  if (envFallback) return envFallback;
  return { value: '', source: null };
}

export async function embeddingStatus(ctx, config = {}) {
  const emb = normalizeEmbeddingConfig(config);
  const key = await resolveEmbeddingKey(ctx, config);
  const service = getCredentialService(ctx);
  let masked = null;
  if (key.value) {
    if (key.source === 'credentials' && typeof service?.describe === 'function') {
      try {
        const info = await service.describe(EMBEDDING_CREDENTIAL_REF);
        if (typeof info?.masked === 'string' && info.masked) masked = info.masked;
      } catch {
        // fall back to a local mask
      }
    }
    masked = masked || maskSecret(key.value);
  }
  return {
    ...emb,
    keyConfigured: Boolean(key.value),
    keySource: key.source,
    keyMasked: masked,
  };
}

export async function setEmbeddingKey(ctx, value) {
  const service = getCredentialService(ctx);
  if (!service || typeof service.set !== 'function') {
    throw new MissingCredentialsError('当前 DSH 组合不支持写入凭据存储；请改用 config.embedding.apiKey 或环境变量 IMA_EMBEDDING_API_KEY。');
  }
  await service.set(EMBEDDING_CREDENTIAL_REF, value);
}

export async function clearEmbeddingKey(ctx) {
  const service = getCredentialService(ctx);
  if (!service || typeof service.unset !== 'function') {
    throw new MissingCredentialsError('当前 DSH 组合不支持写入凭据存储；没有可清除的向量模型密钥。');
  }
  await service.unset(EMBEDDING_CREDENTIAL_REF);
}

function scrubKey(message, key) {
  let text = sanitizeMessage(message, 500);
  if (key) text = text.split(key).join('***');
  return text;
}

async function embedBatch(ctx, config, emb, key, inputs, signal) {
  const endpoint = embeddingEndpoint(emb.baseUrl);
  const timeoutError = new Error(`向量模型请求超时（${Math.round(emb.timeoutMs / 1000)} 秒）；可在配置页调大超时后重试。`);
  timeoutError.name = 'TimeoutError';
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(timeoutError);
  }, emb.timeoutMs);
  const forwardAbort = () => controller.abort(signal.reason);
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      throw signal.reason ?? new Error('请求已取消');
    }
    signal.addEventListener('abort', forwardAbort, { once: true });
  }
  try {
    let response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          ...(key ? { authorization: `Bearer ${key}` } : {}),
        },
        body: JSON.stringify({
          model: emb.model,
          input: inputs,
          ...(emb.dimensions > 0 ? { dimensions: emb.dimensions } : {}),
        }),
        signal: controller.signal,
      });
    } catch (error) {
      if (timedOut) throw timeoutError;
      if (signal?.aborted) throw signal.reason ?? new Error('请求已取消');
      throw new Error(`无法连接向量模型服务：${scrubKey(error?.cause?.message || error?.message || error, key)}`);
    }

    let text;
    try {
      text = await response.text();
    } catch (error) {
      if (timedOut) throw timeoutError;
      throw new Error(`读取向量模型响应失败：${scrubKey(error?.message || error, key)}`);
    }

    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new Error(`向量模型返回了非 JSON 响应（HTTP ${response.status}）：${scrubKey(text, key).slice(0, 160) || '<empty>'}`);
    }

    if (!response.ok) {
      const detail = payload?.error?.message ?? payload?.message ?? payload?.msg ?? response.statusText ?? '未知错误';
      throw new Error(`向量模型请求失败（HTTP ${response.status}）：${scrubKey(detail, key)}`);
    }

    const data = Array.isArray(payload?.data) ? [...payload.data] : null;
    if (!data || data.length !== inputs.length) {
      throw new Error(`向量模型返回的数据数量不正确（期望 ${inputs.length}，实际 ${data ? data.length : 0}）。`);
    }
    if (data.every((item) => Number.isInteger(item?.index))) data.sort((a, b) => a.index - b.index);
    const vectors = [];
    let dimensions = 0;
    for (const item of data) {
      const embedding = item?.embedding;
      if (!Array.isArray(embedding) || embedding.length === 0 || !embedding.every((value) => typeof value === 'number' && Number.isFinite(value))) {
        throw new Error('向量模型返回的 embedding 格式不正确（需要数值数组）。');
      }
      if (dimensions === 0) dimensions = embedding.length;
      else if (embedding.length !== dimensions) throw new Error('向量模型返回的 embedding 维度不一致。');
      vectors.push(embedding);
    }
    if (emb.dimensions > 0 && dimensions !== emb.dimensions) {
      throw new Error(`向量模型返回的维度（${dimensions}）与配置的 dimensions（${emb.dimensions}）不一致。`);
    }
    return { vectors, dimensions };
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', forwardAbort);
  }
}

/**
 * Embed texts with an OpenAI-compatible `/embeddings` endpoint.
 * Returns `{ vectors, dimensions, model }` in the same order as `texts`.
 */
export async function embedTexts(ctx, config, texts, { signal } = {}) {
  const emb = normalizeEmbeddingConfig(config);
  if (!emb.baseUrl || !emb.model) throw new Error('向量模型未配置：请先填写 Base URL 与模型名。');
  if (!isAllowedEmbeddingUrl(emb.baseUrl)) throw new Error('向量模型 Base URL 不安全：仅支持 https，或本机回环地址的 http。');
  const key = await resolveEmbeddingKey(ctx, config);
  const vectors = [];
  let dimensions = 0;
  for (let offset = 0; offset < texts.length; offset += emb.batchSize) {
    const batch = texts.slice(offset, offset + emb.batchSize);
    const result = await embedBatch(ctx, config, emb, key.value, batch, signal);
    dimensions = result.dimensions;
    for (const vector of result.vectors) vectors.push(vector);
  }
  return { vectors, dimensions, model: emb.model };
}
