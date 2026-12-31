import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

import { WIKI_PREFIX, credentialStatus, sanitizeMessage } from './ima-api.js';
import {
  embedTexts,
  embeddingStatus,
  embeddingTag,
  normalizeEmbeddingConfig,
} from './embedding.js';
import {
  LocalIndexUnavailableError,
  makeSnippet,
  openLocalIndex,
  queryTokens,
} from './local-index.js';

const MIN_SYNC_INTERVAL_MINUTES = 5;
const MAX_SYNC_INTERVAL_MINUTES = 1440;
const MAX_DEEP_SYNC_HOURS = 168;
const THROTTLE_MS = 150;
const STARTUP_DUE_MS = 1500;
const RETRY_DELAY_MS = 2000;
const MAX_KB_PAGES = 200;
const MAX_LIST_PAGES = 500;

export const SYNC_DEFAULTS = {
  syncEnabled: true,
  syncIntervalMinutes: 30,
  deepSyncHours: 24,
};

/** Raised when a caller asks to sync a library that has not been explicitly added. */
export class KnowledgeNotTrackedError extends Error {
  constructor(ids) {
    const list = Array.isArray(ids) ? ids : [ids];
    super(`知识库尚未添加，无法同步：${list.join('、')}。请先在插件中搜索并添加该知识库。`);
    this.name = 'KnowledgeNotTrackedError';
    this.ids = list;
  }
}

function clampInt(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(number)));
}

export function normalizeSyncIds(ids) {
  if (ids == null) return null;
  if (!Array.isArray(ids) || !ids.length) {
    throw new TypeError('knowledge_base_ids 必须是非空字符串数组。');
  }
  const result = new Set();
  for (const id of ids) {
    if (typeof id !== 'string' || !id.trim()) {
      throw new TypeError('knowledge_base_ids 中的每个 ID 必须是非空字符串。');
    }
    result.add(id.trim());
  }
  return [...result];
}

// Keep the original unprefixed metadata keys for existing all-library indexes.
function scopePrefix(ids) {
  return ids ? `scope:${sha1(JSON.stringify([...ids].sort()))}:` : '';
}

export function normalizeSyncConfig(config = {}) {
  const raw = config ?? {};
  return {
    syncEnabled: raw.syncEnabled !== false,
    syncIntervalMinutes: clampInt(raw.syncIntervalMinutes, MIN_SYNC_INTERVAL_MINUTES, MAX_SYNC_INTERVAL_MINUTES, SYNC_DEFAULTS.syncIntervalMinutes),
    deepSyncHours: clampInt(raw.deepSyncHours, 0, MAX_DEEP_SYNC_HOURS, SYNC_DEFAULTS.deepSyncHours),
  };
}

export function dshHomeDir() {
  const fromEnv = process.env.DSH_HOME;
  return fromEnv && String(fromEnv).trim() ? path.resolve(String(fromEnv).trim()) : path.join(os.homedir(), '.dsh');
}

export function resolveIndexDir(config = {}) {
  const configured = typeof config?.indexDir === 'string' ? config.indexDir.trim() : '';
  return configured ? path.resolve(configured) : path.join(dshHomeDir(), 'ima-index');
}

function displayDir(dir) {
  const home = os.homedir();
  if (dir === home) return '~';
  if (dir.startsWith(home + path.sep)) return `~${dir.slice(home.length)}`;
  return dir;
}

function sleep(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    if (typeof timer.unref === 'function') timer.unref();
  });
}

function sha1(text) {
  return createHash('sha1').update(text).digest('hex');
}

function isRateLimitError(error) {
  const message = String(error?.message || error || '');
  return /\[200001\]|rate.?limit|too many requests|请求过于频繁|限流/i.test(message);
}

function isFolderItem(item) {
  return item.type === 99 || item.mediaId.toLowerCase().startsWith('folder_');
}

function isTextItem(item) {
  const id = item.mediaId.toLowerCase();
  return item.type === 7 || item.type === 11 || id.startsWith('markdown_') || id.startsWith('note_');
}

function guessKind(item) {
  const id = item.mediaId.toLowerCase();
  if (item.type === 11 || id.startsWith('note_')) return 'note';
  if (item.type === 7 || id.startsWith('markdown_')) return 'markdown';
  return 'unknown';
}

function mapKb(raw) {
  return {
    id: String(raw?.kb_id ?? raw?.id ?? ''),
    name: String(raw?.kb_name ?? raw?.name ?? ''),
    description: typeof raw?.description === 'string' ? raw.description : '',
    contentCount: Number.isFinite(Number(raw?.content_count)) ? Number(raw.content_count) : 0,
  };
}

function clampLimit(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(number)));
}

function sortDocsByScore(map) {
  return [...map.values()].sort((a, b) => b.score - a.score);
}

function sameIds(a, b) {
  if (a == null || b == null) return a == null && b == null;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  const left = new Set(a);
  return b.every((id) => left.has(id));
}

