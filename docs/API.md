# dsh-ima host API contract (v0.4)

This document is the contract between the Host half (`index.js`, `lib/*`) and the Web Client
half (`client.js`). Both halves ship in the package `dsh-tencent-ima`.

## Transport

- The Host registers a JSON `ctx.connection.fetch` route at `path: '/api/dsh-ima'`,
  `methods: ['GET', 'POST']`, `requestBody: 'buffered'`.
- The Client calls `fetch('api/dsh-ima', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, ...params }) })`.
  (Relative path, exactly like `@local/sticky-notes` uses `api/sticky-notes`.)
- `GET /api/dsh-ima` returns the `status` response (same shape as `{ action: 'status' }`).
- Request body: a JSON object with a string `action`. Unknown actions are rejected (HTTP 400).
- Response: `Content-Type: application/json; charset=utf-8`.
  - Success: HTTP 200, `{ "ok": true, ...data }`.
  - Failure: HTTP 4xx/5xx, `{ "ok": false, "error": "<human readable Chinese message>" }`.
    The client shows `error` directly. API key material never appears in any response or error.
- All actions except `status`, `saveCredentials`, `clearCredentials`, `testConnection` require
  configured credentials; if missing, the Host returns HTTP 400 with an actionable Chinese error.

## File upload

Send one file per `POST /api/dsh-ima/upload`. Set `Content-Type` to `application/octet-stream`
and send the raw bytes. Encode each of the following header values with `encodeURIComponent`.

- `X-Ima-Kb` identifies the writable destination knowledge base.
- `X-Ima-Folder` identifies an existing folder. Omit it for the root.
- `X-Ima-Name` specifies the filename including its extension.

The Host checks the filename and file size, checks for existing names, creates the media,
transfers its bytes to Tencent COS, then adds the media to the knowledge base. A duplicate
name stops the upload. Successful responses include `ok`, `name`, `mediaId`,
`syncScheduled` and `tracked`. `tracked` reports whether the uploaded item was recognized
and added automatically as an article because its destination knowledge base was already
added to the plugin. `syncScheduled` reports whether a local refresh was queued for added
articles; the queue only covers manually added knowledge bases and articles. Indexing
support depends on the document type.

## Credential precedence (Host)

`DSH credential store (refs IMA_CLIENT_ID / IMA_API_KEY) > plugin config (cordis.patch.yml config.clientId/apiKey) > environment IMA_CLIENT_ID/IMA_API_KEY (also IMA_OPENAPI_CLIENTID/IMA_OPENAPI_APIKEY) > ~/.config/ima/{client_id,api_key}`.

The UI saves credentials through `ctx.credentials.set(...)`, which writes the DSH credential
store (by default `~/.dsh/.credentials.yaml`, outside the repository). `cordis.patch.yml` in
the repository ships without secrets.

## Actions

### `status` (also `GET`)

Response data:

```json
{
  "configured": true,
  "writable": true,
  "source": "credentials",
  "fields": {
    "clientId": { "configured": true, "source": "credentials", "masked": "abcd…wxyz" },
    "apiKey": { "configured": true, "source": "credentials" }
  },
  "credentialRefs": { "clientId": "IMA_CLIENT_ID", "apiKey": "IMA_API_KEY" },
  "endpoint": "https://ima.qq.com"
}
```

- `configured`: both client id and API key resolved.
- `writable`: `ctx.credentials.set/unset` is available; when `false` the UI disables saving and
  explains that `cordis.patch.yml`/environment must be used.
- `source`: overall source when both fields agree, otherwise `"mixed"`; `null` when unconfigured.
  Field source values: `"credentials" | "config" | "env" | "file" | null`.
- `fields.apiKey` never carries a mask or value. `fields.clientId.masked` is a display-only
  preview (never the full value) when known, otherwise `null`.

### `saveCredentials`

Request: `{ "action": "saveCredentials", "clientId"?: string, "apiKey"?: string }`

- At least one of `clientId` / `apiKey` must be a non-empty string after trimming; otherwise
  HTTP 400 `参数错误：...`. Provided values are stored with `ctx.credentials.set('IMA_CLIENT_ID'|'IMA_API_KEY', value)`.
