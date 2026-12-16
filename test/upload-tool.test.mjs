import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { createImaTools } from '../lib/tools.js';

const args = { file_path: 'docs/test.pdf', knowledge_base_id: 'kb' };
const cwd = path.resolve('mock-workspace');

function fixture() {
  const controller = new AbortController();
  const exec = { agent: { session: {} }, signal: controller.signal };
  const uploads = [];
  const reads = [];
  const fs = {
    resolve: (file, options) => path.resolve(options.cwd || cwd, file),
    processPath: (file) => file,
    contains: (root, target) => root === cwd && target.startsWith(root + path.sep),
    stat: () => ({ type: 'file', size: 3 }),
    readBytes(target, signal, limit) {
      reads.push({ target, signal, limit });
      return Uint8Array.of(4, 0, 128, 255, 9).subarray(1, 4);
    },
  };
  const workingDirectory = {
    ensure(agent) { assert.equal(agent, exec.agent); return cwd; },
    host: () => undefined,
  };
  const ctx = { get: (key) => ({ fs, workingDirectory })[key] };
  const service = { uploadFile(file) { uploads.push(file); return { mediaId: 'uploaded' }; } };
  const tool = createImaTools(ctx, {}, { service }).find((item) => item.name === 'ima_upload_file');
  return { tool, fs, exec, controller, workingDirectory, uploads, reads };
}

test('uploads only the bounded binary view and basename to the specified folder', async () => {
  const { tool, exec, uploads, reads } = fixture();
  assert.deepEqual(await tool.execute({ ...args, folder_id: 'folder' }, exec), { mediaId: 'uploaded' });
  assert.deepEqual(reads, [{ target: path.resolve(cwd, args.file_path), signal: exec.signal, limit: 3 }]);
  assert.deepEqual(uploads, [{ knowledgeBaseId: 'kb', folderId: 'folder', name: 'test.pdf', bytes: Buffer.from([0, 128, 255]) }]);
});

test('rejects host paths, traversal, alternate streams and links escaping the workspace before reading', async () => {
  const { tool, exec, fs, uploads, reads } = fixture();
  for (const file_path of ['/etc/file.pdf', 'C:\\file.pdf', 'C:file.pdf', '../file.pdf', 'doc\\..\\file.pdf', 'doc:stream.pdf', '\\\\host\\file.pdf']) {
    await assert.rejects(tool.execute({ ...args, file_path }, exec), /相对路径/);
  }
  fs.resolve = (file) => file === cwd ? cwd : cwd + '-outside/file.pdf';
  await assert.rejects(tool.execute(args, exec), /不在当前工作区/);
  assert.equal(reads.length + uploads.length, 0);
});

test('no host fallback for missing sessions, remote execution, denials, or aborts', async () => {
  const { tool, exec, fs, controller, workingDirectory, uploads } = fixture();
  await assert.rejects(tool.execute(args), /会话/);
  await assert.rejects(tool.execute(args, { ...exec, host: { id: 'remote' } }), /本地/);
  workingDirectory.host = () => ({ id: 'remote' });
  await assert.rejects(tool.execute(args, exec), /本地/);
  workingDirectory.host = () => undefined;
  fs.readBytes = () => { throw new Error('FS_SANDBOX_DENIED'); };
  await assert.rejects(tool.execute(args, exec), /FS_SANDBOX_DENIED/);
  fs.readBytes = () => new Uint8Array(1);
  await assert.rejects(tool.execute(args, exec), /大小发生变化/);
  fs.readBytes = () => { controller.abort(); return new Uint8Array(3); };
  await assert.rejects(tool.execute(args, exec), { name: 'AbortError' });
  assert.equal(uploads.length, 0);
});

test('directories and oversized files fail before allocating a buffer', async () => {
  const { tool, exec, fs, reads, uploads } = fixture();
  fs.stat = () => ({ type: 'directory' });
  await assert.rejects(tool.execute(args, exec), /普通文件/);
  fs.stat = () => ({ type: 'file', size: 201 * 1024 * 1024 });
  await assert.rejects(tool.execute(args, exec));
  assert.equal(reads.length + uploads.length, 0);
});