function documentUiState(row) {
  const indexStatus = row.indexStatus ?? null;
  let localStatus = 'pending';
  if (indexStatus === 'indexed') localStatus = 'synced';
  else if (indexStatus === 'skipped') localStatus = 'skipped';
  else if (indexStatus === 'error') localStatus = 'error';
  else if (indexStatus === 'missing') localStatus = 'missing';
  else if (indexStatus) localStatus = indexStatus;

  const indexable = row.kind === 'markdown' || row.kind === 'note' || row.mediaType === 7 || row.mediaType === 11;
  let vectorStatus = 'not-applicable';
  if (indexable) {
    if (row.chunks > 0 && row.vectors >= row.chunks) vectorStatus = 'complete';
    else if (row.vectors > 0) vectorStatus = 'partial';
    else vectorStatus = 'none';
  }
  return {
    knowledgeBaseId: row.knowledgeBaseId,
    mediaId: row.mediaId,
    title: row.title,
    mediaType: row.mediaType,
    parentFolderId: row.parentFolderId,
    folderPath: row.folderPath,
    addedAt: row.addedAt,
    updatedAt: row.updatedAt,
    kind: row.kind,
    localStatus,
    indexStatus,
    error: row.error,
    indexedAt: row.indexedAt,
    contentLen: row.contentLen,
    chunks: row.chunks,
    vectors: row.vectors,
    vectorStatus,
  };
}

function summarizeDocuments(documents) {
  const summary = {
    total: documents.length,
    synced: 0,
    pending: 0,
    skipped: 0,
    error: 0,
    missing: 0,
    vectorized: 0,
    partiallyVectorized: 0,
    unvectorized: 0,
    chunks: 0,
    vectors: 0,
  };
  for (const doc of documents) {
    if (summary[doc.localStatus] !== undefined) summary[doc.localStatus] += 1;
    if (doc.vectorStatus === 'complete') summary.vectorized += 1;
    else if (doc.vectorStatus === 'partial') summary.partiallyVectorized += 1;
    else if (doc.vectorStatus === 'none') summary.unvectorized += 1;
    summary.chunks += doc.chunks;
    summary.vectors += doc.vectors;
  }
  return summary;
}

/**
 * Create the local index + heartbeat synchronizer that powers `ima_search_content`,
 * `ima_sync_index` and the v0.3 UI (index bar, sync buttons, embedding settings).
 *
 * The indexer is owned by the service (a single instance per plugin apply); it never
 * throws during background work — failures are recorded in `lastError`/`embeddingError`
 * and surfaced through `indexStatus`.
 */
