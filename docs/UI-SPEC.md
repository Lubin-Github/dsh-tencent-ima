# dsh-ima Web Client UI spec (v0.3)

Package: `dsh-tencent-ima` · Client module id: `dsh-tencent-ima` · single file `client.js`
(plain JS, no build). Follow `docs/API.md` for the Host contract. For reference, the `sticky-notes` example plugin in a DSH workspace shows slots, theme
tokens, locale, and host fetch (`client.js`, `index.js`).

## Registration

`window.__ModuleLoader__.load({ id: 'dsh-tencent-ima', factory(require) { ... return { inject: ['slots', 'locale'], apply(ctx) { ... } } } })`

- `require('react')` only; no other package imports and no CSS imports. Standard browser APIs
  (window/document listeners, Clipboard API, and an iframe for PDF preview) are used by the
  reader and preview components.
- Register locale dictionaries under namespace `dshIma`: `en`, `zh-CN`, `zh` via
  `ctx.locale.register('dshIma', locale, dict)`, and bind `const t = ctx.locale.bind('dshIma')`.
  Use a `useSyncExternalStore` subscription to `ctx.locale` so labels react to locale changes.
- Slots (all registered through `ctx.slots.inject(name, () => ctx.slots.register(options, Component))`):
  1. `sidebar.panellist`: `{ name: 'sidebar.panellist', id: 'ima', order: 16, label: () => t('navTitle') }`.
     Component renders a 22px monochrome icon using `currentColor`, highlighting with
     `var(--dsw-alias-brand-primary)` when `active`.
  2. `main`: `{ name: 'main', id: 'ima', key: 'ima', order: 16 }` — the full ima page.
  3. `plugins.bundle.config`: `{ name: 'plugins.bundle.config', key: 'dsh-tencent-ima', locale: 'dshIma' }` —
     bundle configuration page rendered on the plugin's page in Plugins (between description
     and rows). Component renders the shared `ConfigPanel` in "page" mode (not a modal),
     receives slot props (`view`, ...); do not depend on slot-injected `t` (use the bound `t`).
- Theme tokens only, e.g. `--dsw-alias-bg-base`, `--dsw-alias-bg-layer-1`,
  `--dsw-alias-bg-layer-2`, `--dsw-alias-label-primary`, `--dsw-alias-label-secondary`,
  `--dsw-alias-border-l1`, `--dsw-alias-border-l2`, `--dsw-alias-brand-primary`,
  `--dsw-alias-state-error-primary`, `--dsw-alias-state-success-primary`.
- No bundled external images/fonts; draw icons with inline SVG. Markdown images may load
  `http(s)` URLs with `referrerPolicy: 'no-referrer'`.

## Main page (`ImaPage`)

Layout: full-height scrollable page; centered content max-width ~1180px; padding ~28–32px.

Header: 36–40px app icon in a rounded tile, title `ima 知识库` (en: "ima knowledge base"),
one-line subtitle describing browsing/searching/importing. On the right: credential status pill
(green connected / neutral not configured) + refresh button (reloads the current view).

On mount: `status` → if configured, load `listKnowledgeBases({ query: '', limit: 20 })`.
If not configured: show a friendly onboarding card with short steps, a "配置" button that opens
the configuration dialog (below), and a link to `https://ima.qq.com/agent-interface`
(`target="_blank" rel="noreferrer"`). Do not show raw errors for missing credentials.

Knowledge-base column (left, ~280–320px, responsive stacking under 900px):
- Search input (`搜索知识库名称`, Enter or button triggers `listKnowledgeBases({ query })`;
  a clear control returns to the full list). Note that ima matches knowledge-base names.
- List of knowledge bases: name, truncated description, content count (e.g. "11 条内容").
  Selected item highlighted. Empty state text; loading state; error with retry.
- "加载更多" when `isEnd === false`.

Content column (right, flexible):
- No KB selected: calm placeholder ("选择左侧知识库开始浏览"). The index bar and its sync
  buttons stay visible below the placeholder so an empty or stale index can be filled without
  selecting a knowledge base first.
- The “上传文件” action opens a queue that shows the destination knowledge base and folder.
  Accept dropped files and multiple selections. Show progress for each file, surface name
  conflicts, and allow retrying failed items individually. Refresh the destination on success.
