import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createImaTools } from '../lib/tools.js';
import { registerImaRoute } from '../lib/route.js';

const credFile = process.env.IMA_TEST_CREDENTIALS || path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), '.credentials.yaml');
const yaml = fs.readFileSync(credFile, 'utf8');
const refs = {};
{
  const m = yaml.match(/^refs:\s*\n((?:[ \t]+[^\n]*\n?)*)/m);
  assert.ok(m, 'refs section missing in credentials file');
  for (const line of m[1].split('\n')) {
    const mm = line.match(/^  ([A-Z0-9_]+):\s*(.*)$/);
    if (mm) refs[mm[1]] = mm[2].trim().replace(/^['"]|['"]$/g, '');
  }
}
assert.ok(refs.IMA_CLIENT_ID && refs.IMA_API_KEY, 'IMA credential refs missing');

const secrets = [refs.IMA_CLIENT_ID, refs.IMA_API_KEY];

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
      const v = values.get(ref);
      return { configured: true, source: 'file', writable: true, masked: `${v.slice(0, 4)}…${v.slice(-4)}` };
    },
    async set(ref, value) {
      values.set(ref, value);
    },
    async unset(ref) {
      values.delete(ref);
    },
  };
}

function makeCtx(credentials) {
  let route;
  const ctx = {
    get(name) {
      return name === 'credentials' ? credentials : undefined;
    },
    logger: { info: () => {}, error: (m) => console.error('[ctx.logger.error]', m) },
    connection: {
      fetch: {
        register(options) {
          route = options;
          return () => {};
        },
      },
    },
  };
  return { ctx, getRoute: () => route };
}

let passed = 0;
async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`ok ${passed} - ${name}`);
  } catch (error) {
    console.error(`FAIL - ${name}`);
    console.error(String(error?.stack || error));
    process.exitCode = 1;
    throw error;
  }
}

function assertNoSecrets(value, label) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  for (const secret of secrets) {
    assert.ok(!text.includes(secret), `${label} leaked a secret value`);
  }
}

async function callRoute(route, action, params = {}) {
  const request = {
    method: 'POST',
    async json() {
      return { action, ...params };
    },
  };
  const response = await route.fetch(request);
  const data = await response.json();
  return { status: response.status, data };
}

async function callGet(route) {
  const response = await route.fetch({ method: 'GET' });
  return { status: response.status, data: await response.json() };
}

async function expectError(route, action, params, status, includes) {
  const { status: gotStatus, data } = await callRoute(route, action, params);
  assert.equal(gotStatus, status, `expected HTTP ${status}, got ${gotStatus}: ${JSON.stringify(data)}`);
  assert.equal(data.ok, false);
  assert.ok(typeof data.error === 'string' && data.error.length > 0);
  if (includes) assert.ok(data.error.includes(includes), `error text mismatch: ${data.error}`);
  assertNoSecrets(data, `${action} error`);
  return data.error;
}

