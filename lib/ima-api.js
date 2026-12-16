import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const IMA_ORIGIN = 'https://ima.qq.com';
export const WIKI_PREFIX = 'openapi/wiki/v1';
export const NOTE_PREFIX = 'openapi/note/v1';
export const CREDENTIAL_REFS = { clientId: 'IMA_CLIENT_ID', apiKey: 'IMA_API_KEY' };

const DEFAULT_TIMEOUT_MS = 60_000;
const MIN_TIMEOUT_MS = 1_000;
const MAX_TIMEOUT_MS = 300_000;
const ENV_NAMES = {
  clientId: ['IMA_CLIENT_ID', 'IMA_OPENAPI_CLIENTID'],
  apiKey: ['IMA_API_KEY', 'IMA_OPENAPI_APIKEY'],
};
const CREDENTIAL_HINT =
  '请在插件配置页保存（DSH 凭据存储中的 IMA_CLIENT_ID/IMA_API_KEY），或设置插件配置 clientId 与 apiKey、环境变量 IMA_CLIENT_ID/IMA_API_KEY，或在 ~/.config/ima/ 下放置 client_id 与 api_key。凭证可在 https://ima.qq.com/agent-interface 获取。';

export class MissingCredentialsError extends Error {
  constructor(message) {
    super(message);
    this.name = 'MissingCredentialsError';
  }
}

function nonEmpty(value) {
  if (value === undefined || value === null) return '';
  return String(value).trim();
}

function readSecretFile(file) {
  try {
    return nonEmpty(fs.readFileSync(file, 'utf8'));
  } catch {
    return '';
  }
}

export function credentialPaths() {
  const configDir = path.join(os.homedir(), '.config', 'ima');
  return {
    clientId: path.join(configDir, 'client_id'),
    apiKey: path.join(configDir, 'api_key'),
  };
}

/**
 * Resolve the DSH credentials service when the current composition provides one.
 * The service is optional: without it, config/env/files still work (except saving from the UI).
 */
export function getCredentialService(ctx) {
  try {
    const viaGet = typeof ctx?.get === 'function' ? ctx.get('credentials') : undefined;
    const service = viaGet ?? ctx?.credentials;
    return service && typeof service.resolve === 'function' ? service : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Resolve one field through the documented precedence:
 * DSH credential store (stored file) > plugin config > environment > DSH .env fallback > ~/.config/ima files.
 * The DSH service itself layers stored > env > .env; only its stored ("file") layer takes part
 * before config so that the documented "config beats environment" order holds.
 */
async function resolveField(ctx, config, field) {
  const service = getCredentialService(ctx);
  let envFallback = null;
  if (service) {
    try {
      const hit = await service.resolve(CREDENTIAL_REFS[field]);
      const value = nonEmpty(hit?.value);
      if (value) {
        if (hit.source === 'file') return { value, source: 'credentials' };
        envFallback = { value, source: 'env' };
      }
    } catch {
      // An unavailable or failing credential store falls through to the other sources.
    }
  }
  const fromConfig = nonEmpty(config?.[field]);
  if (fromConfig) return { value: fromConfig, source: 'config' };
  for (const name of ENV_NAMES[field]) {
    const fromEnv = nonEmpty(process.env[name]);
    if (fromEnv) return { value: fromEnv, source: 'env' };
  }
  if (envFallback) return envFallback;
  const fromFile = readSecretFile(credentialPaths()[field]);
  if (fromFile) return { value: fromFile, source: 'file' };
  return { value: '', source: null };
}

/**
 * Resolve ima OpenAPI credentials.
 * The returned values are only sent to https://ima.qq.com and never rendered into errors.
 */
export async function resolveCredentials(ctx, config = {}) {
  const clientId = await resolveField(ctx, config, 'clientId');
  const apiKey = await resolveField(ctx, config, 'apiKey');
  if (!clientId.value || !apiKey.value) {
    throw new MissingCredentialsError(`未配置 ima 凭证：缺少 ${!clientId.value ? 'Client ID' : 'API Key'}。${CREDENTIAL_HINT}`);
  }
  return { clientId: clientId.value, apiKey: apiKey.value };
}

function maskSecret(value) {
  const text = String(value ?? '');
  if (!text) return null;
  if (text.length <= 4) return '…';
  if (text.length <= 8) return `${text.slice(0, 2)}…${text.slice(-2)}`;
  return `${text.slice(0, 4)}…${text.slice(-4)}`;
}

/**
 * Display-safe credential state for the UI. Never returns secret values: only whether each
 * field is configured, where it comes from, and a masked preview of the Client ID.
 */
export async function credentialStatus(ctx, config = {}) {
  const service = getCredentialService(ctx);
  const writable = Boolean(service && typeof service.set === 'function' && typeof service.unset === 'function');
  const clientId = await resolveField(ctx, config, 'clientId');
  const apiKey = await resolveField(ctx, config, 'apiKey');

  let masked = null;
  if (clientId.value) {
    if (clientId.source === 'credentials' && typeof service?.describe === 'function') {
      try {
        const info = await service.describe(CREDENTIAL_REFS.clientId);
        if (typeof info?.masked === 'string' && info.masked) masked = info.masked;
      } catch {
        // fall back to masking the resolved value locally
      }
    }
    masked = masked || maskSecret(clientId.value);
  }

  const configured = Boolean(clientId.value && apiKey.value);
  let source = null;
  if (configured) source = clientId.source === apiKey.source ? clientId.source : 'mixed';

  return {
    configured,
    writable,
    source,
    fields: {
      clientId: { configured: Boolean(clientId.value), source: clientId.value ? clientId.source : null, masked },
      apiKey: { configured: Boolean(apiKey.value), source: apiKey.value ? apiKey.source : null },
    },
    credentialRefs: { clientId: CREDENTIAL_REFS.clientId, apiKey: CREDENTIAL_REFS.apiKey },
    endpoint: IMA_ORIGIN,
  };
}

export async function saveStoredCredential(ctx, field, value) {
  const service = getCredentialService(ctx);
  if (!service || typeof service.set !== 'function') {
    throw new MissingCredentialsError('当前 DSH 组合不支持写入凭据存储；请改用 cordis.patch.yml 的 config 或环境变量配置。');
  }
  await service.set(CREDENTIAL_REFS[field], value);
}

export async function clearStoredCredentials(ctx) {
  const service = getCredentialService(ctx);
  if (!service || typeof service.unset !== 'function') {
    throw new MissingCredentialsError('当前 DSH 组合不支持写入凭据存储；没有可清除的已保存凭据。');
  }
  for (const ref of Object.values(CREDENTIAL_REFS)) await service.unset(ref);
}

export function timeoutFor(config) {
  const raw = Number(config?.timeoutMs);
  if (!Number.isFinite(raw)) return DEFAULT_TIMEOUT_MS;
  return Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, Math.trunc(raw)));
}

