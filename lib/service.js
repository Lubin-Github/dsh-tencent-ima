import {
  MissingCredentialsError,
  NOTE_PREFIX,
  WIKI_PREFIX,
  clearStoredCredentials,
  credentialStatus,
  imaRequest,
  saveStoredCredential,
  sanitizeMessage,
  timeoutFor,
} from './ima-api.js';

const MAX_READ_CHARS = 200_000;
const READ_TIMEOUT_MS = 60_000;

export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'RequestError';
    this.status = status;
  }
}

function assertObject(params) {
  if (params === undefined) return {};
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    throw new RequestError(400, '参数错误：参数必须是 JSON 对象。');
  }
  return params;
}

function assertKeys(params, allowed) {
  const unknown = Object.keys(params).filter((key) => !allowed.includes(key));
  if (unknown.length === 0) return;
  const names = unknown.map((key) => JSON.stringify(key)).join(', ');
  throw new RequestError(
    400,
    allowed.length > 0 ? `参数错误：未知参数 ${names}；可用参数：${allowed.join(', ')}。` : `参数错误：不接受参数 ${names}。`,
  );
}

function requiredString(params, key) {
  const value = params[key];
  if (value === undefined || value === null) throw new RequestError(400, `参数错误：缺少必填参数 ${key}。`);
  if (typeof value !== 'string') throw new RequestError(400, `参数错误：${key} 必须是字符串。`);
  const trimmed = value.trim();
  if (!trimmed) throw new RequestError(400, `参数错误：${key} 不能为空。`);
  return trimmed;
}

function optionalString(params, key) {
  const value = params[key];
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw new RequestError(400, `参数错误：${key} 必须是字符串。`);
  return value.trim();
}

function optionalInt(params, key, { min, max, fallback }) {
  const value = params[key];
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new RequestError(400, `参数错误：${key} 必须是整数。`);
  }
  if (value < min || value > max) {
    throw new RequestError(400, `参数错误：${key} 必须在 ${min} 到 ${max} 之间。`);
  }
  return value;
}

function parseUrlList(params) {
  const value = params.urls;
  if (value === undefined || value === null) throw new RequestError(400, '参数错误：缺少必填参数 urls。');
  if (!Array.isArray(value)) throw new RequestError(400, '参数错误：urls 必须是字符串数组。');
  if (value.length < 1 || value.length > 10) {
    throw new RequestError(400, `参数错误：urls 必须包含 1 到 10 项，当前为 ${value.length} 项。`);
  }
  const seen = new Set();
  return value.map((item, index) => {
    if (typeof item !== 'string') throw new RequestError(400, `参数错误：urls[${index}] 必须是字符串。`);
    const url = item.trim();
    if (!url) throw new RequestError(400, `参数错误：urls[${index}] 不能为空。`);
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      throw new RequestError(400, `参数错误：urls[${index}] 不是合法的 URL：${url}`);
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new RequestError(400, `参数错误：urls[${index}] 只支持 http/https 链接：${url}`);
    }
    if (seen.has(url)) throw new RequestError(400, `参数错误：urls 中存在重复链接：${url}`);
    seen.add(url);
    return url;
  });
}

function cappedText(kind, content) {
  const length = content.length;
  const truncated = length > MAX_READ_CHARS;
  return { kind, content: truncated ? content.slice(0, MAX_READ_CHARS) : content, length, truncated };
}

function safeSignedHeaders(raw) {
  const out = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, value] of Object.entries(raw)) {
      if (/^x-ima-/i.test(key) && typeof value === 'string') out[key] = value;
    }
  }
  return out;
}

