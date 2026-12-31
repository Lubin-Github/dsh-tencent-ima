// v0.3 local full-text index, sync, optional embeddings, Web route and tools.
// Fully offline: fake ima upstream, fake signed-file host, fake OpenAI-compatible embeddings,
// and an in-memory credential store. No real network calls and no real credentials are used.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { createIndexer } from '../lib/indexer.js';
import { chunkText, makeSnippet, tokenize, queryTokens, buildFtsQuery } from '../lib/local-index.js';
import { createImaService } from '../lib/service.js';
import { createImaTools } from '../lib/tools.js';
import { registerImaRoute } from '../lib/route.js';

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ima-v03-'));
// The indexer's sleep/heartbeat timers are unref'd so a Host plugin never keeps DSH alive;
// tests therefore hold the event loop open explicitly until the run finishes.
const keepAlive = setInterval(() => {}, 1000);
const KB1 = 'ima_kb_test01';
const KB2 = 'ima_kb_test02';
const CLIENT_ID = 'test-client-id';
const API_KEY = 'test-api-key';
const EMBED_KEY = 'emb-secret-123456';
const EMBED_BASE = 'https://embed.example/v1';

let passed = 0;
const failures = [];
async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`ok ${passed} - ${name}`);
  } catch (error) {
    failures.push({ name, error });
    console.error(`FAIL - ${name}\n  ${String(error?.stack || error)}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'assertion failed');
}
function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message || 'value mismatch'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}
function assertIncludes(text, part, message) {
  if (!String(text).includes(part)) {
    throw new Error(`${message || 'missing text'}: expected to include ${JSON.stringify(part)} in ${JSON.stringify(String(text).slice(0, 400))}`);
  }
}
function assertNoSecret(value, secrets, label = 'payload') {
  const text = JSON.stringify(value);
  for (const secret of secrets) {
    if (text.includes(secret)) throw new Error(`${label} leaked a secret value`);
  }
}

function makeState() {
  return {
    kbs: [
      { knowledge_base_id: KB1, kb_name: '测试知识库' },
      { knowledge_base_id: KB2, kb_name: '第二个知识库' },
    ],
    items: {
      [KB1]: {
        '': [
          { media_id: 'folder_f1', title: '设计文档', media_type: 99, parent_folder_id: null },
          { media_id: 'note_n1', title: '需求说明', media_type: 11, parent_folder_id: null },
          { media_id: 'markdown_m1', title: 'deploy-guide.md', media_type: 7, parent_folder_id: null },
          { media_id: 'img_i1', title: '架构图.png', media_type: 9, parent_folder_id: null },
          { media_id: 'file_p1', title: '附件.pdf', media_type: 8, parent_folder_id: null },
        ],
        folder_f1: [
          { media_id: 'note_n2', title: '性能复盘', media_type: 11, parent_folder_id: 'folder_f1' },
          { media_id: 'img_i2', title: '压测图.png', media_type: 9, parent_folder_id: 'folder_f1' },
        ],
      },
      [KB2]: {
        '': [{ media_id: 'markdown_m2', title: 'release-checklist.md', media_type: 7, parent_folder_id: null }],
      },
    },
    contents: {
      note_n1: '本系统需要支持知识库的全文检索。部署上线前必须完成代码审查与回归测试。',
      note_n2: '页面卡顿的主要原因是重复渲染，优化后首屏耗时下降 40%。',
      markdown_m1: '使用 CI 流水线部署到阿里云，步骤包括构建、测试、发布。',
      markdown_m2: '发布前检查数据库迁移与回滚脚本，并确认监控告警已开启。',
    },
    failRead: new Set(),
    embedMode: 'ok',
    readCalls: [],
  };
}
let state = makeState();
let service = null;

const MD_URL = (mediaId) => `https://files.example/${mediaId}.md`;
const IMG_URL = (mediaId) => `https://files.example/${mediaId}.png`;

async function fakeUpstream(prefix, endpoint, body) {
  if (prefix === 'openapi/wiki/v1') {
    if (endpoint === 'search_knowledge_base') {
      return {
        info_list: state.kbs.map((kb) => ({ kb_id: kb.knowledge_base_id, kb_name: kb.kb_name })),
        is_end: true,
        next_cursor: '',
      };
    }
    if (endpoint === 'get_knowledge_list') {
      const kb = String(body.knowledge_base_id || '');
      const folderId = String(body.folder_id || '');
      const kbInfo = state.kbs.find((item) => item.knowledge_base_id === kb);
      const list = state.items[kb]?.[folderId] || [];
      const currentPath = [
        { folder_id: kb, name: kbInfo?.kb_name || kb, file_number: 0, folder_number: 0, parent_folder_id: null, is_top: true },
      ];
      if (folderId) {
        const folder = (state.items[kb]?.[''] || []).find((item) => item.media_id === folderId);
        currentPath.push({
          folder_id: folderId,
          name: folder?.title || folderId,
          file_number: 0,
          folder_number: 0,
          parent_folder_id: kb,
          is_top: false,
        });
      }
      return { knowledge_list: list, is_end: true, next_cursor: '', current_path: currentPath };
    }
    if (endpoint === 'get_media_info') {
      const mediaId = String(body.media_id || '');
      if (mediaId.startsWith('note_')) {
        return { media_type: 11, notebook_ext_info: { notebook_id: `doc-${mediaId}` } };
      }
      if (mediaId.startsWith('markdown_')) {
        return {
          media_type: 7,
          url_info: { url: MD_URL(mediaId), headers: { 'X-IMA-Sig': 'sig', 'X-Other': 'drop' } },
          notebook_ext_info: null,
        };
      }
      return { media_type: 9, url_info: { url: IMG_URL(mediaId), headers: {} }, notebook_ext_info: null };
    }
    if (endpoint === 'import_urls') return { note_id: 'imported-1' };
    throw new Error(`unexpected wiki endpoint: ${endpoint}`);
  }
  if (prefix === 'openapi/note/v1') {
    if (endpoint === 'get_doc_content') {
      const noteId = String(body.note_id || '');
      const mediaId = noteId.replace(/^doc-/, '');
      return { content: state.contents[mediaId] ?? '' };
    }
    throw new Error(`unexpected note endpoint: ${endpoint}`);
  }
  throw new Error(`unexpected prefix: ${prefix}`);
}

const embedCalls = [];
function vectorFor(text) {
  const source = String(text || '');
  const has = (re) => (re.test(source) ? 1 : 0);
  return [
    has(/部署|上线|发布|deploy|release/i),
    has(/性能|卡顿|优化/),
    has(/审查|测试|回归/),
    has(/数据库|迁移|回滚/),
  ];
}

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

// Replace the global fetch for every ima, signed-file, and embedding request in this test.
globalThis.fetch = async (input, init = {}) => {
  const url = String(input);
  const headers = init.headers || {};
  const bodyText = typeof init.body === 'string' ? init.body : '';
  if (url.startsWith('https://ima.qq.com/')) {
    const parsed = new URL(url);
    const endpoint = parsed.pathname.split('/').pop();
    const prefix = parsed.pathname.includes('/note/') ? 'openapi/note/v1' : 'openapi/wiki/v1';
    const body = bodyText ? JSON.parse(bodyText) : {};
    const data = await fakeUpstream(prefix, endpoint, body);
    return jsonResponse({ code: 0, msg: 'success', data, request_id: 'test-request' });
  }
  if (url.startsWith('https://files.example/')) {
    const id = url.slice('https://files.example/'.length).replace(/\.(md|png)$/i, '');
    if (/\.png$/i.test(url)) return new Response('PNGDATA', { status: 200, headers: { 'content-type': 'image/png' } });
    return new Response(state.contents[id] ?? '', { status: 200, headers: { 'content-type': 'text/markdown' } });
  }
  if (url === `${EMBED_BASE}/embeddings`) {
    const body = bodyText ? JSON.parse(bodyText) : {};
    embedCalls.push({ headers, body });
    if (state.embedMode === 'fail') {
      return jsonResponse({ error: { message: 'mock embedding down' } }, 503);
    }
    const inputs = Array.isArray(body.input) ? body.input : [body.input];
    const data = inputs.map((text, index) => ({ index, object: 'embedding', embedding: vectorFor(text) }));
    return jsonResponse({ object: 'list', data, model: body.model || 'mock-embed', usage: { prompt_tokens: 1, total_tokens: 1 } });
  }
  throw new Error(`unexpected fetch: ${url}`);
};

function makeStore(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    async resolve(ref) {
      if (!values.has(ref)) return undefined;
      return { value: values.get(ref), source: 'file' };
    },
    async describe(ref) {
      if (!values.has(ref)) return { configured: false, writable: true };
      const value = String(values.get(ref));
      const masked = value.length > 8 ? `${value.slice(0, 3)}…${value.slice(-4)}` : '…';
      return { configured: true, source: 'file', writable: true, masked };
    },
    async set(ref, value) {
      if (!String(value ?? '').trim()) throw new Error('empty credential value');
      values.set(ref, String(value));
    },
    async unset(ref) {
      values.delete(ref);
    },
  };
}

function makeEditor(initialConfig) {
  const editor = {
    current: initialConfig,
    calls: [],
    async edit(entry, change) {
      const next = await change(editor.current, {});
      editor.calls.push({ entry, next });
      editor.current = next;
      return next;
    },
  };
  return editor;
}

function makeCtx({ store, editor = null, entry = { options: { id: 'ima', name: 'dsh-tencent-ima' } } } = {}) {
  const captured = { route: null };
  const ctx = {
    get(name) {
      if (name === 'credentials') return store || undefined;
      if (name === 'configEditor') return editor || undefined;
      return undefined;
    },
    logger: { info() {}, warn() {}, error() {} },
    connection: {
      fetch: {
        register(options) {
          captured.route = options;
          return () => {};
        },
      },
    },
    fiber: entry ? { entry } : undefined,
    captured,
  };
  return ctx;
}

async function callRoute(handler, payload, { method = 'POST' } = {}) {
  const init =
    method === 'GET'
      ? { method: 'GET' }
      : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) };
  const response = await handler(new Request('http://127.0.0.1/api/dsh-ima', init));
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: response.status, json, text };
}

