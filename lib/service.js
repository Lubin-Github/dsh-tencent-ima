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
import {
  clearEmbeddingKey as unsetEmbeddingKey,
  embedTexts as callEmbeddings,
  isAllowedEmbeddingUrl,
  normalizeEmbeddingConfig,
  setEmbeddingKey as storeEmbeddingKey,
} from './embedding.js';
import {
  KnowledgeNotTrackedError,
  LocalIndexUnavailableError,
  createIndexer,
  normalizeSyncIds,
} from './indexer.js';
import { UploadError, uploadFile as uploadImaFile } from './upload.js';

const MAX_READ_CHARS = 200_000;
const EMBEDDING_SETTING_KEYS = ['enabled', 'baseUrl', 'model', 'dimensions', 'batchSize', 'timeoutMs'];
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

function optionalBoolean(params, key) {
  const value = params[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'boolean') throw new RequestError(400, `参数错误：${key} 必须是布尔值。`);
  return value;
}

function parseSyncMode(params) {
  const value = params.mode;
  if (value === undefined || value === null) return 'quick';
  if (value !== 'quick' && value !== 'deep') {
    throw new RequestError(400, '参数错误：mode 必须是 quick 或 deep。');
  }
  return value;
}

function parseSyncIds(ids) {
  try {
    return normalizeSyncIds(ids);
  } catch (error) {
    throw new RequestError(400, error.message);
  }
}

function syncOptions(input) {
  assertKeys(input, ['mode', 'rebuild', 'knowledgeBaseIds']);
  const options = { mode: parseSyncMode(input), rebuild: optionalBoolean(input, 'rebuild') ?? false };
  if (input.knowledgeBaseIds !== undefined) options.knowledge_base_ids = parseSyncIds(input.knowledgeBaseIds);
  return options;
}

function toSyncRequestError(error) {
  if (error instanceof RequestError) return error;
  if (error instanceof KnowledgeNotTrackedError) return new RequestError(400, error.message);
  if (error instanceof LocalIndexUnavailableError) return new RequestError(503, error.message);
  return new RequestError(502, `同步失败：${sanitizeMessage(error?.message || error)}`);
}

function toLocalIndexRequestError(error, action = '读取本地知识状态') {
  if (error instanceof RequestError) return error;
  if (error instanceof KnowledgeNotTrackedError) return new RequestError(400, error.message);
  if (error instanceof LocalIndexUnavailableError) return new RequestError(503, error.message);
  return new RequestError(502, `${action}失败：${sanitizeMessage(error?.message || error)}`);
}