export function createImaService(ctx, config = {}) {
  async function api(prefix, endpoint, body) {
    try {
      return await imaRequest(ctx, config, { prefix, endpoint, body });
    } catch (error) {
      if (error instanceof RequestError) throw error;
      if (error instanceof MissingCredentialsError) throw new RequestError(400, error.message);
      throw new RequestError(502, sanitizeMessage(error?.message || error || 'ima 请求失败。'));
    }
  }

  async function fetchSignedText(url, headers) {
    const timeoutMs = Math.min(timeoutFor(config), READ_TIMEOUT_MS);
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    try {
      let response;
      try {
        response = await fetch(url, { headers: safeSignedHeaders(headers), signal: controller.signal });
      } catch (error) {
        if (timedOut) throw new RequestError(502, `读取 ima 文件超时（${Math.round(timeoutMs / 1000)} 秒），请稍后重试。`);
        throw new RequestError(502, `读取 ima 文件失败：${sanitizeMessage(error?.cause?.message || error?.message || error)}`);
      }
      if (!response.ok) {
        throw new RequestError(502, `读取 ima 文件失败（HTTP ${response.status}）。文件链接可能已过期，请刷新后重试。`);
      }
      try {
        return await response.text();
      } catch (error) {
        if (timedOut) throw new RequestError(502, `读取 ima 文件超时（${Math.round(timeoutMs / 1000)} 秒），请稍后重试。`);
        throw new RequestError(502, `读取 ima 文件内容失败：${sanitizeMessage(error?.message || error)}`);
      }
    } finally {
      clearTimeout(timer);
    }
  }

  function mapKnowledgeBase(kb) {
    return {
      id: String(kb?.kb_id ?? kb?.id ?? ''),
      name: String(kb?.kb_name ?? kb?.name ?? ''),
      description: typeof kb?.description === 'string' ? kb.description : '',
      contentCount: Number.isFinite(Number(kb?.content_count)) ? Number(kb.content_count) : 0,
      memberCount: Number.isFinite(Number(kb?.member_count)) ? Number(kb.member_count) : 0,
      creator: typeof kb?.creator === 'string' ? kb.creator : '',
      isTop: Boolean(kb?.is_top),
    };
  }

  function mapKnowledgeItem(item) {
    return {
      id: String(item?.media_id ?? item?.id ?? ''),
      title: typeof item?.title === 'string' ? item.title : '',
      type: Number.isFinite(Number(item?.media_type)) ? Number(item.media_type) : null,
      parentFolderId: item?.parent_folder_id ?? null,
      tags: Array.isArray(item?.tags) ? item.tags.filter((tag) => typeof tag === 'string') : [],
    };
  }

  return {
    async status(params = {}) {
      const input = assertObject(params);
      assertKeys(input, []);
      return credentialStatus(ctx, config);
    },

    async saveCredentials(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['clientId', 'apiKey']);
      const updates = {};
      if (input.clientId !== undefined) {
        if (typeof input.clientId !== 'string') throw new RequestError(400, '参数错误：clientId 必须是字符串。');
        const value = input.clientId.trim();
        if (!value) throw new RequestError(400, '参数错误：clientId 不能为空。');
        updates.clientId = value;
      }
      if (input.apiKey !== undefined) {
        if (typeof input.apiKey !== 'string') throw new RequestError(400, '参数错误：apiKey 必须是字符串。');
        const value = input.apiKey.trim();
        if (!value) throw new RequestError(400, '参数错误：apiKey 不能为空。');
        updates.apiKey = value;
      }
      if (Object.keys(updates).length === 0) {
        throw new RequestError(400, '参数错误：请至少填写 Client ID 或 API Key 中的一项。');
      }
      const before = await credentialStatus(ctx, config);
      if (!before.writable) {
        throw new RequestError(400, '当前 DSH 组合不支持写入凭据存储；请改用 cordis.patch.yml 的 config、环境变量或 ~/.config/ima 文件配置。');
      }
      try {
        for (const [field, value] of Object.entries(updates)) await saveStoredCredential(ctx, field, value);
      } catch (error) {
        if (error instanceof MissingCredentialsError) throw new RequestError(400, error.message);
        throw new RequestError(500, `保存凭据失败：${sanitizeMessage(error?.message || error)}`);
      }
      return { status: await credentialStatus(ctx, config) };
    },

    async clearCredentials(params = {}) {
      const input = assertObject(params);
      assertKeys(input, []);
      const before = await credentialStatus(ctx, config);
      if (!before.writable) {
        throw new RequestError(400, '当前 DSH 组合没有可清除的已保存凭据。');
      }
      try {
        await clearStoredCredentials(ctx);
      } catch (error) {
        if (error instanceof MissingCredentialsError) throw new RequestError(400, error.message);
        throw new RequestError(500, `清除凭据失败：${sanitizeMessage(error?.message || error)}`);
      }
      return { status: await credentialStatus(ctx, config) };
    },

    async testConnection(params = {}) {
      const input = assertObject(params);
      assertKeys(input, []);
      const startedAt = Date.now();
      await api(WIKI_PREFIX, 'search_knowledge_base', { query: '', cursor: '', limit: 1 });
      return { latencyMs: Date.now() - startedAt, reachable: true };
    },

    async listKnowledgeBases(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['query', 'cursor', 'limit']);
      const query = optionalString(input, 'query');
      const cursor = optionalString(input, 'cursor');
      const limit = optionalInt(input, 'limit', { min: 1, max: 20, fallback: 20 });
      const data = await api(WIKI_PREFIX, 'search_knowledge_base', { query, cursor, limit });
      const list = Array.isArray(data?.info_list) ? data.info_list : [];
      return {
        items: list.map(mapKnowledgeBase),
        isEnd: Boolean(data?.is_end),
        nextCursor: typeof data?.next_cursor === 'string' ? data.next_cursor : '',
      };
    },

    async listKnowledge(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['knowledgeBaseId', 'folderId', 'cursor', 'limit']);
      const knowledgeBaseId = requiredString(input, 'knowledgeBaseId');
      const folderId = optionalString(input, 'folderId');
      const cursor = optionalString(input, 'cursor');
      const limit = optionalInt(input, 'limit', { min: 1, max: 50, fallback: 20 });
      const body = { knowledge_base_id: knowledgeBaseId, cursor, limit };
      if (folderId) body.folder_id = folderId;
      const data = await api(WIKI_PREFIX, 'get_knowledge_list', body);
      const list = Array.isArray(data?.knowledge_list) ? data.knowledge_list : [];
      const path = (Array.isArray(data?.current_path) ? data.current_path : [])
        .map((entry) => ({
          id: String(entry?.folder_id ?? entry?.id ?? ''),
          name: String(entry?.name ?? ''),
        }))
        .filter((entry) => entry.id || entry.name);
      return {
        items: list.map(mapKnowledgeItem),
        isEnd: Boolean(data?.is_end),
        nextCursor: typeof data?.next_cursor === 'string' ? data.next_cursor : '',
        path,
      };
    },

    async searchKnowledge(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['knowledgeBaseId', 'query', 'cursor']);
      const knowledgeBaseId = requiredString(input, 'knowledgeBaseId');
      const query = requiredString(input, 'query');
      const cursor = optionalString(input, 'cursor');
      const data = await api(WIKI_PREFIX, 'search_knowledge', {
        query,
        knowledge_base_id: knowledgeBaseId,
        cursor,
      });
      const list = Array.isArray(data?.info_list) ? data.info_list : [];
      return {
        items: list.map((item) => ({
          ...mapKnowledgeItem(item),
          snippet: typeof item?.highlight_content === 'string' ? item.highlight_content : '',
        })),
        isEnd: Boolean(data?.is_end),
        nextCursor: typeof data?.next_cursor === 'string' ? data.next_cursor : '',
      };
    },

    async readMedia(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['mediaId']);
      const mediaId = requiredString(input, 'mediaId');
      const info = await api(WIKI_PREFIX, 'get_media_info', { media_id: mediaId });
      const mediaType = Number.isFinite(Number(info?.media_type)) ? Number(info.media_type) : null;
      const lowerId = mediaId.toLowerCase();
      const noteIdRaw = info?.notebook_ext_info?.notebook_id;
      const notebookId = noteIdRaw === undefined || noteIdRaw === null ? '' : String(noteIdRaw).trim();

      if (notebookId || mediaType === 11 || lowerId.startsWith('note_')) {
        const noteId = notebookId || (lowerId.startsWith('note_') ? mediaId.slice(mediaId.lastIndexOf('/') + 1) : '');
        if (!noteId) return { kind: 'unsupported', mediaType: mediaType ?? 11 };
        const doc = await api(NOTE_PREFIX, 'get_doc_content', { note_id: noteId, target_content_format: 0 });
        return cappedText('note', typeof doc?.content === 'string' ? doc.content : '');
      }

      if (mediaType === 7 || lowerId.startsWith('markdown_')) {
        const urlInfo = info?.url_info;
        const url = typeof urlInfo?.url === 'string' ? urlInfo.url : '';
        if (!/^https?:\/\//i.test(url)) {
          throw new RequestError(502, 'ima 未返回可读取的文件地址，请刷新后重试。');
        }
        const content = await fetchSignedText(url, urlInfo?.headers);
        return cappedText('markdown', content);
      }

      if (mediaType === 9 || lowerId.startsWith('img_')) {
        const url = typeof info?.url_info?.url === 'string' ? info.url_info.url : '';
        if (!/^https?:\/\//i.test(url)) {
          throw new RequestError(502, 'ima 未返回可显示的图片地址，请刷新后重试。');
        }
        return { kind: 'image', url };
      }

      return { kind: 'unsupported', mediaType };
    },

    async addableKnowledgeBases(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['cursor', 'limit']);
      const cursor = optionalString(input, 'cursor');
      const limit = optionalInt(input, 'limit', { min: 1, max: 50, fallback: 20 });
      const data = await api(WIKI_PREFIX, 'get_addable_knowledge_base_list', { cursor, limit });
      const list = Array.isArray(data?.addable_knowledge_base_list) ? data.addable_knowledge_base_list : [];
      return {
        items: list.map((item) => ({
          id: String(item?.id ?? item?.kb_id ?? ''),
          name: String(item?.name ?? item?.kb_name ?? ''),
        })),
        isEnd: Boolean(data?.is_end),
        nextCursor: typeof data?.next_cursor === 'string' ? data.next_cursor : '',
      };
    },

    async importUrls(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['knowledgeBaseId', 'urls', 'folderId']);
      const knowledgeBaseId = requiredString(input, 'knowledgeBaseId');
      const urls = parseUrlList(input);
      const folderId = optionalString(input, 'folderId');
      const body = { knowledge_base_id: knowledgeBaseId, urls };
      if (folderId) body.folder_id = folderId;
      const data = await api(WIKI_PREFIX, 'import_urls', body);
      return { submitted: urls.length, result: data ?? null };
    },
  };
}

const HANDLERS = {
  status: 'status',
  saveCredentials: 'saveCredentials',
  clearCredentials: 'clearCredentials',
  testConnection: 'testConnection',
  listKnowledgeBases: 'listKnowledgeBases',
  listKnowledge: 'listKnowledge',
  searchKnowledge: 'searchKnowledge',
  readMedia: 'readMedia',
  addableKnowledgeBases: 'addableKnowledgeBases',
  importUrls: 'importUrls',
};

export { HANDLERS, MAX_READ_CHARS };
