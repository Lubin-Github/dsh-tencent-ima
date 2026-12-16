import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { createImaService } from '../lib/service.js';

test('readMedia previews PDFs and text files, supports markdown/images, and rejects unsupported DOCX', async () => {
  const originalFetch = globalThis.fetch;
  const indexDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ima-media-'));
  const signedText = 'https://files.test/skills.txt';
  const signedPdf = 'https://files.test/manual.pdf';
  let textRequestHeaders = null;
  const items = {
    'pdf_1': { mediaType: 1, url: signedPdf },
    'txt_1': { mediaType: 13, url: signedText },
    'md_1': { mediaType: 7, url: 'https://files.test/guide.md' },
    'img_1': { mediaType: 9, url: 'https://files.test/chart.png' },
    'word_1': { mediaType: 3, url: 'https://files.test/manual.docx' },
  };

  globalThis.fetch = async (url, init = {}) => {
    const address = String(url);
    if (address.endsWith('/get_media_info')) {
      const mediaId = JSON.parse(String(init.body || '{}')).media_id;
      const item = items[mediaId];
      return new Response(JSON.stringify({
        code: 0,
        data: {
          media_type: item?.mediaType,
          url_info: item ? {
            url: item.url,
            headers: { 'x-ima-sign': 'test-signature', Authorization: 'must-not-forward' },
          } : null,
        },
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (address === signedText) {
      textRequestHeaders = init.headers;
      return new Response('# 标题\n\n纯文本内容', { status: 200 });
    }
    if (address === 'https://files.test/guide.md') {
      return new Response('# 指南\n\n![示意图](https://files.test/chart.png)', { status: 200 });
    }
    throw new Error(`unexpected fetch: ${address}`);
  };

  const service = createImaService({}, {
    clientId: 'offline-test-client',
    apiKey: 'offline-test-key',
    syncEnabled: false,
    indexDir,
  });
  try {
    assert.deepEqual(await service.readMedia({ mediaId: 'pdf_1' }), { kind: 'pdf', url: signedPdf });
    const text = await service.readMedia({ mediaId: 'txt_1' });
    assert.equal(text.kind, 'text');
    assert.equal(text.content, '# 标题\n\n纯文本内容');
    assert.equal(textRequestHeaders['x-ima-sign'], 'test-signature');
    assert.equal(textRequestHeaders.Authorization, undefined);
    const markdown = await service.readMedia({ mediaId: 'md_1' });
    assert.equal(markdown.kind, 'markdown');
    assert.equal(markdown.content, '# 指南\n\n![示意图](https://files.test/chart.png)');
    assert.deepEqual(await service.readMedia({ mediaId: 'img_1' }), { kind: 'image', url: 'https://files.test/chart.png' });
    assert.equal((await service.readMedia({ mediaId: 'word_1' })).kind, 'unsupported');
  } finally {
    service.indexer?.stop?.();
    globalThis.fetch = originalFetch;
    fs.rmSync(indexDir, { recursive: true, force: true });
  }
});
