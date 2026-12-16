import { createHash, createHmac } from 'node:crypto';
import { imaRequest, MissingCredentialsError, WIKI_PREFIX } from './ima-api.js';

// ima-skills 1.1.10: knowledge-base/scripts/preflight-check.cjs
const formats = new Map([
  ['pdf', [1, 'application/pdf', 200]],
  ['doc', [3, 'application/msword', 200]],
  ['docx', [3, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 200]],
  ['ppt', [4, 'application/vnd.ms-powerpoint', 200]],
  ['pptx', [4, 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 200]],
  ['xls', [5, 'application/vnd.ms-excel', 10]],
  ['xlsx', [5, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 10]],
  ['csv', [5, 'text/csv', 10]],
  ['md', [7, 'text/markdown', 10]],
  ['markdown', [7, 'text/markdown', 10]],
  ['png', [9, 'image/png', 30]],
  ['jpg', [9, 'image/jpeg', 30]],
  ['jpeg', [9, 'image/jpeg', 30]],
  ['webp', [9, 'image/webp', 30]],
  ['txt', [13, 'text/plain', 10]],
  ['xmind', [14, 'application/x-xmind', 10]],
  ['mp3', [15, 'audio/mpeg', 200]],
  ['m4a', [15, 'audio/x-m4a', 200]],
  ['wav', [15, 'audio/wav', 200]],
  ['aac', [15, 'audio/aac', 200]],
  ['html', [20, 'text/html', 10]],
  ['epub', [21, 'application/epub+zip', 50]],
]);

export const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;

export class UploadError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'UploadError';
    this.status = status;
  }
}

function failure(status, message) {
  return new UploadError(status, message);
}

export function validateFile(name, size) {
  const dot = typeof name === 'string' ? name.lastIndexOf('.') : -1;
  if (dot < 1 || name !== name.trim() || name.length > 1024 || /[\\/:\x00-\x1f\x7f]/u.test(name) ||
      !/[^.\s]/.test(name.slice(0, dot))) {
    throw failure(400, '请提供原始文件名（含扩展名，不含目录，最长 1024 个字符）。');
  }
  const ext = name.slice(dot + 1).toLowerCase();
  const format = formats.get(ext);
  if (!format) throw failure(400, 'ima 不支持上传此文件格式。');
  const [mediaType, contentType, maxMiB] = format;
  if (!Number.isSafeInteger(size) || size <= 0) throw failure(400, '文件大小无效或文件为空。');
  if (size > maxMiB * 1024 * 1024) throw failure(400, `此类型文件大小不能超过 ${maxMiB} MB。`);
  return { mediaType, contentType, ext };
}