- Response: `{ "ok": true, "status": <same as status data>, "syncScheduled": boolean }`.
- If `writable` is false: HTTP 400 with an explanation that only environment/config/file
  configuration is available in this DSH composition.
- When credentials are configured, at least one article has been added and `syncEnabled` is
  true, the Host queues a quick sync about 0.8 s after saving, so the index does not have to
  wait for the next heartbeat interval. `syncScheduled` is `true` in that case; the UI should
  poll `indexStatus` (and refresh `knowledgeState`) shortly after saving (e.g. ~1.4 s and
  ~3.6 s) so the auto-started sync and its completion are visible in the index bar/banner.

### `clearCredentials`

Request: `{ "action": "clearCredentials" }`

- Unsets `IMA_CLIENT_ID` and `IMA_API_KEY` from the DSH credential store (no-op when absent).
- Response: `{ "ok": true, "status": <status data> }`.

### `testConnection`

Request: `{ "action": "testConnection" }`

- Calls `search_knowledge_base` with `{ query: '', cursor: '', limit: 1 }` using current credentials.
- Response: `{ "ok": true, "latencyMs": 123, "reachable": true }`.

### `listKnowledgeBases`

Request: `{ "action": "listKnowledgeBases", "query"?: string, "cursor"?: string, "limit"?: number }`

- `query` may be empty (lists all visible knowledge bases); trimmed; if present must be a string.
- `limit` 1–20 (Host clamps or rejects out-of-range with 400; use default 20).
- Response data:

```json
{
  "items": [
    { "id": "ima_kb_example01", "name": "Example KB", "description": "…", "contentCount": 12, "memberCount": 2, "creator": "…", "isTop": false }
  ],
  "isEnd": true,
  "nextCursor": "CAg="
}
```

- `nextCursor` is only meaningful when `isEnd === false`; the client must use `isEnd` as the
  sole stop condition.

### `listKnowledge`

Request: `{ "action": "listKnowledge", "knowledgeBaseId": string, "folderId"?: string, "cursor"?: string, "limit"?: number }`

- `knowledgeBaseId` required; `folderId` optional (omit/empty string = knowledge-base root).
- `limit` 1–50 (default 20/50).
- Response data:

```json
{
  "items": [
    { "id": "folder_0000000000000001", "title": "Design docs", "type": 99, "parentFolderId": "ima_kb_example01", "tags": [] },
    { "id": "note_…/1234567890123456", "title": "Product requirements", "type": 11, "parentFolderId": "ima_kb_example01", "tags": [] },
    { "id": "markdown_…", "title": "deploy-notes.md", "type": 7, "parentFolderId": "ima_kb_example01", "tags": [] }
  ],
  "isEnd": true,
  "nextCursor": "CAg=",
  "path": [ { "id": "ima_kb_example01", "name": "Example KB" }, { "id": "folder_0000000000000001", "name": "Design docs" } ]
}
```

- `id` is the media id used by `readMedia` (keep the exact upstream `media_id` string; it may
  start with `note_`, `markdown_`, `folder_`, `img_`, `pdf_`, `word_` or `txt_`).
- `type`: upstream `media_type`: `99` folder, `11` note, `7` markdown, `9` image, `1` PDF,
  `3` Word document, `13` TXT file; other values may appear and must be handled generically.
- `path` is the breadcrumb from the knowledge-base root to the current folder (always non-empty
  when the API returns `current_path`; the client may fall back to `[]`).

### `searchKnowledge`

Request: `{ "action": "searchKnowledge", "knowledgeBaseId": string, "query": string, "cursor"?: string }`

- `query` is required and must be non-empty after trimming.
- Response data:

```json
{
  "items": [
    { "id": "note_…", "title": "Architecture notes v2", "type": 11, "parentFolderId": "ima_kb_example01", "snippet": "…highlight text…" }
  ],
  "isEnd": true,
  "nextCursor": ""
}
```

- `snippet` may be empty. The ima API matches titles (knowledge/note titles), not note bodies;
  the UI should state that hint near the search box. `searchKnowledge` results may include
  items inside folders; opening a note/markdown result uses `readMedia` directly.

### `readMedia`

Request: `{ "action": "readMedia", "mediaId": string }`

- Note, markdown and TXT content are fetched on the Host from signed URLs (never hand a signed
  markdown URL to the Client). PDF and image items return a signed URL for direct display by
  the Client. Markdown is returned as source text; rich rendering and URL safety live in the
  Client. Raw HTML in Markdown must not be injected as HTML.