- Selected KB header: name, description, count; action row with an "导入链接" button, a
  search-mode segmented control (`标题` / `全文`, plus `语义` only when `index.embedding.ready`
  is true), and the search input (Enter or button triggers the search for the active mode).
  Default mode: `全文` when `index.docs.indexed > 0`, otherwise `标题`. Switching modes clears
  the query/results and updates the hint:
  - `标题`: `searchKnowledge({ knowledgeBaseId, query })` — ima API, matches titles only.
    Hint: ima 搜索只匹配标题，不搜正文；需要按正文查找时切换到“全文”。
  - `全文`: `searchContent({ knowledgeBaseId, query, limit: 30, mode: 'local' })` — local index,
    searches note/markdown bodies (and titles). Hint: 在本地索引中检索笔记与 Markdown 正文；
    不会把内容发送给 ima 或外部服务。
  - `语义`: `searchContent({ knowledgeBaseId, query, limit: 30, mode: 'hybrid' })` — local BM25
    + embedding vectors stored locally. Hint: 全文关键词 + 语义向量混合检索；需要先在配置页
    启用向量模型并同步索引。Only offered when `index.embedding.ready === true`.
  (Do not show local docs paths in the UI; repository docs are not user-facing.)

### Index bar, sync controls and full-text results (v0.3)

- The page fetches `indexStatus` on mount and whenever the KB view is refreshed or a sync
  finishes. It does not require ima credentials.