function imageType(bytes) {
  if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  if (bytes.subarray(0, 3).toString('hex') === 'ffd8ff') return 'image/jpeg';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

async function request(ctx, config, endpoint, body) {
  try {
    return await imaRequest(ctx, config, { prefix: WIKI_PREFIX, endpoint, body, requireSuccessCode: true });
  } catch (error) {
    if (error instanceof MissingCredentialsError) throw failure(400, error.message);
    // Upstream errors may echo request metadata or temporary credentials.
    const code = /^ima 接口错误 \[(\d{1,8}|HTTP_\d{3})\]/u.exec(error.message)?.[1];
    const reason = code === '110030' ? '请确认目标知识库的写入权限。' :
      code === '110021' ? '请求过于频繁，请稍后重试。' :
      endpoint === 'add_knowledge' ? '请先检查目标目录，确认是否已添加。' : '请检查网络与 ima 配置。';
    throw failure(502, `ima ${endpoint} 失败${code ? `（${code}）` : ''}。${reason}`);
  }
}

function validText(value) {
  return typeof value === 'string' && value.trim() !== '' && !/[\x00-\x1f\x7f]/u.test(value);
}

async function putObject(credential, contentType, bytes) {
  const { bucket_name: bucket, region, cos_key: key, secret_id: id, secret_key: secret, token,
    start_time: start, expired_time: end } = credential ?? {};
  const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  if (![bucket, region, key, id, secret, token].every(validText) || !label.test(bucket) || !label.test(region) ||
      !/^[A-Za-z0-9_-]+$/.test(id) || key.includes('\\') || key.split('/').some((part) => !part || part === '.' || part === '..') ||
      !/^\d{1,10}$/.test(String(start)) || !/^\d{1,10}$/.test(String(end)) || Number(start) >= Number(end) ||
      Number(end) <= Date.now() / 1000) {
    throw failure(502, 'ima 返回的临时上传凭证无效或已过期。');
  }
  const host = `${bucket}.cos.${region}.myqcloud.com`;
  // COS PUT Object signs the original key; URL-encode path segments only for transport.
  const time = `${start};${end}`;
  const hmac = (k, value) => createHmac('sha1', k).update(value).digest('hex');
  const canonical = `put\n/${key}\n\ncontent-length=${bytes.length}&host=${host}\n`;
  const digest = createHash('sha1').update(canonical).digest('hex');
  const signature = hmac(hmac(secret, time), `sha1\n${time}\n${digest}\n`);
  const authorization = `q-sign-algorithm=sha1&q-ak=${id}&q-sign-time=${time}&q-key-time=${time}` +
    `&q-header-list=content-length;host&q-url-param-list=&q-signature=${signature}`;
  let response;
  try {
    response = await fetch(`https://${host}/${key.split('/').map(encodeURIComponent).join('/')}`, {
      method: 'PUT', redirect: 'error', signal: AbortSignal.timeout(300_000), body: bytes,
      headers: {
        'content-type': contentType, 'content-length': String(bytes.length), authorization,
        'x-cos-security-token': token, 'x-cos-forbid-overwrite': 'true',
      },
    });
    await response.body?.cancel();
  } catch {
    throw failure(502, '腾讯 COS 上传连接失败或超时，未添加到知识库。');
  }
  if (!response.ok) throw failure(502, `腾讯 COS 上传失败（HTTP ${response.status}），未添加到知识库。`);
}

const inFlight = new Set();

export async function uploadFile(ctx, config, { knowledgeBaseId, folderId, name, bytes }) {
  if (!validText(knowledgeBaseId) || (folderId != null && folderId !== '' && !validText(folderId))) {
    throw failure(400, '知识库 ID 或文件夹 ID 无效。');
  }
  if (!Buffer.isBuffer(bytes)) throw failure(400, '需要文件的原始二进制内容。');
  const { mediaType, contentType, ext } = validateFile(name, bytes.length);
  if (mediaType === 9 && imageType(bytes) !== contentType) throw failure(400, '图片内容与文件扩展名不符。');
  const destination = { knowledge_base_id: knowledgeBaseId.trim() };
  if (folderId) destination.folder_id = folderId.trim();
  const lock = JSON.stringify([destination.knowledge_base_id, destination.folder_id || destination.knowledge_base_id, name]);
  if (inFlight.has(lock)) throw failure(409, '该目录已有同名文件正在上传。');
  inFlight.add(lock);
  try {
    const check = await request(ctx, config, 'check_repeated_names', {
      ...destination, params: [{ name, media_type: mediaType }],
    });
    const records = check?.results;
    if (!Array.isArray(records) || records.length !== 1 || records[0]?.name !== name || typeof records[0].is_repeated !== 'boolean') {
      throw failure(502, '无法确认文件是否重名，已停止上传。');
    }
    if (records[0].is_repeated) throw failure(409, '目标目录存在同名文件，请重命名后再上传。');
    const media = await request(ctx, config, 'create_media', {
      file_name: name, file_size: bytes.length, file_ext: ext, content_type: contentType,
      knowledge_base_id: destination.knowledge_base_id,
    });
    if (!validText(media?.media_id)) throw failure(502, 'ima 未返回有效的媒体 ID，已停止上传。');
    await putObject(media.cos_credential, contentType, bytes);
    const added = await request(ctx, config, 'add_knowledge', {
      ...destination, title: name, media_type: mediaType, media_id: media.media_id,
      file_info: { cos_key: media.cos_credential.cos_key, file_size: bytes.length, file_name: name },
    });
    if (!validText(added?.media_id)) throw failure(502, 'ima 未返回入库回执，请检查目标目录。');
    return { name, mediaId: added.media_id, mediaType, size: bytes.length };
  } finally {
    inFlight.delete(lock);
  }
}
