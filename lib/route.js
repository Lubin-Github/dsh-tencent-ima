import { HANDLERS, RequestError, createImaService } from './service.js';

export const ROUTE_PATH = '/api/dsh-ima';

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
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