- Response data:

```json
{ "kind": "note", "content": "…full text…", "length": 2771, "truncated": false }
```

```json
{ "kind": "markdown", "content": "…markdown source…", "length": 12393, "truncated": false }
```

```json
{ "kind": "text", "content": "…plain text…", "length": 4096, "truncated": false }
```

```json
{ "kind": "image", "url": "https://…" }
```

```json
{ "kind": "pdf", "url": "https://…" }
```

```json
{ "kind": "unsupported", "mediaType": 42 }
```

- `length` is the full character length before truncation; `content` for note, markdown and
  TXT is capped at 200,000 characters and `truncated` is `true` when capped (the client shows
  a notice). Image and PDF responses have no `content` or `length`.
- Word (`3`) and unknown media types return `kind: "unsupported"` with the upstream
  `mediaType`; the client shows a non-blocking notice.
- Upstream failure → HTTP 502/400 with `{ ok:false, error }`.

### `addableKnowledgeBases`

Request: `{ "action": "addableKnowledgeBases", "cursor"?: string, "limit"?: number }`

Response data: `{ "items": [ { "id": "ima_kb_…", "name": "…" } ], "isEnd": true, "nextCursor": "" }`.

### `importUrls`

Request: `{ "action": "importUrls", "knowledgeBaseId": string, "urls": string[], "folderId"?: string }`

- Write operation. `urls`: 1–10 non-empty strings, each `http://` or `https://`; duplicates are
  rejected; `folderId` optional.
- Response data: `{ "submitted": 2, "result": <raw upstream data, may be null>, "note": "导入任务已提交；文章导入完成后，请用文章搜索找到并添加它们。" }`.
- The UI must show a confirmation step and label this action as adding content to ima (写操作).
- A successful import does **not** add the imported items as articles and does **not** queue
  a sync. The UI tells the user to find and add them with article search; adding an article
  is what makes it eligible for local sync and indexing.

### Tracked knowledge scope

The Web UI does not automatically list every knowledge base or every item in an account.
A knowledge base is only a container for articles the user explicitly adds. Adding a base
does not add or fetch its articles. Only explicitly added articles are read in the
background, synchronized, indexed or vectorized.

### `knowledgeState`

Request: `{ "action": "knowledgeState", "knowledgeBaseId"?: string }`

- `knowledgeBases` always lists every added knowledge base, each with a `summary`.
- Without `knowledgeBaseId`, `documents` lists every added article across all added bases.
  With `knowledgeBaseId`, `documents` contains only that base's added articles; the
  `knowledgeBases` array is still complete.
- `documents` includes articles that have not been synced yet (`localStatus: "pending"`).
  `overview` summarizes all added articles; an article's `summary` is the same shape for
  one base.
- Response data:

```json
{
  "knowledgeBases": [
    {
      "id": "ima_kb_example01",
      "name": "Example KB",
      "description": "…",
      "contentCount": 12,
      "addedAt": 1766000000000,
      "updatedAt": 1766000000000,
      "summary": {
        "total": 1, "synced": 1, "pending": 0, "skipped": 0, "error": 0, "missing": 0,
        "vectorized": 1, "partiallyVectorized": 0, "unvectorized": 0, "chunks": 3, "vectors": 3
      }
    }
  ],
  "documents": [
    {
      "knowledgeBaseId": "ima_kb_example01",
      "mediaId": "markdown_example",
      "title": "deploy-notes.md",
      "mediaType": 7,
      "parentFolderId": "",
      "folderPath": "",
      "addedAt": 1766000000000,
      "updatedAt": 1766000000000,
      "kind": "markdown",
      "localStatus": "synced",
      "indexStatus": "indexed",
      "error": null,
      "indexedAt": 1766000010000,
      "contentLen": 1234,
      "chunks": 3,
      "vectors": 3,
      "vectorStatus": "complete"
    }
  ],
  "overview": {
    "total": 1, "synced": 1, "pending": 0, "skipped": 0, "error": 0, "missing": 0,
    "vectorized": 1, "partiallyVectorized": 0, "unvectorized": 0, "chunks": 3, "vectors": 3
  },
  "embedding": { "enabled": true, "ready": true }
}
```