function parseSettingsPatch(params) {
  const patch = {};
  if (params.syncEnabled !== undefined) {
    if (typeof params.syncEnabled !== 'boolean') throw new RequestError(400, '参数错误：syncEnabled 必须是布尔值。');
    patch.syncEnabled = params.syncEnabled;
  }
  if (params.syncIntervalMinutes !== undefined) {
    if (
      typeof params.syncIntervalMinutes !== 'number' ||
      !Number.isInteger(params.syncIntervalMinutes) ||
      params.syncIntervalMinutes < 5 ||
      params.syncIntervalMinutes > 1440
    ) {
      throw new RequestError(400, '参数错误：syncIntervalMinutes 必须是 5 到 1440 之间的整数。');
    }
    patch.syncIntervalMinutes = params.syncIntervalMinutes;
  }
  if (params.deepSyncHours !== undefined) {
    if (
      typeof params.deepSyncHours !== 'number' ||
      !Number.isInteger(params.deepSyncHours) ||
      params.deepSyncHours < 0 ||
      params.deepSyncHours > 168
    ) {
      throw new RequestError(400, '参数错误：deepSyncHours 必须是 0 到 168 之间的整数。');
    }
    patch.deepSyncHours = params.deepSyncHours;
  }
  if (params.embedding !== undefined) {
    const raw = params.embedding;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new RequestError(400, '参数错误：embedding 必须是对象。');
    }
    const unknown = Object.keys(raw).filter((key) => !EMBEDDING_SETTING_KEYS.includes(key));
    if (unknown.length > 0) {
      throw new RequestError(
        400,
        `参数错误：embedding 不接受字段 ${unknown.map((key) => JSON.stringify(key)).join(', ')}；可用字段：${EMBEDDING_SETTING_KEYS.join(', ')}。`,
      );
    }
    const embedding = {};
    if (raw.enabled !== undefined) {
      if (typeof raw.enabled !== 'boolean') throw new RequestError(400, '参数错误：embedding.enabled 必须是布尔值。');
      embedding.enabled = raw.enabled;
    }
    if (raw.baseUrl !== undefined) {
      if (typeof raw.baseUrl !== 'string') throw new RequestError(400, '参数错误：embedding.baseUrl 必须是字符串。');
      const value = raw.baseUrl.trim();
      if (value) {
        let parsed;
        try {
          parsed = new URL(value);
        } catch {
          throw new RequestError(400, '参数错误：embedding.baseUrl 必须是合法的 http(s) URL。');
        }
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          throw new RequestError(400, '参数错误：embedding.baseUrl 必须是合法的 http(s) URL。');
        }
      }
      embedding.baseUrl = value;
    }
    if (raw.model !== undefined) {
      if (typeof raw.model !== 'string') throw new RequestError(400, '参数错误：embedding.model 必须是字符串。');
      embedding.model = raw.model.trim();
    }
    const ranges = [
      ['dimensions', 0, 8192],
      ['batchSize', 1, 64],
      ['timeoutMs', 1000, 120000],
    ];
    for (const [key, min, max] of ranges) {
      if (raw[key] === undefined) continue;
      if (typeof raw[key] !== 'number' || !Number.isInteger(raw[key]) || raw[key] < min || raw[key] > max) {
        throw new RequestError(400, `参数错误：embedding.${key} 必须是 ${min} 到 ${max} 之间的整数。`);
      }
      embedding[key] = raw[key];
    }
    if (Object.keys(embedding).length > 0) patch.embedding = embedding;
  }
  if (Object.keys(patch).length === 0) {
    throw new RequestError(400, '参数错误：至少提供一个要保存的设置字段。');
  }
  return patch;
}

function mergeSettings(current, patch) {
  const base = current && typeof current === 'object' && !Array.isArray(current) ? current : {};
  const next = { ...base };
  if (patch.syncEnabled !== undefined) next.syncEnabled = patch.syncEnabled;
  if (patch.syncIntervalMinutes !== undefined) next.syncIntervalMinutes = patch.syncIntervalMinutes;
  if (patch.deepSyncHours !== undefined) next.deepSyncHours = patch.deepSyncHours;
  if (patch.embedding) {
    const baseEmbedding =
      base.embedding && typeof base.embedding === 'object' && !Array.isArray(base.embedding) ? base.embedding : {};
    next.embedding = { ...baseEmbedding, ...patch.embedding };
  }
  return next;
}

function validateMergedSettings(merged) {
  const embedding =
    merged.embedding && typeof merged.embedding === 'object' && !Array.isArray(merged.embedding)
      ? merged.embedding
      : {};
  const enabled = embedding.enabled === true;
  const baseUrl = typeof embedding.baseUrl === 'string' ? embedding.baseUrl.trim() : '';
  const model = typeof embedding.model === 'string' ? embedding.model.trim() : '';
  if (enabled) {
    if (!baseUrl) throw new RequestError(400, '参数错误：启用向量检索时必须填写 embedding.baseUrl。');
    if (!model) throw new RequestError(400, '参数错误：启用向量检索时必须填写 embedding.model。');
    if (!isAllowedEmbeddingUrl(baseUrl)) {
      throw new RequestError(400, '参数错误：embedding.baseUrl 只支持 https 或本机回环地址的 http。');
    }
  }
  return merged;
}

