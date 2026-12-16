import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerUploadRoute, UPLOAD_PATH } from '../lib/route.js';
import { RequestError } from '../lib/service.js';
import { createIndexer } from '../lib/indexer.js';

const name = '中文 + 20%.md';
const bytes = Buffer.from([0x00, 0xff, 0x80, 0x20]);
function request(headers = {}, body = bytes) {
  return new Request(`http://localhost${UPLOAD_PATH}`, {
    method: 'POST', duplex: 'half', body,
    headers: {
      'content-type': 'application/octet-stream',
      'x-ima-name': encodeURIComponent(name),
      'x-ima-kb': encodeURIComponent('kb+1'),
      ...headers,
    },
  });
}

function capture(uploadFile) {
  const ctx = { connection: { fetch: { register: (route) => route } } };
  const route = registerUploadRoute(ctx, { uploadFile });
  assert.equal(route.path, '/api/dsh-ima/upload');
  assert.equal(route.requestBody, 'streaming');
  assert.deepEqual(route.methods, ['POST']);
  return route.fetch;
}

test('binary upload preserves bytes, decodes the folder and limits response fields', async () => {
  const calls = [];
  const handle = capture(async (params) => {
    calls.push(params);
    return { name, mediaId: 'm1', syncScheduled: true, privateValue: 'hidden' };
  });
  const stream = new ReadableStream({ start(c) {
    c.enqueue(bytes.subarray(0, 1));
    c.enqueue(bytes.subarray(1));
    c.close();
  } });
  const response = await handle(request({ 'x-ima-folder': 'folder%2B1' }, stream));
  assert.deepEqual(await response.json(), { ok: true, name, mediaId: 'm1', syncScheduled: true });
  assert.deepEqual(calls[0], { name, knowledgeBaseId: 'kb+1', folderId: 'folder+1', bytes });
  assert.equal((await handle(request({ 'content-length': String(bytes.length) }))).status, 200);
  assert.equal(calls[1].folderId, '');
});

test('malformed metadata, empty, truncated and oversized uploads stop before the service', async () => {
  let calls = 0;
  const handle = capture(() => { calls++; });
  for (const [req, status] of [
    [request({ 'content-type': 'application/json' }), 415],
    [request({ 'x-ima-name': '%ZZ' }), 400],
    [request({ 'x-ima-kb': '' }), 400],
    [request({ 'x-ima-name': '..%2Ffoo.md' }), 400],
    [request({}, Buffer.alloc(0)), 400],
    [request({ 'content-length': '5' }), 400],
    [request({ 'content-length': '3' }), 400],
    [request({ 'content-length': '209715201' }), 413],
    [request({}, Buffer.alloc(10 * 1024 ** 2 + 1)), 400],
  ]) {
    const response = await handle(req);
    assert.equal(response.status, status);
    assert.equal((await response.json()).ok, false);
  }
  assert.equal(calls, 0);
});

test('concurrent request receives 429, upload slot is released on errors and secrets stay local', async () => {
  let first = true;
  const handle = capture(async () => {
    if (first) {
      first = false;
      throw new RequestError(409, '重名');
    }
    throw new Error('private-upload-details');
  });
  const pending = handle(request());
  assert.equal((await handle(request())).status, 429);
  assert.equal((await pending).status, 409);
  const failed = await handle(request());
  assert.equal(failed.status, 500);
  assert(!JSON.stringify(await failed.json()).includes('private-upload-details'));
});

test('upload follow-up respects sync scope and shutdown', () => {
  const disabled = createIndexer({}, { syncEnabled: false });
  const scoped = createIndexer({}, { syncKnowledgeBaseIds: ['kb1'] });
  assert.equal(disabled.scheduleSoon(800, 'kb1'), false);
  assert.equal(scoped.scheduleSoon(800, 'kb2'), false);
  assert.equal(scoped.scheduleSoon(800, 'kb1'), true);
  scoped.stop();
  disabled.stop();
  assert.equal(scoped.scheduleSoon(800, 'kb1'), false);
});
