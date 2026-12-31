import { HANDLERS, RequestError, createImaService } from './service.js';
import { MAX_UPLOAD_BYTES, UploadError, validateFile } from './upload.js';

export const ROUTE_PATH = '/api/dsh-ima';
export const UPLOAD_PATH = `${ROUTE_PATH}/upload`;

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

function uploadHeader(request, key, optional = false) {
  const raw = request.headers.get(key);
  if (optional && raw === null) return '';
  let value;
  try {
    value = decodeURIComponent(raw || '');
  } catch {
    throw new RequestError(400, `${key} 编码错误。`);
  }
  if (!value.trim() || /[\x00-\x1f\x7f]/.test(value)) throw new RequestError(400, `${key} 无效。`);
  return value;
}

async function readUpload(request, name) {
  const raw = request.headers.get('content-length');
  if (raw !== null && !/^\d+$/.test(raw)) throw new RequestError(400, '文件长度无效。');
  const length = raw === null ? null : Number(raw);
  if (length > MAX_UPLOAD_BYTES) throw new RequestError(413, '文件超过上传大小限制。');
  validateFile(name, length ?? 1);
  if (!request.body) throw new RequestError(400, '请选择非空文件。');
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    reader.cancel().catch(() => {});
  }, 120_000);
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (timedOut) throw new RequestError(408, '接收文件超时。');
      if (done) break;
      if (!value.byteLength) continue;
      size += value.byteLength;
      if (size > MAX_UPLOAD_BYTES) throw new RequestError(413, '文件超过上传大小限制。');
      if (length !== null && size > length) throw new RequestError(400, '文件长度不符。');
      if (length === null) validateFile(name, size);
      chunks.push(value);
    }
    if (request.signal.aborted || (length !== null && size !== length)) throw new RequestError(400, '文件传输不完整。');
    validateFile(name, size);
    return Buffer.concat(chunks, size);
  } finally {
    clearTimeout(timeout);
    reader.releaseLock();
  }
}

export function registerUploadRoute(ctx, service) {
  let busy = false;
  return ctx.connection.fetch.register({
    path: UPLOAD_PATH,
    methods: ['POST'],
    requestBody: 'streaming',
    async fetch(request) {
      if (busy) {
        request.body?.cancel().catch(() => {});
        return json({ ok: false, error: '正在上传文件，请稍后重试。' }, 429);
      }
      busy = true;
      try {
        if (request.method !== 'POST') throw new RequestError(405, '请使用 POST 上传。');
        if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/octet-stream') {
          throw new RequestError(415, '请上传原始文件二进制内容。');
        }
        const knowledgeBaseId = uploadHeader(request, 'X-Ima-Kb');
        const folderId = uploadHeader(request, 'X-Ima-Folder', true);
        const name = uploadHeader(request, 'X-Ima-Name');
        const bytes = await readUpload(request, name);
        const result = await service.uploadFile({ knowledgeBaseId, folderId, name, bytes });
        return json({
          ok: true,
          name: result.name,
          mediaId: result.mediaId,
          syncScheduled: result.syncScheduled,
          tracked: Boolean(result.tracked),
        });
      } catch (error) {
        request.body?.cancel().catch(() => {});
        if (error instanceof RequestError || error instanceof UploadError) return json({ ok: false, error: error.message }, error.status);
        return json({ ok: false, error: '文件上传失败，请检查目标知识库后重试。' }, 500);
      } finally {
        busy = false;
      }
    },
  });
}

/**
 * Register the Host HTTP route used by the Web Client. All operations go through the same
 * service the agent tools use underneath (credentials, API calls), and secret values never
 * leave the Host: responses contain only status, content, links, or error messages.
 */
export function registerImaRoute(ctx, config = {}, existingService = null) {
  const service = existingService || createImaService(ctx, config);
  return ctx.connection.fetch.register({
    path: ROUTE_PATH,
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        if (request.method === 'GET') {
          return json({ ok: true, ...(await service.status()) });
        }
        if (request.method !== 'POST') throw new RequestError(405, '不支持的请求方法。');
        let body;
        try {
          body = await request.json();
        } catch {
          throw new RequestError(400, '请求体必须是合法的 JSON。');
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          throw new RequestError(400, '请求体必须是 JSON 对象。');
        }
        const { action, ...params } = body;
        if (typeof action !== 'string' || !action.trim()) throw new RequestError(400, '缺少 action 参数。');
        const method = Object.hasOwn(HANDLERS, action) ? HANDLERS[action] : undefined;
        if (!method || typeof service[method] !== 'function') throw new RequestError(400, `未知操作：${action}`);
        const data = await service[method](params);
        return json({ ok: true, ...data });
      } catch (error) {
        if (error instanceof RequestError) return json({ ok: false, error: error.message }, error.status);
        ctx.logger?.error?.(`dsh-tencent-ima request failed: ${String(error?.message || error)}`);
        return json({ ok: false, error: '插件内部错误，请稍后重试；如果问题持续，请查看 DSH 日志。' }, 500);
      }
    },
  });
}
