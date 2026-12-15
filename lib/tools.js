import { imaRequest, NOTE_PREFIX, WIKI_PREFIX } from './ima-api.js';

const OUTPUT_SCHEMA = { type: 'object' };
const MAX_INLINE_NOTE_CHARS = 8000;
const TOOL_PREFIX = 'ima_';

function renderJson(_args, value) {
  return [{ type: 'text', text: JSON.stringify(value, null, 2) }];
}

function argsObject(args) {
  if (args === undefined || args === null) return {};
  if (typeof args !== 'object' || Array.isArray(args)) throw new Error('参数错误：参数必须是 JSON 对象');
  return args;
}

function assertKnown(args, allowed) {
  const unknown = Object.keys(args).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    throw new Error(`参数错误：未知参数 ${unknown.map((key) => JSON.stringify(key)).join(', ')}；可用参数：${allowed.join(', ')}`);
  }
}

function optionalString(args, key, fallback = '') {
  const value = args[key];
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'string') throw new Error(`参数错误：${key} 必须是字符串`);
  return value;
}

function requiredString(args, key) {
  const value = args[key];
  if (value === undefined || value === null) throw new Error(`参数错误：缺少必填参数 ${key}`);
  if (typeof value !== 'string') throw new Error(`参数错误：${key} 必须是字符串`);
  const trimmed = value.trim();
  if (!trimmed) throw new Error(`参数错误：${key} 不能为空`);
  return trimmed;
}

function optionalInt(args, key, { min, max, fallback }) {
  const value = args[key];
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'number' || !Number.isInteger(value)) throw new Error(`参数错误：${key} 必须是整数`);
  if (value < min || value > max) throw new Error(`参数错误：${key} 必须在 ${min} 到 ${max} 之间`);
  return value;
}

function stringArray(args, key, { min, max }) {
  const value = args[key];
  if (value === undefined || value === null) throw new Error(`参数错误：缺少必填参数 ${key}`);
  if (!Array.isArray(value)) throw new Error(`参数错误：${key} 必须是字符串数组`);
  if (value.length < min || value.length > max) {
    throw new Error(`参数错误：${key} 必须包含 ${min} 到 ${max} 项，当前为 ${value.length} 项`);
  }
  return value.map((item, index) => {
    if (typeof item !== 'string') throw new Error(`参数错误：${key}[${index}] 必须是字符串`);
    const trimmed = item.trim();
    if (!trimmed) throw new Error(`参数错误：${key}[${index}] 不能为空`);
    return trimmed;
  });
}

function parseUrlList(args) {
  const urls = stringArray(args, 'urls', { min: 1, max: 10 });
  for (const [index, url] of urls.entries()) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      throw new Error(`参数错误：urls[${index}] 不是合法的 URL：${url}`);
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`参数错误：urls[${index}] 只支持 http/https 链接：${url}`);
    }
  }
  return urls;
}

function parseIdList(args) {
  const ids = stringArray(args, 'ids', { min: 1, max: 20 });
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`参数错误：ids 中存在重复的知识库 ID：${id}`);
    seen.add(id);
  }
  return ids;
}

function defineTool({ name, description, parameters, execute }) {
  return {
    name: `${TOOL_PREFIX}${name}`,
    description,
    parameters,
    output: {
      schema: OUTPUT_SCHEMA,
      render: renderJson,
    },
    execute: async (rawArgs, exec) => {
      const args = argsObject(rawArgs);
      assertKnown(args, Object.keys(parameters.properties));
      return execute(args, exec);
    },
  };
}

const CURSOR_PARAM = {
  type: 'string',
  description:
    '分页游标；首页省略或传空字符串，后续页传上一次结果中的 next_cursor。仅当 is_end 为 false 时继续翻页；is_end 为 true 表示已到末页（此时 next_cursor 可能仍有值，忽略即可）。',
};