- `localStatus`: `pending` (added, never indexed), `synced` (indexed), `skipped` (not an
  indexable note/Markdown article), `error` (last fetch failed), `missing` (the added
  article no longer exists remotely or is inaccessible). `indexStatus` is the stored local
  status (`indexed` / `skipped` / `error` / `missing`) or `null` before a first attempt.
- `vectorStatus`: `complete` (chunks > 0 and vectors >= chunks), `partial` (some vectors
  for the current embedding tag), `none` (indexable but no current vectors), or
  `not-applicable` (non-text articles). `chunks` / `vectors` are counts for the article.
- Index unavailable → HTTP 503. Other local failures → HTTP 502 with a sanitized message.

### `addKnowledgeBase`

Request: `{ "action": "addKnowledgeBase", "knowledgeBaseId": string }`

- Verifies that the base exists and is visible by paging `search_knowledge_base`; HTTP 404
  with a “未找到知识库…” message otherwise. Adds only the base metadata to the tracked
  scope; it does not track or fetch any articles.
- Response: `{ "knowledgeBase": <knowledge-base object>, ...<knowledgeState for this base> }`.
  As with `knowledgeState`, `documents` in this response only contains this base's articles.
- HTTP 400 for invalid input, 502 for other upstream/local failures.

### `removeKnowledgeBase`

Request: `{ "action": "removeKnowledgeBase", "knowledgeBaseId": string }`

- Removes the base from the tracked scope and deletes its tracked articles, local docs,
  chunks and vectors. It never deletes anything in ima. Removing a base that is not added
  succeeds idempotently.
- Response: `{ "removed": boolean, ...<knowledgeState with all documents> }`.
- HTTP 503 if the local index is unavailable, 502 for other failures.

### `addKnowledgeDocument`

Request: `{ "action": "addKnowledgeDocument", "knowledgeBaseId": string, "mediaId": string }`

- The knowledge base must already be added (HTTP 400 otherwise). The Host pages the
  remote folder tree to verify the article exists (HTTP 404 otherwise) and rejects folders
  (HTTP 400 `仅支持添加文章，不能添加文件夹。`). `mediaId` is the upstream
  `media_id`; for article search results use their `id`.
- Adds the article to the tracked scope. The Host attempts a quick sync of that base about
  0.8 s later; indexing starts as `pending` until that sync finishes.
- Response: `{ "document": { "mediaId", "title", "mediaType", "parentFolderId", "folderPath" }, "syncScheduled": boolean, ...<knowledgeState for this base> }`.
  The response's `documents` only contains this base's articles.

### `addAllKnowledgeDocuments`

Request: `{ "action": "addAllKnowledgeDocuments", "knowledgeBaseId": string }`

- The knowledge base must already be added (HTTP 400 otherwise). The Host recursively pages
  all folders of the base and adds every non-folder article to the tracked scope. Folders are
  never tracked, already-added articles keep their state, and nothing in ima is modified.
- The Host attempts a quick sync of that base about 0.8 s later; new articles start as
  `pending` until that sync finishes.
- Response: `{ "knowledgeBaseId": string, "added": number, "existing": number, "total": number, "syncScheduled": boolean, ...<knowledgeState for this base> }`.
  `added` counts newly tracked articles, `existing` counts already tracked remote articles
  seen during this pass, and `total` is the tracked article count after the operation.

### `removeKnowledgeDocument`

Request: `{ "action": "removeKnowledgeDocument", "knowledgeBaseId": string, "mediaId": string }`

- Removes only this article from the tracked scope and deletes its local docs, chunks and
  vectors. It does not delete anything in ima. Removing an article that is not tracked is
  idempotent and returns `removed: false`.
- Response: `{ "removed": boolean, ...<knowledgeState for this base> }`.

## Local full-text index and heartbeat sync (v0.3)

v0.3 adds a local search index, a heartbeat synchronizer and an optional external embedding
provider. Remote vector databases are **not** part of v0.3.

