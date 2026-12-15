# dsh-ima host API contract (v0.2)

This document is the contract between the Host half (`index.js`, `lib/*`) and the Web Client
half (`client.js`). Both halves ship in the package `dsh-tencent-ima`.

## Transport

- The Host registers one `ctx.connection.fetch` route: `path: '/api/dsh-ima'`,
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
- Response: `{ "ok": true, "status": <same as status data> }`.
- If `writable` is false: HTTP 400 with an explanation that only environment/config/file
  configuration is available in this DSH composition.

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
  start with `note_`, `markdown_`, `folder_`, `img_`).
- `type`: upstream `media_type`: `99` folder, `11` note, `7` markdown, `9` image; other values
  may appear and must be handled generically.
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

- Note and markdown content are fetched on the Host (never hand a signed markdown URL to the
  Client unless it is an image). Image items may return a signed URL for display.
- Response data:

```json
{ "kind": "note", "content": "…full text…", "length": 2771, "truncated": false }
```

```json
{ "kind": "markdown", "content": "…markdown source…", "length": 12393, "truncated": false }
```

```json
{ "kind": "image", "url": "https://…" }
```

```json
{ "kind": "unsupported", "mediaType": 42 }
```

- `length` is the full character length before truncation; `content` is capped at 200,000
  characters and `truncated` is `true` when capped (client shows a note).
- Upstream failure → HTTP 502/400 with `{ ok:false, error }`.

### `addableKnowledgeBases`

Request: `{ "action": "addableKnowledgeBases", "cursor"?: string, "limit"?: number }`

Response data: `{ "items": [ { "id": "ima_kb_…", "name": "…" } ], "isEnd": true, "nextCursor": "" }`.

### `importUrls`

Request: `{ "action": "importUrls", "knowledgeBaseId": string, "urls": string[], "folderId"?: string }`

- Write operation. `urls`: 1–10 non-empty strings, each `http://` or `https://`; duplicates are
  rejected; `folderId` optional.
- Response data: `{ "submitted": 2, "result": <raw upstream data, may be null> }`.
- The UI must show a confirmation step and label this action as adding content to ima (写操作).

## Notes for the Client

- Call `status` first. If `configured` is false, show an onboarding state and the configuration
  form instead of firing data requests.
- After `saveCredentials` / `clearCredentials`, `status` is returned so the page refreshes
  without another round-trip.
- Pagination: only continue when `isEnd === false`; pass `nextCursor` as `cursor`; append items.
- Error display: `error` strings are Chinese and safe to show verbatim; network/JSON failures
  should show a generic Chinese message ("无法连接到 DSH 主机，请重试。").
- Host route `api/dsh-ima` is relative to the Web GUI origin, same as sticky-notes.