export function createImaTools(ctx, config = {}) {
  const request = (prefix, endpoint, body, exec) => imaRequest(ctx, config, { prefix, endpoint, body, signal: exec?.signal });

  return [
    defineTool({
      name: 'search_knowledge_base',
      description:
        '搜索或列出当前账号可见的 ima 知识库（自建与订阅）。不确定知识库 ID 时先调用；query 留空时列出全部可见知识库。实测 query 只匹配知识库名称（不搜内容）；返回知识库 ID、名称、内容数、描述等，并带 is_end 与 next_cursor 供分页。',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', default: '', description: '搜索关键词；省略或空字符串表示列出全部可见知识库。' },
          cursor: CURSOR_PARAM,
          limit: { type: 'integer', minimum: 1, maximum: 20, default: 20, description: '每页返回数量（1-20）。' },
        },
        additionalProperties: false,
      },
      execute: async (args, exec) => {
        const body = {
          query: optionalString(args, 'query'),
          cursor: optionalString(args, 'cursor'),
          limit: optionalInt(args, 'limit', { min: 1, max: 20, fallback: 20 }),
        };
        return request(WIKI_PREFIX, 'search_knowledge_base', body, exec);
      },
    }),

    defineTool({
      name: 'get_knowledge_base',
      description: '按知识库 ID 批量获取 ima 知识库详情（名称、描述、推荐问题等），一次 1-20 个且不可重复。ID 来自 ima_search_knowledge_base。',
      parameters: {
        type: 'object',
        properties: {
          ids: {
            type: 'array',
            items: { type: 'string' },
            minItems: 1,
            maxItems: 20,
            description: '知识库 ID 列表，1-20 个，不可重复。',
          },
        },
        required: ['ids'],
        additionalProperties: false,
      },
      execute: async (args, exec) => {
        const body = { ids: parseIdList(args) };
        return request(WIKI_PREFIX, 'get_knowledge_base', body, exec);
      },
    }),

    defineTool({
      name: 'get_knowledge_list',
      description:
        '分页列出知识库根目录或指定文件夹里的条目（文件、笔记、子文件夹）。返回 media_id、标题、media_type、parent_folder_id 等；media_type：7 为文件/Markdown、11 为笔记、99 为文件夹。读取正文用 ima_get_media_info 或 ima_get_note_content；folder_id 取文件夹条目的 media_id。',
      parameters: {
        type: 'object',
        properties: {
          knowledge_base_id: { type: 'string', description: '知识库 ID，来自 ima_search_knowledge_base。' },
          cursor: CURSOR_PARAM,
          limit: { type: 'integer', minimum: 1, maximum: 50, default: 20, description: '每页返回数量（1-50）。' },
          folder_id: { type: 'string', description: '要浏览的文件夹 ID（文件夹条目的 media_id）；省略时浏览根目录。' },
        },
        required: ['knowledge_base_id'],
        additionalProperties: false,
      },
      execute: async (args, exec) => {
        const body = {
          knowledge_base_id: requiredString(args, 'knowledge_base_id'),
          cursor: optionalString(args, 'cursor'),
          limit: optionalInt(args, 'limit', { min: 1, max: 50, fallback: 20 }),
        };
        const folderId = optionalString(args, 'folder_id').trim();
        if (folderId) body.folder_id = folderId;
        return request(WIKI_PREFIX, 'get_knowledge_list', body, exec);
      },
    }),

    defineTool({
      name: 'search_knowledge',
      description:
        '在指定知识库内按关键词检索条目，返回命中的 media_id、标题、摘要片段 highlight_content 和 media_type（7 文件/Markdown、11 笔记、99 文件夹）；再按 media_id 读取正文。注意：实测 ima 接口只匹配标题/名称，不搜索笔记与文件正文；按正文找内容需先用 ima_get_knowledge_list 列出条目，再逐个用 ima_get_media_info / ima_get_note_content 阅读。',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: '检索关键词（非空）。' },
          knowledge_base_id: { type: 'string', description: '要在其中检索的知识库 ID。' },
          cursor: CURSOR_PARAM,
        },
        required: ['query', 'knowledge_base_id'],
        additionalProperties: false,
      },
      execute: async (args, exec) => {
        const body = {
          query: requiredString(args, 'query'),
          knowledge_base_id: requiredString(args, 'knowledge_base_id'),
          cursor: optionalString(args, 'cursor'),
        };
        return request(WIKI_PREFIX, 'search_knowledge', body, exec);
      },
    }),

    defineTool({
      name: 'get_media_info',
      description:
        '获取知识库条目的媒体信息与访问地址（传入 ima_get_knowledge_list 或 ima_search_knowledge 返回的 media_id）。笔记条目会自动读取正文并附带 note_content，超过 8000 字符时截断并提示用 ima_get_note_content 读取全文；正文读取失败时返回 note_content_error。',
      parameters: {
        type: 'object',
        properties: {
          media_id: { type: 'string', description: '条目 ID，来自知识库列表或检索结果。' },
        },
        required: ['media_id'],
        additionalProperties: false,
      },
      execute: async (args, exec) => {
        const mediaId = requiredString(args, 'media_id');
        const info = await request(WIKI_PREFIX, 'get_media_info', { media_id: mediaId }, exec);
        if (info && typeof info === 'object' && !Array.isArray(info)) {
          const noteId = info.notebook_ext_info?.notebook_id;
          if (noteId !== undefined && noteId !== null && String(noteId).trim() !== '') {
            const normalizedNoteId = String(noteId).trim();
            try {
              const doc = await request(
                NOTE_PREFIX,
                'get_doc_content',
                { note_id: normalizedNoteId, target_content_format: 0 },
                exec,
              );
              const content = typeof doc?.content === 'string' ? doc.content : '';
              if (content.length > MAX_INLINE_NOTE_CHARS) {
                info.note_content = content.slice(0, MAX_INLINE_NOTE_CHARS);
                info.note_content_truncated = true;
                info.note_content_length = content.length;
                info.note_content_hint = `正文共 ${content.length} 字符，已截断为前 ${MAX_INLINE_NOTE_CHARS} 字符；用 ima_get_note_content 传入 note_id=${normalizedNoteId} 读取完整正文。`;
              } else {
                info.note_content = content;
              }
            } catch (error) {
              info.note_content_error = `笔记正文读取失败：${error?.message || String(error)}`;
            }
          }
        }
        return info;
      },
    }),

    defineTool({
      name: 'get_note_content',
      description: '读取 ima 笔记的完整正文。note_id 用 ima_get_media_info 返回的 notebook_ext_info.notebook_id（或笔记 doc id）。',
      parameters: {
        type: 'object',
        properties: {
          note_id: { type: 'string', description: '笔记 ID（notebook_id 或 doc id）。' },
          target_content_format: { type: 'integer', minimum: 0, maximum: 10, default: 0, description: '正文格式：0 为纯文本（推荐，默认）。' },
        },
        required: ['note_id'],
        additionalProperties: false,
      },
      execute: async (args, exec) => {
        const body = {
          note_id: requiredString(args, 'note_id'),
          target_content_format: optionalInt(args, 'target_content_format', { min: 0, max: 10, fallback: 0 }),
        };
        return request(NOTE_PREFIX, 'get_doc_content', body, exec);
      },
    }),

    defineTool({
      name: 'get_addable_knowledge_base_list',
      description: '列出当前账号有权限添加内容的知识库（id 与名称），用于 ima_import_urls 选择目标知识库。',
      parameters: {
        type: 'object',
        properties: {
          cursor: CURSOR_PARAM,
          limit: { type: 'integer', minimum: 1, maximum: 50, default: 20, description: '每页返回数量（1-50）。' },
        },
        additionalProperties: false,
      },
      execute: async (args, exec) => {
        const body = {
          cursor: optionalString(args, 'cursor'),
          limit: optionalInt(args, 'limit', { min: 1, max: 50, fallback: 20 }),
        };
        return request(WIKI_PREFIX, 'get_addable_knowledge_base_list', body, exec);
      },
    }),

    defineTool({
      name: 'import_urls',
      description:
        '写操作：把 1-10 个网页或微信文章链接添加到指定 ima 知识库。省略 folder_id 时添加到根目录；只支持添加，不支持删除或修改已有内容。调用前确认目标知识库与链接列表，并遵守 ima 知识库权限。',
      parameters: {
        type: 'object',
        properties: {
          knowledge_base_id: { type: 'string', description: '目标知识库 ID；先用 ima_get_addable_knowledge_base_list 确认有添加权限。' },
          urls: {
            type: 'array',
            items: { type: 'string' },
            minItems: 1,
            maxItems: 10,
            description: '要添加的 http/https 链接，1-10 个。',
          },
          folder_id: { type: 'string', description: '可选：目标文件夹 ID，取 ima_get_knowledge_list 返回的文件夹 media_id；省略时添加到知识库根目录。' },
        },
        required: ['knowledge_base_id', 'urls'],
        additionalProperties: false,
      },
      execute: async (args, exec) => {
        const body = {
          knowledge_base_id: requiredString(args, 'knowledge_base_id'),
          urls: parseUrlList(args),
        };
        const folderId = optionalString(args, 'folder_id').trim();
        if (folderId) body.folder_id = folderId;
        return request(WIKI_PREFIX, 'import_urls', body, exec);
      },
    }),
  ];
}

export { MAX_INLINE_NOTE_CHARS };