// ---- Route: status / credential management (mock store, no network) ----
{
  const store = makeStore({ IMA_CLIENT_ID: refs.IMA_CLIENT_ID, IMA_API_KEY: refs.IMA_API_KEY });
  const { ctx, getRoute } = makeCtx(store);
  registerImaRoute(ctx, {});
  const route = getRoute();
  assert.ok(route && route.path === '/api/dsh-ima');

  await check('GET status: configured from credentials store, masked, no secrets', async () => {
    const { status, data } = await callGet(route);
    assert.equal(status, 200);
    assert.equal(data.ok, true);
    assert.equal(data.configured, true);
    assert.equal(data.writable, true);
    assert.equal(data.source, 'credentials');
    assert.equal(data.fields.clientId.source, 'credentials');
    assert.equal(data.fields.clientId.masked, `${refs.IMA_CLIENT_ID.slice(0, 4)}…${refs.IMA_CLIENT_ID.slice(-4)}`);
    assert.equal(data.fields.apiKey.source, 'credentials');
    assert.ok(!('masked' in data.fields.apiKey));
    assert.equal(data.credentialRefs.clientId, 'IMA_CLIENT_ID');
    assert.equal(data.endpoint, 'https://ima.qq.com');
    assertNoSecrets(data, 'status');
  });

  await check('POST status rejects extra params', async () => {
    const { status, data } = await callRoute(route, 'status', { foo: 1 });
    assert.equal(status, 400);
    assert.ok(data.error.includes('不接受参数'), data.error);
  });

  await check('saveCredentials validation: empty / non-string / no fields', async () => {
    await expectError(route, 'saveCredentials', {}, 400, '至少填写');
    await expectError(route, 'saveCredentials', { clientId: '   ' }, 400, 'clientId 不能为空');
    await expectError(route, 'saveCredentials', { apiKey: 42 }, 400, 'apiKey 必须是字符串');
    await expectError(route, 'saveCredentials', { nope: 'x' }, 400, '未知参数');
  });

  await check('saveCredentials updates store and returns new status', async () => {
    const { status, data } = await callRoute(route, 'saveCredentials', { clientId: '  test-client-id  ' });
    assert.equal(status, 200);
    assert.equal(data.ok, true);
    assert.equal(store.values.get('IMA_CLIENT_ID'), 'test-client-id');
    assert.equal(data.status.fields.clientId.masked, 'test…t-id');
    assertNoSecrets(data, 'saveCredentials');
  });

  await check('clearCredentials unsets both refs and reports unconfigured', async () => {
    const before = await callRoute(route, 'status');
    assert.equal(before.data.configured, true);
    const { status, data } = await callRoute(route, 'clearCredentials');
    assert.equal(status, 200);
    assert.equal(data.ok, true);
    assert.equal(data.status.configured, false);
    assert.equal(data.status.source, null);
    assert.equal(data.status.fields.clientId.configured, false);
    assert.equal(data.status.fields.apiKey.configured, false);
    assert.equal(store.values.has('IMA_CLIENT_ID'), false);
    assert.equal(store.values.has('IMA_API_KEY'), false);
  });

  await check('saveCredentials when not writable returns 400', async () => {
    const { ctx: ctx2, getRoute: getRoute2 } = makeCtx(undefined);
    registerImaRoute(ctx2, {});
    const r2 = getRoute2();
    const st = await callGet(r2);
    assert.equal(st.data.configured, false);
    assert.equal(st.data.writable, false);
    const err = await expectError(r2, 'saveCredentials', { clientId: 'x' }, 400, '不支持写入凭据存储');
    assert.ok(err.length < 300);
  });
}

// ---- Route: real API (read-only) ----
const store = makeStore({ IMA_CLIENT_ID: refs.IMA_CLIENT_ID, IMA_API_KEY: refs.IMA_API_KEY });
const { ctx, getRoute } = makeCtx(store);
registerImaRoute(ctx, {});
const route = getRoute();
const LIVE_KB = process.env.IMA_TEST_KB_ID || '';
let kb;
let prd;
let md;
let img;

await check('testConnection returns latency', async () => {
  const { status, data } = await callRoute(route, 'testConnection');
  assert.equal(status, 200, JSON.stringify(data));
  assert.equal(data.ok, true);
  assert.equal(data.reachable, true);
  assert.ok(Number.isFinite(data.latencyMs) && data.latencyMs >= 0);
  assertNoSecrets(data, 'testConnection');
});

await check('listKnowledgeBases lists all and filters by name', async () => {
  const all = await callRoute(route, 'listKnowledgeBases', { limit: 20 });
  assert.equal(all.status, 200, JSON.stringify(all.data));
  assert.ok(Array.isArray(all.data.items) && all.data.items.length >= 1);
  assert.equal(typeof all.data.isEnd, 'boolean');
  kb = all.data.items[0];
  assert.ok(kb && typeof kb.id === 'string' && kb.name);
  const filtered = await callRoute(route, 'listKnowledgeBases', { query: kb.name });
  assert.ok(filtered.data.items.some((item) => item.id === kb.id), JSON.stringify(filtered.data));
  assertNoSecrets(all.data, 'listKnowledgeBases');
});

