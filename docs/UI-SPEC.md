# dsh-ima Web Client UI spec (v0.4)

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
one-line subtitle describing searching, adding and syncing articles. On the right: credential
status pill (connected / not configured) + refresh button (reloads the current view).

On mount: call `status` and `indexStatus`. If configured, call `knowledgeState`; if not
configured, show the onboarding card with a "配置" button that opens the configuration dialog
and a link to `https://ima.qq.com/agent-interface` (`target="_blank" rel="noreferrer"`). Never
automatically call `listKnowledgeBases({ query: '' })` or `listKnowledge` for every item: the
page lists only manually added knowledge bases and manually added articles. Do not show raw
errors for missing credentials.

Knowledge-base column (left, ~280–320px, responsive stacking under 900px):
- Heading "Added knowledge bases" and a "查找并添加知识库" / "Find and add knowledge base"
  button that toggles an inline search panel.
- The panel requires a non-empty query. Enter or the search button calls
  `listKnowledgeBases({ query, limit: 20 })`; it never issues an empty-query listing request.
  Results show name, truncated description and content count, with "添加" / "Add", a busy
  label, an already-added badge, or a load-more control when `isEnd === false`.
- A query with no results shows the localized "knowledge base not found" message including
  the query. The empty-query state shows a separate "enter a name first" hint.
- After adding, the Host has verified the base remotely. Refresh `knowledgeState`, select the
  new base, close and clear the add panel, and show a success banner.
- The added list contains only `knowledgeState.knowledgeBases`. Each row has a main selection
  button and a separate remove button (never a button nested in another button). Selected rows
  are highlighted. Each row can show its article summary counts.
- Removing a base opens a custom confirmation dialog (not `window.confirm`) explaining that
  this removes only the plugin's add record and local index data, not ima cloud content.
  Cancel/confirm are explicit buttons; the confirm button is disabled while busy. On success
  refresh `knowledgeState` and `indexStatus`, clear the selection/reader/search, and show a
  success banner. Failure keeps the dialog open and shows the error with a retry path.
- Loading, empty (`knowledgeBaseCount === 0`), and error-with-retry states are distinct. The
  empty state explains how to search for and add a base.

Content column (right, flexible):
- With no selected base: a calm placeholder ("select an added base") and the index bar. Sync
  buttons remain disabled unless the tracked scope has added articles.
- Selected base header: name, description, remote content count and added-article count; action
  row with "查找并添加文章" / "Find and add article", "导入链接" / "Import links", and
  "上传文件" / "Upload files". The upload action is available only for an added base.
- Added-article search panel requires a non-empty title query and calls
  `searchKnowledge({ knowledgeBaseId, query, cursor })` for the selected base (no `limit`
  parameter). Results show type icon, title and snippet. Folders (type 99 or a `folder_` id)
  are disabled and labelled "folder cannot be added". Already-added articles are disabled and
  labelled as added. Other rows have an "添加" / "Add" button; adding calls
  `addKnowledgeDocument({ knowledgeBaseId, mediaId: item.id })`. After success refresh
  `knowledgeState`, close and clear the panel, show a success banner, and poll index status
  and knowledge state shortly after. A no-result query shows an explicit "article not found"
  message. Pagination uses the returned cursor and `isEnd`.
- The panel header also offers "全选当前知识库全部文档" / "Select all documents in this
  knowledge base". It calls `addAllKnowledgeDocuments({ knowledgeBaseId })` for the selected
  base, showing a busy label and disabling add/search controls while the Host recursively
  reads and tracks every non-folder article. On success it clears the search results, keeps the
  panel open, refreshes `knowledgeState`, shows how many articles were newly added and the
  total tracked, and polls index status. Folders and ima cloud content remain untouched.
- The added-article list contains only `knowledgeState.documents` for the selected base. Each
  row shows type icon, title, type badge, a local-sync badge and a vectorization badge, plus
  an optional folder path and sanitized sync error. Status labels are distinct:
  `localStatus` = `synced` / `pending` / `skipped` / `error` / `missing` (local sync state);
  `vectorStatus` = `complete` / `partial` / `none` / `not-applicable` (current embedding
  coverage), with `vectors/chunks` counts for indexable articles. Colour is supplemented by
  text and title/aria labels, not used alone.
