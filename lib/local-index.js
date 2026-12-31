import fs from 'node:fs';
import path from 'node:path';

export const SCHEMA_VERSION = '1';
export const DEFAULT_CHUNK_SIZE = 600;
export const DEFAULT_CHUNK_OVERLAP = 120;

/**
 * Raised when the local index cannot be used (node:sqlite missing, directory
 * not writable, incompatible schema, ...). Callers turn this into a readable
 * user error; the rest of the plugin keeps working without the index.
 */
export class LocalIndexUnavailableError extends Error {
  constructor(message) {
    super(message);
    this.name = 'LocalIndexUnavailableError';
  }
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT
);
CREATE TABLE IF NOT EXISTS kbs (
  kb_id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  synced_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS tracked_kbs (
  kb_id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  content_count INTEGER NOT NULL DEFAULT 0,
  added_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS tracked_docs (
  kb_id TEXT NOT NULL,
  media_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  media_type INTEGER,
  parent_folder_id TEXT,
  folder_path TEXT NOT NULL DEFAULT '',
  added_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (kb_id, media_id)
);
CREATE TABLE IF NOT EXISTS docs (
  kb_id TEXT NOT NULL,
  media_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  media_type INTEGER,
  parent_folder_id TEXT,
  folder_path TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'unknown',
  index_status TEXT NOT NULL DEFAULT 'error',
  content_hash TEXT,
  content_len INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (kb_id, media_id)
);
CREATE TABLE IF NOT EXISTS chunks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kb_id TEXT NOT NULL,
  media_id TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  char_start INTEGER NOT NULL,
  char_end INTEGER NOT NULL,
  token_count INTEGER NOT NULL DEFAULT 0,
  UNIQUE (kb_id, media_id, chunk_index)
);
CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(
  tokens_title,
  tokens_body,
  tokenize = 'unicode61'
);
CREATE TABLE IF NOT EXISTS chunk_vectors (
  chunk_id INTEGER PRIMARY KEY,
  tag TEXT NOT NULL,
  model TEXT,
  dims INTEGER NOT NULL,
  vec BLOB NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_docs_media ON docs (media_id);
CREATE INDEX IF NOT EXISTS idx_chunks_doc ON chunks (kb_id, media_id);
CREATE INDEX IF NOT EXISTS idx_vectors_tag ON chunk_vectors (tag);
CREATE INDEX IF NOT EXISTS idx_tracked_docs_kb ON tracked_docs (kb_id);
`;

const CJK = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;

/**
 * Tokenizer shared by indexing and querying: CJK runs become overlapping
 * bigrams (single-character runs stay as-is), ASCII alphanumeric runs become
 * lowercase words of length >= 2.
 */
export function tokenize(text) {
  const out = [];
  const lower = String(text ?? '').toLowerCase();
  let i = 0;
  while (i < lower.length) {
    const ch = lower[i];
    if (CJK.test(ch)) {
      let j = i;
      while (j < lower.length && CJK.test(lower[j])) j += 1;
      const run = lower.slice(i, j);
      if (run.length === 1) out.push(run);
      else for (let k = 0; k < run.length - 1; k += 1) out.push(run.slice(k, k + 2));
      i = j;
    } else if (/[a-z0-9]/.test(ch)) {
      let j = i;
      while (j < lower.length && /[a-z0-9_]/.test(lower[j])) j += 1;
      const word = lower.slice(i, j);
      if (word.length >= 2) out.push(word);
      i = j;
    } else {
      i += 1;
    }
  }
  return out;
}

export function queryTokens(query) {
  return [...new Set(tokenize(query))];
}

export function buildFtsQuery(tokens) {
  return tokens.map((token) => `"${token.replace(/"/g, '""')}"`).join(' OR ');
}

/**
 * Split text into ~600-char chunks with 120-char overlap, preferring
 * paragraph/line/sentence boundaries. Returns character offsets into `text`.
 */