if (LIVE_KB) {
  await check('listKnowledge root and folder produce items and path', async () => {
    const root = await callRoute(route, 'listKnowledge', { knowledgeBaseId: LIVE_KB });
    assert.equal(root.status, 200, JSON.stringify(root.data));
    assert.ok(Array.isArray(root.data.items));
    assert.ok(root.data.path.some((p) => p.id === LIVE_KB) || root.data.path.length === 0, JSON.stringify(root.data.path));
    const folder = root.data.items.find((item) => item.type === 99);
    prd = root.data.items.find((item) => item.type === 11 && /PRD/.test(item.title)) || root.data.items.find((item) => item.type === 11);
    md = root.data.items.find((item) => item.type === 7);
    img = root.data.items.find((item) => item.type === 9);
    if (folder) {
      const sub = await callRoute(route, 'listKnowledge', { knowledgeBaseId: LIVE_KB, folderId: folder.id });
      assert.equal(sub.status, 200, JSON.stringify(sub.data));
      assert.ok(sub.data.path.length >= 2, JSON.stringify(sub.data.path));
      assert.equal(sub.data.path[sub.data.path.length - 1].id, folder.id);
      if (!img) img = sub.data.items.find((item) => item.type === 9);
    }
    assertNoSecrets(root.data, 'listKnowledge');
  });

  await check('searchKnowledge validates query and returns a list', async () => {
    const query = process.env.IMA_TEST_QUERY || '架构';
    const res = await callRoute(route, 'searchKnowledge', { knowledgeBaseId: LIVE_KB, query });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    assert.ok(Array.isArray(res.data.items));
    assert.ok(res.data.items.every((item) => typeof item.id === 'string' && item.id.length > 0));
    await expectError(route, 'searchKnowledge', { knowledgeBaseId: LIVE_KB }, 400, '缺少必填参数 query');
    await expectError(route, 'searchKnowledge', { knowledgeBaseId: LIVE_KB, query: '   ' }, 400, 'query 不能为空');
    await expectError(route, 'searchKnowledge', { knowledgeBaseId: '   ', query: 'x' }, 400, 'knowledgeBaseId 不能为空');
  });

  await check('readMedia note returns full text, markdown returns source, image returns url', async () => {
    let tested = 0;
    if (prd) {
      tested += 1;
      const note = await callRoute(route, 'readMedia', { mediaId: prd.id });
      assert.equal(note.status, 200, JSON.stringify(note.data));
      assert.equal(note.data.kind, 'note');
      assert.equal(typeof note.data.content, 'string');
      assert.ok(note.data.content.length > 100, `note length=${note.data.content.length}`);
      assert.equal(note.data.length, note.data.content.length);
      assert.equal(note.data.truncated, false);
      assertNoSecrets(note.data, 'readMedia note');
    }
    if (md) {
      tested += 1;
      const markdown = await callRoute(route, 'readMedia', { mediaId: md.id });
      assert.equal(markdown.status, 200, JSON.stringify(markdown.data));
      assert.equal(markdown.data.kind, 'markdown');
      assert.ok(markdown.data.content.length > 100, `markdown length=${markdown.data.content.length}`);
      assert.equal(markdown.data.truncated, false);
      assertNoSecrets(markdown.data, 'readMedia markdown');
    }
    if (img) {
      tested += 1;
      const image = await callRoute(route, 'readMedia', { mediaId: img.id });
      assert.equal(image.status, 200, JSON.stringify(image.data));
      assert.equal(image.data.kind, 'image');
      assert.ok(image.data.url.startsWith('https://'));
      assert.ok(!('content' in image.data));
    }
    if (!tested) console.log('  (configured knowledge base has no readable note/markdown/image item; readMedia checks skipped)');
  });
} else {
  console.log('  [skip] knowledge-base specific live checks: set IMA_TEST_KB_ID to a knowledge base id');
}

await check('readMedia unknown id yields a safe upstream error', async () => {
  const err = await expectError(route, 'readMedia', { mediaId: 'note_does_not_exist' }, 502, 'ima 接口错误');
  assert.ok(err.includes('request_id') || err.includes('220004'), err);
});