async function expectRouteError(handler, payload, status, includes) {
  const result = await callRoute(handler, payload);
  assertEqual(result.status, status, `HTTP status for ${JSON.stringify(payload)}`);
  assert(result.json && result.json.ok === false, `expected {ok:false} for ${JSON.stringify(payload)}, got ${result.text}`);
  assertIncludes(result.json.error, includes, `error message for ${JSON.stringify(payload)}`);
  return result.json.error;
}

async function waitForSyncDone(service, timeoutMs = 15_000) {
  const started = Date.now();
  for (;;) {
    const status = await service.indexStatus();
    if (!status.index.running && status.index.lastSyncAt) return status.index;
    if (Date.now() - started > timeoutMs) throw new Error('sync did not finish in time');
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

function fakeReadMedia(mediaId) {
  state.readCalls.push(mediaId);
  if (state.failRead.has(mediaId)) throw new Error(`mock read failure for ${mediaId}`);
  if (typeof state.contents[mediaId] === 'string') {
    return { kind: mediaId.startsWith('note_') ? 'note' : 'markdown', content: state.contents[mediaId], length: state.contents[mediaId].length, truncated: false };
  }
  return { kind: 'unsupported', mediaType: 9 };
}

function indexerConfig(dirName, extra = {}) {
  return { indexDir: path.join(tmpRoot, dirName), syncEnabled: false, ...extra };
}

function trackedDocsFor(kbIds = [KB1, KB2]) {
  const docs = [];
  for (const kbId of kbIds) {
    const folders = new Map();
    for (const items of Object.values(state.items[kbId] || {})) {
      for (const item of items) {
        if (Number(item.media_type) === 99 || String(item.media_id).startsWith('folder_')) {
          folders.set(String(item.media_id), item.title || '');
        }
      }
    }
    for (const [folderId, items] of Object.entries(state.items[kbId] || {})) {
      for (const item of items) {
        if (Number(item.media_type) === 99 || String(item.media_id).startsWith('folder_')) continue;
        docs.push({
          knowledgeBaseId: kbId,
          mediaId: String(item.media_id),
          title: item.title || '',
          mediaType: item.media_type,
          parentFolderId: item.parent_folder_id ?? null,
          folderPath: folderId ? folders.get(folderId) || '' : '',
        });
      }
    }
  }
  return docs;
}

async function trackState(indexerInstance, kbIds = [KB1, KB2]) {
  for (const kbId of kbIds) {
    const kb = state.kbs.find((entry) => entry.knowledge_base_id === kbId);
    if (!kb) continue;
    await indexerInstance.trackKnowledgeBase({
      id: kb.knowledge_base_id,
      name: kb.kb_name,
      description: '',
      contentCount: 0,
    });
  }
  for (const doc of trackedDocsFor(kbIds)) await indexerInstance.trackKnowledgeDocument(doc);
}

async function run() {
  // ------------------------------------------------------------------ pure helpers
  await check('CJK bigram tokenizer and FTS query builder', async () => {
    const tokens = tokenize('部署上线前 review 代码');
    for (const expected of ['部署', '署上', '上线', 'review', '代码']) {
      assert(tokens.includes(expected), `missing token ${expected} in ${JSON.stringify(tokens)}`);
    }
    assert(!tokens.includes('部署上线'), 'whole Chinese run must not be one token');
    assertEqual(buildFtsQuery(['部署', '上线']), '"部署" OR "上线"');
    assertEqual(tokenize('a b').includes('a'), false, 'single ASCII letters are not indexed');
    assertEqual(buildFtsQuery([]), '');
    assertEqual(queryTokens('').length, 0, 'empty query has no tokens');
  });

  await check('chunkText splits with overlap and makeSnippet highlights context', async () => {
    const long = Array.from({ length: 120 }, (_, i) => `第${i}段内容用于测试切块与重叠逻辑`).join('。');
    const chunks = chunkText(long, { size: 600, overlap: 120 });
    assert(chunks.length > 1, `expected multiple chunks, got ${chunks.length}`);
    for (const chunk of chunks) {
      assert(chunk.text.length > 0 && chunk.text.length <= 600, `bad chunk length ${chunk.text.length}`);
      assert(typeof chunk.start === 'number' && typeof chunk.end === 'number', 'chunk offsets present');
    }
    assert(chunks[0].start === 0, 'first chunk starts at the beginning');
    assert(chunks[chunks.length - 1].end === long.length, 'last chunk reaches the end');
    const snippet = makeSnippet('本系统需要支持全文检索，并且支持部署上线。', ['部署', '上线'], '部署上线');
    assertIncludes(snippet, '部署', 'snippet');
  });

  // ------------------------------------------------------------------ local indexer (no embedding)
  await check('tracked documents define sync scope and one-off rebuilds keep other libraries intact', async () => {
    state = makeState();
    const visited = new Set();
    const scoped = createIndexer(makeCtx({ store: makeStore() }), indexerConfig('scoped'), {
      api: (...args) => {
        if (args[1] === 'get_knowledge_list') visited.add(args[2].knowledge_base_id);
        return fakeUpstream(...args);
      },
      readMedia: fakeReadMedia,
    });
    try {
      await trackState(scoped, [KB2]);
      await scoped.syncIndex();
      assertEqual([...visited].join(), KB2);
      let saved = await scoped.indexStatus();
      assertEqual(saved.index.docs.indexed, 1);
      assertEqual(saved.index.tracked.total, 1);
      assertEqual((await scoped.searchContent({ query: '部署', mode: 'local' })).total, 0);
      assert(typeof saved.index.lastSyncAt === 'number', 'a manual sync records its completion time');
      await trackState(scoped, [KB1]);
      visited.clear();
      await scoped.syncIndex({ rebuild: true, knowledge_base_ids: [KB1, KB1] });
      assertEqual([...visited].join(), KB1);
      const after = await scoped.indexStatus();
      assertEqual(after.index.docs.indexed, 4);
      assert(after.index.lastSyncAt >= saved.index.lastSyncAt, 'manual rebuild advances lastSyncAt');
      assertEqual((await scoped.searchContent({ query: '回滚', knowledgeBaseId: KB2, mode: 'local' })).total, 1);
      let rejected = false;
      try {
        await scoped.syncIndex({ rebuild: true, knowledge_base_ids: [KB2, 'missing'] });
      } catch (error) {
        rejected = error.message.includes('missing');
      }
      assert(rejected, 'invalid scope must fail before rebuilding');
      assertEqual((await scoped.indexStatus()).index.docs.indexed, 4);
    } finally {
      scoped.stop();
    }
  });

  let indexer = createIndexer(makeCtx({ store: makeStore() }), indexerConfig('idx-unit'), {
    api: fakeUpstream,
    readMedia: fakeReadMedia,
  });
  const unitIndexDir = indexer.dir;
  await trackState(indexer);

  await check('indexer quick sync indexes text docs and skips unsupported items', async () => {
    state = makeState();
    const result = await indexer.syncIndex({ mode: 'quick' });
    assertEqual(result.mode, 'quick');
    assertEqual(result.rebuild, false);
    assertEqual(result.added, 4, 'added text docs');
    assertEqual(result.updated, 0);
    assertEqual(result.skipped, 3, 'skipped image/file items');
    assertEqual(result.failed, 0);
    assertEqual(result.lastError, null);
    assert(result.embedded === 0, 'no embedding when disabled');
    const status = await indexer.indexStatus();
    assertEqual(status.index.docs.total, 7);
    assertEqual(status.index.docs.indexed, 4);
    assertEqual(status.index.docs.skipped, 3);
    assertEqual(status.index.docs.error, 0);
    assertEqual(status.index.kbs, 2);
    assertEqual(status.index.available, true);
    assertEqual(status.index.lastSyncMode, 'quick');
    assert(status.index.chunks >= 4, 'chunks created');
    assertEqual(status.index.embedding.enabled, false);
    assertEqual(status.index.embedding.ready, false);
    assertEqual(status.index.embedding.vectors, 0);
    assertEqual(status.settings.syncEnabled, false);
    assert(fs.existsSync(unitIndexDir), 'index dir exists on disk');
  });

  await check('local content search uses BM25, snippets, paths, KB filter and substring fallback', async () => {
    const deploy = await indexer.searchContent({ query: '部署', mode: 'local' });
    assertEqual(deploy.mode, 'local');
    assertEqual(deploy.degraded, null);
    assertEqual(deploy.total, 2);
    const deployIds = deploy.items.map((item) => item.mediaId).sort();
    assertEqual(JSON.stringify(deployIds), JSON.stringify(['markdown_m1', 'note_n1']));
    for (const item of deploy.items) {
      assertEqual(item.matchedBy.length, 1);
      assertEqual(item.matchedBy[0], 'bm25');
      assertIncludes(item.snippet, '部署', 'snippet');
      assert(typeof item.score === 'number' && item.score > 0, 'positive BM25 score');
      assertEqual(item.knowledgeBaseName.length > 0, true);
      assert(typeof item.chunkIndex === 'number', 'chunkIndex');
    }

    const lag = await indexer.searchContent({ query: '卡顿' });
    assertEqual(lag.total, 1);
    assertEqual(lag.items[0].mediaId, 'note_n2');
    assertEqual(lag.items[0].path, '设计文档');
    assertEqual(lag.items[0].knowledgeBaseName, '测试知识库');
    assertEqual(lag.mode, 'local');

    const db = await indexer.searchContent({ query: '数据库' });
    assertEqual(db.total, 1);
    assertEqual(db.items[0].mediaId, 'markdown_m2');
    assertEqual(db.items[0].knowledgeBaseName, '第二个知识库');

    const single = await indexer.searchContent({ query: '审' });
    assertEqual(single.total, 1, 'single-character query falls back to substring search');
    assertEqual(single.items[0].mediaId, 'note_n1');

    const filtered = await indexer.searchContent({ query: '部署', knowledgeBaseId: KB2 });
    assertEqual(filtered.total, 0);
    assertIncludes(filtered.hint, '没有匹配');

    const limited = await indexer.searchContent({ query: '部署', limit: 1 });
    assertEqual(limited.total, 1, 'limit caps result count');

    const missing = await indexer.searchContent({ query: '不存在的词xyz' });
    assertEqual(missing.total, 0);
    assertIncludes(missing.hint, '没有匹配');
  });

  await check('quick sync is incremental and does not re-read unchanged indexed bodies', async () => {
    state.readCalls = [];
    const result = await indexer.syncIndex({ mode: 'quick' });
    assertEqual(result.added, 0);
    assertEqual(result.updated, 0);
    assertEqual(result.removed, 0);
    assertEqual(result.skipped, 0, 'unchanged skipped items are not recounted');
    assertEqual(state.readCalls.length, 0, 'quick sync must not read indexed bodies');
    const status = await indexer.indexStatus();
    assertEqual(status.index.docs.total, 7);
    assertEqual(status.index.docs.indexed, 4);
  });

  await check('deep sync detects body edits while quick sync does not', async () => {
    state.contents.note_n2 += ' 灰度发布流程说明。';
    const deepOne = await indexer.syncIndex({ mode: 'deep' });
    assertEqual(deepOne.updated, 1);
    assertEqual(deepOne.added, 0);
    assertEqual(deepOne.skipped, 0);
    const grey = await indexer.searchContent({ query: '灰度' });
    assertEqual(grey.total, 1);
    assertEqual(grey.items[0].mediaId, 'note_n2');

    state.contents.markdown_m1 += ' 蓝绿切换步骤。';
    const quick = await indexer.syncIndex({ mode: 'quick' });
    assertEqual(quick.updated, 0);
    const beforeDeep = await indexer.searchContent({ query: '蓝绿' });
    assertEqual(beforeDeep.total, 0, 'quick sync must not pick up body edits');
    const deepTwo = await indexer.syncIndex({ mode: 'deep' });
    assertEqual(deepTwo.updated, 1);
    const afterDeep = await indexer.searchContent({ query: '蓝绿' });
    assertEqual(afterDeep.total, 1);
    assertEqual(afterDeep.items[0].mediaId, 'markdown_m1');
  });

  await check('quick sync refreshes renamed metadata without re-reading the body', async () => {
    state.items[KB1][''].find((item) => item.media_id === 'note_n1').title = '需求说明（新版）';
    state.readCalls = [];
    const result = await indexer.syncIndex({ mode: 'quick' });
    assertEqual(result.added, 0);
    assertEqual(result.updated, 0);
    assertEqual(state.readCalls.length, 0);
    const hit = await indexer.searchContent({ query: '全文检索' });
    assertEqual(hit.total, 1);
    assertEqual(hit.items[0].title, '需求说明（新版）');
  });

  await check('failed documents are recorded, counted in hints, and retried later', async () => {
    state.items[KB1][''].push({ media_id: 'note_n3', title: '失败文档', media_type: 11, parent_folder_id: null });
    state.contents.note_n3 = '失败重试与降级说明。';
    await indexer.trackKnowledgeDocument(trackedDocsFor([KB1]).find((doc) => doc.mediaId === 'note_n3'));
    state.failRead.add('note_n3');
    const first = await indexer.syncIndex({ mode: 'quick' });
    assertEqual(first.failed, 1);
    assertEqual(first.added, 0);
    assertIncludes(first.lastError, '同步完成，但有 1 篇已添加文章未完成本地同步：失败文档');
    let status = await indexer.indexStatus();
    assertEqual(status.index.docs.total, 8);
    assertEqual(status.index.docs.indexed, 4);
    assertEqual(status.index.docs.skipped, 3);
    assertEqual(status.index.docs.error, 1);
    assertIncludes(status.index.lastError, '同步完成，但有 1 篇已添加文章未完成本地同步：失败文档');
    const during = await indexer.searchContent({ query: '部署' });
    assertIncludes(during.hint, '1 篇已添加文章上次同步失败');

    state.failRead.delete('note_n3');
    const second = await indexer.syncIndex({ mode: 'quick' });
    assertEqual(second.failed, 0);
    assertEqual(second.added, 1);
    assertEqual(second.lastError, null);
    status = await indexer.indexStatus();
    assertEqual(status.index.docs.error, 0);
    assertEqual(status.index.docs.indexed, 5);
    const after = await indexer.searchContent({ query: '降级' });
    assertEqual(after.total, 1);
    assertEqual(after.items[0].mediaId, 'note_n3');
    assertEqual(after.hint, null);
  });

  await check('removed items and knowledge bases disappear from the index', async () => {
    state.items[KB2][''] = [];
    const result = await indexer.syncIndex({ mode: 'quick' });
    assertEqual(result.removed, 0);
    assertEqual(result.missing, 1);
    const status = await indexer.indexStatus();
    assertEqual(status.index.docs.total, 8);
    assertEqual(status.index.docs.indexed, 4);
    assertEqual(status.index.docs.skipped, 3);
    assertEqual(status.index.tracked.missing, 1);
    const gone = await indexer.searchContent({ query: '数据库' });
    assertEqual(gone.total, 0);
  });

  await check('rebuild clears the index first and re-adds everything', async () => {
    state.items[KB2][''] = [{ media_id: 'markdown_m2', title: 'release-checklist.md', media_type: 7, parent_folder_id: null }];
    const result = await indexer.syncIndex({ mode: 'quick', rebuild: true });
    assertEqual(result.mode, 'deep');
    assertEqual(result.rebuild, true);
    assertEqual(result.added, 5);
    assertEqual(result.skipped, 3);
    assertEqual(result.failed, 0);
    const status = await indexer.indexStatus();
    assertEqual(status.index.docs.total, 8);
    assertEqual(status.index.docs.indexed, 5);
    assertEqual(status.index.docs.skipped, 3);
    const hit = await indexer.searchContent({ query: '全文检索' });
    assertEqual(hit.total, 1);
  });

  indexer.stop();

  // ------------------------------------------------------------------ hybrid embeddings (unit)
  await check('optional embeddings: hybrid RRF search and graceful fallback', async () => {
    state = makeState();
    state.embedMode = 'ok';
    embedCalls.length = 0;
    const embIndexer = createIndexer(
      makeCtx({ store: makeStore() }),
      indexerConfig('idx-embed', {
        embedding: { enabled: true, baseUrl: EMBED_BASE, model: 'mock-embed', dimensions: 4, batchSize: 10, timeoutMs: 5000 },
      }),
      { api: fakeUpstream, readMedia: fakeReadMedia },
    );
    try {
      await trackState(embIndexer);
      const sync = await embIndexer.syncIndex({ mode: 'quick' });
      assertEqual(sync.embedded, 4, 'one chunk per text doc, each embedded');
      let status = await embIndexer.indexStatus();
      assertEqual(status.index.embedding.enabled, true);
      assertEqual(status.index.embedding.vectors, 4);
      assertEqual(status.index.embedding.ready, true);
      assertEqual(status.index.embedding.vectorsTotal, status.index.chunks);
      const embedBody = embedCalls[0].body;
      assert(Array.isArray(embedBody.input), 'embedding request carries input array');
      assertIncludes(embedBody.input.join('\n'), '本系统需要支持知识库的全文检索', 'embedding input text');
      assertEqual(embedBody.model, 'mock-embed');
      assertEqual(embedBody.dimensions, 4);

      const hybrid = await embIndexer.searchContent({ query: '上线', mode: 'hybrid' });
      assertEqual(hybrid.mode, 'hybrid');
      assertEqual(hybrid.degraded, null);
      assertEqual(hybrid.total, 3, 'note_n1 by BM25+vector; markdown_m1 and markdown_m2 by vector');
      const byId = Object.fromEntries(hybrid.items.map((item) => [item.mediaId, item]));
      assert(byId.note_n1.matchedBy.includes('bm25') && byId.note_n1.matchedBy.includes('vector'), 'note_n1 matched by both');
      assertEqual(byId.markdown_m1.matchedBy.join(','), 'vector');
      assertEqual(byId.markdown_m2.matchedBy.join(','), 'vector', 'markdown_m2 matches semantically via 发布');
      assert(byId.note_n1.score > byId.markdown_m1.score, 'RRF boosts the doc matched by both signals');
      assert(byId.markdown_m1.score > 0, 'RRF score is positive');
      assert(byId.note_n2 === undefined, 'orthogonal documents are not vector hits');

      const auto = await embIndexer.searchContent({ query: '部署' });
      assertEqual(auto.mode, 'hybrid', 'auto uses hybrid when vectors are ready');

      state.embedMode = 'fail';
      const failed = await embIndexer.searchContent({ query: '上线', mode: 'hybrid' });
      assertEqual(failed.mode, 'local');
      assertIncludes(failed.degraded, '向量检索失败，已回退到本地全文检索：');
      assertEqual(failed.total, 1, 'BM25-only fallback');
      assertEqual(failed.items[0].mediaId, 'note_n1');
      assertEqual(failed.items[0].matchedBy[0], 'bm25');

      const autoFailed = await embIndexer.searchContent({ query: '上线' });
      assertEqual(autoFailed.mode, 'local');
      assertIncludes(autoFailed.degraded, '已回退到本地全文检索');

      status = await embIndexer.indexStatus();
      assert(status.index.lastError === null, 'search fallback is not recorded as a sync error');
    } finally {
      embIndexer.stop();
    }
  });

  // ------------------------------------------------------------------ service, route and tools
  state = makeState();
  state.embedMode = 'ok';
  embedCalls.length = 0;
  const store = makeStore({ IMA_CLIENT_ID: CLIENT_ID, IMA_API_KEY: API_KEY });
  const serviceConfig = {
    clientId: '',
    apiKey: '',
    indexDir: path.join(tmpRoot, 'idx-service'),
    syncEnabled: false,
    syncIntervalMinutes: 30,
    deepSyncHours: 24,
    embedding: { enabled: true, baseUrl: EMBED_BASE, model: 'mock-embed', dimensions: 4, batchSize: 10, timeoutMs: 5000 },
  };
  const editor = makeEditor({ ...serviceConfig });
  const ctx = makeCtx({ store, editor });
  service = createImaService(ctx, serviceConfig);
  registerImaRoute(ctx, serviceConfig, service);
  await trackState(service.indexer);
  assert(ctx.captured.route && typeof ctx.captured.route.fetch === 'function', 'route handler registered');
  const handler = ctx.captured.route.fetch;

  await check('route GET status masks credentials and reports embedding settings', async () => {
    const got = await callRoute(handler, null, { method: 'GET' });
    assertEqual(got.status, 200);
    assertEqual(got.json.ok, true);
    assertEqual(got.json.configured, true);
    assertEqual(got.json.writable, true);
    assertEqual(got.json.source, 'credentials');
    assertEqual(got.json.fields.clientId.configured, true);
    assertEqual(got.json.fields.clientId.masked, 'tes…t-id');
    assertEqual(got.json.fields.apiKey.configured, true);
    assert(got.json.fields.apiKey.masked === undefined, 'API key must never be masked/returned');
    assertNoSecret(got.json, [CLIENT_ID, API_KEY, 'test-client-id'], 'status response');

    const status = await callRoute(handler, { action: 'indexStatus' });
    assertEqual(status.status, 200);
    assertEqual(status.json.ok, true);
    assert(status.json.index, 'index object present');
    assert(status.json.settings, 'settings object present');
    assertEqual(status.json.settings.embedding.enabled, true);
    assertEqual(status.json.settings.embedding.model, 'mock-embed');
    assertEqual(status.json.settings.syncEnabled, false);
    assertEqual(status.json.index.available, true);
    assertEqual(status.json.index.docs.total, 0);
    assertNoSecret(status.json, [CLIENT_ID, API_KEY, EMBED_KEY], 'indexStatus response');
  });

  await check('startSync runs in the background and searchContent works through the route', async () => {
    const start = await callRoute(handler, { action: 'startSync', mode: 'quick' });
    assertEqual(start.status, 200);
    assertEqual(start.json.started, true);
    assertEqual(start.json.alreadyRunning, false);
    assertEqual(start.json.mode, 'quick');
    assert(start.json.index, 'startSync includes index status');

    const done = await waitForSyncDone(service);
    assertEqual(done.docs.indexed, 4);
    assertEqual(done.docs.skipped, 3);
    assertEqual(done.embedding.vectors, 4);
    assertEqual(done.lastSyncMode, 'quick');

    const local = await callRoute(handler, { action: 'searchContent', query: '部署', mode: 'local', limit: 5 });
    assertEqual(local.status, 200);
    assertEqual(local.json.mode, 'local');
    assertEqual(local.json.degraded, null);
    assertEqual(local.json.total, 2);
    const localIds = local.json.items.map((item) => item.mediaId).sort();
    assertEqual(JSON.stringify(localIds), JSON.stringify(['markdown_m1', 'note_n1']));
    const item = local.json.items.find((entry) => entry.mediaId === 'note_n1');
    assertEqual(item.knowledgeBaseId, KB1);
    assertEqual(item.title, '需求说明');
    assertIncludes(item.snippet, '部署');
    assertEqual(item.matchedBy[0], 'bm25');
    assert(typeof local.json.index.lastSyncAt === 'number', 'search reports index info');

    const hybrid = await callRoute(handler, { action: 'searchContent', query: '上线', mode: 'hybrid' });
    assertEqual(hybrid.status, 200);
    assertEqual(hybrid.json.mode, 'hybrid');
    assertEqual(hybrid.json.total, 3);
    const noteHit = hybrid.json.items.find((entry) => entry.mediaId === 'note_n1');
    assert(noteHit.matchedBy.includes('vector'), 'hybrid result includes vector match');
    const releaseHit = hybrid.json.items.find((entry) => entry.mediaId === 'markdown_m2');
    assertEqual(releaseHit.matchedBy.join(','), 'vector');
    assertNoSecret(hybrid.json, [CLIENT_ID, API_KEY, EMBED_KEY], 'searchContent response');

    const auto = await callRoute(handler, { action: 'searchContent', query: '数据库' });
    assertEqual(auto.status, 200);
    assertEqual(auto.json.mode, 'hybrid');
    const dbHit = auto.json.items.find((entry) => entry.mediaId === 'markdown_m2');
    assertEqual(dbHit.knowledgeBaseName, '第二个知识库');
  });

  await check('searchContent validates parameters and falls back to local when embeddings fail', async () => {
    await expectRouteError(handler, { action: 'searchContent', query: '' }, 400, 'query 不能为空');
    await expectRouteError(handler, { action: 'searchContent' }, 400, '缺少必填参数 query');
    await expectRouteError(handler, { action: 'searchContent', query: 'x', mode: 'magic' }, 400, 'mode 必须是 auto');
    await expectRouteError(handler, { action: 'searchContent', query: 'x', limit: 0 }, 400, 'limit 必须在 1 到 50 之间');
    await expectRouteError(handler, { action: 'searchContent', query: 'x', extra: true }, 400, '未知参数');
    await expectRouteError(handler, { action: 'searchContent', query: 'x'.repeat(201) }, 400, 'query 长度不能超过 200');

    state.embedMode = 'fail';
    try {
      const degraded = await callRoute(handler, { action: 'searchContent', query: '上线', mode: 'hybrid' });
      assertEqual(degraded.status, 200);
      assertEqual(degraded.json.mode, 'local');
      assertIncludes(degraded.json.degraded, '向量检索失败，已回退到本地全文检索：');
      assertEqual(degraded.json.total, 1);
      assertEqual(degraded.json.items[0].matchedBy[0], 'bm25');
    } finally {
      state.embedMode = 'ok';
    }
  });

  await check('embedding key is stored in credentials, masked, and used by testEmbedding', async () => {
    const saved = await callRoute(handler, { action: 'saveEmbeddingKey', apiKey: EMBED_KEY });
    assertEqual(saved.status, 200);
    assertEqual(saved.json.ok, true);
    assertEqual(saved.json.embedding.keyConfigured, true);
    assertEqual(saved.json.embedding.keySource, 'credentials');
    assertEqual(saved.json.embedding.keyMasked, 'emb…3456');
    assertEqual(store.values.get('IMA_EMBEDDING_API_KEY'), EMBED_KEY);
    assertNoSecret(saved.json, [EMBED_KEY], 'saveEmbeddingKey response');

    embedCalls.length = 0;
    const tested = await callRoute(handler, { action: 'testEmbedding' });
    assertEqual(tested.status, 200);
    assertEqual(tested.json.ok, true);
    assert(typeof tested.json.latencyMs === 'number', 'latency reported');
    assertEqual(tested.json.dimensions, 4);
    assertEqual(tested.json.model, 'mock-embed');
    assert(embedCalls.length >= 1, 'embedding endpoint called');
    const call = embedCalls[embedCalls.length - 1];
    assertIncludes(JSON.stringify(call.headers), `Bearer ${EMBED_KEY}`, 'testEmbedding sends the stored key');

    state.embedMode = 'fail';
    try {
      await expectRouteError(handler, { action: 'testEmbedding' }, 502, '测试向量模型失败：');
    } finally {
      state.embedMode = 'ok';
    }

    await expectRouteError(handler, { action: 'saveEmbeddingKey' }, 400, '缺少必填参数 apiKey');
    await expectRouteError(handler, { action: 'saveEmbeddingKey', apiKey: ' ' }, 400, 'apiKey 不能为空');

    const cleared = await callRoute(handler, { action: 'clearEmbeddingKey' });
    assertEqual(cleared.status, 200);
    assertEqual(cleared.json.embedding.keyConfigured, false);
    assertEqual(cleared.json.embedding.keySource, null);
    assertEqual(cleared.json.embedding.keyMasked, null);
    assertEqual(store.values.has('IMA_EMBEDDING_API_KEY'), false);
  });

  await check('saveSettings validates patches through configEditor', async () => {
    const before = JSON.parse(JSON.stringify(editor.current));
    const saved = await callRoute(handler, {
      action: 'saveSettings',
      syncEnabled: true,
      syncIntervalMinutes: 60,
      deepSyncHours: 12,
      embedding: { dimensions: 8, batchSize: 4 },
    });
    assertEqual(saved.status, 200);
    assertEqual(saved.json.ok, true);
    assertEqual(saved.json.saved, true);
    assertEqual(editor.calls.length, 1);
    assertEqual(editor.calls[0].entry.options.id, 'ima');
    assertEqual(editor.current.syncEnabled, true);
    assertEqual(Object.prototype.hasOwnProperty.call(editor.current, 'syncKnowledgeBaseIds'), false);
    assertEqual(editor.current.syncIntervalMinutes, 60);
    assertEqual(editor.current.deepSyncHours, 12);
    assertEqual(editor.current.embedding.dimensions, 8);
    assertEqual(editor.current.embedding.batchSize, 4);
    assertEqual(editor.current.embedding.enabled, before.embedding.enabled);
    assertEqual(editor.current.embedding.baseUrl, before.embedding.baseUrl);
    assertEqual(editor.current.indexDir, before.indexDir, 'unrelated config is preserved');

    await expectRouteError(handler, { action: 'saveSettings', syncIntervalMinutes: 1 }, 400, 'syncIntervalMinutes 必须是 5 到 1440');
    await expectRouteError(handler, { action: 'saveSettings', deepSyncHours: 200 }, 400, 'deepSyncHours 必须是 0 到 168');
    await expectRouteError(handler, { action: 'saveSettings' }, 400, '至少提供一个要保存的设置字段');
    await expectRouteError(handler, { action: 'saveSettings', apiKey: 'x' }, 400, '未知参数');
    await expectRouteError(handler, { action: 'saveSettings', embedding: { apiKey: 'x' } }, 400, 'embedding 不接受字段');
    await expectRouteError(
      handler,
      { action: 'saveSettings', embedding: { enabled: true, baseUrl: 'http://example.com/v1', model: 'm' } },
      400,
      'embedding.baseUrl 只支持 https 或本机回环地址的 http',
    );
    await expectRouteError(
      handler,
      { action: 'saveSettings', embedding: { enabled: true, baseUrl: '', model: '' } },
      400,
      '启用向量检索时必须填写 embedding.baseUrl',
    );

    const disabled = await callRoute(handler, { action: 'saveSettings', embedding: { enabled: false, baseUrl: '', model: '' } });
    assertEqual(disabled.status, 200);
    assertEqual(editor.current.embedding.enabled, false);
    assertEqual(editor.current.embedding.baseUrl, '');
    assertEqual(editor.current.embedding.model, '');

    const ctxNoEditor = makeCtx({ store, editor: null });
    const serviceNoEditor = createImaService(ctxNoEditor, serviceConfig);
    let error = null;
    try {
      await serviceNoEditor.saveSettings({ syncEnabled: true });
    } catch (caught) {
      error = caught;
    }
    assert(error && error.status === 400, 'no configEditor yields a 400 RequestError');
    assertIncludes(error.message, '不支持从界面保存插件配置');
  });

  await check('agent tools expose 11 ima_* tools including uploads, content search and sync', async () => {
    const tools = createImaTools(ctx, serviceConfig, { service });
    assertEqual(tools.length, 11);
    const names = tools.map((tool) => tool.name).sort();
    for (const expected of [
      'ima_search_knowledge_base',
      'ima_get_knowledge_base',
      'ima_get_knowledge_list',
      'ima_search_knowledge',
      'ima_get_media_info',
      'ima_get_note_content',
      'ima_get_addable_knowledge_base_list',
      'ima_import_urls',
      'ima_upload_file',
      'ima_search_content',
      'ima_sync_index',
    ]) {
      assert(names.includes(expected), `missing tool ${expected}`);
    }

    const searchTool = tools.find((tool) => tool.name === 'ima_search_content');
    const syncTool = tools.find((tool) => tool.name === 'ima_sync_index');
    assertEqual(searchTool.parameters.properties.mode.enum.join(','), 'auto,local,hybrid');
    assertEqual(syncTool.parameters.properties.mode.enum.join(','), 'quick,deep');
    assertEqual(syncTool.parameters.properties.rebuild.type, 'boolean');
    assertEqual(syncTool.parameters.properties.knowledge_base_ids.type, 'array');
    const scoped = await syncTool.execute({ knowledge_base_ids: [KB2] });
    assertEqual(scoped.result.knowledge_base_ids.join(), KB2);
    const rendered = searchTool.output.render({ query: '部署' }, { items: [{ mediaId: 'x' }] });
    assertEqual(rendered[0].type, 'text');
    assertIncludes(rendered[0].text, '"mediaId"');

    const result = await searchTool.execute({ query: '上线', mode: 'hybrid' });
    assertEqual(result.mode, 'hybrid');
    assertEqual(result.total, 3);

    let missingError = null;
    try {
      await searchTool.execute({});
    } catch (caught) {
      missingError = caught;
    }
    assert(missingError && String(missingError.message).includes('缺少必填参数 query'), 'missing query rejected');

    let modeError = null;
    try {
      await syncTool.execute({ mode: 'fast' });
    } catch (caught) {
      modeError = caught;
    }
    assert(modeError && String(modeError.message).includes('mode 必须是 quick 或 deep'), 'bad mode rejected');

    let typeError = null;
    try {
      await syncTool.execute({ mode: 'quick', rebuild: 'yes' });
    } catch (caught) {
      typeError = caught;
    }
    assert(typeError && String(typeError.message).includes('rebuild 必须是布尔值'), 'bad rebuild rejected');

    const synced = await syncTool.execute({ mode: 'quick' });
    assertEqual(synced.index.docs.indexed, 4);
    assertEqual(synced.index.docs.skipped, 3);
    assert(synced.settings, 'tool returns fresh index status');
  });

  await check('route rejects malformed requests and prototype-key actions', async () => {
    await expectRouteError(handler, { action: 'nope' }, 400, '未知操作：nope');
    await expectRouteError(handler, { action: '__proto__' }, 400, '未知操作：__proto__');
    await expectRouteError(handler, { action: 'constructor' }, 400, '未知操作：constructor');
    await expectRouteError(handler, { action: 'toString' }, 400, '未知操作：toString');
    await expectRouteError(handler, { action: 'startSync', mode: 'turbo' }, 400, 'mode 必须是 quick 或 deep');
    await expectRouteError(handler, { action: 'startSync', rebuild: 'yes' }, 400, 'rebuild 必须是布尔值');
    await expectRouteError(handler, { action: 'startSync', knowledgeBaseIds: [] }, 400, '非空');
    await expectRouteError(handler, { action: 'saveSettings', syncKnowledgeBaseIds: [' '] }, 400, '未知参数');
    await expectRouteError(handler, { action: 'indexStatus', foo: 1 }, 400, '不接受参数');

    const badJson = await handler(
      new Request('http://127.0.0.1/api/dsh-ima', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' }),
    );
    assertEqual(badJson.status, 400);
    assertIncludes(await badJson.text(), '请求体必须是合法的 JSON');
    const notObject = await callRoute(handler, ['status']);
    assertEqual(notObject.status, 400);
    assertIncludes(notObject.text, '请求体必须是 JSON 对象');
  });

  await check('importUrls stays validated and schedules a quick sync only after acceptance', async () => {
    await expectRouteError(handler, { action: 'importUrls', knowledgeBaseId: KB1, urls: [] }, 400, 'urls 必须包含 1 到 10 项');
    await expectRouteError(
      handler,
      { action: 'importUrls', knowledgeBaseId: KB1, urls: ['ftp://example.com/a'] },
      400,
      '只支持 http/https 链接',
    );
    const result = await callRoute(handler, {
      action: 'importUrls',
      knowledgeBaseId: KB1,
      urls: ['https://example.com/a', 'https://example.com/a'],
    });
    assertEqual(result.status, 400);
    assertIncludes(result.json.error, '重复链接');

    const ok = await callRoute(handler, {
      action: 'importUrls',
      knowledgeBaseId: KB1,
      urls: ['https://example.com/a'],
    });
    assertEqual(ok.status, 200);
    assertEqual(ok.json.submitted, 1);
    assert(ok.json.result, 'upstream result passed through');
  });

  await check('tracked workspaces add only explicit libraries and articles and report per-document status', async () => {
    state = makeState();
    state.embedMode = 'ok';
    embedCalls.length = 0;
    const apiStore = makeStore({ IMA_CLIENT_ID: CLIENT_ID, IMA_API_KEY: API_KEY });
    const apiConfig = {
      ...serviceConfig,
      indexDir: path.join(tmpRoot, 'idx-tracked-api'),
      syncEnabled: false,
    };
    const apiCtx = makeCtx({ store: apiStore, editor: makeEditor({ ...apiConfig }) });
    const apiService = createImaService(apiCtx, apiConfig);
    registerImaRoute(apiCtx, apiConfig, apiService);
    const apiHandler = apiCtx.captured.route.fetch;
    try {
      const initial = await callRoute(apiHandler, { action: 'knowledgeState' });
      assertEqual(initial.status, 200);
      assertEqual(initial.json.knowledgeBases.length, 0, 'fresh store starts without automatic libraries');
      assertEqual(initial.json.documents.length, 0, 'fresh store starts without automatic articles');
      assertEqual(initial.json.overview.total, 0);

      await expectRouteError(
        apiHandler,
        { action: 'addKnowledgeDocument', knowledgeBaseId: KB1, mediaId: 'note_n1' },
        400,
        '请先添加目标知识库',
      );
      await expectRouteError(
        apiHandler,
        { action: 'addKnowledgeBase', knowledgeBaseId: 'ima_kb_missing' },
        404,
        '未找到知识库',
      );

      const addedKb = await callRoute(apiHandler, { action: 'addKnowledgeBase', knowledgeBaseId: KB1 });
      assertEqual(addedKb.status, 200);
      assertEqual(addedKb.json.knowledgeBase.name, '测试知识库');
      assertEqual(addedKb.json.knowledgeBases.length, 1);
      assertEqual(addedKb.json.knowledgeBases[0].summary.total, 0);
      assertEqual(addedKb.json.documents.length, 0);

      await expectRouteError(
        apiHandler,
        { action: 'addKnowledgeDocument', knowledgeBaseId: KB1, mediaId: 'note_missing' },
        404,
        '找到该文章',
      );
      await expectRouteError(
        apiHandler,
        { action: 'addKnowledgeDocument', knowledgeBaseId: KB1, mediaId: 'folder_f1' },
        400,
        '仅支持添加文章',
      );

      const addedNote = await callRoute(apiHandler, {
        action: 'addKnowledgeDocument',
        knowledgeBaseId: KB1,
        mediaId: 'note_n1',
      });
      assertEqual(addedNote.status, 200);
      assertEqual(addedNote.json.document.mediaId, 'note_n1');
      assertEqual(addedNote.json.syncScheduled, false);
      assertEqual(addedNote.json.documents.length, 1);
      assertEqual(addedNote.json.documents[0].localStatus, 'pending');
      assertEqual(addedNote.json.documents[0].vectorStatus, 'none');

      const addedImage = await callRoute(apiHandler, {
        action: 'addKnowledgeDocument',
        knowledgeBaseId: KB1,
        mediaId: 'img_i1',
      });
      assertEqual(addedImage.status, 200);
      assertEqual(addedImage.json.documents.length, 2);
      assertEqual(addedImage.json.documents.find((doc) => doc.mediaId === 'img_i1').vectorStatus, 'not-applicable');

      const beforeSync = await callRoute(apiHandler, {
        action: 'searchContent',
        query: '部署',
        mode: 'local',
        limit: 5,
      });
      assertEqual(beforeSync.status, 200);
      assertEqual(beforeSync.json.total, 0);
      assertIncludes(beforeSync.json.hint, '已添加文章尚未同步');

      const started = await callRoute(apiHandler, { action: 'startSync', mode: 'quick' });
      assertEqual(started.status, 200);
      assertEqual(started.json.started, true);
      const done = await waitForSyncDone(apiService);
      assertEqual(done.docs.total, 2);
      assertEqual(done.docs.indexed, 1);
      assertEqual(done.docs.skipped, 1);
      assertEqual(done.embedding.vectors, 1);
      assertEqual(done.tracked.total, 2);
      assertEqual(done.tracked.synced, 1);
      assertEqual(done.tracked.skipped, 1);
      assertEqual(done.tracked.vectorized, 1);

      const afterSync = await callRoute(apiHandler, { action: 'knowledgeState' });
      assertEqual(afterSync.status, 200);
      const syncedNote = afterSync.json.documents.find((doc) => doc.mediaId === 'note_n1');
      const skippedImage = afterSync.json.documents.find((doc) => doc.mediaId === 'img_i1');
      assertEqual(syncedNote.localStatus, 'synced');
      assertEqual(syncedNote.indexStatus, 'indexed');
      assertEqual(syncedNote.vectorStatus, 'complete');
      assert(syncedNote.chunks > 0 && syncedNote.vectors === syncedNote.chunks);
      assertEqual(skippedImage.localStatus, 'skipped');
      assertEqual(skippedImage.vectorStatus, 'not-applicable');
      assertEqual(afterSync.json.knowledgeBases[0].summary.synced, 1);
      assertEqual(afterSync.json.knowledgeBases[0].summary.vectorized, 1);

      const trackedOnly = await callRoute(apiHandler, {
        action: 'searchContent',
        query: '阿里云',
        mode: 'local',
        limit: 5,
      });
      assertEqual(trackedOnly.status, 200);
      assertEqual(trackedOnly.json.total, 0, 'untracked article text must not be fetched or indexed');
      const noteSearch = await callRoute(apiHandler, {
        action: 'searchContent',
        query: '部署',
        mode: 'local',
        limit: 5,
      });
      assertEqual(noteSearch.status, 200);
      assertEqual(noteSearch.json.total, 1);
      assertEqual(noteSearch.json.items[0].mediaId, 'note_n1');

      const removedDoc = await callRoute(apiHandler, {
        action: 'removeKnowledgeDocument',
        knowledgeBaseId: KB1,
        mediaId: 'note_n1',
      });
      assertEqual(removedDoc.status, 200);
      assertEqual(removedDoc.json.removed, true);
      assertEqual(removedDoc.json.documents.length, 1);
      assertEqual(removedDoc.json.documents[0].mediaId, 'img_i1');
      const afterDocRemoval = await callRoute(apiHandler, { action: 'searchContent', query: '部署', mode: 'local' });
      assertEqual(afterDocRemoval.status, 200);
      assertEqual(afterDocRemoval.json.total, 0, 'removed article chunks must disappear immediately');

      const removedKb = await callRoute(apiHandler, { action: 'removeKnowledgeBase', knowledgeBaseId: KB1 });
      assertEqual(removedKb.status, 200);
      assertEqual(removedKb.json.removed, true);
      assertEqual(removedKb.json.knowledgeBases.length, 0);
      assertEqual(removedKb.json.documents.length, 0);
      const removedAgain = await callRoute(apiHandler, { action: 'removeKnowledgeBase', knowledgeBaseId: KB1 });
      assertEqual(removedAgain.status, 200);
      assertEqual(removedAgain.json.removed, false, 'removing a library is idempotent');
    } finally {
      apiService.indexer?.stop?.();
    }
  });

  await check('addAllKnowledgeDocuments selects every article in a tracked library recursively', async () => {
    state = makeState();
    const apiStore = makeStore({ IMA_CLIENT_ID: CLIENT_ID, IMA_API_KEY: API_KEY });
    const apiConfig = {
      ...serviceConfig,
      indexDir: path.join(tmpRoot, 'idx-tracked-bulk-api'),
      syncEnabled: false,
    };
    const apiCtx = makeCtx({ store: apiStore, editor: makeEditor({ ...apiConfig }) });
    const apiService = createImaService(apiCtx, apiConfig);
    registerImaRoute(apiCtx, apiConfig, apiService);
    const apiHandler = apiCtx.captured.route.fetch;
    try {
      await expectRouteError(
        apiHandler,
        { action: 'addAllKnowledgeDocuments', knowledgeBaseId: KB1 },
        400,
        '请先添加目标知识库',
      );

      const addedKb = await callRoute(apiHandler, { action: 'addKnowledgeBase', knowledgeBaseId: KB1 });
      assertEqual(addedKb.status, 200);

      const selected = await callRoute(apiHandler, {
        action: 'addAllKnowledgeDocuments',
        knowledgeBaseId: KB1,
      });
      assertEqual(selected.status, 200);
      assertEqual(selected.json.added, 6);
      assertEqual(selected.json.existing, 0);
      assertEqual(selected.json.total, 6);
      assertEqual(selected.json.syncScheduled, false);
      assertEqual(selected.json.documents.length, 6);
      assert(!selected.json.documents.some((doc) => doc.mediaId === 'folder_f1'), 'folders must not be tracked as documents');
      const nested = selected.json.documents.find((doc) => doc.mediaId === 'note_n2');
      assert(nested, 'articles inside subfolders must be selected');
      assertEqual(nested.folderPath, '设计文档');
      assert(!selected.json.documents.some((doc) => doc.mediaId === 'markdown_m2'), 'other libraries must remain untouched');

      const selectedAgain = await callRoute(apiHandler, {
        action: 'addAllKnowledgeDocuments',
        knowledgeBaseId: KB1,
      });
      assertEqual(selectedAgain.status, 200);
      assertEqual(selectedAgain.json.added, 0);
      assertEqual(selectedAgain.json.existing, 6);
      assertEqual(selectedAgain.json.total, 6);
      assertEqual(selectedAgain.json.documents.length, 6);
    } finally {
      apiService.indexer?.stop?.();
    }
  });

  service?.indexer?.stop?.();
}

run()
  .catch((error) => {
    failures.push({ name: 'unexpected test-runner error', error });
    console.error(error);
  })
  .finally(() => {
    clearInterval(keepAlive);
    try {
      service?.indexer?.stop?.();
    } catch {
      // ignore
    }
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    } catch {
      // Windows may keep a file handle briefly; the temp dir is harmless if left behind.
    }
    console.log(`\n${passed} passed, ${failures.length} failed`);
    if (failures.length > 0) {
      for (const failure of failures) console.error(`- ${failure.name}: ${failure.error?.message || failure.error}`);
      process.exitCode = 1;
    }
  });