- Index bar in the content column (above the item list, compact, one or two lines):
  - Normal: `本地索引：已索引 N 篇 · 跳过 M 项 · K 片段 · 上次同步 <time>`; when
    `nextSyncAt != null` also `下次同步 <time>` (both formatted in local time; a never-synced
    timestamp shows `从未` / `Never`; an unparseable `nextSyncAt` shows `—`). A partial sync
    (`lastError` starting with `同步完成，但有`) is shown in neutral text, not error color.
  - `available === false`: warning `本地索引不可用：<index.error>`; sync buttons disabled;
    full-text mode shows an explanatory empty state (title search still works).
  - `running === true`: `正在同步（快速/深度）…` and all sync buttons disabled.
  - Buttons: `立即同步` (`startSync { mode: 'quick' }`), `深度同步` (`startSync { mode: 'deep' }`
    with an always-visible helper line explaining it re-reads all bodies to detect edits — not
    only a `title` tooltip), `重建索引` (`startSync { mode: 'deep', rebuild: true }`) with an
    inline confirmation step (rebuild empties the local index first; the rebuild button carries
    `aria-controls` pointing at the confirmation panel's `id`). All disabled while
    busy/unavailable; these buttons work even when automatic sync is off.
  - While `running`, poll `indexStatus` about every 1.2 s. When it turns false: refresh the
    index bar; if `lastError` matches `^同步完成，但有` show a warning-style completion banner
    with the failed count, otherwise if `lastError` is non-empty show an error notice, otherwise
    show a success banner (`索引同步完成：已索引 N 篇 / K 片段`). If the active view is a
    full-text/语义 search with a query, re-run it automatically after resolving the effective
    mode (`语义` needs `embedding.ready === true`; if vectors are gone — e.g. a rebuild before
    embedding — fall back to the default mode and update the segmented control instead of
    leaving `语义` selected); if browsing a folder, refresh the list.
  - Empty index in `全文`/`语义` mode: friendly empty state ("本地索引尚未建立…") with a
    `立即同步` button; do not show a raw error or an agent tool name. Show `hint` from
    `searchContent` if present (`本地索引为空：请先同步索引。`).
  - `degraded` from `searchContent`: non-blocking (warning) banner above the results; the Host
    supplies a Chinese reason (embedding disabled / no vectors yet / embedding request failed),
    which must be translated in the English UI.
  - Result count cap: full-text/语义 search returns at most 30 items (`limit: 30`); `total` is
    the number of returned items, not the total number of matches. When results are shown,
    disclose the cap in a short helper line.
- Full-text / 语义 result rows: type icon + title + type label, a small `matchedBy` badge
  (`全文` for bm25, `语义` for vector, `全文+语义` for both), the `snippet` (plain text,
  pre-wrap, ~2–4 lines, no HTML), and the folder `path` when non-empty. Clicking opens the
  reader via `readMedia` (results may live in folders); `返回` restores the result list.
  Results are scoped to the selected knowledge base (the agent tool can search all KBs).
- Import success: the Host queues a quick sync after a successful import when `syncEnabled` is
  true (if a sync is already running, the Host runs the queued quick sync about 0.5 s after the
  current one ends). The UI must not call `startSync` again; it polls `indexStatus` shortly
  after (e.g. ~1.2 s and ~3.6 s) so the queued sync appears in the index bar and its completion
  banner is shown. A short note may say the new links will be indexed shortly.
- Breadcrumb from `path` (e.g. project / UI): clicking a crumb navigates to that folder
  (`listKnowledge` with `folderId` for non-root crumbs, none for the root); the last crumb is
  the current location. When in search mode show a "返回目录" control.
- Item list: rows with type icon + title + type label; folders (type 99) open the folder
  (load `listKnowledge({ knowledgeBaseId, folderId: item.id })`); notes (11), markdown (7),
  images (9), PDF (1), and TXT (13) open the reader in the matching mode; Word (3) and unknown
  types show a non-blocking "暂不支持预览" notice. Empty folder state; loading; error with
  retry; "加载更多" appends using `nextCursor` while `isEnd === false`.
- Search results replace the item list: title + snippet (plain text, pre-wrap), same open
  behavior; clicking a result calls `readMedia` directly (it may live in a folder).
- Reader (in-place view inside the content column, not a modal): "返回" button (back to the
  previous list/search state), title, meta line (type label and character count for text-like
  kinds), and a scrollable content pane:
  - **Markdown** (`kind === 'markdown'`): render rich text in a scrollable pane (headings,
    emphasis, strikethrough, nested lists, tables, blockquotes, fenced/inline code, safe
    `http(s)`/`mailto` links and bare URLs, and `http(s)` images). Raw HTML is displayed as
    text, never injected. Unsafe URL schemes are rejected rather than rendered as links.
    External links open with `target="_blank"` and `rel="noopener noreferrer"`. Clicking an
    image opens the large image preview.
  - **Image** (`kind === 'image'`): render `<img>` with `referrerPolicy="no-referrer"` and
    max-width 100%; clicking opens the large image preview. Missing URL shows an
    image-unavailable message.
  - **PDF** (`kind === 'pdf'`): embed `<iframe title={title}>` in a fixed-height pane and
    provide an **Open in new tab** link; missing URL shows a file-unavailable message.
  - **Note / TXT** (`kind === 'note'` or `kind === 'text'`): plain text in a scrollable
    readable pane (`white-space: pre-wrap`, line-height ~1.7, max-height ~60vh, own scroll
    container).
  - **Unsupported**: explanatory message naming the unsupported media type where known.
- Text-like content (`note`, `markdown`, `text`) provides a Copy button ("复制") using
  `navigator.clipboard.writeText` with "已复制" feedback and non-blocking failure. It shows
  "内容过长，已截断显示" when `truncated` is true. Images and PDFs have no Copy button.
- Loading and error states show a status/error with retry. The image preview renders a
  dismissible overlay above the reader and closes without changing the reader's state.
- Import dialog (modal overlay, Escape closes, focusable controls, `role="dialog"`
  `aria-modal="true"`): target knowledge-base select loaded from `addableKnowledgeBases`
  (default to the currently selected KB when present in the list), textarea for URLs
  (one per line; http/https only; show validation error inline), a short note that this adds
  content to ima (写操作) and that links land in the root of the target knowledge base, Cancel /
  "导入" buttons (busy state). On success: close, show a success banner ("已提交导入请求（N 个链接），链接位于目标知识库根目录。"), and
  if the target KB is the selected one, switch to the target KB root and refresh that list.
  The modal traps Tab inside the dialog, focuses the first control on open, and restores focus
  to the triggering element on close.
- Banners/toasts: inline `role="status"` / `role="alert"` messages near the top of the content
  column; auto-dismiss success messages after ~4s; errors stay until dismissed/retried.

## Configuration dialog + ConfigPanel

Shared `ConfigForm` component (`mode: 'dialog' | 'page'`):
- Fetches `status` and `indexStatus` on mount (and when opened). Keep the existing credential
  section; add the two sections below (v0.3). Saving any setting section must not disturb
  unsaved/typed credential inputs if possible (or clearly state what is saved).
- **本地索引与同步** section:
  - Toggle "开启自动同步" (`syncEnabled`), number inputs: "同步间隔（分钟）" 5–1440,
    "深度同步间隔（小时）" 0–168 (0 = 仅手动), with helper copy: quick sync lists items and
    indexes new/deleted/metadata-changed docs; deep sync re-fetches every body to detect edits;
    heartbeat only runs while DSH is open; the index lives locally in `index.dir` (show it);
    nothing is sent externally by the local index.
  - Status summary: indexed/skipped/error counts, chunks, last sync time, next sync time,
    last error if any (partial `同步完成，但有…` shown as neutral/warning, not error); a compact
    `立即同步` button is present here as well (`startSync { mode: 'quick' }`), disabled while
    busy/unavailable/running; while a sync runs, poll `indexStatus` about every 1.2 s so the
    counts, buttons and progress label stay current. Progress and outcome follow the same
    partial-vs-fatal `lastError` rules as the main page.
  - Save button calls `saveSettings` with these fields. After success show "已保存，插件正在
    重新加载…", then re-fetch `status` + `indexStatus` with retries (~1.2 s apart, up to ~6 s)
    and show the refreshed state.
- **向量检索（可选）** section:
  - Toggle "启用向量检索（embedding）" (`embedding.enabled`); inputs: Base URL, 模型,
    维度（0 = 使用服务默认）, 批量大小（1–64）; optional 超时（毫秒，1000–120000）may be an
    advanced input. Placeholder examples mention OpenAI-compatible endpoints such as
    `https://api.siliconflow.cn/v1` + `BAAI/bge-m3`, DashScope `text-embedding-v4`, or local
    Ollama `http://127.0.0.1:11434/v1`.
  - API Key: password input (never prefilled; placeholder says configured/leave blank), with
    "保存密钥" (`saveEmbeddingKey`) and "清除密钥" (`clearEmbeddingKey`, inline confirm when
    stored) controls, independent from the settings save; show key status/source and masked
    preview when available. The key is never displayed again.
  - "测试向量模型" button calls `testEmbedding` (works even when disabled) and shows
    "向量模型可用（N ms，D 维）" or the sanitized error.
  - Status: vectors current/total, ready state; when enabled but vectors are missing, show
    "保存后点击“立即同步”生成向量" (the section's own `立即同步` button or the main page bar).
  - Privacy copy (required, visible when enabling): when enabled, note/markdown chunk text and
    full-text/semantic **search queries** are sent to the configured Base URL for vectorization;
    vectors are stored locally; local full-text search works without any key or external
    service; nothing is sent to a remote vector database in this version. The semantic-mode hint
    on the main page also mentions that the search query is sent to the embedding Base URL.
    Link to the embedding provider docs is optional; do not link local repository docs.
  - Save button calls `saveSettings` with `embedding` non-secret fields; same reload handling
    as above. Validation errors from the Host are shown verbatim (mapped in English).
- Existing credential section remains unchanged.
- Status summary: configured / not configured; per-field source label:
  `credentials` → "DSH 凭据存储", `config` → "cordis.patch.yml", `env` → "环境变量",
  `file` → "~/.config/ima". If `fields.clientId.masked` exists show it as a hint.
- Inputs: "Client ID" (text) and "API Key" (password, with show/hide toggle if simple); when
  already configured, show helper "已配置，留空保持不变"; placeholders never contain secrets.
  Save submits only non-empty trimmed fields via `saveCredentials`; disabled when both empty,
  while busy, or when `writable` is false. Success message "已保存到 DSH 凭据存储"; refresh
  status from the returned `status`. If the response has `syncScheduled: true`, poll
  `indexStatus` shortly after (~1.4 s and ~3.6 s) so the auto-started first sync and its
  completion banner are visible (the Host starts it ~0.8 s after saving).
- Buttons: "保存", "测试连接" (calls `testConnection`; shows "连接正常（N ms）" or the error),
  "清除已保存凭据" only when any field source is `credentials` (requires inline confirm step,
  then `clearCredentials`; refresh status). All buttons disabled while busy; show busy label.
- Explanatory copy: where credentials are obtained (`https://ima.qq.com/agent-interface`,
  link opens in new tab); the values are stored in the DSH credential store (not in the repo
  or config file); precedence "DSH 凭据存储 > cordis.patch.yml > 环境变量 > ~/.config/ima";
  if `writable === false`, a note that saving is unavailable in this composition and to use
  env/config instead.
- Dialog: modal overlay with title "ima 配置", close button, Escape to close, click on backdrop
  closes only when not busy. Page mode: a card suitable for the Plugins bundle detail page
  (no overlay, no close button, full width, own "保存"/"测试连接"/"清除" controls, same logic).

## Quality bar

- All visible strings via `t(...)`; complete `en` and `zh` dictionaries (zh includes node
  names: `zh-CN` and `zh`).
- Keyboard: Enter submits searches/forms; Escape closes dialogs; buttons are real `<button>`
  with `type="button"`; inputs have labels (`aria-label` or visible `<label>`).
- States: loading, empty, error+retry, busy/disabled, success; no unhandled promise rejections;
  no state updates after unmount (ignore stale responses using a request token/alive flag).
- No React warnings (keys on lists; controlled inputs).
- Avoid overly clever abstractions; one file, readable (currently ~2,200 lines). Comments only where
  behavior is non-obvious.
- The client must never display or log the API key beyond the password input the user typed.
- Host error messages are Chinese by default; in the English UI, map common error categories
  (missing credentials, not writable, upstream error, file read, internal error) to English, with
  the original message as the fallback.
