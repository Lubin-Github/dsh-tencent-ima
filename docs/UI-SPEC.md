# dsh-ima Web Client UI spec (v0.2)

Package: `dsh-tencent-ima` · Client module id: `dsh-tencent-ima` · single file `client.js`
(plain JS, no build). Follow `docs/API.md` for the Host contract. For reference, the `sticky-notes` example plugin in a DSH workspace shows slots, theme
tokens, locale, and host fetch (`client.js`, `index.js`).

## Registration

`window.__ModuleLoader__.load({ id: 'dsh-tencent-ima', factory(require) { ... return { inject: ['slots', 'locale'], apply(ctx) { ... } } } })`

- `require('react')` only; no other imports; no CSS imports; no DOM APIs; no iframe.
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
- No external images/fonts; draw icons with inline SVG.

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
- No KB selected: calm placeholder ("选择左侧知识库开始浏览").
- Selected KB header: name, description, count; action row with a "搜索标题" input
  (Enter or button → `searchKnowledge({ knowledgeBaseId, query })`) and an "导入链接" button.
  Search hint: ima 搜索只匹配标题，不搜正文；需要按正文查找时，可浏览目录并逐篇打开阅读。
  (Do not show local docs paths in the UI; the full-text search proposal lives in the repository README/docs.)
- Breadcrumb from `path` (e.g. project / UI): clicking a crumb navigates to that folder
  (`listKnowledge` with `folderId` for non-root crumbs, none for the root); the last crumb is
  the current location. When in search mode show a "返回目录" control.
- Item list: rows with type icon + title + type label; folders (type 99) open the folder
  (load `listKnowledge({ knowledgeBaseId, folderId: item.id })`); notes (11) / markdown (7)
  open the reader; images (9) may open the reader in image mode; unknown types show a
  non-blocking "暂不支持预览" notice. Empty folder state; loading; error with retry;
  "加载更多" appends using `nextCursor` while `isEnd === false`.
- Search results replace the item list: title + snippet (plain text, pre-wrap), same open
  behavior; clicking a result calls `readMedia` directly (it may live in a folder).
- Reader (in-place view inside the content column, not a modal): "返回" button (back to the
  previous list/search state), title, meta line (type label, character count), content in a
  scrollable readable pane (`white-space: pre-wrap`, line-height ~1.7, max-height ~60vh, own
  scroll container; monospace for markdown is acceptable). Copy button ("复制") using
  `navigator.clipboard.writeText` with "已复制" feedback and non-blocking failure. If
  `truncated`, show "内容过长，已截断显示" notice. Image: render `<img>` with max-width 100%
  inside the reader. Unsupported: explanatory message. Loading/error with retry.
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
- Fetches `status` on mount (and when opened).
- Status summary: configured / not configured; per-field source label:
  `credentials` → "DSH 凭据存储", `config` → "cordis.patch.yml", `env` → "环境变量",
  `file` → "~/.config/ima". If `fields.clientId.masked` exists show it as a hint.
- Inputs: "Client ID" (text) and "API Key" (password, with show/hide toggle if simple); when
  already configured, show helper "已配置，留空保持不变"; placeholders never contain secrets.
  Save submits only non-empty trimmed fields via `saveCredentials`; disabled when both empty,
  while busy, or when `writable` is false. Success message "已保存到 DSH 凭据存储"; refresh
  status from the returned `status`.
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
