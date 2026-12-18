# dsh-tencent-ima

An open-source [DeepSeek Harness](https://github.com/deepseek-ai) (DSH) plugin for Tencent ima knowledge bases. It ships 11 agent tools **and** a built-in Web UI for browsing, searching, **rich previews** and importing ima content. The reader renders Markdown, opens images in a large preview, embeds PDFs and shows TXT files. Since v0.3 it also includes a **local full-text index with heartbeat sync** and **optional OpenAI-compatible vector search** (vectors stay on this machine; off by default). Remote vector databases are not part of v0.3 and are deferred to the next phase.

It ports the ima OpenAPI capabilities behind the QClaw / WorkBuddy `ima-mcp` connector (wiki `openapi/wiki/v1`, note `openapi/note/v1`) to DSH directly. No WorkBuddy or OAuth connector is required: use a Client ID and API Key issued by the ima developer platform.

- License: MIT (see [LICENSE](LICENSE))
- Version: 0.3.0
- Repository: [Lubin-Github/dsh-tencent-ima](https://github.com/Lubin-Github/dsh-tencent-ima)
- No runtime dependencies and no build step; the Host is plain ESM, the Web client is a single `client.js`; the local index uses Node's built-in `node:sqlite` (no new npm dependency)
- Rich preview reader: renders Markdown headings, lists, tables, blockquotes, code blocks, safe links and images; images open in a lightbox; PDFs display inline with an open-in-new-tab link; TXT and notes display as plain text
- New in v0.3: local full-text search (CJK bigram FTS5 / BM25, zero keys, zero external egress), heartbeat sync (quick / deep / rebuild), optional external embedding (vectors stored locally, off by default), and **Title / Full-text / Semantic** search modes plus an index status bar in the Web UI
- 中文文档：[README.md](README.md)

## Features

### Agent tools

v0.3 adds `ima_search_content` and `ima_sync_index`, for 11 tools total:

| Tool | Purpose |
| --- | --- |
| `ima_search_knowledge_base` | Search or list knowledge bases visible to the account; empty `query` lists all. Empirically matches **knowledge-base names only** |
| `ima_get_knowledge_base` | Read knowledge-base details by ID (1–20 IDs, no duplicates) |
| `ima_get_knowledge_list` | Page through the root or a folder of a knowledge base (includes breadcrumb path) |
| `ima_search_knowledge` | Keyword search inside one knowledge base. Empirically matches **item titles only**, not note bodies; use `ima_search_content` to search bodies, or list items and read them |
| `ima_get_media_info` | Item info and access URL; notes include their text, truncated after 8,000 characters with a hint to use `ima_get_note_content` |
| `ima_get_note_content` | Full text of a note |
| `ima_get_addable_knowledge_base_list` | List knowledge bases where the account may add content (for `ima_import_urls`) |
| `ima_import_urls` | **Write action**: add 1–10 http/https links to a knowledge base (optionally a folder). No delete or edit |
| `ima_upload_file` | **Write action**. Supply `knowledge_base_id`, a local workspace-relative `file_path`, and optionally `folder_id` for an existing folder. Each call uploads one file. The destination defaults to the root. |
| `ima_search_content` (new in v0.3) | Search note and Markdown **bodies** in the local index (titles are weighted 3× in BM25). Arguments: `query` (required, ≤200 chars), `knowledge_base_id` (optional, limits to one knowledge base), `limit` (1–50, default 10), `mode` (`auto` / `local` / `hybrid`; `auto` uses hybrid when current vectors are available, otherwise local). Never calls ima; `local` mode makes no external requests. Returns the best snippet per document, how it matched, and index status; an empty index returns a hint to sync first |
| `ima_sync_index` (new in v0.3) | Sync the local index. Arguments: `mode` (`quick` default / `deep`), `rebuild` (boolean; `true` clears the local index first and runs a deep sync, implying `deep`). The tool waits for the sync to finish and returns the latest index state (may take tens of seconds); the UI buttons (**Sync now / Deep sync / Rebuild index**) run in the background and poll progress, which is also available via `indexStatus` |

`media_type` in lists and results: `1` PDF, `3` Word document, `7` file/Markdown, `9` image, `11` note, `13` TXT file, `99` folder. The reader previews PDF, Markdown, images, notes and TXT; Word and other types show an "unsupported preview" notice. Pagination: continue only while `is_end` is `false`; when `is_end` is `true` you are at the last page (ignore any `next_cursor`).

### Upload files

Open a writable knowledge base, navigate to the destination folder, choose **Upload files** and confirm the destination before uploading. The plugin checks for duplicate names, sends the file to Tencent COS and adds it to ima. Rename duplicates before retrying. After a connection loss, check whether the file already appears in the destination before retrying.

The per-file limits are 10 MiB for Excel, CSV, TXT, Markdown, HTML and XMind, 30 MiB for PNG, JPEG and WebP, 50 MiB for EPUB and 200 MiB for PDF, Word, PPT, MP3, M4A, WAV and AAC. With automatic sync enabled, uploads trigger a quick sync for the affected bases within the selected scope. Local full-text indexing covers notes and Markdown.

### Web UI

Once enabled, the DSH Web GUI gets:

- A **sidebar entry "ima knowledge base"** that opens the main page (the same Host service the agent tools call):
  - Browse knowledge bases on the left (search / all); item list with breadcrumb path on the right, folder navigation and back.
  - **Search modes**: a **Title / Full-text / Semantic** segmented control at the top of the content column (**Semantic** only appears when vector search is enabled and current vectors are available; the default is **Full-text** when any documents are indexed, otherwise **Title**).
    - **Title**: uses the ima API; matches titles only, with a hint that ima search does not search bodies.
    - **Full-text**: searches note and Markdown bodies in the local index (titles also contribute to BM25 with a higher weight); results carry a matched snippet and a match badge (Full-text / Semantic / Full-text+Semantic).
    - **Semantic**: local BM25 + local vector hybrid search (RRF, k=60); when the embedding provider is unavailable or current vectors are missing, it falls back to local full-text and shows a fallback notice above the results.
  - **Local index status bar and sync buttons**: indexed documents, skipped items, chunks, last sync and next sync times; buttons for **Sync now** (quick), **Deep sync** (re-reads every body to detect edits; the explanation is always visible, not only a tooltip) and **Rebuild index** (inline confirmation, clears the index first, then deep sync). The index bar is shown even before a knowledge base is selected; buttons are disabled while a sync runs; progress is polled, and on completion the UI shows success, a partial-success warning (some documents failed) or an error, and refreshes the current list/search. Full-text / semantic search returns at most 30 results per request (disclosed in the UI).
  - With an empty index, **Full-text / Semantic** show an empty state with a sync call-to-action; when the local index is unavailable, a warning is shown while title search, import and reading still work.
  - **Rich preview reader**: opens an item in place inside the content column, with **Back** returning to the previous list or search results.
    - Markdown (`7`): renders headings, emphasis, strikethrough, lists, tables, blockquotes, fenced/inline code, safe `http(s)` and `mailto` links, and `http(s)` images; raw HTML is shown as text and is never executed or injected into the page. Clicking an image opens a large preview.
    - Image (`9`): displayed inline; clicking opens the large preview. Images load from the signed URL returned by ima with a `no-referrer` policy.
    - PDF (`1`): embedded with an iframe and an **Open in new tab** link.
    - TXT (`13`) and note (`11`): shown as plain text with line breaks preserved; note text is still read with `target_content_format: 0`.
    - Word (`3`) and other unsupported types: show an explanatory notice; no parsing or execution is attempted.
    - Text-like content keeps the Copy button, retry on load failure, and a truncation notice above 200,000 characters.
  - Link import, status pill and configuration dialog keep their existing behavior; after a successful import the Host queues a quick sync (if a sync is already running, it runs right after that one finishes), so newly imported links do not wait for the next heartbeat.
- A **configuration section on the Plugins detail page** for `dsh-tencent-ima`, split into **ima credentials**, **Local index & sync** and **Vector search (optional)**: inspect credential sources, save/clear credentials, test the connection; toggle automatic sync, set the sync interval and deep-sync interval, inspect index status and index directory; configure the embedding Base URL / model / dimensions / batch size / timeout, separately save or clear the embedding key, and test the embedding model.
- Saving settings writes the profile plugin config through DSH's configuration editor (the plugin may reload; the UI waits and re-fetches state); ima credentials and the embedding key are stored separately in the DSH credential store, not in the config file.
- English/Chinese follows the DSH language. Secrets stay on the Host and are never sent back to the browser; the embedding key is only sent as `Authorization: Bearer` to the configured embedding provider.

### Local index, sync and vector search (v0.3)

- **Local full-text index**: the Host builds a standalone SQLite index with Node's built-in `node:sqlite` (default `~/.dsh/ima-index/index.sqlite`, configurable via `indexDir`), indexing note and Markdown bodies; CJK is tokenized into overlapping bigrams, ASCII into lowercase words, with FTS5 + BM25 ranking and a 3× title weight. No keys required and nothing is sent externally.
- **Heartbeat sync**: with automatic sync enabled, the Host runs a quick sync at the configured interval (default 30 minutes, with a small jitter) and catches up shortly after startup if a sync is overdue; deep sync runs according to `deepSyncHours` (default 24 hours; `0` = manual only). It only runs while DSH is open; nothing runs while DSH is closed.
- **Optional external embedding**: off by default; when enabled, the Host calls an OpenAI-compatible `POST {baseUrl}/embeddings` to vectorize chunks and stores the vectors in the local SQLite database. Queries use cosine similarity in the Host fused with BM25 via RRF. Without embedding, only local full-text search is used and no vector key is needed; v0.3 uses no remote vector database.

## Installation

### From npm

Install with the DSH CLI:

```sh
dsh plugin --profile web add dsh-tencent-ima
```

For Desktop, use `--profile desktop` instead. You can also ask DSH to install the npm package with `plugin_manager`, or use the Plugins page:

```text
plugin_manager install_bundle target: "dsh-tencent-ima"
```

Enable it on the **Plugins** page. To upgrade, install `dsh-tencent-ima@<version>`; restart DSH or reopen the session after replacing/upgrading a bundle so new code is loaded.

### From a GitHub Release (pinned version)

The [v0.3.0 release asset](https://github.com/Lubin-Github/dsh-tencent-ima/releases/download/v0.3.0/dsh-tencent-ima-0.3.0.tgz) is pinned to that version and avoids npm's publication cooldown or registry sync delay:

```sh
dsh plugin --profile web add https://github.com/Lubin-Github/dsh-tencent-ima/releases/download/v0.3.0/dsh-tencent-ima-0.3.0.tgz
```

Use `--profile desktop` instead of `--profile web` on Desktop. After installing, refresh DSH and enable (or confirm) `dsh-tencent-ima` on the **Plugins** page.

### From DSH Discover (custom plugin index)

1. Open **Plugins → Experimental plugins** and enable **Custom plugin index**.
2. In **Discover → Add index source**, paste [`plugin-index.json`](https://raw.githubusercontent.com/Lubin-Github/dsh-tencent-ima/main/plugin-index.json).
3. Search for **Tencent ima** or `dsh-tencent-ima`, confirm the source is `Lubin-Github/dsh-tencent-ima`, and install.

The index pins each version to a Git commit. If your DSH version does not support custom indexes, use npm, the GitHub Release asset, or the local checkout below.

### From a local checkout

```sh
git clone https://github.com/Lubin-Github/dsh-tencent-ima.git
```

Install the directory with its absolute path as `target` (local directories are linked with `link:`):

```text
plugin_manager install_bundle target: "C:/path/to/dsh-tencent-ima"
```

> With a linked checkout, code changes are not hot-loaded into an existing session: disable and re-enable the plugin on the **Plugins** page, or restart DSH.

Requirements: a DSH version with Web client plugin support (this plugin uses Host/Client capabilities including `plugins.bundle.config` and `connection.fetch`). The local full-text index relies on Node's built-in `node:sqlite` (verified on Node 22.23 / 24.21); if it is unavailable in the current DSH/Node combination, `indexStatus.available` is `false` and title search, import and reading still work.

### Hosting with Stillpoint (Host only)

Since [Stillpoint](https://github.com/Lubin-Github/stillpoint) 1.0.14, an ordinary DSH plugin can be imported from a local Host directory. No author-specific build script is needed and the old `dist/ima-stillpoint.cjs` artifact is no longer used. To host this plugin in Stillpoint:

1. In Stillpoint settings choose **Host local plugin directory** and enter the absolute path of this repository. Keep `package.json` and the existing JavaScript files. This plugin has no runtime dependencies and no build step, so no `npm install` or bundling is required.
2. This plugin declares `dsh.client`, so you must tick **Import Host part only**. Only Host tools and routes are provided; the DSH Web UI (sidebar, ima page, reader and plugin configuration page) is **not** available. Use a normal installation when you need the full UI.
3. If the normal `dsh-tencent-ima` installation is still enabled, disable it on DSH's **Plugins** page first to avoid duplicate tool or route conflicts.
4. Use Stillpoint's **Configure** action to replace the complete JSON configuration for the managed entry (for example `indexDir`, sync and vector settings). The plugin's own `saveSettings` uses DSH's configuration editor and cannot write into Stillpoint's encrypted vault (saving from the UI will fail); save through Stillpoint instead.
5. See Stillpoint's README for its full limitations (including credentials, indexes and the original directory). Keep credentials in DSH's credential store and never commit keys to the repository or Git history.

## Configuration and credentials

### Recommended: configure in the UI

1. Open **Plugins** → `dsh-tencent-ima` → configuration sections (or click the status pill in the header of the "ima knowledge base" page, or **Configure** in the onboarding card).
2. **ima credentials**: enter the **Client ID** and **API Key** issued by the ima developer platform (<https://ima.qq.com/agent-interface>) and save.
3. Credentials are stored in the DSH credential store (by default `~/.dsh/.credentials.yaml`, `refs:` entries `IMA_CLIENT_ID` / `IMA_API_KEY`). They are never written into the repository or `cordis.patch.yml`, and never echoed back to the browser.
4. Use **Test connection** to verify. Then open the "ima knowledge base" page to browse and read. The first time ima credentials are saved, if the local index is empty and automatic sync is on, the Host starts a quick sync about 0.8 seconds later (no need to wait for the next heartbeat).
5. **Local index & sync** (optional): toggle **Enable automatic sync** (`syncEnabled`), set **Sync interval (minutes)** (`syncIntervalMinutes`, 5–1440, default 30) and **Deep sync interval (hours)** (`deepSyncHours`, 0–168, default 24; `0` = manual deep sync only). Saving may reload the plugin; the UI re-fetches state automatically. Once credentials are configured, the **Sync now / Deep sync / Rebuild index** buttons in the main-page index bar (also shown without a selected knowledge base) and in the configuration page are available even when automatic sync is off.
6. **Vector search (optional, off by default)**: fill in Base URL, model, dimensions (`0` = provider default), batch size (default 10) and the optional timeout (default 30000 ms), then save. Save the embedding API Key separately (**Save key** writes `IMA_EMBEDDING_API_KEY` to the DSH credential store; it is independent of saving settings). Use **Test embedding model** to verify the endpoint and key first (it works even when disabled); after enabling, click **Sync now** in the configuration page or the main-page index bar to generate vectors for existing content. Once vectors exist, the **Semantic** search mode appears on the main page; in semantic search the query text is also sent to the configured embedding Base URL.

The UI shows each ima credential's source (DSH credential store / plugin config / environment / file), a masked preview of the Client ID (e.g. `abcd…wxyz`) and only "configured" for the API Key; the embedding key shows only whether it is configured, its source and a masked preview when available, never the plaintext.

> Save/Clear for ima credentials only affect the `IMA_CLIENT_ID` / `IMA_API_KEY` entries in the DSH credential store. If credentials also exist in `cordis.patch.yml`, environment variables or `~/.config/ima`, clearing falls back to the next source; the UI reports the effective source.

> Saving index/sync/vector settings writes the profile plugin config through DSH's configuration editor (`configEditor`) and may reload the plugin; if the current DSH composition does not support editing configuration, the UI tells you to edit `cordis.patch.yml` directly. `.ref/` is for local development and API probes only; it is **not** published with the repository or npm package.

### Other ways (in precedence order)

The plugin resolves ima credentials field by field:

1. **DSH credential store**: `IMA_CLIENT_ID` / `IMA_API_KEY` under `refs:` in `~/.dsh/.credentials.yaml` (written by the UI; stored values outrank environment variables and apply to the next request).
2. **Plugin config `cordis.patch.yml`** fields `config.clientId` / `config.apiKey` (not recommended for secrets; kept for local v0.1 setups).
3. **Environment variables**: `IMA_CLIENT_ID` / `IMA_API_KEY` (also `IMA_OPENAPI_CLIENTID` / `IMA_OPENAPI_APIKEY`; DSH `.env` fallbacks included).
4. **Files**: `~/.config/ima/client_id` and `~/.config/ima/api_key`.

`config` fields (in the plugin's `cordis.patch.yml`; index/sync and vector fields can also be saved from the configuration page):

| Field | Default | Description |
| --- | --- | --- |
| `clientId` | — | ima OpenAPI Client ID (prefer saving it via the UI to the DSH credential store) |
| `apiKey` | — | ima OpenAPI API Key (prefer saving it via the UI to the DSH credential store) |
| `timeoutMs` | `60000` | Per-request timeout for ima in ms, range 1000–300000 |
| `syncEnabled` | `true` | Whether the Host runs the heartbeat synchronizer |
| `syncIntervalMinutes` | `30` | Quick-sync interval in minutes, range 5–1440 |
| `deepSyncHours` | `24` | Deep-sync interval in hours, range 0–168; `0` means no automatic deep sync (manual only) |
| `indexDir` | `~/.dsh/ima-index/` | Local index directory; the database file is `<indexDir>/index.sqlite` (default `$DSH_HOME/ima-index/index.sqlite`). Config-file only; the UI displays the current directory |
| `embedding.enabled` | `false` | Enable external embedding vector search |
| `embedding.baseUrl` | `""` | OpenAI-compatible Base URL; when enabled it must be `https://`, or loopback `http://` only (`localhost` / `127.0.0.1` / `[::1]`) |
| `embedding.model` | `""` | Embedding model name, e.g. `BAAI/bge-m3`, `text-embedding-v4`, `Embedding-3` |
| `embedding.dimensions` | `0` | Vector dimensions; `0` sends no `dimensions` field and accepts the provider default (range 0–8192) |
| `embedding.batchSize` | `10` | Chunks sent per batch (1–64; the default 10 also fits DashScope's 10-line limit) |
| `embedding.timeoutMs` | `30000` | Embedding request timeout in ms, range 1000–120000 |
| `embedding.apiKey` | `""` | Fallback, **discouraged**; prefer saving the key to the DSH credential store (`IMA_EMBEDDING_API_KEY`) or using the environment variable |

> **Both the Client ID and the API Key are required to use the plugin**: you need both, or no ima call can be made. Their default `—` in the table only means they **do not have to be written in `cordis.patch.yml`'s `config`** — provide them via the UI (DSH credential store), environment variables or `~/.config/ima/` instead. If every source is missing, tools and the UI report "未配置 ima 凭证：缺少 Client ID / API Key" with the signup URL.

The repository ships `cordis.patch.yml` without secrets. Do not commit or share a copy containing credentials. `.gitignore` excludes local `.env`, `.ref/` and credential copies.

### Getting ima credentials

Open <https://ima.qq.com/agent-interface> and create or view a Client ID and API Key. The plugin does not implement OAuth login (the WorkBuddy `ima-mcp` connector manages tokens itself) and never stores your ima account password.

### Embedding configuration

Vector search in v0.3 is **optional**: without it, local full-text search needs no key and no content leaves this machine.

**Key and precedence**: the embedding API Key is resolved in this order, falling back only when the previous source is missing:

1. **DSH credential store**: `IMA_EMBEDDING_API_KEY` (written by **Save key** in the UI; outranks the config file and environment variables).
2. **Plugin config** `config.embedding.apiKey` (fallback, **discouraged**; kept for compatibility/temporary use).
3. **Environment variables**: `IMA_EMBEDDING_API_KEY` (also `IMA_EMBEDDING_APIKEY`).

No action ever returns the key in plaintext; the UI shows only configured/source and a masked preview when available. **Clear key** unsets only the `IMA_EMBEDDING_API_KEY` entry in the DSH credential store.

**Request shape**:

- `POST {baseUrl}/embeddings`: OpenAI-compatible endpoint; if `baseUrl` already ends with `/embeddings` it is used as-is, otherwise `/embeddings` is appended.
- Body: `{ "model": "...", "input": ["...", ...] }`, plus `"dimensions": N` when `dimensions` is non-zero.
- Header `Authorization: Bearer <key>` when a key is configured; no auth header when no key is configured (e.g. local Ollama).
- Batches of `batchSize` chunks (default 10); the response must contain `data[i].embedding` numeric arrays matching the request count; when `dimensions` is configured, the returned length must match, otherwise the request fails and search falls back to local full-text.
- Vectors are stored locally as float32 in SQLite and tagged by `baseUrl | model | dimensions`; changing any of them makes old vectors unused, and the next sync re-embeds from stored text without re-fetching ima.
- **Test embedding model** sends a short test string to the same endpoint and reports latency, dimensions and model name; it works even when vector search is disabled, but requires Base URL and model to be filled in.

**Allowed URLs**: when vector search is enabled, `baseUrl` must be a valid `http(s)` URL and only one of:

- `https://...`;
- loopback `http://` only: `localhost`, `127.0.0.1`, `[::1]` (for local Ollama).

Other `http://` addresses are rejected.

**Provider examples** (all OpenAI-compatible `/embeddings`; pricing, limits and model availability are up to each provider; embedding latency and cost are yet to be measured):

| Provider | Base URL | Model example | Notes |
| --- | --- | --- | --- |
| SiliconFlow | `https://api.siliconflow.cn/v1` | `BAAI/bge-m3` | Popular Chinese embedding model, 1024 dims; free quota subject to the provider |
| Alibaba Cloud DashScope | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `text-embedding-v4` | Up to 10 lines per request; the default `batchSize=10` already fits |
| Zhipu BigModel | `https://open.bigmodel.cn/api/paas/v4` | `Embedding-3` | Default 2048 dims; set `dimensions` explicitly (e.g. 1024) |
| Local Ollama | `http://127.0.0.1:11434/v1` | `bge-m3` (or another pulled model) | Loopback `http://` is allowed; install Ollama and pull the model yourself; fully offline |

> See [docs/VECTOR-SEARCH.md](docs/VECTOR-SEARCH.md) (in Chinese) for cost estimates, privacy trade-offs and prototype measurements; embedding latency and cost are estimates there and not yet measured in production.

## Search and vector retrieval

Since v0.3 there are three search modes, mapped to the UI and agent tools as follows:

| Mode | UI | Agent tool | Data source | Notes |
| --- | --- | --- | --- | --- |
| Title | "Title" | `ima_search_knowledge` | ima API (`search_knowledge`) | Matches titles only, not bodies; subject to ima rate limits (`200001`) |
| Full-text | "Full-text" | `ima_search_content` (`mode: local`) | Local SQLite index | Searches note/Markdown bodies, titles weighted 3× in BM25; never calls ima or makes external requests |
| Semantic | "Semantic" | `ima_search_content` (`mode: auto` / `hybrid`) | Local index + local vectors | BM25 + vector RRF (k=60) hybrid; only offered when embedding is enabled and current vectors exist; falls back to local full-text on failure |

**Title search**: ima's `search_knowledge` matches item titles only (`search_knowledge_base` matches knowledge-base names only), never note bodies. Batch or high-frequency calls are easily rate-limited: a fast batch of about 50 calls triggered `code 200001 请求频率超限`; during sync the plugin stops the current round early on rate limits, records `lastError`, and retries on the next heartbeat (no endless retries). Title search therefore remains an independent, low-frequency option rather than a bulk retrieval path.

**Full-text search**: searches note and Markdown bodies in the local index. CJK is tokenized into overlapping bigrams, ASCII into lowercase words, and title tokens are weighted 3× in BM25; the action returns the single best-scoring chunk per document (`snippet` is a bounded plain-text window around the matched terms), with `matchedBy` (`bm25` / `vector`) and the folder path. Tokens are matched with OR and ranked by BM25, so a long natural-language sentence may still match documents that share only a few tokens; use shorter keywords (or semantic mode) for precision. Images, PDFs, docx and other non-text items are recorded as `skipped` and not searchable. An empty index returns an empty list with a hint to sync first; an unavailable index returns HTTP 503 while title search, import and reading keep working. `searchContent` / `ima_search_content` never calls ima; `local` mode makes no external requests.

**Semantic search**: with `mode: hybrid`, local BM25 and vector retrieval both run and are fused with RRF (`Σ 1/(60+rank)`), then deduplicated per document keeping the best chunk; it is only available when `embedding.enabled` is true and vectors tagged with the current `baseUrl | model | dimensions` exist (the UI shows "Semantic" based on that). If the query embedding fails or current vectors are missing, it falls back to local full-text and reports the reason in `degraded` (shown as a non-blocking notice). Hybrid search sends only the query text to the configured embedding Base URL; body chunk text is sent in batches of `batchSize` only when embedding is enabled and syncing/vectorizing. v0.3 sends nothing to any remote vector database.

**Sync modes**:

- **Quick sync (`quick`, UI "Sync now")**: lists knowledge bases and items recursively, adds new note/Markdown documents, removes deleted documents, updates metadata (title/folder) and embeds chunks missing a current vector. It **does not re-fetch bodies of already indexed documents**, so body edits are not detected; it only makes list calls.
- **Deep sync (`deep`, UI "Deep sync")**: additionally re-fetches every indexed text body (notes: `get_media_info` + `get_doc_content`; Markdown: `get_media_info` + signed-URL download), compares content hashes and re-chunks/re-embeds changed documents; about 1–2 upstream calls per document, sequential with a small delay, stopping early on ima rate limits. Fetching all 23 documents measured about 28.4 seconds (see [docs/VECTOR-SEARCH.md](docs/VECTOR-SEARCH.md) §2.2).
- **Rebuild (`rebuild`, UI "Rebuild index")**: clears the local index first and then runs a deep sync; non-text `skipped` items are retried only after a rebuild. Failed fetches of new items are recorded as `error` and retried on later syncs.
- **Heartbeat**: with `syncEnabled` true, after each round the Host schedules the next sync according to `syncIntervalMinutes` (default 30 minutes, with a small jitter); if a sync is overdue it catches up shortly after startup; it picks deep sync once `deepSyncHours` (default 24 hours) has elapsed; it does not start a second sync while one is running. Nothing runs while DSH is closed; a manual sync re-arms the next heartbeat. `deepSyncHours` set to `0` means manual deep sync only. Saving ima credentials queues a first quick sync when the index is empty; a successful import or a saved embedding key queues a quick sync when automatic sync is on (if a sync is already running, the queued quick sync runs right after it finishes).
- **Detecting body edits**: the ima list API has no `updated_at`, so quick sync alone cannot detect body edits; deep sync (automatic, default every 24 hours, or manual) is required.

Live index state (last attempt/success times, mode, errors, next sync time, indexed/skipped/error counts, chunk count, vector readiness) is exposed by `indexStatus`; agents can trigger a sync with `ima_sync_index`. See [docs/VECTOR-SEARCH.md](docs/VECTOR-SEARCH.md) for the trade-offs, measurements and limits of the three modes.

## Network and data

- Knowledge-base, item, note and import APIs go only to `https://ima.qq.com`.
- For Markdown files, the Host fetches the signed URL returned by ima (currently `skb.ima.myqcloud.com`; it follows `url_info.url`) and forwards only `X-IMA-*` headers. Signed URLs expire; the plugin fetches a fresh one for each read.
- Image previews load the signed image URL returned by ima directly in the browser; notes/Markdown are fetched by the Host and returned to the UI or tools.
- The **local index** is stored on this machine under `~/.dsh/ima-index/` (configurable via `indexDir`) and contains chunk text of notes/Markdown, metadata and optional vectors as plaintext SQLite files; it is local data, so protect it accordingly (change `indexDir`, rebuild the index or delete the directory to clear it). The index files are never uploaded anywhere.
- **When embedding is enabled**, note/Markdown chunk text (title + chunk, in batches of `batchSize`) is sent to the configured embedding Base URL for vectorization; queries send only the query text. Vectors are stored back in local SQLite. **v0.3 sends nothing to any remote vector database**; with embedding disabled, no content is sent to any external service other than ima.
- Credentials and the embedding key are only used in request headers (ima credentials for ima requests; `Authorization: Bearer` for embedding requests); they never appear in tool/API responses, tool output or error text. ima error text is truncated and includes the `request_id`; embedding errors are sanitized and never include the key.
- The Web UI talks to the Host through the DSH connection route `/api/dsh-ima`, under the DSH Web GUI's own session authentication.

## Limitations

- **No remote vector database**: v0.3 stores vectors only in the local SQLite database; remote vector databases such as Qdrant are deferred to the next phase.
- **Text only**: only note and Markdown bodies are indexed; images, PDFs, docx, other and similar non-text items are recorded as `skipped`, with no PDF/docx parsing, OCR or image understanding (`kol`, UI style and similar content that only exists in images or was never uploaded cannot be retrieved). The reader can preview images, PDFs and TXT, but that does not make them searchable.
- **Heartbeat sync only runs while DSH is open**: nothing runs while DSH is closed; a catch-up sync runs shortly after the next start if a sync is overdue.
- **Deep sync cost**: deep sync re-reads every body, about 1–2 upstream calls per document; large libraries take longer, and ima rate limits (`200001`) end the current round early with `lastError`, retried on the next heartbeat.
- **Quick sync cannot detect body edits**: the ima list API has no `updated_at`; body edits are only detected by deep sync (automatic, default every 24 hours, or manual).
- **Brute-force vector search**: the Host computes cosine similarity over all current vectors; this is fine at the measured scale (23 documents / 279 chunks), but corpora reaching tens of thousands of chunks will need ANN/quantization (not implemented yet).
- **Semantic gains and costs not yet measured**: recall gains from semantic search, embedding latency and cost have no measured data yet; the related numbers in [docs/VECTOR-SEARCH.md](docs/VECTOR-SEARCH.md) are estimates.
- **`node:sqlite` availability**: the local index relies on Node's built-in `node:sqlite` (available on Node 22.23 / 24.21 and may emit an experimental warning); if it is unavailable in the current DSH/Node combination, `indexStatus.available` is `false`, full-text/semantic search is unavailable, and title search, import and reading still work.
- **Title search remains limited**: `ima_search_knowledge` / `ima_search_knowledge_base` match titles/names only (ima server behavior), not note bodies; high-frequency calls are easily rate-limited.
- Only capabilities exposed by ima OpenAPI: search, browse, read, import links. No delete, rename, move or knowledge-base creation.
- `ima_import_urls` and `ima_upload_file` write to the destination knowledge base. Run `npm run test:offline` to test uploads, indexing and sync with simulated data.
- Note bodies use `target_content_format: 0` (plain text); Markdown is rendered as rich text in the Web reader, raw HTML is shown as text, PDF is displayed with an iframe, and TXT is shown as plain text.
- Signed URLs returned by ima for images, Markdown, PDF and TXT expire; reopen the item to refresh.
- Tool output is not cached; long notes/files consume context (`ima_get_media_info` truncates the inlined `note_content` at 8,000 characters and points to `ima_get_note_content`, which returns the full text; the Web reader caps note, Markdown and TXT at 200,000 characters).

## Development

```sh
# Syntax checks (Host and Web client)
node --check index.js lib/ima-api.js lib/service.js lib/route.js lib/tools.js lib/local-index.js lib/indexer.js lib/embedding.js
node --check client.js

# Local integration tests (requires working ima credentials; read-only + validation + credential management + index/sync/embedding, no writes to real knowledge bases)
npm test
```

The integration tests under `test/` ship with the repository and run via `npm test`: they read `IMA_CLIENT_ID` / `IMA_API_KEY` from the `refs:` section of `~/.dsh/.credentials.yaml` (override the path with `DSH_HOME` or `IMA_TEST_CREDENTIALS`) and fail when credentials are missing. They cover credential resolution and management, route validation, read-only endpoints and agent tools, plus the v0.3 local index, sync and embedding (using a temporary index directory and a local mock OpenAI-compatible embedding endpoint; no real embedding model is called and nothing is written to real knowledge bases); the import (write) endpoint is checked only with a non-existent knowledge base id to verify the failure path. Setting `IMA_TEST_KB_ID=<a readable knowledge base id>` adds live knowledge-base checks (browse, search, read); `IMA_TEST_QUERY` overrides the default title query `架构`. `.ref/` holds local development, API probes and temporary scripts; it is **not** published with the repository or npm package (see `.gitignore` and `files`).

Layout:

- `package.json`: bundle manifest (`dsh.bundle.patch`, `dsh.client`, `exports`, `files`, MIT)
- `cordis.patch.yml`: bundle patch inserting the `id: ima` row with `config: {}`
- `index.js`: Host entry; registers 11 tools and the `/api/dsh-ima` and `/api/dsh-ima/upload` routes and starts the local index and heartbeat sync
- `lib/ima-api.js`: credential resolution/status/save, ima requests, timeouts and error sanitization
- `lib/service.js`: Host service actions shared by agent tools and the Web UI, including the v0.3 actions (`indexStatus`, `saveSettings`, `saveEmbeddingKey`, `clearEmbeddingKey`, `testEmbedding`, `startSync`, `searchContent`)
- `lib/local-index.js`: local SQLite index (`node:sqlite`; document catalog, chunks, CJK-bigram FTS5/BM25, optional chunk vectors and cosine search)
- `lib/indexer.js`: index synchronizer (quick / deep / rebuild, content hash comparison, heartbeat scheduling, early stop on rate limits)
- `lib/embedding.js`: OpenAI-compatible embedding client (key resolution and precedence, URL validation, batched requests, timeouts, error sanitization, test call)
- `lib/route.js`: `/api/dsh-ima` HTTP route
- `lib/tools.js`: 11 agent tool definitions, argument validation and rendering
- `test/`: integration tests run by `npm test` (credentials/route/tools/read-only endpoints plus v0.3 index, sync and embedding tests)
- `client.js`: DSH Web client (sidebar entry, ima page, search modes and index bar, config dialog, Plugins config page); single file, no external dependencies
- `locale/{en,zh}.json`: plugin metadata and detail-page description
- `icon.svg`: plugin icon (36×36, no text)
- `docs/API.md`: Host ↔ Web Client contract (v0.3)
- `docs/UI-SPEC.md`: Web UI specification (v0.3)
- `docs/VECTOR-SEARCH.md`: vector retrieval necessity and feasibility assessment (with v0.3 implementation status and measurements)
- `README.md` / `README.en.md` / `LICENSE`

### Publishing and distribution

Source is hosted on [GitHub](https://github.com/Lubin-Github/dsh-tencent-ima). To publish a new version, maintainers:

1. Bump `package.json`, update `README.md` / `README.en.md`, and add `docs/releases/<version>.md`.
2. Run the offline tests and inspect the package:

   ```sh
   npm run test:offline
   npm pack --dry-run   # confirm .ref/, credentials and unrelated files are excluded
   ```

3. Publish to npm (requires a valid npm login with publish permission):

   ```sh
   npm publish --access public
   ```

4. Build the release asset, create a GitHub Release, upload `dsh-tencent-ima-<version>.tgz`, and record its SHA-256:

   ```sh
   npm pack
   gh release create v<version> dsh-tencent-ima-<version>.tgz --target <release-commit>
   ```

5. Append the version to `plugin-index.json`, pinning `source.commit` to the tested code commit and updating `publishTimestamp`, then push. Never silently rewrite an already published index entry.

Before publishing, confirm the `dsh-tencent-ima` name is available. Never commit `~/.dsh/.credentials.yaml`, `.env` or a `cordis.patch.yml` containing secrets. If npm publishing is temporarily unavailable, the GitHub Release and custom plugin index remain valid installation channels, but the release notes must clearly state that npm is not yet published.

## Contributing

Issues and PRs are welcome: bug fixes, additional ima API capabilities, UI and docs improvements. Run the syntax checks and integration tests above, and make sure no real credentials or private knowledge-base content are included (redact knowledge-base IDs, note text and screenshots in tests).

## Community listing statement

This project authorizes [DSH Plugin](https://dsh-plugin.org/) to list this repository and display its plugin information.

## License

[MIT](LICENSE)

## Acknowledgements

- API reference: [xuewolai/ima-mcp-server](https://github.com/xuewolai/ima-mcp-server) (MCP implementation of the ima OpenAPI)
- UI and plugin examples: DSH's bundled `sticky-notes` and the `dsh-doc` plugin development docs