export function chunkText(text, { size = DEFAULT_CHUNK_SIZE, overlap = DEFAULT_CHUNK_OVERLAP } = {}) {
  const source = String(text ?? '');
  const chunks = [];
  const length = source.length;
  let pos = 0;
  while (pos < length) {
    let end = Math.min(pos + size, length);
    if (end < length) {
      const minCut = pos + Math.floor(size * 0.55);
      let cut = source.lastIndexOf('\n\n', end);
      if (cut < minCut) cut = source.lastIndexOf('\n', end);
      if (cut < minCut) {
        cut = Math.max(source.lastIndexOf('。', end), source.lastIndexOf('；', end), source.lastIndexOf('，', end));
      }
      if (cut >= minCut) end = cut + 1;
    }
    const piece = source.slice(pos, end);
    if (piece.trim()) chunks.push({ start: pos, end, text: piece });
    if (end >= length) break;
    let next = end - overlap;
    if (next <= pos) next = pos + 1;
    pos = next;
  }
  return chunks;
}

/** Build a bounded plain-text snippet around the first matched term. */
export function makeSnippet(content, tokens, query = '', maxLength = 300) {
  const text = String(content ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  if (text.length <= maxLength) return text;
  const lower = text.toLowerCase();
  let hit = -1;
  for (const token of tokens) {
    if (!token) continue;
    const at = lower.indexOf(token);
    if (at >= 0 && (hit < 0 || at < hit)) hit = at;
  }
  if (hit < 0) {
    const raw = String(query ?? '').trim().toLowerCase();
    if (raw) hit = lower.indexOf(raw);
  }
  if (hit < 0) return `${text.slice(0, maxLength - 1).trimEnd()}…`;
  const before = 80;
  const start = Math.max(0, hit - before);
  const end = Math.min(text.length, start + maxLength);
  const slice = text.slice(start, end).trim();
  return `${start > 0 ? '…' : ''}${slice}${end < text.length ? '…' : ''}`;
}

function decodeVector(blob, dims) {
  if (!blob) return null;
  const bytes = blob instanceof Uint8Array ? blob : new Uint8Array(blob);
  if (bytes.byteLength !== dims * 4) return null;
  const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const vector = new Float32Array(copy);
  return vector.length === dims ? vector : null;
}

function cosine(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i];
    const y = b[i];
    dot += x * y;
    normA += x * x;
    normB += y * y;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function toDocRow(row) {
  return {
    kbId: row.kb_id,
    mediaId: row.media_id,
    title: row.title,
    mediaType: row.media_type ?? null,
    parentFolderId: row.parent_folder_id ?? null,
    folderPath: row.folder_path ?? '',
    kind: row.kind,
    indexStatus: row.index_status,
    contentHash: row.content_hash ?? null,
    contentLen: row.content_len ?? 0,
    error: row.error ?? null,
    updatedAt: row.updated_at ?? 0,
  };
}

function toTrackedKbRow(row) {
  return {
    id: row.kb_id,
    name: row.name ?? '',
    description: row.description ?? '',
    contentCount: Number(row.content_count ?? 0),
    addedAt: Number(row.added_at ?? 0),
    updatedAt: Number(row.updated_at ?? 0),
  };
}

function toTrackedDocRow(row) {
  return {
    knowledgeBaseId: row.kb_id,
    mediaId: row.media_id,
    title: row.title ?? '',
    mediaType: row.media_type ?? null,
    parentFolderId: row.parent_folder_id ?? null,
    folderPath: row.folder_path ?? '',
    addedAt: Number(row.added_at ?? 0),
    updatedAt: Number(row.updated_at ?? 0),
  };
}

const SELECT_DOC_COLUMNS =
  'kb_id, media_id, title, media_type, parent_folder_id, folder_path, kind, index_status, content_hash, content_len, error, updated_at';

class LocalIndex {
  constructor(db, dbPath, dir) {
    this.db = db;
    this.dbPath = dbPath;
    this.dir = dir;
  }

  close() {
    try {
      this.db.close();
    } catch {
      // already closed
    }
  }

  run(sql, params = []) {
    return this.db.prepare(sql).run(...params);
  }

  get(sql, params = []) {
    return this.db.prepare(sql).get(...params);
  }

  all(sql, params = []) {
    return this.db.prepare(sql).all(...params);
  }

  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore rollback failure
      }
      throw error;
    }
  }

  getMeta(key) {
    const row = this.get('SELECT value FROM meta WHERE key = ?', [key]);
    return row && row.value !== undefined && row.value !== null ? String(row.value) : null;
  }

  setMeta(key, value) {
    if (value === undefined || value === null || value === '') {
      this.run('DELETE FROM meta WHERE key = ?', [key]);
      return;
    }
    this.run('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, String(value)]);
  }

  clearAll() {
    this.transaction(() => {
      this.run('DELETE FROM chunk_vectors');
      this.run('DELETE FROM chunks_fts');
      this.run('DELETE FROM chunks');
      this.run('DELETE FROM docs');
      this.run('DELETE FROM kbs');
      this.run("DELETE FROM meta WHERE key LIKE 'scope:%'");
      for (const key of ['lastAttemptAt', 'lastSyncAt', 'lastSyncMode', 'lastDeepSyncAt', 'lastError', 'embeddingError']) {
        this.run('DELETE FROM meta WHERE key = ?', [key]);
      }
    });
  }

  listKbs() {
    return this.all('SELECT kb_id AS kbId, name, synced_at AS syncedAt FROM kbs ORDER BY kb_id').map((row) => ({
      kbId: row.kbId,
      name: row.name ?? '',
      syncedAt: row.syncedAt ?? 0,
    }));
  }

  ensureKb(kbId, name) {
    this.run('INSERT OR IGNORE INTO kbs (kb_id, name) VALUES (?, ?)', [kbId, name || '']);
  }

  upsertKb(kbId, name, syncedAt) {
    this.run(
      'INSERT INTO kbs (kb_id, name, synced_at) VALUES (?, ?, ?) ON CONFLICT(kb_id) DO UPDATE SET name = excluded.name, synced_at = excluded.synced_at',
      [kbId, name || '', syncedAt || 0],
    );
  }

  deleteKb(kbId) {
    return this.transaction(() => {
      this.run('DELETE FROM chunk_vectors WHERE chunk_id IN (SELECT id FROM chunks WHERE kb_id = ?)', [kbId]);
      this.run('DELETE FROM chunks_fts WHERE rowid IN (SELECT id FROM chunks WHERE kb_id = ?)', [kbId]);
      this.run('DELETE FROM chunks WHERE kb_id = ?', [kbId]);
      const removedDocs = this.get('SELECT COUNT(*) AS n FROM docs WHERE kb_id = ?', [kbId])?.n ?? 0;
      this.run('DELETE FROM docs WHERE kb_id = ?', [kbId]);
      this.run('DELETE FROM kbs WHERE kb_id = ?', [kbId]);
      return Number(removedDocs);
    });
  }

  listTrackedKbs() {
    return this.all(
      'SELECT kb_id, name, description, content_count, added_at, updated_at FROM tracked_kbs ORDER BY added_at, kb_id',
    ).map(toTrackedKbRow);
  }

  getTrackedKb(kbId) {
    const row = this.get(
      'SELECT kb_id, name, description, content_count, added_at, updated_at FROM tracked_kbs WHERE kb_id = ?',
      [kbId],
    );
    return row ? toTrackedKbRow(row) : null;
  }

  /** Add or refresh a tracked library while keeping its original added_at value. */
  upsertTrackedKb(kb) {
    const kbId = String(kb?.id ?? kb?.kbId ?? '');
    if (!kbId) throw new TypeError('tracked knowledge base requires an id');
    const now = Number.isFinite(Number(kb?.updatedAt)) && Number(kb.updatedAt) > 0 ? Number(kb.updatedAt) : Date.now();
    const addedAt = Number.isFinite(Number(kb?.addedAt)) && Number(kb.addedAt) > 0 ? Number(kb.addedAt) : now;
    this.run(
      `INSERT INTO tracked_kbs (kb_id, name, description, content_count, added_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(kb_id) DO UPDATE SET
         name = excluded.name,
         description = excluded.description,
         content_count = excluded.content_count,
         updated_at = excluded.updated_at`,
      [kbId, kb.name || '', kb.description || '', Number(kb.contentCount ?? 0) || 0, addedAt, now],
    );
  }

  /** Remove a tracked library together with every locally indexed document under it. */
  removeTrackedKb(kbId) {
    return this.transaction(() => {
      const removedDocs =
        Number(this.get('SELECT COUNT(*) AS n FROM docs WHERE kb_id = ?', [kbId])?.n ?? 0) +
        Number(this.get('SELECT COUNT(*) AS n FROM tracked_docs WHERE kb_id = ?', [kbId])?.n ?? 0);
      this.run('DELETE FROM chunk_vectors WHERE chunk_id IN (SELECT id FROM chunks WHERE kb_id = ?)', [kbId]);
      this.run('DELETE FROM chunks_fts WHERE rowid IN (SELECT id FROM chunks WHERE kb_id = ?)', [kbId]);
      this.run('DELETE FROM chunks WHERE kb_id = ?', [kbId]);
      this.run('DELETE FROM docs WHERE kb_id = ?', [kbId]);
      this.run('DELETE FROM kbs WHERE kb_id = ?', [kbId]);
      this.run('DELETE FROM tracked_docs WHERE kb_id = ?', [kbId]);
      this.run('DELETE FROM tracked_kbs WHERE kb_id = ?', [kbId]);
      return removedDocs;
    });
  }

  listTrackedDocs(kbId) {
    return this.all(
      'SELECT kb_id, media_id, title, media_type, parent_folder_id, folder_path, added_at, updated_at FROM tracked_docs WHERE kb_id = ? ORDER BY added_at, media_id',
      [kbId],
    ).map(toTrackedDocRow);
  }

  getTrackedDocMap(kbId) {
    const map = new Map();
    for (const doc of this.listTrackedDocs(kbId)) map.set(doc.mediaId, doc);
    return map;
  }

  getTrackedDoc(kbId, mediaId) {
    const row = this.get(
      'SELECT kb_id, media_id, title, media_type, parent_folder_id, folder_path, added_at, updated_at FROM tracked_docs WHERE kb_id = ? AND media_id = ?',
      [kbId, mediaId],
    );
    return row ? toTrackedDocRow(row) : null;
  }

  /** Add or refresh a tracked document while keeping its original added_at value. */
  upsertTrackedDoc(doc) {
    const kbId = String(doc?.knowledgeBaseId ?? doc?.kbId ?? '');
    const mediaId = String(doc?.mediaId ?? doc?.id ?? '');
    if (!kbId || !mediaId) throw new TypeError('tracked document requires knowledgeBaseId and mediaId');
    const now = Number.isFinite(Number(doc?.updatedAt)) && Number(doc.updatedAt) > 0 ? Number(doc.updatedAt) : Date.now();
    const addedAt = Number.isFinite(Number(doc?.addedAt)) && Number(doc.addedAt) > 0 ? Number(doc.addedAt) : now;
    this.run(
      `INSERT INTO tracked_docs (kb_id, media_id, title, media_type, parent_folder_id, folder_path, added_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(kb_id, media_id) DO UPDATE SET
         title = excluded.title,
         media_type = excluded.media_type,
         parent_folder_id = excluded.parent_folder_id,
         folder_path = excluded.folder_path,
         updated_at = excluded.updated_at`,
      [
        kbId,
        mediaId,
        doc.title || '',
        doc.mediaType ?? doc.type ?? null,
        doc.parentFolderId ?? null,
        doc.folderPath || '',
        addedAt,
        now,
      ],
    );
  }

  /** Stop tracking a single document and remove its local chunks/rows. */
  removeTrackedDoc(kbId, mediaId) {
    return this.transaction(() => {
      const hadTracked = Boolean(this.get('SELECT 1 AS one FROM tracked_docs WHERE kb_id = ? AND media_id = ?', [kbId, mediaId]));
      const ids = this.all('SELECT id FROM chunks WHERE kb_id = ? AND media_id = ?', [kbId, mediaId]).map((row) => row.id);
      if (ids.length > 0) {
        const placeholders = ids.map(() => '?').join(',');
        this.run(`DELETE FROM chunk_vectors WHERE chunk_id IN (${placeholders})`, ids);
        this.run(`DELETE FROM chunks_fts WHERE rowid IN (${placeholders})`, ids);
        this.run('DELETE FROM chunks WHERE kb_id = ? AND media_id = ?', [kbId, mediaId]);
      }
      const removed = Number(this.get('SELECT COUNT(*) AS n FROM docs WHERE kb_id = ? AND media_id = ?', [kbId, mediaId])?.n ?? 0);
      this.run('DELETE FROM docs WHERE kb_id = ? AND media_id = ?', [kbId, mediaId]);
      this.run('DELETE FROM tracked_docs WHERE kb_id = ? AND media_id = ?', [kbId, mediaId]);
      return { removedDocs: removed, removedTracking: hadTracked };
    });
  }

  /** Per-tracked-document index and vector status for the Web UI and tools. */
  trackedDocumentStatuses(kbId, tag) {
    return this.all(
      `SELECT t.kb_id, t.media_id, t.title, t.media_type, t.parent_folder_id, t.folder_path, t.added_at, t.updated_at,
              d.kind, d.index_status, d.error, d.updated_at AS indexed_at, d.content_len,
              (SELECT COUNT(*) FROM chunks c WHERE c.kb_id = t.kb_id AND c.media_id = t.media_id) AS chunks,
              (SELECT COUNT(*) FROM chunks c JOIN chunk_vectors v ON v.chunk_id = c.id
                WHERE c.kb_id = t.kb_id AND c.media_id = t.media_id AND v.tag = ?) AS vectors
       FROM tracked_docs t
       LEFT JOIN docs d ON d.kb_id = t.kb_id AND d.media_id = t.media_id
       WHERE t.kb_id = ?
       ORDER BY t.added_at, t.title, t.media_id`,
      [tag, kbId],
    ).map((row) => ({
      ...toTrackedDocRow(row),
      kind: row.kind ?? null,
      indexStatus: row.index_status ?? null,
      error: row.error ?? null,
      indexedAt: row.indexed_at ? Number(row.indexed_at) : null,
      contentLen: Number(row.content_len ?? 0),
      chunks: Number(row.chunks ?? 0),
      vectors: Number(row.vectors ?? 0),
    }));
  }

  getDocMap(kbId) {
    const map = new Map();
    for (const row of this.all(`SELECT ${SELECT_DOC_COLUMNS} FROM docs WHERE kb_id = ?`, [kbId])) {
      const doc = toDocRow(row);
      map.set(doc.mediaId, doc);
    }
    return map;
  }

  upsertDoc(doc) {
    this.run(
      `INSERT INTO docs (kb_id, media_id, title, media_type, parent_folder_id, folder_path, kind, index_status, content_hash, content_len, error, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(kb_id, media_id) DO UPDATE SET
         title = excluded.title, media_type = excluded.media_type, parent_folder_id = excluded.parent_folder_id,
         folder_path = excluded.folder_path, kind = excluded.kind, index_status = excluded.index_status,
         content_hash = excluded.content_hash, content_len = excluded.content_len, error = excluded.error,
         updated_at = excluded.updated_at`,
      [
        doc.kbId,
        doc.mediaId,
        doc.title || '',
        doc.mediaType ?? null,
        doc.parentFolderId ?? null,
        doc.folderPath || '',
        doc.kind || 'unknown',
        doc.indexStatus || 'error',
        doc.contentHash ?? null,
        doc.contentLen ?? 0,
        doc.error ?? null,
        doc.updatedAt ?? 0,
      ],
    );
  }

  deleteDoc(kbId, mediaId) {
    return this.transaction(() => {
      const ids = this.all('SELECT id FROM chunks WHERE kb_id = ? AND media_id = ?', [kbId, mediaId]).map((row) => row.id);
      if (ids.length > 0) {
        const placeholders = ids.map(() => '?').join(',');
        this.run(`DELETE FROM chunk_vectors WHERE chunk_id IN (${placeholders})`, ids);
        this.run(`DELETE FROM chunks_fts WHERE rowid IN (${placeholders})`, ids);
        this.run('DELETE FROM chunks WHERE kb_id = ? AND media_id = ?', [kbId, mediaId]);
      }
      this.run('DELETE FROM docs WHERE kb_id = ? AND media_id = ?', [kbId, mediaId]);
    });
  }

  deleteDocChunks(kbId, mediaId) {
    const ids = this.all('SELECT id FROM chunks WHERE kb_id = ? AND media_id = ?', [kbId, mediaId]).map((row) => row.id);
    if (ids.length === 0) return;
    const placeholders = ids.map(() => '?').join(',');
    this.run(`DELETE FROM chunk_vectors WHERE chunk_id IN (${placeholders})`, ids);
    this.run(`DELETE FROM chunks_fts WHERE rowid IN (${placeholders})`, ids);
    this.run('DELETE FROM chunks WHERE kb_id = ? AND media_id = ?', [kbId, mediaId]);
  }

  /**
   * Replace a document's chunks, FTS rows, vectors and doc row atomically.
   * `doc` is the metadata row (without contentHash/contentLen; filled here).
   */
  replaceDocument(doc, content, contentHash) {
    const parts = chunkText(content);
    return this.transaction(() => {
      this.deleteDocChunks(doc.kbId, doc.mediaId);
      this.upsertDoc({ ...doc, kind: doc.kind, indexStatus: 'indexed', contentHash, contentLen: content.length, error: null, updatedAt: doc.updatedAt });
      const titleTokens = tokenize(doc.title || '').join(' ');
      for (let index = 0; index < parts.length; index += 1) {
        const part = parts[index];
        const bodyTokens = tokenize(part.text);
        const result = this.run(
          'INSERT INTO chunks (kb_id, media_id, chunk_index, content, char_start, char_end, token_count) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [doc.kbId, doc.mediaId, index, part.text, part.start, part.end, bodyTokens.length],
        );
        const chunkId = Number(result.lastInsertRowid);
        this.run('INSERT INTO chunks_fts (rowid, tokens_title, tokens_body) VALUES (?, ?, ?)', [chunkId, titleTokens, bodyTokens.join(' ')]);
      }
      return parts.length;
    });
  }

  /** Update title metadata and FTS tokens without re-reading the body; vectors are invalidated for re-embedding. */
  refreshDocTitle(kbId, mediaId, title, updatedAt) {
    return this.transaction(() => {
      this.run('UPDATE docs SET title = ?, updated_at = ? WHERE kb_id = ? AND media_id = ?', [title || '', updatedAt ?? Date.now(), kbId, mediaId]);
      const titleTokens = tokenize(title || '').join(' ');
      const chunks = this.all('SELECT id, content FROM chunks WHERE kb_id = ? AND media_id = ?', [kbId, mediaId]);
      for (const chunk of chunks) {
        this.run('DELETE FROM chunks_fts WHERE rowid = ?', [chunk.id]);
        const bodyTokens = tokenize(chunk.content);
        this.run('INSERT INTO chunks_fts (rowid, tokens_title, tokens_body) VALUES (?, ?, ?)', [chunk.id, titleTokens, bodyTokens.join(' ')]);
      }
      if (chunks.length > 0) {
        const ids = chunks.map((chunk) => chunk.id);
        const placeholders = ids.map(() => '?').join(',');
        this.run(`DELETE FROM chunk_vectors WHERE chunk_id IN (${placeholders})`, ids);
      }
    });
  }

  setVector(chunkId, tag, model, dims, vector) {
    const float = vector instanceof Float32Array ? vector : new Float32Array(vector);
    const buffer = Buffer.from(new Uint8Array(float.buffer, float.byteOffset, float.byteLength));
    this.run(
      `INSERT INTO chunk_vectors (chunk_id, tag, model, dims, vec, updated_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(chunk_id) DO UPDATE SET tag = excluded.tag, model = excluded.model, dims = excluded.dims, vec = excluded.vec, updated_at = excluded.updated_at`,
      [chunkId, tag, model || '', dims, buffer, Date.now()],
    );
  }

  chunksMissingVectors(tag, ids = null) {
    const scope = ids ? ` AND c.kb_id IN (${ids.map(() => '?').join(',')})` : '';
    return this.all(
      `SELECT c.id AS chunkId, c.kb_id AS kbId, c.media_id AS mediaId, c.content AS content, d.title AS title
       FROM chunks c JOIN docs d ON d.kb_id = c.kb_id AND d.media_id = c.media_id
       LEFT JOIN chunk_vectors v ON v.chunk_id = c.id AND v.tag = ?
       WHERE v.chunk_id IS NULL${scope} ORDER BY c.id`,
      [tag, ...(ids ?? [])],
    );
  }

  vectorCount(tag) {
    return Number(this.get('SELECT COUNT(*) AS n FROM chunk_vectors WHERE tag = ?', [tag])?.n ?? 0);
  }

  counts() {
    const docRow = this.get(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN index_status = 'indexed' THEN 1 ELSE 0 END), 0) AS indexed,
              COALESCE(SUM(CASE WHEN index_status = 'skipped' THEN 1 ELSE 0 END), 0) AS skipped,
              COALESCE(SUM(CASE WHEN index_status = 'error' THEN 1 ELSE 0 END), 0) AS error
       FROM docs`,
    ) ?? {};
    const chunks = Number(this.get('SELECT COUNT(*) AS n FROM chunks')?.n ?? 0);
    const kbs = Number(this.get('SELECT COUNT(*) AS n FROM kbs')?.n ?? 0);
    return {
      docs: {
        total: Number(docRow.total ?? 0),
        indexed: Number(docRow.indexed ?? 0),
        skipped: Number(docRow.skipped ?? 0),
        error: Number(docRow.error ?? 0),
      },
      chunks,
      kbs,
    };
  }

  /** BM25 search returning chunk rows ordered by score; one chunk per matching hit. */
  searchFts(tokens, { kbId = '', limit = 40 } = {}) {
    if (tokens.length === 0) return [];
    const match = buildFtsQuery(tokens);
    const params = [match];
    let kbClause = '';
    if (kbId) {
      kbClause = ' AND c.kb_id = ?';
      params.push(kbId);
    }
    params.push(limit);
    const rows = this.all(
      `SELECT c.id AS chunkId, c.kb_id AS kbId, c.media_id AS mediaId, c.chunk_index AS chunkIndex,
              c.content AS content, c.char_start AS charStart, c.char_end AS charEnd,
              d.title AS title, d.media_type AS mediaType, d.parent_folder_id AS parentFolderId, d.folder_path AS folderPath,
              k.name AS kbName, bm25(chunks_fts, 3.0, 1.0) AS rank
       FROM chunks_fts
       JOIN chunks c ON c.id = chunks_fts.rowid
       JOIN docs d ON d.kb_id = c.kb_id AND d.media_id = c.media_id
       JOIN kbs k ON k.kb_id = c.kb_id
       WHERE chunks_fts MATCH ?${kbClause}
       ORDER BY rank LIMIT ?`,
      params,
    );
    return rows.map((row) => ({ ...row, score: -Number(row.rank ?? 0) }));
  }

  /** Substring fallback for single-character or punctuation-only queries. */
  searchSubstring(needle, { kbId = '', limit = 40 } = {}) {
    const term = String(needle ?? '').trim();
    if (!term) return [];
    const params = [term, term];
    let kbClause = '';
    if (kbId) {
      kbClause = ' AND c.kb_id = ?';
      params.push(kbId);
    }
    params.push(limit);
    const rows = this.all(
      `SELECT c.id AS chunkId, c.kb_id AS kbId, c.media_id AS mediaId, c.chunk_index AS chunkIndex,
              c.content AS content, c.char_start AS charStart, c.char_end AS charEnd,
              d.title AS title, d.media_type AS mediaType, d.parent_folder_id AS parentFolderId, d.folder_path AS folderPath,
              k.name AS kbName
       FROM chunks c
       JOIN docs d ON d.kb_id = c.kb_id AND d.media_id = c.media_id
       JOIN kbs k ON k.kb_id = c.kb_id
       WHERE (instr(lower(c.content), lower(?)) > 0 OR instr(lower(d.title), lower(?)) > 0)${kbClause}
       ORDER BY c.id LIMIT ?`,
      params,
    );
    const lowerTerm = term.toLowerCase();
    return rows.map((row) => {
      const body = String(row.content ?? '').toLowerCase();
      const title = String(row.title ?? '').toLowerCase();
      let occurrences = 0;
      let at = body.indexOf(lowerTerm);
      while (at >= 0) {
        occurrences += 1;
        at = body.indexOf(lowerTerm, at + lowerTerm.length);
      }
      if (title.includes(lowerTerm)) occurrences += 3;
      return { ...row, score: 1 + occurrences };
    });
  }

  /**
   * Brute-force cosine search over locally stored vectors for the given tag.
   * Returns the best chunk per document, sorted by similarity (descending).
   */
  searchVectors(tag, queryVector, { kbId = '', limit = 40 } = {}) {
    if (!queryVector || queryVector.length === 0) return [];
    const params = [tag];
    let kbClause = '';
    if (kbId) {
      kbClause = ' AND c.kb_id = ?';
      params.push(kbId);
    }
    const rows = this.all(
      `SELECT v.chunk_id AS chunkId, v.dims AS dims, v.vec AS vec,
              c.kb_id AS kbId, c.media_id AS mediaId, c.chunk_index AS chunkIndex, c.content AS content,
              c.char_start AS charStart, c.char_end AS charEnd,
              d.title AS title, d.media_type AS mediaType, d.parent_folder_id AS parentFolderId, d.folder_path AS folderPath,
              k.name AS kbName
       FROM chunk_vectors v
       JOIN chunks c ON c.id = v.chunk_id
       JOIN docs d ON d.kb_id = c.kb_id AND d.media_id = c.media_id
       JOIN kbs k ON k.kb_id = c.kb_id
       WHERE v.tag = ?${kbClause}`,
      params,
    );
    const best = new Map();
    for (const row of rows) {
      if (row.dims !== queryVector.length) continue;
      const vector = decodeVector(row.vec, row.dims);
      if (!vector) continue;
      const score = cosine(queryVector, vector);
      // Orthogonal or opposite vectors are not semantic matches; keep only positive similarity.
      if (!(score > 1e-6)) continue;
      const key = `${row.kbId}\u0000${row.mediaId}`;
      const current = best.get(key);
      if (!current || score > current.score) {
        best.set(key, {
          chunkId: row.chunkId,
          kbId: row.kbId,
          mediaId: row.mediaId,
          chunkIndex: row.chunkIndex,
          content: row.content,
          title: row.title,
          mediaType: row.mediaType,
          parentFolderId: row.parentFolderId,
          folderPath: row.folderPath,
          kbName: row.kbName,
          score,
        });
      }
    }
    return [...best.values()].sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

export async function openLocalIndex(dir) {
  let sqlite;
  try {
    sqlite = await import('node:sqlite');
  } catch (error) {
    throw new LocalIndexUnavailableError(`当前 Node 运行时不支持 node:sqlite，无法启用本地全文索引：${error?.message || error}`);
  }
  const DatabaseSync = sqlite.DatabaseSync ?? sqlite.default?.DatabaseSync;
  if (typeof DatabaseSync !== 'function') {
    throw new LocalIndexUnavailableError('当前 Node 运行时不提供 node:sqlite 的 DatabaseSync，无法启用本地全文索引。');
  }
  let resolved;
  try {
    resolved = path.resolve(String(dir));
    fs.mkdirSync(resolved, { recursive: true });
  } catch (error) {
    throw new LocalIndexUnavailableError(`无法创建本地索引目录（${dir}）：${error?.message || error}`);
  }
  const dbPath = path.join(resolved, 'index.sqlite');
  let db;
  try {
    db = new DatabaseSync(dbPath);
    db.exec('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA synchronous = NORMAL');
    db.exec('PRAGMA busy_timeout = 5000');
    db.exec(SCHEMA);
    const row = db.prepare('SELECT value FROM meta WHERE key = ?').get('schema_version');
    const version = row?.value ? String(row.value) : null;
    if (version === null) {
      db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)').run('schema_version', SCHEMA_VERSION);
    } else if (version !== SCHEMA_VERSION) {
      db.close();
      throw new LocalIndexUnavailableError(`本地索引版本不兼容（现有 ${version}，需要 ${SCHEMA_VERSION}）；请删除或重建索引目录后重试。`);
    }
    // The tracked-scope model makes the old cache (built from every visible
    // library) unusable: untracked documents must never leak into search again.
    // Clear the derived index once, while keeping credentials and configuration.
    const trackedScopeReady = db.prepare('SELECT value FROM meta WHERE key = ?').get('tracked_scope_v1');
    if (!trackedScopeReady) {
      db.exec('BEGIN IMMEDIATE');
      try {
        db.exec('DELETE FROM chunk_vectors; DELETE FROM chunks_fts; DELETE FROM chunks; DELETE FROM docs; DELETE FROM kbs;');
        const deleteMeta = db.prepare('DELETE FROM meta WHERE key = ?');
        for (const key of [
          'lastAttemptAt',
          'lastSyncAt',
          'lastSyncMode',
          'lastDeepSyncAt',
          'lastError',
          'embeddingError',
        ]) {
          deleteMeta.run(key);
        }
        db.prepare("DELETE FROM meta WHERE key LIKE 'scope:%'").run();
        db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)').run('tracked_scope_v1', '1');
        db.exec('COMMIT');
      } catch (error) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // ignore rollback failure
        }
        throw error;
      }
    }
  } catch (error) {
    try {
      db?.close();
    } catch {
      // ignore
    }
    if (error instanceof LocalIndexUnavailableError) throw error;
    throw new LocalIndexUnavailableError(`无法打开本地索引数据库（${dbPath}）：${error?.message || error}`);
  }
  return new LocalIndex(db, dbPath, resolved);
}

export { LocalIndex };