await check('addableKnowledgeBases returns addable list', async () => {
  const res = await callRoute(route, 'addableKnowledgeBases');
  assert.equal(res.status, 200, JSON.stringify(res.data));
  assert.ok(Array.isArray(res.data.items) && res.data.items.length >= 1);
  assert.ok(res.data.items.every((item) => typeof item.id === 'string' && item.name));
  assertNoSecrets(res.data, 'addableKnowledgeBases');
});

await check('importUrls validates inputs without writing', async () => {
  await expectError(route, 'importUrls', { knowledgeBaseId: 'x', urls: [] }, 400, '1 到 10 项');
  await expectError(route, 'importUrls', { knowledgeBaseId: 'x', urls: ['ftp://a.com'] }, 400, '只支持 http/https');
  await expectError(route, 'importUrls', { knowledgeBaseId: 'x', urls: ['https://a.com', 'https://a.com'] }, 400, '重复链接');
  await expectError(route, 'importUrls', { knowledgeBaseId: 'x', urls: ['not a url'] }, 400, '不是合法的 URL');
  await expectError(route, 'importUrls', { urls: ['https://a.com'] }, 400, '缺少必填参数 knowledgeBaseId');
  // Inexistent KB: if the API somehow accepted it, this would be a write; it should fail upstream.
  const { status, data } = await callRoute(route, 'importUrls', {
    knowledgeBaseId: 'ima_kb_this_id_does_not_exist_000',
    urls: ['https://example.com/'],
  });
  assert.ok(status >= 400 && data.ok === false, `unexpected import result: ${status} ${JSON.stringify(data)}`);
  assertNoSecrets(data, 'importUrls');
});

// ---- Route: malformed requests ----
await check('route rejects malformed requests / unknown actions', async () => {
  const badJson = await route.fetch({ method: 'POST', async json() { throw new Error('bad'); } });
  assert.equal(badJson.status, 400);
  assert.ok((await badJson.json()).error.includes('JSON'));
  const arrayBody = await route.fetch({ method: 'POST', async json() { return []; } });
  assert.equal(arrayBody.status, 400);
  const noAction = await callRoute(route, '');
  assert.equal(noAction.status, 400);
  const unknown = await callRoute(route, 'nope');
  assert.equal(unknown.status, 400);
  assert.ok(unknown.data.error.includes('未知操作'));
  for (const protoAction of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
    const res = await callRoute(route, protoAction);
    assert.equal(res.status, 400, `${protoAction} must be rejected as unknown action`);
    assert.ok(res.data.error.includes('未知操作'), res.data.error);
  }
  const put = await route.fetch({ method: 'PUT' });
  assert.equal(put.status, 405);
});

// ---- Tools: credential resolution via DSH store ----
await check('agent tools resolve credentials from DSH store and work', async () => {
  const { ctx: toolCtx } = makeCtx(makeStore({ IMA_CLIENT_ID: refs.IMA_CLIENT_ID, IMA_API_KEY: refs.IMA_API_KEY }));
  const tools = createImaTools(toolCtx, {});
  assert.equal(tools.length, 11);
  for (const name of ['ima_search_content', 'ima_sync_index', 'ima_upload_file']) {
    assert.ok(tools.some((tool) => tool.name === name), `missing tool ${name}`);
  }
  const search = tools.find((tool) => tool.name === 'ima_search_knowledge_base');
  const result = await search.execute({ limit: 3 }, {});
  assert.ok(Array.isArray(result.info_list));
  assert.ok(result.info_list.length >= 1);
  assertNoSecrets(result, 'ima_search_knowledge_base');
});

await check('agent tools report missing credentials clearly', async () => {
  const { ctx: toolCtx } = makeCtx(makeStore({}));
  const tools = createImaTools(toolCtx, {});
  const search = tools.find((tool) => tool.name === 'ima_search_knowledge_base');
  await assert.rejects(
    () => search.execute({ query: 'project' }, {}),
    (error) => error.message.includes('未配置 ima 凭证') && error.message.includes('agent-interface'),
  );
});

console.log(`\nAll ${passed} checks passed.`);