export function createIndexer(ctx, config = {}, { api, readMedia } = {}) {
  const syncCfg = normalizeSyncConfig(config);
  const dir = resolveIndexDir(config);
  let index = null;
  let openError = null;
  let initPromise = null;
  let closed = false;
  let running = false;
  let runningMode = null;
  let runningIds = null;
  let runningRebuild = false;
  let currentRun = null;
  let timer = null;
  let kickTimer = null;
  // A null entry requests all tracked libraries. Other entries are library IDs
  // whose newly tracked documents should be indexed soon.
  const pendingSoon = new Set();
  let nextSyncAt = null;
  let requestCount = 0;

  let lastAttemptAt = 0;
  let lastSyncAt = 0;
  let lastSyncMode = null;
  let lastDeepSyncAt = 0;
  let lastError = null;
  let embeddingError = null;

  function persistMeta() {
    if (!index) return;
    try {
      index.setMeta('lastAttemptAt', lastAttemptAt || '');
      index.setMeta('lastSyncAt', lastSyncAt || '');
      index.setMeta('lastSyncMode', lastSyncMode || '');
      index.setMeta('lastDeepSyncAt', lastDeepSyncAt || '');
      index.setMeta('lastError', lastError || '');
      index.setMeta('embeddingError', embeddingError || '');
    } catch {
      // A closed or broken database must not crash the sync; status still reports memory state.
    }
  }

  function restoreMeta() {
    if (!index) return;
    try {
      lastAttemptAt = Number(index.getMeta('lastAttemptAt')) || 0;
      lastSyncAt = Number(index.getMeta('lastSyncAt')) || 0;
      lastSyncMode = index.getMeta('lastSyncMode') || null;
      lastDeepSyncAt = Number(index.getMeta('lastDeepSyncAt')) || 0;
      lastError = index.getMeta('lastError') || null;
      embeddingError = index.getMeta('embeddingError') || null;
    } catch {
      // ignore corrupt meta; treat as fresh
    }
  }

  async function ensureInit() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      try {
        index = await openLocalIndex(dir);
        openError = null;
        restoreMeta();
      } catch (error) {
        index = null;
        openError = sanitizeMessage(error?.message || error, 500);
      }
    })();
    return initPromise;
  }

  async function requireIndex() {
    await ensureInit();
    if (!index) {
      throw new LocalIndexUnavailableError(openError || `本地索引不可用（${displayDir(dir)}）。`);
    }
    return index;
  }

  function closeIndex() {
    if (index) {
      index.close();
      index = null;
    }
  }

  function clearTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function scheduleAt(targetAt) {
    clearTimer();
    if (closed || !syncCfg.syncEnabled) {
      nextSyncAt = null;
      return;
    }
    const delay = Math.max(0, targetAt - Date.now());
    nextSyncAt = Date.now() + delay;
    timer = setTimeout(() => {
      timer = null;
      nextSyncAt = null;
      heartbeatTick();
    }, delay);
    if (typeof timer.unref === 'function') timer.unref();
  }

  function intervalMs() {
    return syncCfg.syncIntervalMinutes * 60_000;
  }

  function jitterMs() {
    return Math.floor(Math.random() * Math.min(30_000, intervalMs() * 0.05));
  }

  /** Re-arm the next heartbeat relative to now (after a sync run or settings change). */
  function armHeartbeat() {
    if (closed || !syncCfg.syncEnabled) {
      clearTimer();
      nextSyncAt = null;
      return;
    }
    scheduleAt(Date.now() + intervalMs() + jitterMs());
  }

  /** Schedule the initial heartbeat: due now if never synced/overdue, otherwise at the due time. */
  function armInitial() {
    if (closed || !syncCfg.syncEnabled) {
      nextSyncAt = null;
      return;
    }
    if (!index) {
      nextSyncAt = null;
      return;
    }
    const lastDone = Math.max(lastAttemptAt, lastSyncAt);
    const now = Date.now();
    if (lastDone === 0 || now - lastDone >= intervalMs()) {
      scheduleAt(now + STARTUP_DUE_MS);
    } else {
      scheduleAt(lastDone + intervalMs() + jitterMs());
    }
  }

  function dueMode() {
    const now = Date.now();
    if (syncCfg.deepSyncHours > 0 && now - lastDeepSyncAt >= syncCfg.deepSyncHours * 3600_000) return 'deep';
    return 'quick';
  }

  async function throttledRequest(prefix, endpoint, body) {
    if (requestCount > 0) await sleep(THROTTLE_MS);
    requestCount += 1;
    return api(prefix, endpoint, body);
  }

  async function throttledRead(mediaId) {
    if (requestCount > 0) await sleep(THROTTLE_MS);
    requestCount += 1;
    return readMedia(mediaId);
  }

  function resolveTargetIds(idx, ids) {
    const tracked = new Set(idx.listTrackedKbs().map((kb) => kb.id));
    if (ids == null) return [...tracked];
    const missing = ids.filter((id) => !tracked.has(id));
    if (missing.length > 0) throw new KnowledgeNotTrackedError(missing);
    return [...new Set(ids)];
  }

  function knowledgeSnapshot(idx, requestedKbId = '') {
    const tag = embeddingTag(config);
    const allStates = [];
    const knowledgeBases = [];
    let documents = [];
    for (const kb of idx.listTrackedKbs()) {
      const states = idx.trackedDocumentStatuses(kb.id, tag).map(documentUiState);
      allStates.push(...states);
      if (!requestedKbId) documents.push(...states);
      knowledgeBases.push({
        ...kb,
        summary: summarizeDocuments(states),
      });
      if (requestedKbId && kb.id === requestedKbId) documents = states;
    }
    return {
      knowledgeBases,
      documents,
      overview: summarizeDocuments(allStates),
    };
  }

  async function fetchKnowledgeBases(ids) {
    const kbs = new Map();
    const missing = ids && new Set(ids);
    let cursor = '';
    for (let page = 0; page < MAX_KB_PAGES; page += 1) {
      const data = await throttledRequest(WIKI_PREFIX, 'search_knowledge_base', { query: '', cursor, limit: 20 });
      for (const raw of Array.isArray(data?.info_list) ? data.info_list : []) {
        const kb = mapKb(raw);
        if (kb.id && (!missing || missing.delete(kb.id))) kbs.set(kb.id, kb);
      }
      if (missing?.size === 0) break;
      const isEnd = Boolean(data?.is_end);
      const nextCursor = typeof data?.next_cursor === 'string' ? data.next_cursor : '';
      if (isEnd || !nextCursor) break;
      cursor = nextCursor;
    }
    if (missing?.size) throw new Error(`未找到或无权访问指定知识库：${[...missing].join('、')}`);
    return kbs;
  }

  async function collectItems(kbId) {
    const items = [];
    const visited = new Set();
    const queue = [{ folderId: '', folderPath: '' }];
    while (queue.length > 0) {
      const node = queue.shift();
      let cursor = '';
      for (let page = 0; page < MAX_LIST_PAGES; page += 1) {
        const body = { knowledge_base_id: kbId, cursor, limit: 50 };
        if (node.folderId) body.folder_id = node.folderId;
        const data = await throttledRequest(WIKI_PREFIX, 'get_knowledge_list', body);
        for (const raw of Array.isArray(data?.knowledge_list) ? data.knowledge_list : []) {
          const mediaId = String(raw?.media_id ?? raw?.id ?? '');
          if (!mediaId) continue;
          const title = typeof raw?.title === 'string' ? raw.title : '';
          const type = Number.isFinite(Number(raw?.media_type)) ? Number(raw.media_type) : null;
          const parentFolderId = raw?.parent_folder_id ?? null;
          if (type === 99 || mediaId.toLowerCase().startsWith('folder_')) {
            if (!visited.has(mediaId)) {
              visited.add(mediaId);
              const segment = title || mediaId;
              queue.push({ folderId: mediaId, folderPath: node.folderPath ? `${node.folderPath}/${segment}` : segment });
            }
            continue;
          }
          items.push({ mediaId, title, type, parentFolderId, folderPath: node.folderPath });
        }
        const isEnd = Boolean(data?.is_end);
        const nextCursor = typeof data?.next_cursor === 'string' ? data.next_cursor : '';
        if (isEnd || !nextCursor) break;
        cursor = nextCursor;
      }
    }
    return items;
  }

  async function readText(item) {
    const data = await throttledRead(item.mediaId);
    if (data && (data.kind === 'note' || data.kind === 'markdown')) {
      return { kind: data.kind, content: typeof data.content === 'string' ? data.content : '' };
    }
    return { kind: 'unsupported', mediaType: data?.mediaType ?? item.type };
  }

  function baseDoc(item, kbId) {
    return {
      kbId,
      mediaId: item.mediaId,
      title: item.title,
      mediaType: item.type,
      parentFolderId: item.parentFolderId,
      folderPath: item.folderPath,
      updatedAt: Date.now(),
    };
  }

  function applyMetaUpdate(idx, prev, item, kbId) {
    const now = Date.now();
    idx.upsertDoc({
      kbId,
      mediaId: item.mediaId,
      title: item.title,
      mediaType: item.type,
      parentFolderId: item.parentFolderId,
      folderPath: item.folderPath,
      kind: prev.kind,
      indexStatus: prev.indexStatus,
      contentHash: prev.contentHash,
      contentLen: prev.contentLen,
      error: prev.error,
      updatedAt: now,
    });
    if (prev.title !== item.title) {
      idx.refreshDocTitle(kbId, item.mediaId, item.title, now);
    }
  }

  function markSkipped(idx, item, kbId, prev) {
    if (prev) idx.deleteDocChunks(kbId, item.mediaId);
    idx.upsertDoc({
      ...baseDoc(item, kbId),
      kind: 'unsupported',
      indexStatus: 'skipped',
      contentHash: null,
      contentLen: 0,
      error: null,
    });
  }

  function markError(idx, item, kbId, prev, message) {
    if (prev) idx.deleteDocChunks(kbId, item.mediaId);
    idx.upsertDoc({
      ...baseDoc(item, kbId),
      kind: guessKind(item),
      indexStatus: 'error',
      contentHash: null,
      contentLen: 0,
      error: message,
    });
  }

  function markMissing(idx, tracked, kbId, prev) {
    if (prev) idx.deleteDocChunks(kbId, tracked.mediaId);
    const item = {
      mediaId: tracked.mediaId,
      title: tracked.title,
      type: tracked.mediaType,
      parentFolderId: tracked.parentFolderId,
      folderPath: tracked.folderPath,
    };
    idx.upsertDoc({
      ...baseDoc(item, kbId),
      kind: prev?.kind || guessKind(item),
      indexStatus: 'missing',
      contentHash: null,
      contentLen: 0,
      error: '远端条目不存在或无权访问。',
    });
  }

  function putIndexed(idx, item, kbId, data) {
    const content = data.content;
    const hash = sha1(content);
    const parts = idx.replaceDocument(
      { ...baseDoc(item, kbId), kind: data.kind },
      content,
      hash,
    );
    return parts;
  }

  async function syncKnowledgeBase(idx, kb, mode, rebuild) {
    const kbId = kb.id;
    const counts = { added: 0, updated: 0, removed: 0, skipped: 0, failed: 0, missing: 0, firstFailure: '' };
    const tracked = idx.getTrackedDocMap(kbId);
    if (tracked.size === 0) {
      for (const mediaId of idx.getDocMap(kbId).keys()) {
        idx.deleteDoc(kbId, mediaId);
        counts.removed += 1;
      }
      idx.ensureKb(kbId, kb.name);
      return counts;
    }
    const items = await collectItems(kbId);
    if (closed) throw new Error('插件已停止，同步被取消。');
    if (rebuild) idx.deleteKb(kbId);
    // Ensure partially indexed documents retain a parent if a read is interrupted.
    idx.ensureKb(kbId, kb.name);
    const existing = idx.getDocMap(kbId);
    const seen = new Set();
    const stillTracked = (mediaId) => Boolean(idx.getTrackedDoc(kbId, mediaId));

    for (const item of items) {
      if (!tracked.has(item.mediaId)) continue;
      if (!stillTracked(item.mediaId)) continue;
      seen.add(item.mediaId);
      const trackedDoc = tracked.get(item.mediaId);
      if (
        trackedDoc.title !== item.title ||
        trackedDoc.mediaType !== item.type ||
        trackedDoc.parentFolderId !== item.parentFolderId ||
        trackedDoc.folderPath !== item.folderPath
      ) {
        if (stillTracked(item.mediaId)) {
          idx.upsertTrackedDoc({
            knowledgeBaseId: kbId,
            mediaId: item.mediaId,
            title: item.title,
            mediaType: item.type,
            parentFolderId: item.parentFolderId,
            folderPath: item.folderPath,
            updatedAt: Date.now(),
          });
        }
      }
      const prev = existing.get(item.mediaId);
      const text = isTextItem(item);

      if (!text) {
        if (!stillTracked(item.mediaId)) continue;
        if (prev && prev.indexStatus === 'skipped' && prev.title === item.title && prev.folderPath === item.folderPath && prev.parentFolderId === item.parentFolderId && prev.mediaType === item.type) {
          continue;
        }
        markSkipped(idx, item, kbId, prev);
        if (!prev || prev.indexStatus !== 'skipped') counts.skipped += 1;
        continue;
      }

      const metaChanged =
        !prev ||
        prev.title !== item.title ||
        prev.parentFolderId !== item.parentFolderId ||
        prev.folderPath !== item.folderPath ||
        prev.mediaType !== item.type;

      if (prev && prev.indexStatus === 'indexed') {
        if (mode === 'quick') {
          if (metaChanged) applyMetaUpdate(idx, prev, item, kbId);
          continue;
        }
        // Deep sync: re-fetch the body to detect edits.
        let data;
        try {
          data = await readText(item);
        } catch (error) {
          if (isRateLimitError(error)) throw error;
          if (!stillTracked(item.mediaId)) continue;
          counts.failed += 1;
          if (!counts.firstFailure) counts.firstFailure = `${item.title || item.mediaId}：${sanitizeMessage(error?.message || error, 200)}`;
          continue;
        }
        if (!stillTracked(item.mediaId)) continue;
        if (data.kind === 'unsupported') {
          markSkipped(idx, item, kbId, prev);
          counts.skipped += 1;
          continue;
        }
        const hash = sha1(data.content);
        if (hash === prev.contentHash) {
          if (metaChanged) applyMetaUpdate(idx, prev, item, kbId);
          continue;
        }
        putIndexed(idx, item, kbId, data);
        counts.updated += 1;
        continue;
      }

      // New item, or a previously failed/skipped item that is now text.
      let data;
      try {
        data = await readText(item);
      } catch (error) {
        if (isRateLimitError(error)) throw error;
        if (!stillTracked(item.mediaId)) continue;
        markError(idx, item, kbId, prev, sanitizeMessage(error?.message || error, 300));
        counts.failed += 1;
        if (!counts.firstFailure) counts.firstFailure = `${item.title || item.mediaId}：${sanitizeMessage(error?.message || error, 200)}`;
        continue;
      }
      if (!stillTracked(item.mediaId)) continue;
      if (data.kind === 'unsupported') {
        markSkipped(idx, item, kbId, prev);
        if (!prev || prev.indexStatus !== 'skipped') counts.skipped += 1;
        continue;
      }
      putIndexed(idx, item, kbId, data);
      if (prev && prev.indexStatus === 'indexed') counts.updated += 1;
      else counts.added += 1;
    }

    // A tracked document that disappeared remotely stays visible in the added
    // list so the user can see why it has no local content.
    for (const [mediaId, trackedDoc] of tracked) {
      if (seen.has(mediaId)) continue;
      if (!stillTracked(mediaId)) continue;
      markMissing(idx, trackedDoc, kbId, existing.get(mediaId));
      counts.missing += 1;
      if (!counts.firstFailure) counts.firstFailure = `${trackedDoc.title || mediaId}：远端条目不存在或无权访问`;
    }

    // Drop cached rows that are no longer in the tracked manifest. A tracked
    // document missing remotely has its own `missing` row above and is kept.
    for (const mediaId of existing.keys()) {
      if (stillTracked(mediaId)) continue;
      idx.deleteDoc(kbId, mediaId);
      counts.removed += 1;
    }
    return counts;
  }

  async function embedMissing(idx, emb, ids) {
    const tag = embeddingTag(config);
    const missing = idx.chunksMissingVectors(tag, ids);
    if (missing.length === 0) return 0;
    let embedded = 0;
    for (let offset = 0; offset < missing.length; offset += emb.batchSize) {
      const batch = missing.slice(offset, offset + emb.batchSize);
      const texts = batch.map((row) => `${row.title || ''}\n${row.content || ''}`.trim() || ' ');
      const { vectors, dimensions } = await embedTexts(ctx, config, texts);
      for (let i = 0; i < batch.length; i += 1) {
        const vector = vectors[i];
        if (!Array.isArray(vector) || vector.length === 0) continue;
        idx.setVector(batch[i].chunkId, tag, emb.model, dimensions, vector);
      }
      embedded += batch.length;
      if (offset + emb.batchSize < missing.length) await sleep(60);
    }
    return embedded;
  }

  async function runSync(mode, { rebuild, ids, scheduled }) {
    const startedAt = Date.now();
    lastAttemptAt = startedAt;
    requestCount = 0;
    const idx = await requireIndex();
    persistMeta();
    try {
      const targetIds = resolveTargetIds(idx, ids);
      const idsWithDocs = targetIds.filter((id) => idx.listTrackedDocs(id).length > 0);
      const kbs = idsWithDocs.length > 0 ? await fetchKnowledgeBases(idsWithDocs) : new Map();
      if (closed) throw new Error('插件已停止，同步被取消。');

      const totals = { added: 0, updated: 0, removed: 0, skipped: 0, failed: 0, missing: 0, firstFailure: '' };
      for (const kb of kbs.values()) {
        if (closed) throw new Error('插件已停止，同步被取消。');
        if (!idx.getTrackedKb(kb.id)) continue;
        const counts = await syncKnowledgeBase(idx, kb, mode, rebuild);
        if (!idx.getTrackedKb(kb.id)) continue;
        idx.upsertKb(kb.id, kb.name, Date.now());
        idx.upsertTrackedKb(kb);
        totals.added += counts.added;
        totals.updated += counts.updated;
        totals.removed += counts.removed;
        totals.skipped += counts.skipped;
        totals.failed += counts.failed;
        totals.missing += counts.missing;
        if (!totals.firstFailure && counts.firstFailure) totals.firstFailure = counts.firstFailure;
      }

      const embCfg = normalizeEmbeddingConfig(config);
      let embedded = 0;
      if (idsWithDocs.length > 0 && embCfg.enabled) {
        if (!embCfg.baseUrl || !embCfg.model) {
          embeddingError = '向量检索已启用，但缺少 Base URL 或模型名；请先在配置页补全。';
        } else {
          try {
            embedded = await embedMissing(idx, embCfg, idsWithDocs);
            embeddingError = null;
          } catch (error) {
            embeddingError = sanitizeMessage(error?.message || error, 500);
          }
        }
      } else {
        embeddingError = null;
      }

      const finishedAt = Date.now();
      lastSyncAt = finishedAt;
      lastSyncMode = mode;
      if (mode === 'deep') lastDeepSyncAt = finishedAt;
      const incomplete = totals.failed + totals.missing;
      lastError = incomplete > 0
        ? sanitizeMessage(`同步完成，但有 ${incomplete} 篇已添加文章未完成本地同步：${totals.firstFailure}`, 500)
        : null;
      persistMeta();
      return {
        mode,
        knowledge_base_ids: ids?.length ? targetIds : null,
        rebuild: Boolean(rebuild),
        added: totals.added,
        updated: totals.updated,
        removed: totals.removed,
        skipped: totals.skipped,
        failed: totals.failed,
        missing: totals.missing,
        embedded,
        lastError,
        durationMs: finishedAt - startedAt,
      };
    } catch (error) {
      lastError = sanitizeMessage(error?.message || error, 500);
      persistMeta();
      throw error;
    }
  }

  function startRun(mode, { rebuild = false, ids = null, scheduled = false } = {}) {
    running = true;
    runningMode = mode;
    runningIds = ids;
    runningRebuild = rebuild;
    const promise = runSync(mode, { rebuild, ids, scheduled }).finally(() => {
      running = false;
      runningMode = null;
      runningIds = null;
      runningRebuild = false;
      currentRun = null;
      if (closed) closeIndex();
      else {
        if (scheduled) armHeartbeat();
        if (pendingSoon.size) armSoon(500);
      }
    });
    currentRun = promise;
    return promise;
  }

  async function heartbeatTick() {
    if (closed) return;
    if (!syncCfg.syncEnabled) {
      nextSyncAt = null;
      return;
    }
    if (running) {
      scheduleAt(Date.now() + Math.min(intervalMs(), 60_000));
      return;
    }
    let configured = false;
    try {
      configured = (await credentialStatus(ctx, config)).configured;
    } catch {
      configured = false;
    }
    if (closed) return;
    if (running) {
      scheduleAt(Date.now() + Math.min(intervalMs(), 60_000));
      return;
    }
    if (!configured) {
      scheduleAt(Date.now() + intervalMs() + jitterMs());
      return;
    }
    const mode = dueMode();
    try {
      await startRun(mode, { rebuild: false, scheduled: true });
    } catch {
      // lastError is recorded in runSync; the next heartbeat was armed by the run finalizer.
    }
  }

  function armSoon(delayMs) {
    if (kickTimer) clearTimeout(kickTimer);
    kickTimer = setTimeout(async () => {
      kickTimer = null;
      if (closed || running) return;
      try {
        const { configured } = await credentialStatus(ctx, config);
        if (closed || running || kickTimer || !pendingSoon.size) return;
        await ensureInit();
        const idx = index;
        if (!idx) return;
        const wantedAll = pendingSoon.has(null);
        const requested = wantedAll ? null : [...pendingSoon];
        pendingSoon.clear();
        const trackedWithDocs = idx
          .listTrackedKbs()
          .filter((kb) => idx.listTrackedDocs(kb.id).length > 0)
          .map((kb) => kb.id);
        const ids = requested
          ? requested.filter((id) => trackedWithDocs.includes(id))
          : null;
        if (!ids && trackedWithDocs.length === 0) return;
        if (ids && ids.length === 0) return;
        if (configured) await startRun('quick', { ids, scheduled: true });
      } catch {
        // runSync records failures. The regular heartbeat provides the next attempt.
      }
    }, delayMs);
    kickTimer.unref?.();
  }

  const indexer = {
    dir,
    displayDir: displayDir(dir),
    syncCfg,

    /** Called from plugin apply: opens the index in the background and arms the heartbeat. */
    start() {
      if (closed) return;
      ensureInit()
        .then(() => {
          if (!closed && index) armInitial();
        })
        .catch(() => {});
    },

    stop() {
      closed = true;
      clearTimer();
      if (kickTimer) {
        clearTimeout(kickTimer);
        kickTimer = null;
      }
      nextSyncAt = null;
      if (!running) closeIndex();
    },

    /** Re-arm the heartbeat after credentials change or a manual action. */
    rearm() {
      if (closed || !syncCfg.syncEnabled || !index) return;
      armHeartbeat();
    },

    async ensureIndex() {
      await ensureInit();
      return index;
    },

    async indexStatus() {
      await ensureInit();
      const embInfo = await embeddingStatus(ctx, config);
      const embCfg = normalizeEmbeddingConfig(config);
      let counts = { docs: { total: 0, indexed: 0, skipped: 0, error: 0 }, chunks: 0, kbs: 0 };
      let vectors = 0;
      let tracked = summarizeDocuments([]);
      if (index) {
        try {
          counts = index.counts();
          vectors = index.vectorCount(embeddingTag(config));
          tracked = knowledgeSnapshot(index).overview;
        } catch {
          counts = { docs: { total: 0, indexed: 0, skipped: 0, error: 0 }, chunks: 0, kbs: 0 };
          vectors = 0;
          tracked = summarizeDocuments([]);
        }
      }
      let effectiveEmbeddingError = embeddingError;
      if (!effectiveEmbeddingError && embCfg.enabled && (!embCfg.baseUrl || !embCfg.model)) {
        effectiveEmbeddingError = '向量检索已启用，但缺少 Base URL 或模型名；请先在配置页补全。';
      }
      const ready = Boolean(embCfg.enabled && embCfg.baseUrl && embCfg.model && vectors > 0);
      return {
        index: {
          available: Boolean(index),
          error: openError,
          dir: displayDir(dir),
          running,
          runningMode,
          runningKnowledgeBaseIds: runningIds?.slice() ?? null,
          syncEnabled: syncCfg.syncEnabled,
          syncIntervalMinutes: syncCfg.syncIntervalMinutes,
          deepSyncHours: syncCfg.deepSyncHours,
          lastAttemptAt: lastAttemptAt || null,
          lastSyncAt: lastSyncAt || null,
          lastSyncMode,
          lastDeepSyncAt: lastDeepSyncAt || null,
          lastError,
          embeddingError: effectiveEmbeddingError,
          nextSyncAt: syncCfg.syncEnabled && !closed ? nextSyncAt : null,
          docs: counts.docs,
          tracked,
          kbs: counts.kbs,
          chunks: counts.chunks,
          embedding: {
            ...embInfo,
            vectors,
            vectorsTotal: counts.chunks,
            ready,
          },
        },
        settings: {
          syncEnabled: syncCfg.syncEnabled,
          syncIntervalMinutes: syncCfg.syncIntervalMinutes,
          deepSyncHours: syncCfg.deepSyncHours,
          embedding: {
            enabled: embCfg.enabled,
            baseUrl: embCfg.baseUrl,
            model: embCfg.model,
            dimensions: embCfg.dimensions,
            batchSize: embCfg.batchSize,
            timeoutMs: embCfg.timeoutMs,
          },
        },
      };
    },

    /** Wait for a sync to finish (used by the ima_sync_index tool). */
    async syncIndex({ mode = 'quick', rebuild = false, knowledge_base_ids } = {}) {
      const ids = normalizeSyncIds(knowledge_base_ids);
      await ensureInit();
      if (!index) throw new LocalIndexUnavailableError(openError || `本地索引不可用（${displayDir(dir)}）。`);
      const wantedIds = ids == null ? null : resolveTargetIds(index, ids);
      const effectiveMode = rebuild ? 'deep' : mode;
      while (currentRun) {
        if (runningRebuild === rebuild && runningMode === effectiveMode && sameIds(wantedIds, runningIds)) return currentRun;
        try {
          await currentRun;
        } catch {
          // previous run failed; the requested run below reports its own result
        }
      }
      if (closed) throw new Error('插件已停止，同步被取消。');
      return startRun(effectiveMode, { rebuild: Boolean(rebuild), ids: wantedIds });
    },

    /** Start a background sync and return immediately (used by the startSync route action). */
    async startSync({ mode = 'quick', rebuild = false, knowledge_base_ids } = {}) {
      const ids = normalizeSyncIds(knowledge_base_ids);
      await ensureInit();
      if (!index) throw new LocalIndexUnavailableError(openError || `本地索引不可用（${displayDir(dir)}）。`);
      const wantedIds = ids == null ? null : resolveTargetIds(index, ids);
      const effectiveMode = rebuild ? 'deep' : mode;
      if (currentRun) {
        return {
          started: false,
          alreadyRunning: true,
          mode: runningMode,
          knowledge_base_ids: runningIds?.slice() ?? null,
          index: (await indexer.indexStatus()).index,
        };
      }
      if (closed) throw new Error('插件已停止，同步被取消。');
      const promise = startRun(effectiveMode, { rebuild: Boolean(rebuild), ids: wantedIds });
      promise.catch(() => {});
      return { started: true, alreadyRunning: false, mode: effectiveMode, knowledge_base_ids: wantedIds?.slice() ?? null, index: (await indexer.indexStatus()).index };
    },

    /** Coalesce tracked-file changes across libraries, even while another sync is running. */
    scheduleSoon(delayMs = STARTUP_DUE_MS, kbId = null) {
      if (closed || !syncCfg.syncEnabled || openError) return false;
      pendingSoon.add(kbId);
      if (!running) armSoon(delayMs);
      return true;
    },

    /** Return tracked libraries and, optionally, the per-document status of one library. */
    async knowledgeState({ knowledgeBaseId = '' } = {}) {
      const idx = await requireIndex();
      const requestedId = typeof knowledgeBaseId === 'string' ? knowledgeBaseId.trim() : '';
      const snapshot = knowledgeSnapshot(idx, requestedId);
      const embCfg = normalizeEmbeddingConfig(config);
      const embInfo = await embeddingStatus(ctx, config);
      return {
        ...snapshot,
        embedding: {
          enabled: Boolean(embCfg.enabled && embCfg.baseUrl && embCfg.model),
          ready: Boolean(embInfo?.ready),
        },
      };
    },

    async getTrackedKnowledgeBase(kbId) {
      const idx = await requireIndex();
      return idx.getTrackedKb(kbId);
    },

    async trackKnowledgeBase(kb) {
      const idx = await requireIndex();
      idx.upsertTrackedKb(kb);
      return indexer.knowledgeState({ knowledgeBaseId: kb.id });
    },

    async trackKnowledgeDocument(doc) {
      const idx = await requireIndex();
      const kbId = doc?.knowledgeBaseId;
      if (!kbId || !idx.getTrackedKb(kbId)) throw new KnowledgeNotTrackedError(kbId ? [kbId] : []);
      idx.upsertTrackedDoc(doc);
      return indexer.knowledgeState({ knowledgeBaseId: kbId });
    },

    async collectKnowledgeItems(kbId) {
      const idx = await requireIndex();
      if (!idx.getTrackedKb(kbId)) throw new KnowledgeNotTrackedError([kbId]);
      return collectItems(kbId);
    },

    async trackKnowledgeDocuments(kbId, items) {
      const idx = await requireIndex();
      if (!idx.getTrackedKb(kbId)) throw new KnowledgeNotTrackedError([kbId]);
      const tracked = new Set(idx.listTrackedDocs(kbId).map((doc) => doc.mediaId));
      let added = 0;
      let existing = 0;
      const now = Date.now();
      for (const item of Array.isArray(items) ? items : []) {
        if (!item || !item.mediaId || isFolderItem(item)) continue;
        if (tracked.has(item.mediaId)) existing += 1;
        else {
          tracked.add(item.mediaId);
          added += 1;
        }
        idx.upsertTrackedDoc({
          knowledgeBaseId: kbId,
          mediaId: item.mediaId,
          title: item.title || '',
          mediaType: item.type ?? item.mediaType ?? null,
          parentFolderId: item.parentFolderId ?? null,
          folderPath: item.folderPath || '',
          updatedAt: now,
        });
      }
      return { added, existing, total: tracked.size };
    },

    async untrackKnowledgeBase(kbId) {
      const idx = await requireIndex();
      const existed = Boolean(idx.getTrackedKb(kbId));
      if (existed) idx.removeTrackedKb(kbId);
      pendingSoon.delete(kbId);
      return { removed: existed, ...(await indexer.knowledgeState()) };
    },

    async untrackKnowledgeDocument(kbId, mediaId) {
      const idx = await requireIndex();
      const result = idx.removeTrackedDoc(kbId, mediaId);
      return {
        removed: Boolean(result.removedTracking),
        ...(await indexer.knowledgeState({ knowledgeBaseId: kbId })),
      };
    },

    async searchContent({ query, knowledgeBaseId = '', limit = 10, mode = 'auto' } = {}) {
      const idx = await requireIndex();
      const counts = idx.counts();
      const embCfg = normalizeEmbeddingConfig(config);
      const tag = embeddingTag(config);
      const vectors = idx.vectorCount(tag);
      const embeddingEnabled = Boolean(embCfg.enabled && embCfg.baseUrl && embCfg.model);
      const hybridReady = embeddingEnabled && vectors > 0;
      const baseIndex = {
        lastSyncAt: lastSyncAt || null,
        docs: counts.docs.indexed,
        chunks: counts.chunks,
        vectors,
        embeddingEnabled,
      };
      if (counts.chunks === 0) {
        return {
          query,
          mode: 'local',
          degraded: null,
          total: 0,
          items: [],
          hint: '已添加文章尚未同步：请先同步本地索引。',
          index: baseIndex,
        };
      }

      let actualMode = mode === 'local' ? 'local' : mode === 'hybrid' ? 'hybrid' : hybridReady ? 'hybrid' : 'local';
      let degraded = null;
      let vectorHits = [];
      if (actualMode === 'hybrid') {
        if (!embeddingEnabled) {
          degraded = '向量检索未启用，已回退到本地全文检索。';
          actualMode = 'local';
        } else if (vectors === 0) {
          degraded = '当前向量模型尚未生成向量，已回退到本地全文检索。';
          actualMode = 'local';
        } else {
          try {
            const result = await embedTexts(ctx, config, [query]);
            const vector = result?.vectors?.[0];
            if (!Array.isArray(vector) || vector.length === 0) throw new Error('向量模型未返回查询向量。');
            vectorHits = idx.searchVectors(tag, Float32Array.from(vector), {
              kbId: knowledgeBaseId,
              limit: 40,
            });
          } catch (error) {
            degraded = `向量检索失败，已回退到本地全文检索：${sanitizeMessage(error?.message || error, 300)}`;
            actualMode = 'local';
            vectorHits = [];
          }
        }
      }

      const tokens = queryTokens(query);
      const bestByDoc = new Map();
      let ftsHits = tokens.length > 0 ? idx.searchFts(tokens, { kbId: knowledgeBaseId, limit: 60 }) : [];
      if (ftsHits.length === 0) {
        const sub = idx.searchSubstring(query, { kbId: knowledgeBaseId, limit: 60 });
        if (sub.length > 0) ftsHits = sub;
      }
      for (const hit of ftsHits) {
        const key = `${hit.kbId}\u0000${hit.mediaId}`;
        const current = bestByDoc.get(key);
        if (!current || hit.score > current.score) bestByDoc.set(key, hit);
      }
      const bm25Docs = sortDocsByScore(bestByDoc);

      function makeItem(hit, score, matchedBy) {
        return {
          knowledgeBaseId: hit.kbId,
          knowledgeBaseName: hit.kbName || '',
          mediaId: hit.mediaId,
          title: hit.title || '',
          type: hit.mediaType ?? null,
          parentFolderId: hit.parentFolderId ?? null,
          path: hit.folderPath || '',
          chunkIndex: hit.chunkIndex,
          snippet: makeSnippet(hit.content, tokens, query),
          score: Number(score.toFixed(6)),
          matchedBy,
        };
      }

      let items;
      if (actualMode === 'hybrid') {
        const fused = new Map();
        bm25Docs.forEach((hit, index) => {
          const key = `${hit.kbId}\u0000${hit.mediaId}`;
          fused.set(key, { hit, score: 1 / (60 + index + 1), matchedBy: ['bm25'] });
        });
        vectorHits.forEach((hit, index) => {
          const key = `${hit.kbId}\u0000${hit.mediaId}`;
          const rrf = 1 / (60 + index + 1);
          const existingEntry = fused.get(key);
          if (existingEntry) {
            existingEntry.score += rrf;
            existingEntry.matchedBy.push('vector');
          } else {
            fused.set(key, { hit, score: rrf, matchedBy: ['vector'] });
          }
        });
        items = [...fused.values()]
          .sort((a, b) => b.score - a.score)
          .slice(0, limit)
          .map((entry) => makeItem(entry.hit, entry.score, entry.matchedBy));
      } else {
        items = bm25Docs.slice(0, limit).map((hit) => makeItem(hit, hit.score, ['bm25']));
      }

      let hint = null;
      if (counts.docs.error > 0) hint = `有 ${counts.docs.error} 篇已添加文章上次同步失败，可稍后重新同步；已索引的内容仍可搜索。`;
      if (items.length === 0 && !hint) hint = '本地索引中没有匹配该查询的正文内容。';

      return {
        query,
        mode: actualMode,
        degraded,
        total: items.length,
        items,
        hint,
        index: baseIndex,
      };
    },
  };

  return indexer;
}

export { LocalIndexUnavailableError };