- **Index storage**: a standalone SQLite database at `$DSH_HOME/ima-index/index.sqlite`
  (default `~/.dsh/ima-index/index.sqlite`, configurable with `config.indexDir`), using Node's
  built-in `node:sqlite` (no npm dependency). It stores manually added bases/articles
  (`tracked_kbs`, `tracked_docs`), the catalog of already-synchronized docs (`docs`), chunk
  text (`chunks`), pre-tokenized CJK-bigram FTS5 rows (`chunks_fts`) and optional embedding
  vectors (`chunk_vectors`). Only added articles are synchronized; note/markdown bodies are
  indexed, while images, PDFs, docx and other non-text articles are recorded as `skipped`.
  On first opening an older index without the `tracked_scope_v1` marker, Host clears the old
  untracked cache (docs, chunks, vectors, kbs) so old out-of-scope content cannot leak into
  search; users must re-add articles.
- **Settings** (plugin `config` in `cordis.patch.yml`, editable from the configuration page):
  - `syncEnabled` (boolean, default `true`): run the heartbeat synchronizer in the Host.
  - `syncIntervalMinutes` (integer 5–1440, default `30`): quick-sync cadence.
  - `deepSyncHours` (integer 0–168, default `24`; `0` = no automatic deep sync, manual only):
    how often a scheduled sync re-fetches every text body to detect edits (the ima list API has
    no `updated_at`).
  - `embedding`: `{ "enabled": false, "baseUrl": "", "model": "", "dimensions": 0,
    "batchSize": 10, "timeoutMs": 30000, "apiKey": "" }`. `baseUrl` must be `https://`, except
    `http://` for `localhost` / `127.0.0.1` / `[::1]` (local Ollama). `dimensions` `0` sends
    no `dimensions` field and accepts the provider default. `apiKey` in config is a fallback
    and discouraged; see precedence below.
  - `ima` credentials are unchanged (see above). Configuration saved from the UI goes through
    `ctx.configEditor.edit(...)`, which writes the profile patch and may restart the plugin.
    Library-managed fields such as `clientId` / `apiKey` already present in config are preserved.
- **Embedding key precedence**: DSH credential store ref `IMA_EMBEDDING_API_KEY`
  (`ctx.credentials.set`) > `config.embedding.apiKey` > environment
  `IMA_EMBEDDING_API_KEY` / `IMA_EMBEDDING_APIKEY`. The key is never returned by any action.