function configEditorOf(ctx) {
  try {
    const editor = typeof ctx?.get === 'function' ? ctx.get('configEditor') : undefined;
    if (editor && typeof editor.edit === 'function') return editor;
  } catch {
    /* fall through */
  }
  const fallback = ctx?.configEditor;
  return fallback && typeof fallback.edit === 'function' ? fallback : null;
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

  /**
   * Verify an explicit "add" against ima instead of trusting a stale search
   * result or a client-provided title. The search endpoint only matches names,
   * so an exact ID lookup walks the visible library list.
   */
  async function findRemoteKnowledgeBase(knowledgeBaseId) {
    let cursor = '';
    for (let page = 0; page < 200; page += 1) {
      const data = await api(WIKI_PREFIX, 'search_knowledge_base', { query: '', cursor, limit: 20 });
      const list = Array.isArray(data?.info_list) ? data.info_list : [];
      const raw = list.find((item) => String(item?.kb_id ?? item?.id ?? '') === knowledgeBaseId);
      if (raw) return mapKnowledgeBase(raw);
      const next = typeof data?.next_cursor === 'string' ? data.next_cursor : '';
      if (Boolean(data?.is_end) || !next) break;
      cursor = next;
    }
    return null;
  }

  /**
   * Find one article by exact media ID under a library, including nested folders.
   * This is a verification helper: results are never exposed wholesale by the UI.
   */
  async function findRemoteKnowledgeItem(knowledgeBaseId, mediaId) {
    const targetId = String(mediaId);
    const queue = [{ folderId: '', folderPath: '' }];
    const visited = new Set();
    while (queue.length > 0) {
      const node = queue.shift();
      let cursor = '';
      for (let page = 0; page < 500; page += 1) {
        const body = { knowledge_base_id: knowledgeBaseId, cursor, limit: 50 };
        if (node.folderId) body.folder_id = node.folderId;
        const data = await api(WIKI_PREFIX, 'get_knowledge_list', body);
        const list = Array.isArray(data?.knowledge_list) ? data.knowledge_list : [];
        for (const raw of list) {
          const itemId = String(raw?.media_id ?? raw?.id ?? '');
          if (!itemId) continue;
          const type = Number.isFinite(Number(raw?.media_type)) ? Number(raw.media_type) : null;
          const title = typeof raw?.title === 'string' ? raw.title : '';
          if (itemId === targetId) {
            return {
              knowledgeBaseId,
              mediaId: itemId,
              title,
              mediaType: type,
              parentFolderId: raw?.parent_folder_id ?? null,
              folderPath: node.folderPath,
            };
          }
          if (type === 99 || itemId.toLowerCase().startsWith('folder_')) {
            if (!visited.has(itemId)) {
              visited.add(itemId);
              const segment = title || itemId;
              queue.push({
                folderId: itemId,
                folderPath: node.folderPath ? `${node.folderPath}/${segment}` : segment,
              });
            }
          }
        }
        const next = typeof data?.next_cursor === 'string' ? data.next_cursor : '';
        if (Boolean(data?.is_end) || !next) break;
        cursor = next;
      }
    }
    return null;
  }

  async function trackUploadedIfVisible(knowledgeBaseId, mediaId) {
    try {
      const trackedKb = await indexer.getTrackedKnowledgeBase(knowledgeBaseId);
      if (!trackedKb) return false;
      const item = await findRemoteKnowledgeItem(knowledgeBaseId, mediaId);
      if (!item || item.mediaType === 99 || item.mediaId.toLowerCase().startsWith('folder_')) return false;
      await indexer.trackKnowledgeDocument(item);
      return true;
    } catch {
      // Upload itself succeeded; the item can still be found and added explicitly.
      return false;
    }
  }

  let indexer = null;
  const service = {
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
      indexer?.rearm?.();
      const after = await credentialStatus(ctx, config);
      let syncScheduled = false;
      // Resume indexing explicitly added articles after credentials become usable.
      if (after.configured && indexer) {
        try {
          const current = await indexer.indexStatus();
          if (current?.index?.available && (current.index.tracked?.total ?? 0) > 0) {
            syncScheduled = Boolean(indexer.scheduleSoon?.(800));
          }
        } catch {
          // best effort: the heartbeat still picks up the first sync
        }
      }
      return { status: after, syncScheduled };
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
      indexer?.rearm?.();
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

      if (mediaType === 1 || lowerId.startsWith('pdf_')) {
        const url = typeof info?.url_info?.url === 'string' ? info.url_info.url : '';
        if (!/^https?:\/\//i.test(url)) {
          throw new RequestError(502, 'ima 未返回可预览的 PDF 地址，请刷新后重试。');
        }
        return { kind: 'pdf', url };
      }

      if (mediaType === 13 || lowerId.startsWith('txt_')) {
        const urlInfo = info?.url_info;
        const url = typeof urlInfo?.url === 'string' ? urlInfo.url : '';
        if (!/^https?:\/\//i.test(url)) {
          throw new RequestError(502, 'ima 未返回可读取的文件地址，请刷新后重试。');
        }
        const content = await fetchSignedText(url, urlInfo?.headers);
        return cappedText('text', content);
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
      return {
        submitted: urls.length,
        result: data ?? null,
        note: '导入任务已提交；文章导入完成后，请用文章搜索找到并添加它们。',
      };
    },

    async uploadFile(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['knowledgeBaseId', 'folderId', 'name', 'bytes']);
      const knowledgeBaseId = requiredString(input, 'knowledgeBaseId');
      const folderId = optionalString(input, 'folderId');
      const name = requiredString(input, 'name');
      if (!Buffer.isBuffer(input.bytes)) throw new RequestError(400, '文件内容必须是二进制数据。');
      let uploaded;
      try {
        uploaded = await uploadImaFile(ctx, config, { knowledgeBaseId, folderId, name, bytes: input.bytes });
      } catch (error) {
        if (error instanceof UploadError) throw new RequestError(error.status, error.message);
        throw new RequestError(502, '上传文件失败，请检查目标知识库后重试。');
      }
      let tracked = false;
      let syncScheduled = false;
      try {
        tracked = await trackUploadedIfVisible(knowledgeBaseId, uploaded.mediaId);
        if (tracked) syncScheduled = indexer.scheduleSoon(800, knowledgeBaseId);
      } catch {
        tracked = false;
      }
      return { name: uploaded.name, mediaId: uploaded.mediaId, syncScheduled, tracked };
    },

    async knowledgeState(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['knowledgeBaseId']);
      const knowledgeBaseId = optionalString(input, 'knowledgeBaseId');
      try {
        return await indexer.knowledgeState({ knowledgeBaseId });
      } catch (error) {
        throw toLocalIndexRequestError(error);
      }
    },

    async addKnowledgeBase(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['knowledgeBaseId']);
      const knowledgeBaseId = requiredString(input, 'knowledgeBaseId');
      const kb = await findRemoteKnowledgeBase(knowledgeBaseId);
      if (!kb) {
        throw new RequestError(
          404,
          `未找到知识库“${knowledgeBaseId}”；请确认知识库是否存在，以及当前账号是否有访问权限。`,
        );
      }
      try {
        const state = await indexer.trackKnowledgeBase(kb);
        return { knowledgeBase: kb, ...state };
      } catch (error) {
        throw toLocalIndexRequestError(error, '添加知识库');
      }
    },

    async removeKnowledgeBase(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['knowledgeBaseId']);
      const knowledgeBaseId = requiredString(input, 'knowledgeBaseId');
      try {
        return await indexer.untrackKnowledgeBase(knowledgeBaseId);
      } catch (error) {
        throw toLocalIndexRequestError(error, '移除知识库');
      }
    },

    async addKnowledgeDocument(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['knowledgeBaseId', 'mediaId']);
      const knowledgeBaseId = requiredString(input, 'knowledgeBaseId');
      const mediaId = requiredString(input, 'mediaId');
      let trackedKb;
      try {
        trackedKb = await indexer.getTrackedKnowledgeBase(knowledgeBaseId);
      } catch (error) {
        throw toLocalIndexRequestError(error, '查看已添加知识库');
      }
      if (!trackedKb) {
        throw new RequestError(400, '请先添加目标知识库，再添加其中的文章。');
      }
      const item = await findRemoteKnowledgeItem(knowledgeBaseId, mediaId);
      if (!item) {
        throw new RequestError(
          404,
          `未在知识库“${trackedKb.name || knowledgeBaseId}”中找到该文章；请确认文章仍然存在且有访问权限。`,
        );
      }
      if (item.mediaType === 99 || item.mediaId.toLowerCase().startsWith('folder_')) {
        throw new RequestError(400, '仅支持添加文章，不能添加文件夹。');
      }
      try {
        const state = await indexer.trackKnowledgeDocument(item);
        const syncScheduled = indexer.scheduleSoon(800, knowledgeBaseId);
        return { document: item, syncScheduled, ...state };
      } catch (error) {
        throw toLocalIndexRequestError(error, '添加文章');
      }
    },

    async addAllKnowledgeDocuments(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['knowledgeBaseId']);
      const knowledgeBaseId = requiredString(input, 'knowledgeBaseId');
      let trackedKb;
      try {
        trackedKb = await indexer.getTrackedKnowledgeBase(knowledgeBaseId);
      } catch (error) {
        throw toLocalIndexRequestError(error, '查看已添加知识库');
      }
      if (!trackedKb) {
        throw new RequestError(400, '请先添加目标知识库，再全选其中的文章。');
      }
      let items;
      try {
        items = await indexer.collectKnowledgeItems(knowledgeBaseId);
      } catch (error) {
        if (error instanceof RequestError) throw error;
        throw toLocalIndexRequestError(error, '读取知识库目录');
      }
      try {
        const tracked = await indexer.trackKnowledgeDocuments(knowledgeBaseId, items);
        const syncScheduled = indexer.scheduleSoon(800, knowledgeBaseId);
        return {
          knowledgeBaseId,
          ...tracked,
          syncScheduled,
          ...(await indexer.knowledgeState({ knowledgeBaseId })),
        };
      } catch (error) {
        throw toLocalIndexRequestError(error, '添加文章');
      }
    },

    async removeKnowledgeDocument(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['knowledgeBaseId', 'mediaId']);
      const knowledgeBaseId = requiredString(input, 'knowledgeBaseId');
      const mediaId = requiredString(input, 'mediaId');
      try {
        return await indexer.untrackKnowledgeDocument(knowledgeBaseId, mediaId);
      } catch (error) {
        throw toLocalIndexRequestError(error, '移除文章');
      }
    },

    async indexStatus(params = {}) {
      const input = assertObject(params);
      assertKeys(input, []);
      return indexer.indexStatus();
    },

    async saveSettings(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['syncEnabled', 'syncIntervalMinutes', 'deepSyncHours', 'embedding']);
      const patch = parseSettingsPatch(input);
      const editor = configEditorOf(ctx);
      const entry = ctx?.fiber?.entry;
      if (!editor || !entry) {
        throw new RequestError(
          400,
          '当前 DSH 组合不支持从界面保存插件配置；请直接编辑 cordis.patch.yml 的 config 后重启 DSH。',
        );
      }
      try {
        await editor.edit(entry, (current) => validateMergedSettings(mergeSettings(current, patch)));
      } catch (error) {
        if (error instanceof RequestError) throw error;
        throw new RequestError(500, `保存配置失败：${sanitizeMessage(error?.message || error)}`);
      }
      indexer?.rearm?.();
      return { saved: true };
    },

    async saveEmbeddingKey(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['apiKey']);
      const apiKey = requiredString(input, 'apiKey');
      try {
        await storeEmbeddingKey(ctx, apiKey);
      } catch (error) {
        if (error instanceof MissingCredentialsError) throw new RequestError(400, error.message);
        throw new RequestError(500, `保存向量 API Key 失败：${sanitizeMessage(error?.message || error)}`);
      }
      if (normalizeEmbeddingConfig(config).enabled) indexer?.scheduleSoon?.(800);
      return { embedding: (await indexer.indexStatus()).index.embedding };
    },

    async clearEmbeddingKey(params = {}) {
      const input = assertObject(params);
      assertKeys(input, []);
      try {
        await unsetEmbeddingKey(ctx);
      } catch (error) {
        if (error instanceof MissingCredentialsError) throw new RequestError(400, error.message);
        throw new RequestError(500, `清除向量 API Key 失败：${sanitizeMessage(error?.message || error)}`);
      }
      return { embedding: (await indexer.indexStatus()).index.embedding };
    },

    async testEmbedding(params = {}) {
      const input = assertObject(params);
      assertKeys(input, []);
      const embedding = normalizeEmbeddingConfig(config);
      if (!embedding.baseUrl || !embedding.model) {
        throw new RequestError(400, '参数错误：请先在配置中填写向量模型 Base URL 与模型名。');
      }
      const startedAt = Date.now();
      try {
        const result = await callEmbeddings(ctx, config, ['dsh-tencent-ima connection test']);
        return { latencyMs: Date.now() - startedAt, dimensions: result.dimensions, model: result.model };
      } catch (error) {
        throw new RequestError(502, `测试向量模型失败：${sanitizeMessage(error?.message || error, 500)}`);
      }
    },

    async startSync(params = {}) {
      const options = syncOptions(assertObject(params));
      try {
        return await indexer.startSync(options);
      } catch (error) {
        throw toSyncRequestError(error);
      }
    },

    async searchContent(params = {}) {
      const input = assertObject(params);
      assertKeys(input, ['query', 'knowledgeBaseId', 'limit', 'mode']);
      const query = requiredString(input, 'query');
      if (query.length > 200) throw new RequestError(400, '参数错误：query 长度不能超过 200 个字符。');
      const knowledgeBaseId = optionalString(input, 'knowledgeBaseId');
      const limit = optionalInt(input, 'limit', { min: 1, max: 50, fallback: 10 });
      let mode = 'auto';
      if (input.mode !== undefined && input.mode !== null) {
        if (typeof input.mode !== 'string' || !['auto', 'local', 'hybrid'].includes(input.mode)) {
          throw new RequestError(400, '参数错误：mode 必须是 auto、local 或 hybrid。');
        }
        mode = input.mode;
      }
      try {
        return await indexer.searchContent({ query, knowledgeBaseId, limit, mode });
      } catch (error) {
        if (error instanceof LocalIndexUnavailableError) throw new RequestError(503, error.message);
        throw new RequestError(502, `本地全文检索失败：${sanitizeMessage(error?.message || error)}`);
      }
    },

    /** Tool-only: wait for a sync to finish and return the fresh index status. */
    async syncIndex(params = {}) {
      const options = syncOptions(assertObject(params));
      try {
        const result = await indexer.syncIndex(options);
        return { ...(await indexer.indexStatus()), result };
      } catch (error) {
        throw toSyncRequestError(error);
      }
    },
  };

  indexer = createIndexer(ctx, config, {
    api,
    readMedia: (mediaId) => service.readMedia({ mediaId }),
  });
  service.indexer = indexer;
  return service;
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
  knowledgeState: 'knowledgeState',
  addKnowledgeBase: 'addKnowledgeBase',
  removeKnowledgeBase: 'removeKnowledgeBase',
  addKnowledgeDocument: 'addKnowledgeDocument',
  addAllKnowledgeDocuments: 'addAllKnowledgeDocuments',
  removeKnowledgeDocument: 'removeKnowledgeDocument',
  indexStatus: 'indexStatus',
  saveSettings: 'saveSettings',
  saveEmbeddingKey: 'saveEmbeddingKey',
  clearEmbeddingKey: 'clearEmbeddingKey',
  testEmbedding: 'testEmbedding',
  startSync: 'startSync',
  searchContent: 'searchContent',
};

export { HANDLERS, MAX_READ_CHARS };