- Clicking an added article opens the in-place Reader through `readMedia`. A separate remove
  button on each row opens a custom confirmation dialog explaining that the article is
  removed only from this plugin and its local index, not from ima. Success refreshes
  `knowledgeState` and `indexStatus`, clears the reader if it was showing that article, clears
  the active search and shows a success banner. Folder items can never enter the added list.
- Empty list text explains that no articles have been added and points to "查找并添加文章".
  There is no folder/breadcrumb browser in this page and no automatic full-catalog listing.

Search within added articles:
- A title input and mode control: `标题` / `全文` / `语义`. The title mode filters only the
  already-added articles for the selected base, locally by title; it does not call the remote
  `searchKnowledge` API. Content/semantic modes call
  `searchContent({ knowledgeBaseId, query, limit: 30, mode: 'local' | 'hybrid' })` and display
  only results whose `mediaId` belongs to the added articles at request time. Semantic is
  offered only when `index.embedding.ready === true`. Do not show a query/result state for an
  empty query.
- The default mode is `全文` when the index is available and has indexed articles, otherwise
  `标题`. Switching mode clears the reader/search state. The title-mode hint says it only
  matches added-article titles; content/semantic hints state local indexing and optional
  embedding use. Results show type icon, title, type/status badges where relevant, `matchedBy`
  badge (`全文` / `语义` / `全文+语义`), plain-text snippet, and folder path. Clicking opens the
  Reader; "返回" restores the added-article list.
- A content search with no indexed articles shows a friendly empty state with a sync action
  (only when added articles exist); it never shows a raw error or an agent-tool name. A
  partial/degraded embedding result is a non-blocking warning above results. Result count is
  capped at 30 and the UI discloses this.

### Index bar, sync controls and status

- The page fetches `indexStatus` on mount and whenever a configuration save, sync, article
  add/remove, upload recognition or refresh requires it. `knowledgeState` supplies the
  authoritative `overview` for added articles and their per-article statuses; `indexStatus`
  supplies index availability, running state, timestamps, chunk/vector counts and errors.
- The index bar is shown in the content column. With no selected base it appears below the
  placeholder. It shows the added-article overview: synced/total, vectorized, chunks,
  vectors, and (when non-zero) pending/skipped/error/missing counts. A compact helper line
  reinforces that only manually added articles are synchronized. It also shows last sync and
  next sync time where available; a never-synced timestamp is `从未` / `Never`, an invalid
  `nextSyncAt` is `—`.
- `available === false`: show a warning with `<index.error>`; sync buttons are disabled and a
  content-mode empty state explains that title search still works.
- `running === true`: show `正在同步（快速/深度）…`; all sync buttons are disabled. Poll
  `indexStatus` about every 1.2 s and refresh `knowledgeState` periodically (the current
  implementation refreshes every third poll) so pending → synced/vectorized state is visible.
- Sync actions: "仅同步当前库" (only when the selected base itself has added articles),
  "立即同步" (quick, all added), "深度同步" (`startSync { mode: 'deep' }`) and "重建索引"
  (`startSync { mode: 'deep', rebuild: true }`). Every button is disabled when unavailable,
  busy/running, or when there are no added articles. The deep-sync helper explains that it
  re-reads all added article bodies to detect edits. Rebuild has an explicit warning that it
  clears local data for added articles before re-syncing, and an inline confirmation step
  referencing the tracked scope. The current-base action passes `knowledgeBaseIds:
  [selectedKb.id]`; a base with zero added articles must not show an enabled current-base
  action.
- When a run finishes: refresh the index bar and `knowledgeState`; if `lastError` matches
  `^同步完成，但有` show a warning-style completion banner with the failed/missing count,
  otherwise if `lastError` is non-empty show an error notice, otherwise show the success
  banner (`索引同步完成：已索引 N 篇 / K 片段`). If the active view is a full-text/semantic
  search with a query, re-run it after resolving the effective mode (`语义` requires
  `embedding.ready === true`; if vectors disappeared — for example after a rebuild before
  embedding — fall back to the default mode and update the mode control). A title-mode search
  simply re-filters the refreshed added articles. Do not return to a removed folder browser.
