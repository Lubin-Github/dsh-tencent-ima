import assert from 'node:assert/strict';
import { test } from 'node:test';
import { uploadFile, validateFile, UploadError, MAX_UPLOAD_BYTES } from '../lib/upload.js';

const config = { clientId: 'mock-id', apiKey: 'mock-api-key' };
const file = { name: '测试.MD', knowledgeBaseId: 'kb1', folderId: 'f1', bytes: Buffer.from('Hi!') };
const credential = {
  bucket_name: 'bucket-123', region: 'ap-shanghai', cos_key: 'files/hello world.md',
  secret_id: 'mock-id-123', secret_key: 'mock-secret', token: 'mock-token',
  start_time: 1900000000, expired_time: 1900003600,
};

function mock(t, override = {}) {
  const calls = [];
  t.mock.method(Date, 'now', () => 1900000001000);
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const step = options.method === 'PUT' ? 'cos' : url.split('/').pop();
    calls.push({ step, url, ...options, body: step === 'cos' ? options.body : JSON.parse(options.body) });
    if (Object.hasOwn(override, step)) return override[step]();
    if (step === 'cos') return new Response(null, { status: 200 });
    const data = {
      check_repeated_names: { results: [{ name: file.name, is_repeated: false }] },
      create_media: { media_id: 'm1', cos_credential: credential },
      add_knowledge: { media_id: 'm1' },
    }[step];
    return Response.json({ code: 0, data });
  });
  return calls;
}

test('file validation rejects paths, empty files, unsupported formats, oversized files and fake images before requests', async (t) => {
  const calls = mock(t);
  for (const name of ['a/b.md', 'a\\b.md', '.txt', 'file.mp4', 'bad\r.txt', 'a'.repeat(1024) + '.txt']) {
    assert.throws(() => validateFile(name, 10), UploadError);
  }
  for (const [ext, limit] of [['xlsx', 10], ['jpeg', 30], ['epub', 50], ['pdf', 200]]) {
    validateFile(`a.${ext}`, limit * 1024 ** 2);
    assert.throws(() => validateFile(`a.${ext}`, limit * 1024 ** 2 + 1), { status: 400 });
  }
  assert.equal(MAX_UPLOAD_BYTES, 200 * 1024 ** 2);
  assert.throws(() => validateFile('a.txt', 0), { status: 400 });
  await assert.rejects(uploadFile({}, config, { ...file, name: 'fake.png' }), { status: 400 });
  assert.equal(calls.length, 0);
});

test('uploads original bytes to COS and links the file to the exact folder', async (t) => {
  const calls = mock(t);
  const result = await uploadFile({}, config, file);
  assert.deepEqual(result, { name: file.name, mediaId: 'm1', mediaType: 7, size: 3 });
  assert.deepEqual(calls.map((x) => x.step), ['check_repeated_names', 'create_media', 'cos', 'add_knowledge']);
  assert(calls.every((x) => x.redirect === 'error'));
  const [check, create, cos, add] = calls;
  assert.deepEqual(check.body, { knowledge_base_id: 'kb1', folder_id: 'f1', params: [{ name: file.name, media_type: 7 }] });
  assert.deepEqual(create.body, { knowledge_base_id: 'kb1', file_name: file.name, file_ext: 'md', file_size: 3, content_type: 'text/markdown' });
  assert.equal(cos.url, 'https://bucket-123.cos.ap-shanghai.myqcloud.com/files/hello%20world.md');
  assert.equal(cos.body, file.bytes);
  assert.equal(cos.headers['x-cos-security-token'], credential.token);
  assert.equal(cos.headers['x-cos-forbid-overwrite'], 'true');
  assert.equal(cos.headers['ima-openapi-apikey'], undefined);
  assert.equal(cos.headers.authorization, 'q-sign-algorithm=sha1&q-ak=mock-id-123&q-sign-time=1900000000;1900003600' +
    '&q-key-time=1900000000;1900003600&q-header-list=content-length;host&q-url-param-list=' +
    '&q-signature=d4a6037949430b370cc6a91155308fa048f9c5e6');
  assert.deepEqual(add.body, { knowledge_base_id: 'kb1', folder_id: 'f1', title: file.name, media_id: 'm1', media_type: 7,
    file_info: { cos_key: credential.cos_key, file_name: file.name, file_size: 3 } });
});

test('concurrent duplicate in root is blocked and lock released on success', async (t) => {
  const calls = mock(t);
  const root = { ...file, folderId: undefined };
  const first = uploadFile({}, config, root);
  await assert.rejects(uploadFile({}, config, { ...root, folderId: 'kb1' }), { status: 409 });
  await first;
  assert(calls.every((x) => !('folder_id' in x.body)));
  await uploadFile({}, config, root);
  assert.equal(calls.length, 8);
});

for (const [label, step, reply, status] of [
  ['duplicate', 'check_repeated_names', () => Response.json({ code: 0, data: { results: [{ name: file.name, is_repeated: true }] } }), 409],
  ['missing duplicate verdict', 'check_repeated_names', () => Response.json({ code: 0, data: { results: [] } }), 502],
  ['untrusted COS host', 'create_media', () => Response.json({ code: 0, data: { media_id: 'm', cos_credential: { ...credential, region: 'host.invalid/' } } }), 502],
  ['expired temporary key', 'create_media', () => Response.json({ code: 0, data: { media_id: 'm', cos_credential: { ...credential, expired_time: 1900000001 } } }), 502],
  ['COS rejection', 'cos', () => new Response('mock-secret', { status: 403 }), 502],
  ['COS transport error', 'cos', () => { throw new Error('mock-token'); }, 502],
  ['no success code', 'add_knowledge', () => Response.json({ data: { media_id: 'm1' } }), 502],
  ['upstream rejection', 'add_knowledge', () => Response.json({ code: 110030, msg: 'mock-api-key' }), 502],
]) {
  test(`${label}: fail closed and redact upstream data`, async (t) => {
    const calls = mock(t, { [step]: reply });
    await assert.rejects(uploadFile({}, config, file), (error) => {
      assert(error instanceof UploadError);
      assert.equal(error.status, status);
      assert.doesNotMatch(error.message, /mock-|files\//);
      return true;
    });
    assert.equal(calls.at(-1).step, step);
  });
}
