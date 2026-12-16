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

function clampInt(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(number)));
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
  let currentRun = null;
  let timer = null;
  let kickTimer = null;
  let pendingSoon = false;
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

  async function fetchKnowledgeBases() {
    const kbs = new Map();
    let cursor = '';
    for (let page = 0; page < MAX_KB_PAGES; page += 1) {
      const data = await throttledRequest(WIKI_PREFIX, 'search_knowledge_base', { query: '', cursor, limit: 20 });
      for (const raw of Array.isArray(data?.info_list) ? data.info_list : []) {
        const kb = mapKb(raw);
        if (kb.id) kbs.set(kb.id, kb);
      }
      const isEnd = Boolean(data?.is_end);
      const nextCursor = typeof data?.next_cursor === 'string' ? data.next_cursor : '';
      if (isEnd || !nextCursor) break;
      cursor = nextCursor;
    }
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

  async function syncKnowledgeBase(idx, kbId, mode) {
    const counts = { added: 0, updated: 0, removed: 0, skipped: 0, failed: 0, firstFailure: '' };
    const existing = idx.getDocMap(kbId);
    const items = await collectItems(kbId);
    const seen = new Set();

    for (const item of items) {
      seen.add(item.mediaId);
      const prev = existing.get(item.mediaId);
      const text = isTextItem(item);

      if (!text) {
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
          counts.failed += 1;
          if (!counts.firstFailure) counts.firstFailure = `${item.title || item.mediaId}：${sanitizeMessage(error?.message || error, 200)}`;
          continue;
        }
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
        markError(idx, item, kbId, prev, sanitizeMessage(error?.message || error, 300));
        counts.failed += 1;
        if (!counts.firstFailure) counts.firstFailure = `${item.title || item.mediaId}：${sanitizeMessage(error?.message || error, 200)}`;
        continue;
      }
      if (data.kind === 'unsupported') {
        markSkipped(idx, item, kbId, prev);
        if (!prev || prev.indexStatus !== 'skipped') counts.skipped += 1;
        continue;
      }
      putIndexed(idx, item, kbId, data);
      if (prev && prev.indexStatus === 'indexed') counts.updated += 1;
      else counts.added += 1;
    }

    for (const mediaId of existing.keys()) {
      if (seen.has(mediaId)) continue;
      idx.deleteDoc(kbId, mediaId);
      counts.removed += 1;
    }
    return counts;
  }

  async function embedMissing(idx, emb) {
    const tag = embeddingTag(config);
    const missing = idx.chunksMissingVectors(tag);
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

  async function runSync(mode, { rebuild = false } = {}) {
    const startedAt = Date.now();
    lastAttemptAt = startedAt;
    requestCount = 0;
    const idx = await requireIndex();
    persistMeta();
    try {
      if (rebuild) idx.clearAll();
      const kbs = await fetchKnowledgeBases();

      const existingKbs = new Map(idx.listKbs().map((kb) => [kb.kbId, kb]));
      for (const kbId of existingKbs.keys()) {
        if (!kbs.has(kbId)) {
          idx.deleteKb(kbId);
        }
      }
      for (const kb of kbs.values()) {
        idx.upsertKb(kb.id, kb.name, Date.now());
      }

      const totals = { added: 0, updated: 0, removed: 0, skipped: 0, failed: 0, firstFailure: '' };
      for (const kb of kbs.values()) {
        if (closed) throw new Error('插件已停止，同步被取消。');
        const counts = await syncKnowledgeBase(idx, kb.id, mode);
        totals.added += counts.added;
        totals.updated += counts.updated;
        totals.removed += counts.removed;
        totals.skipped += counts.skipped;
        totals.failed += counts.failed;
        if (!totals.firstFailure && counts.firstFailure) totals.firstFailure = counts.firstFailure;
      }

      const embCfg = normalizeEmbeddingConfig(config);
      let embedded = 0;
      if (embCfg.enabled) {
        if (!embCfg.baseUrl || !embCfg.model) {
          embeddingError = '向量检索已启用，但缺少 Base URL 或模型名；请先在配置页补全。';
        } else {
          try {
            embedded = await embedMissing(idx, embCfg);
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
      lastError =
        totals.failed > 0
          ? sanitizeMessage(`同步完成，但有 ${totals.failed} 个文档失败：${totals.firstFailure}`, 500)
          : null;
      persistMeta();
      return {
        mode,
        rebuild: Boolean(rebuild),
        added: totals.added,
        updated: totals.updated,
        removed: totals.removed,
        skipped: totals.skipped,
        failed: totals.failed,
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

  function startRun(mode, { rebuild = false } = {}) {
    running = true;
    runningMode = mode;
    const promise = runSync(mode, { rebuild }).finally(() => {
      running = false;
      runningMode = null;
      currentRun = null;
      const followUp = pendingSoon;
      pendingSoon = false;
      if (closed) closeIndex();
      else if (followUp) scheduleSoon(500);
      else armHeartbeat();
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
    if (!configured) {
      scheduleAt(Date.now() + intervalMs() + jitterMs());
      return;
    }
    const mode = dueMode();
    try {
      await startRun(mode, { rebuild: false });
    } catch {
      // lastError is recorded in runSync; the next heartbeat was armed by the run finalizer.
    }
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
      if (index) {
        try {
          counts = index.counts();
          vectors = index.vectorCount(embeddingTag(config));
        } catch {
          counts = { docs: { total: 0, indexed: 0, skipped: 0, error: 0 }, chunks: 0, kbs: 0 };
          vectors = 0;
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
    async syncIndex({ mode = 'quick', rebuild = false } = {}) {
      await ensureInit();
      if (!index) throw new LocalIndexUnavailableError(openError || `本地索引不可用（${displayDir(dir)}）。`);
      const effectiveMode = rebuild ? 'deep' : mode;
      if (currentRun) {
        if (!rebuild && runningMode === effectiveMode) return currentRun;
        try {
          await currentRun;
        } catch {
          // previous run failed; the requested run below reports its own result
        }
      }
      return startRun(effectiveMode, { rebuild: Boolean(rebuild) });
    },

    /** Start a background sync and return immediately (used by the startSync route action). */
    async startSync({ mode = 'quick', rebuild = false } = {}) {
      await ensureInit();
      if (!index) throw new LocalIndexUnavailableError(openError || `本地索引不可用（${displayDir(dir)}）。`);
      const effectiveMode = rebuild ? 'deep' : mode;
      if (currentRun) {
        return {
          started: false,
          alreadyRunning: true,
          mode: runningMode,
          index: (await indexer.indexStatus()).index,
        };
      }
      const promise = startRun(effectiveMode, { rebuild: Boolean(rebuild) });
      promise.catch(() => {});
      return { started: true, alreadyRunning: false, mode: effectiveMode, index: (await indexer.indexStatus()).index };
    },

    /** Trigger a quick sync shortly after an import or credential save (debounced, only when enabled). */
    scheduleSoon(delayMs = STARTUP_DUE_MS) {
      if (closed || !syncCfg.syncEnabled) return;
      if (running) {
        pendingSoon = true;
        return;
      }
      if (kickTimer) clearTimeout(kickTimer);
      kickTimer = setTimeout(() => {
        kickTimer = null;
        if (closed) return;
        if (running) {
          pendingSoon = true;
          return;
        }
        (async () => {
          try {
            const configured = (await credentialStatus(ctx, config)).configured;
            if (!configured) return;
            await startRun('quick', { rebuild: false });
          } catch {
            // errors are recorded by runSync
          }
        })();
      }, delayMs);
      if (typeof kickTimer.unref === 'function') kickTimer.unref();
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
          hint: '本地索引为空：请先同步索引。',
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
      if (counts.docs.error > 0) hint = `有 ${counts.docs.error} 个文档上次同步失败，可稍后重新同步；已索引的内容仍可搜索。`;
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