- Empty index in content/semantic mode: show `已添加文章尚未同步：请先同步本地索引。` or the
  Host's no-match hint and a sync button; never a raw error.
- `degraded` from `searchContent`: non-blocking warning above results; translate the Host's
  Chinese reason for the English UI.
- Import links (modal): target selection lists only manually added knowledge bases, not all
  writable ima bases. If none are added, show an empty message and disable submit. The URL
  textarea accepts one http(s) URL per line with inline validation, an explicit note that
  this writes content to ima, and Cancel / Import buttons with busy state. On success close
  the dialog, show the import success banner plus a note that imported items must be found
  and added before they can be synced; do not automatically add, index or queue a sync for
  imported items. If the target base is still added, select it and refresh.
- Upload files: opens through the selected added base and offers only added bases at the
  destination root (folders within an added base may be navigated). Show drop/selection,
  progress, name conflicts and per-item retry. After success close the upload dialog; if the
  destination base remains added, select it, clear reader/search, refresh `knowledgeState`
  and `indexStatus`, and poll shortly after when sync was scheduled. Only a recognized
  uploaded article in an added base is auto-added by the Host (`tracked: true`).
- Added-article removal and base removal show custom modal confirmations, not
  `window.confirm`; both have Cancel/Confirm buttons, disable confirm while busy, and show
  sanitized errors inline after failure.

Reader (in-place view inside the content column, not a modal): "返回" button (back to the
previous added-article list/search state), title, meta line (type label and character count
for text-like kinds), and a scrollable content pane:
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

Banners/toasts: inline `role="status"` / `role="alert"` messages near the top of the content
column; auto-dismiss success messages after ~4s; errors stay until dismissed/retried. Banner
text uses the localized add/remove/sync messages and the returned query or name where needed.

## Configuration dialog + ConfigPanel

Shared `ConfigForm` component (`mode: 'dialog' | 'page'`):
- Fetches `status` and `indexStatus` on mount (and when opened). Keep the existing credential
  section; add the two sections below (v0.3). Saving any setting section must not disturb
  unsaved/typed credential inputs if possible (or clearly state what is saved). The set of
  added knowledge bases/articles is managed from the main page, not through a multi-select
  sync-scope control in this form.
- **本地索引与同步** section:
  - Toggle "开启自动同步" (`syncEnabled`), number inputs: "同步间隔（分钟）" 5–1440,
    "深度同步间隔（小时）" 0–168 (0 = 仅手动), with helper copy: quick sync refreshes only
    manually added articles and indexes new/metadata-changed ones; deep sync re-fetches every
    added article body to detect edits; heartbeat only runs while DSH is open; the index lives
    locally in `index.dir` (show it); nothing is sent externally by the local index.
  - Status summary: added-article synced/pending/skipped/error/missing counts, indexed counts,
    chunks, vectors, last sync time, next sync time, and last error if any (partial
    `同步完成，但有…` shown as neutral/warning, not error); a compact `立即同步` button is
    present here as well (`startSync { mode: 'quick' }`), disabled while
    busy/unavailable/running or when no articles have been added; while a sync runs, poll
    `indexStatus` about every 1.2 s so counts, buttons and progress stay current. Progress and
    outcome follow the same partial-vs-fatal `lastError` rules as the main page.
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
  - Status: vectors current/total for added articles, ready state; when enabled but vectors are
    missing, show "保存后点击“立即同步”生成向量" (the section's own `立即同步` button or the
    main page bar). If no articles are added yet, direct the user to the main page to add them
    first; embedding never fetches articles that were not added.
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
  completion banner are visible (the Host starts it ~0.8 s after saving). The Host only queues
  this sync when at least one article has been added and `syncEnabled` is true; imported links
  do not join the added set automatically.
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
- Avoid overly clever abstractions; one file, readable (currently ~5,500 lines). Comments only where
  behavior is non-obvious.
- The client must never display or log the API key beyond the password input the user typed.
- Host error messages are Chinese by default; in the English UI, map common error categories
  (missing credentials, not writable, upstream error, file read, internal error) to English, with
  the original message as the fallback.