- **Embedding request**: OpenAI-compatible `POST {baseUrl}/embeddings` (append `/embeddings`
  unless `baseUrl` already ends with it); JSON body `{ "model": "...", "input": ["...", ...] }`
  (+ `"dimensions": N` when configured); header `Authorization: Bearer <key>` when a key is
  configured. Batches of `batchSize` chunks (default 10; default batch is also safe for
  DashScope's 10-line limit). The response must contain `data[i].embedding` arrays. Vectors are
  stored locally as float32 and queried with cosine similarity in the Host. Vector rows are
  tagged by `baseUrl | model | dimensions`; changing any of them makes old vectors unused and
  the next sync re-embeds chunks from stored text without re-fetching ima.
- **Sync modes**:
  - `quick`: checks only bases with added articles and processes only their added articles.
    Adds new text docs, marks non-text ones `skipped`, marks articles no longer present in
    the remote tree as `missing` and removes their chunks/vectors, updates metadata, and
    embeds chunks missing a current vector. It does **not** re-fetch bodies of already
    indexed docs, so body edits are not detected.
  - `deep`: additionally re-fetches the bodies of every added indexable article and
    re-chunks/re-embeds when the content hash changed. This costs one or two upstream calls
    per article (note: `get_media_info` + `get_doc_content`; markdown: `get_media_info` +
    signed-URL download) and is throttled (sequential requests with a small delay; stops
    early on ima rate limits).
  - `rebuild`: clears local data for the selected added articles (and only those) and runs a
    deep sync. Untracked articles are never fetched.
  - Added non-text articles are recorded as `skipped`; failed fetches are recorded as `error`
    and retried on later syncs. Moving or deleting an article remotely does not remove it
    from tracked; it becomes `missing` in local status.
  - Heartbeat: when `syncEnabled` is true the Host schedules the next sync after the interval
    (with a small jitter), catches up shortly after startup if a sync is overdue, picks `deep`
    when `deepSyncHours` requires it, and pauses while a sync is already running. Nothing runs
    while DSH is closed. The next heartbeat sync is re-armed after a manual sync.

### `indexStatus`

Request: `{ "action": "indexStatus" }`

Response data:

```json
{
  "index": {
    "available": true,
    "error": null,
    "dir": "~/.dsh/ima-index",
    "running": false,
    "runningMode": null,
    "runningKnowledgeBaseIds": [],
    "syncEnabled": true,
    "syncIntervalMinutes": 30,
    "deepSyncHours": 24,
    "lastAttemptAt": 1765840000000,
    "lastSyncAt": 1765840028000,
    "lastSyncMode": "deep",
    "lastDeepSyncAt": 1765840028000,
    "lastError": null,
    "embeddingError": null,
    "nextSyncAt": 1765841828000,
    "docs": { "total": 8, "indexed": 5, "skipped": 3, "error": 0 },
    "tracked": {
      "total": 8, "synced": 5, "pending": 0, "skipped": 3, "error": 0, "missing": 0,
      "vectorized": 0, "partiallyVectorized": 0, "unvectorized": 5, "chunks": 180, "vectors": 0
    },
    "kbs": 2,
    "chunks": 180,
    "embedding": {
      "enabled": false,
      "baseUrl": "",
      "model": "",
      "dimensions": 0,
      "batchSize": 10,
      "timeoutMs": 30000,
      "keyConfigured": false,
      "keySource": null,
      "keyMasked": null,
      "vectors": 0,
      "vectorsTotal": 180,
      "ready": false
    }
  },
  "settings": {
    "syncEnabled": true,
    "syncIntervalMinutes": 30,
    "deepSyncHours": 24,
    "embedding": { "enabled": false, "baseUrl": "", "model": "", "dimensions": 0, "batchSize": 10, "timeoutMs": 30000 }
  }
}
```

- `available: false` means `node:sqlite` or the index directory is unavailable; `error` explains
  why; title search/import/reader still work.
- `docs.total = indexed + skipped + error`. `skipped` = unsupported non-text articles;
  `error` = articles whose fetch failed. Remote-missing added articles are retained in
  `tracked.missing`; `indexStatus.tracked` is the overview of added articles, including
  `missing`.
- `embedding.keySource`: `"credentials" | "config" | "env" | null`. `embedding.keyMasked` is a
  display-only preview when the store can provide one; never the full key.
- `embedding.vectors` counts chunks that have a vector for the current `baseUrl|model|dimensions`
  tag; `vectorsTotal` counts all chunks; `ready` = `enabled && baseUrl && model && vectors > 0`.
- `nextSyncAt` is `null` when automatic sync is disabled or not scheduled. Timestamps are epoch
  milliseconds. `lastError` is a sanitized string or `null`.

### `saveSettings`

Request: `{ "action": "saveSettings", "syncEnabled"?: boolean, "syncIntervalMinutes"?: integer, "deepSyncHours"?: integer, "embedding"?: { "enabled"?: boolean, "baseUrl"?: string, "model"?: string, "dimensions"?: integer, "batchSize"?: integer, "timeoutMs"?: integer } }`

- At least one field required. Validation: `syncIntervalMinutes` 5–1440; `deepSyncHours` 0–168;
  `embedding.dimensions` 0–8192; `embedding.batchSize` 1–64; `embedding.timeoutMs`
  1000–120000; `embedding.baseUrl` must be a valid `http(s)` URL and, when `embedding.enabled`
  becomes true, `baseUrl` and `model` must be non-empty and `baseUrl` must be `https` or a
  loopback `http` URL. Unknown fields are rejected.
- Merges the supplied (non-secret) fields into the plugin config via `ctx.configEditor.edit`
  (preserving other config keys, including any `embedding.apiKey`). `embedding.apiKey` is not
  accepted here. The plugin may restart after saving; the Client should re-fetch `indexStatus`
  (with retries) after a short delay and show a "reloading" note.
- Response: `{ "ok": true, "saved": true }`. If the running DSH composition has no editable
  configuration (`configEditor` unavailable), HTTP 400 with a message to edit
  `cordis.patch.yml` directly.

### `saveEmbeddingKey`

Request: `{ "action": "saveEmbeddingKey", "apiKey": string }`

- Stores the embedding API key with `ctx.credentials.set('IMA_EMBEDDING_API_KEY', value)`.
- Response: `{ "ok": true, "embedding": <same embedding object as indexStatus> }`.
- HTTP 400 when the key is empty or the credential store is not writable.

### `clearEmbeddingKey`

Request: `{ "action": "clearEmbeddingKey" }`

- Unsets `IMA_EMBEDDING_API_KEY` from the DSH credential store.
- Response: `{ "ok": true, "embedding": <embedding object> }`.

### `testEmbedding`

Request: `{ "action": "testEmbedding" }`

- Requires `embedding.baseUrl` and `embedding.model` (HTTP 400 otherwise); works even when
  `embedding.enabled` is false. Calls the embeddings endpoint with a short test string.
- Response: `{ "ok": true, "latencyMs": 420, "dimensions": 1024, "model": "BAAI/bge-m3" }`.
- Failure → HTTP 502 with a sanitized Chinese error (no key material).

### `startSync`

Request: `{ "action": "startSync", "mode"?: "quick" | "deep", "rebuild"?: boolean, "knowledgeBaseIds"?: string[] | null }`

- Starts a background sync of added articles and returns immediately. `mode` defaults to
  `"quick"`; `rebuild: true` implies `"deep"` and rebuilds only selected added articles.
  Omit `knowledgeBaseIds` (or pass `null`) to sync every added article. A non-empty array
  restricts this run to already added bases; an empty array, an unadded base or an unknown
  base returns HTTP 400. An empty tracked scope is a no-op and does not fetch remote bodies.
- Response: `{ "ok": true, "started": true, "alreadyRunning": false, "mode": "quick", "index": <IndexStatus> }`.
  When a sync is already running: `started: false, alreadyRunning: true`, `index.runningMode`
  tells which one; the Client just keeps polling `indexStatus`.
- The Client polls `indexStatus` (recommended every 1.2 s) while `index.running` is true; when it
  turns false, show `lastError` if any or a completion banner using the refreshed counts.
  `lastError` starting with `同步完成，但有` means a **partial** success (some documents failed):
  show a warning-style completion banner with the failed count instead of a hard "sync failed"
  error; only other `lastError` values are fatal sync failures.
- If the index is unavailable → HTTP 503 `{ ok:false, error }`.
- A quick sync requested by a credential save (with added articles), an article add, an
  uploaded file recognized as a new added article, or an embedding key save while another
  sync is running is queued (`pendingSoon`) and runs right after the current one.
  `startSync` itself is not queued (it returns `alreadyRunning: true`). Import does not queue
  a sync.

### `searchContent`

Request: `{ "action": "searchContent", "query": string, "knowledgeBaseId"?: string, "limit"?: integer, "mode"?: "auto" | "local" | "hybrid" }`

- Searches note/markdown **bodies of added articles** in the local index (title tokens are
  weighted 3× in BM25; CJK is tokenized into overlapping bigrams, ASCII into lowercase
  words). Unadded articles are never fetched or matched; removing an article from tracked
  scope removes it from search results. `query` must be non-empty after trimming and ≤ 200
  characters; `limit` 1–50 (default 10); `knowledgeBaseId` filters to one added knowledge
  base; `mode` defaults to `"auto"` (= hybrid when embedding is enabled and current vectors
  exist, otherwise local). `"hybrid"` falls back to local when the query embedding fails or
  no current vectors exist (`degraded` explains it). Nothing is sent to ima for this action;
  in `local` mode nothing leaves the machine.
- Response data:

```json
{
  "query": "部署",
  "mode": "local",
  "degraded": null,
  "total": 2,
  "items": [
    {
      "knowledgeBaseId": "ima_kb_example01",
      "knowledgeBaseName": "Example KB",
      "mediaId": "markdown_…",
      "title": "deploy-notes.md",
      "type": 7,
      "parentFolderId": "folder_…",
      "path": "Design docs",
      "chunkIndex": 0,
      "snippet": "…matched context around the hit…",
      "score": 4.21,
      "matchedBy": ["bm25"]
    }
  ],
  "hint": null,
  "index": { "lastSyncAt": 1765840028000, "docs": 23, "chunks": 279, "vectors": 0, "embeddingEnabled": false }
}
```

- One item per document (best chunk). `snippet` is a bounded plain-text window around the first
  matched term; `path` is the folder path relative to the KB root (empty string at the root);
  `type` is the upstream `media_type` (7 / 11). `score`: BM25 score in `local` mode; RRF score
  (`Σ 1/(60+rank)`) in `hybrid` mode. `matchedBy` is a subset of `["bm25", "vector"]`.
  Query tokens are combined with OR and ranked by BM25, so a long natural-language sentence may
  still match documents that share only a few tokens; short keywords give the highest precision.
- `total` equals `items.length` — it is the number of results returned for this request, not the
  total number of matches in the index. At most `limit` items are returned (default 10, max 50;
  the Web UI requests 30 and discloses this cap).
- No added/indexed articles: HTTP 200 with `items: []` and a hint such as
  `已添加文章尚未同步：请先同步本地索引。` or `本地索引中没有匹配该查询的正文内容。`.
  A partial-sync hint reports `有 N 篇已添加文章上次同步失败，可稍后重新同步；已索引的内容仍可搜索。`.
- `degraded`: `null` or a Chinese explanation when hybrid was requested but fell back to local
  (`向量检索未启用，已回退到本地全文检索。` / `当前向量模型尚未生成向量，已回退到本地全文检索。` /
  `向量检索失败，已回退到本地全文检索：<reason>`).
- `hint`: `null` or a short Chinese hint (e.g. index empty / partial sync).
- Index unavailable → HTTP 503 with `{ ok:false, error }`.

## Notes for the Client

- Call `status` first. If `configured` is false, show an onboarding state and the configuration
  form instead of firing data requests.
- Do not automatically call `listKnowledgeBases` with an empty query or `listKnowledge` to
  populate the page. The main UI lists only `knowledgeState.knowledgeBases` /
  `documents`; knowledge-base and article candidates appear only after a non-empty user
  search via `listKnowledgeBases` / `searchKnowledge`, and the user adds them explicitly.
- Call `knowledgeState` and `indexStatus` on mount. Refresh the full `knowledgeState` after
  additions, removals, sync completion and configuration changes; responses for adding a
  base/article or removing an article contain `documents` only for the affected base. The
  main page shows each added article's `localStatus`, `vectorStatus`, `chunks` and `vectors`.
- `indexStatus` does not require ima credentials. The index bar may stay visible before a
  knowledge base is selected, but its sync buttons must be disabled when there are no added
  articles. "Sync this base" appears only when the selected base itself has added articles.
  The configuration page may also offer "Sync now".
- After `saveCredentials` / `clearCredentials`, `status` is returned so the page refreshes
  without another round-trip. `saveCredentials` returns `syncScheduled: true` only when the
  Host queued a quick sync (configured + added articles + `syncEnabled`); the UI polls
  `indexStatus` and refreshes `knowledgeState` shortly after (~1.4 s and ~3.6 s).
- After a successful `importUrls`, do not call `startSync` and do not add the imported items
  to tracked scope. Show the returned note and tell the user to find and add the imported
  articles explicitly; only then are they synced.
- After `saveSettings`, the Host plugin may restart: show a reloading note, wait ~1.2 s, and
  re-fetch `status`, `indexStatus` and `knowledgeState` (retry a few times on network
  failure). After `saveEmbeddingKey` / `clearEmbeddingKey`, refresh `indexStatus` and the
  returned `embedding` state.
- After `startSync` or polled background sync, poll `indexStatus` until `running` becomes
  false; refresh `knowledgeState` too and then refresh an active search. Treat `lastError`
  starting with `同步完成，但有` as a partial-success warning (show counts and failed count),
  and other `lastError` values as a hard failure. When re-running an active search after a
  sync, resolve the effective mode first: `semantic` requires `embedding.ready === true`; if
  vectors are gone (e.g. after a rebuild that has not embedded yet), fall back to the
  default mode and do not leave the Semantic control selected.
- Title search in the main content column filters only added-article titles locally.
  `searchKnowledge` is a remote ima title search used by the "find and add article" panel
  and the agent tools; `searchContent` searches local note/markdown bodies of added
  articles only. Present these flows distinctly; never silently substitute one for another.
- Pagination: only continue when `isEnd === false`; pass `nextCursor` as `cursor`; append items.
- Error display: `error` strings are Chinese and safe to show verbatim; network/JSON failures
  should show a generic Chinese message ("无法连接到 DSH 主机，请重试。").
- Host route `api/dsh-ima` is relative to the Web GUI origin, same as sticky-notes.