export function sanitizeMessage(text, limit = 800) {
  const clean = String(text ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]+/g, ' ').trim();
  return clean.length > limit ? `${clean.slice(0, limit)}…` : clean;
}

function parseEndpoint(prefix, endpoint) {
  if (typeof endpoint !== 'string' || !/^[a-z][a-z0-9_]*$/.test(endpoint)) {
    throw new Error(`内部错误：无效的 ima 接口名 ${JSON.stringify(endpoint)}`);
  }
  return `${IMA_ORIGIN}/${prefix}/${endpoint}`;
}

/**
 * POST JSON to an ima OpenAPI endpoint and return its `data` payload.
 * Non-zero business codes and HTTP errors become Errors carrying the request id when available.
 */
export async function imaRequest(ctx, config, { prefix, endpoint, body, signal, requireSuccessCode = false }) {
  const { clientId, apiKey } = await resolveCredentials(ctx, config);
  const url = parseEndpoint(prefix, endpoint);
  const timeoutMs = timeoutFor(config);
  const timeoutError = new Error(
    `ima 请求超时（${Math.round(timeoutMs / 1000)} 秒）：${endpoint}。如常用长请求，可在插件配置中调大 timeoutMs（1000-300000）后重试。`,
  );
  timeoutError.name = 'TimeoutError';

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(timeoutError);
  }, timeoutMs);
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
      response = await fetch(url, {
        method: 'POST',
        redirect: 'error',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'ima-openapi-clientid': clientId,
          'ima-openapi-apikey': apiKey,
          'ima-openapi-ctx': 'mcp_server=1.1.0',
        },
        body: JSON.stringify(body ?? {}),
        signal: controller.signal,
      });
    } catch (error) {
      if (timedOut) throw timeoutError;
      if (signal?.aborted) throw signal.reason ?? new Error('请求已取消');
      throw new Error(`无法连接 ima 服务（${endpoint}）：${sanitizeMessage(error?.cause?.message || error?.message || error)}`);
    }

    let text;
    try {
      text = await response.text();
    } catch (error) {
      if (timedOut) throw timeoutError;
      throw new Error(`读取 ima 响应失败（${endpoint}）：${sanitizeMessage(error?.message || error)}`);
    }

    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new Error(`ima 返回了非 JSON 响应（HTTP ${response.status}，${endpoint}）：${sanitizeMessage(text, 160) || '<empty>'}`);
    }

    const businessError = (requireSuccessCode || payload?.code !== undefined) && payload?.code !== 0;
    if (!response.ok || businessError) {
      const code = payload?.code ?? 'HTTP_' + response.status;
      const message = sanitizeMessage(payload?.msg || payload?.message || response.statusText || '未知错误');
      const requestId = payload?.request_id ? `（request_id: ${sanitizeMessage(payload.request_id, 120)}）` : '';
      throw new Error(`ima 接口错误 [${code}] ${endpoint}：${message}${requestId}`);
    }

    return payload?.data !== undefined ? payload.data : payload;
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', forwardAbort);
  }
}

export { DEFAULT_TIMEOUT_MS };
