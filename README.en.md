# dsh-tencent-ima

An open-source [DeepSeek Harness](https://github.com/deepseek-ai) (DSH) plugin for Tencent ima knowledge bases. It ships 8 agent tools **and** a built-in Web UI for browsing, searching, reading and importing ima content, plus in-app credential configuration.

It ports the ima OpenAPI capabilities behind the QClaw / WorkBuddy `ima-mcp` connector (wiki `openapi/wiki/v1`, note `openapi/note/v1`) to DSH directly. No WorkBuddy or OAuth connector is required: use a Client ID and API Key issued by the ima developer platform.

- License: MIT (see [LICENSE](LICENSE))
- Version: 0.2.0
- Repository: [Lubin-Github/dsh-tencent-ima](https://github.com/Lubin-Github/dsh-tencent-ima)
- No runtime dependencies and no build step; the Host is plain ESM, the Web client is a single `client.js`
- 中文文档：[README.md](README.md)

## Features

### Agent tools

| Tool | Purpose |
| --- | --- |
| `ima_search_knowledge_base` | Search or list knowledge bases visible to the account; empty `query` lists all. Empirically matches **knowledge-base names only** |
| `ima_get_knowledge_base` | Read knowledge-base details by ID (1–20 IDs, no duplicates) |
| `ima_get_knowledge_list` | Page through the root or a folder of a knowledge base (includes breadcrumb path) |
| `ima_search_knowledge` | Keyword search inside one knowledge base. Empirically matches **item titles only**, not note bodies; to find content by body text, list items and read them |
| `ima_get_media_info` | Item info and access URL; notes include their text, truncated after 8,000 characters with a hint to use `ima_get_note_content` |
| `ima_get_note_content` | Full text of a note |
| `ima_get_addable_knowledge_base_list` | List knowledge bases where the account may add content (for `ima_import_urls`) |
| `ima_import_urls` | **Write action**: add 1–10 http/https links to a knowledge base (optionally a folder). No delete or edit |

`media_type` in lists and results: `7` file/Markdown, `9` image, `11` note, `99` folder. Pagination: continue only while `is_end` is `false`; when `is_end` is `true` you are at the last page (ignore any `next_cursor`).

### Web UI

Once enabled, the DSH Web GUI gets:

- A **sidebar entry "ima knowledge base"** that opens the main page (the same Host service the agent tools call):
  - Browse knowledge bases on the left (search / all); item list with breadcrumb path on the right, folder navigation and back.
  - Title search within the current knowledge base; a hint explains that ima search matches titles/names only.
  - Reader: notes and Markdown rendered as text/source, images previewed via signed URLs, unsupported item types explained.
  - Import links: a confirmation dialog lets you pick the target knowledge base and paste a URL list, labels the write action, then reports the result and opens the target knowledge base root (imported links land in the root). The UI does not offer a target-folder picker yet (the `ima_import_urls` agent tool accepts `folder_id`). No delete, rename or knowledge-base creation.
  - The status pill in the page header ("Connected" / "Not configured") opens the credential dialog; onboarding with a **Configure** button is shown when credentials are missing.
- A **configuration section on the Plugins detail page** for `dsh-tencent-ima`: credential source, save/clear credentials and test connection, without editing files.
- English/Chinese follows the DSH language. Secrets stay on the Host and are never sent back to the browser.

## Installation

### From npm (after publication)

Ask DSH to install the bundle with `plugin_manager`, or use the Plugins page:

```text
plugin_manager install_bundle target: "dsh-tencent-ima"
```

Enable it on the **Plugins** page. To upgrade, install `dsh-tencent-ima@<version>`; restart DSH or reopen the session after replacing/upgrading a bundle so new code is loaded.

### From a local checkout

```sh
git clone https://github.com/Lubin-Github/dsh-tencent-ima.git
```

Install the directory with its absolute path as `target` (local directories are linked with `link:`):

```text
plugin_manager install_bundle target: "C:/path/to/dsh-tencent-ima"
```

> With a linked checkout, code changes are not hot-loaded into an existing session: disable and re-enable the plugin on the **Plugins** page, or restart DSH.

Requirements: a DSH version with Web client plugin support (this plugin uses Host/Client capabilities including `plugins.bundle.config` and `connection.fetch`).

## Configuration and credentials

### Recommended: configure in the UI

1. Open **Plugins** → `dsh-tencent-ima` → credential section (or click the status pill in the header of the "ima knowledge base" page, or **Configure** in the onboarding card).
2. Enter the **Client ID** and **API Key** issued by the ima developer platform (<https://ima.qq.com/agent-interface>) and save.
3. Credentials are stored in the DSH credential store (by default `~/.dsh/.credentials.yaml`, `refs:` entries `IMA_CLIENT_ID` / `IMA_API_KEY`). They are never written into the repository or `cordis.patch.yml`, and never echoed back to the browser.
4. Use **Test connection** to verify. Then open the "ima knowledge base" page to browse and read.

The UI shows each credential's source (DSH credential store / plugin config / environment / file), a masked preview of the Client ID (e.g. `abcd…wxyz`) and only "configured" for the API Key.

> Save/Clear only affect the `IMA_CLIENT_ID` / `IMA_API_KEY` entries in the DSH credential store. If credentials also exist in `cordis.patch.yml`, environment variables or `~/.config/ima`, clearing falls back to the next source; the UI reports the effective source.

### Other ways (in precedence order)

The plugin falls back field by field:

1. **DSH credential store**: `IMA_CLIENT_ID` / `IMA_API_KEY` under `refs:` in `~/.dsh/.credentials.yaml` (written by the UI; stored values outrank environment variables and apply to the next request).
2. **Plugin config `cordis.patch.yml`** fields `config.clientId` / `config.apiKey` (not recommended for secrets; kept for local v0.1 setups).
3. **Environment variables**: `IMA_CLIENT_ID` / `IMA_API_KEY` (also `IMA_OPENAPI_CLIENTID` / `IMA_OPENAPI_APIKEY`; DSH `.env` fallbacks included).
4. **Files**: `~/.config/ima/client_id` and `~/.config/ima/api_key`.

`config` fields (in the plugin's `cordis.patch.yml`):

| Field | Required in `config` | Description |
| --- | --- | --- |
| `clientId` | No (see below) | ima OpenAPI Client ID (prefer saving it via the UI to the DSH credential store) |
| `apiKey` | No (see below) | ima OpenAPI API Key (prefer saving it via the UI to the DSH credential store) |
| `timeoutMs` | No | Per-request timeout in ms, default 60000, range 1000–300000 |

> **Both the Client ID and the API Key are required to use the plugin**: you need both, or no ima call can be made. "No" in the table only means they **do not have to be written in `cordis.patch.yml`'s `config`** — provide them via the UI (DSH credential store), environment variables or `~/.config/ima/` instead. If every source is missing, tools and the UI report "未配置 ima 凭证：缺少 Client ID / API Key" with the signup URL.

The repository ships `cordis.patch.yml` without secrets. Do not commit or share a copy containing credentials. `.gitignore` excludes local `.env`, `.ref/` and credential copies.

### Getting ima credentials

Open <https://ima.qq.com/agent-interface> and create or view a Client ID and API Key. The plugin does not implement OAuth login (the WorkBuddy `ima-mcp` connector manages tokens itself) and never stores your ima account password.

## Search and vector retrieval

ima OpenAPI's `search_knowledge` currently matches titles only, and `search_knowledge_base` matches knowledge-base names only; neither searches note bodies. Finding a note by body content therefore means listing items and reading them (or asking the agent to read them). See [docs/VECTOR-SEARCH.md](docs/VECTOR-SEARCH.md) for measurements, whether a local vector index is necessary, feasible options, costs and risks (the document is in Chinese).

## Network and data

- Knowledge-base and note APIs go only to `https://ima.qq.com`.
- For Markdown files, the Host fetches the signed URL returned by ima (currently `skb.ima.myqcloud.com`; it follows `url_info.url`) and forwards only `X-IMA-*` headers. Signed URLs expire; the plugin fetches a fresh one for each read.
- Image previews load the signed image URL returned by ima directly in the browser; notes/Markdown are fetched by the Host and returned to the UI or tools.
- Credentials are only used in request headers to ima and for status checks; they never appear in tool output, HTTP responses or error text. Error text is capped at 800 characters and includes the ima `request_id`.
- The plugin does not cache knowledge-base content on disk and sends nothing to other services.
- The Web UI talks to the Host through the DSH connection route `/api/dsh-ima`, under the DSH Web GUI's own session authentication.

## Limitations

- Only capabilities exposed by ima OpenAPI: search, browse, read, import links. No delete, rename, move or knowledge-base creation.
- `ima_search_knowledge` / `ima_search_knowledge_base` match titles/names only (ima server behavior), not note bodies.
- `ima_import_urls` is the only write action and accepts http/https URLs only; no test data is written to real knowledge bases.
- Note bodies use `target_content_format: 0` (plain text); Markdown is shown as source.
- Signed URLs returned by ima (images, Markdown) expire; reopen the item to refresh.
- Nothing is cached; long notes/files consume context (`ima_get_media_info` truncates the inlined `note_content` at 8,000 characters and points to `ima_get_note_content`, which returns the full text; the Web reader caps at 200,000 characters).

## Development

```sh
# Syntax checks (Host and Web client)
node --check index.js lib/ima-api.js lib/service.js lib/route.js lib/tools.js
node --check client.js

# Local integration tests (requires working ima credentials; read-only + validation + credential management, no writes to real knowledge bases)
npm test
```

`test/service.test.mjs` ships with the repository and runs via `npm test`: it reads `IMA_CLIENT_ID` / `IMA_API_KEY` from the `refs:` section of `~/.dsh/.credentials.yaml` (override the path with `DSH_HOME` or `IMA_TEST_CREDENTIALS`) and fails when credentials are missing. It only exercises read-only endpoints and validation; the import (write) endpoint is checked only with a non-existent knowledge base id to verify the failure path, so nothing is written to real knowledge bases. By default 14 generic checks run; set `IMA_TEST_KB_ID=<a readable knowledge base id>` to add 3 knowledge-base checks (browse, search, read), 17 checks total (`IMA_TEST_QUERY` overrides the default title query `架构`). `.ref/` holds local development, API probes and temporary scripts; it is **not** published with the repository or npm package (see `.gitignore` and `files`).

Layout:

- `package.json`: bundle manifest (`dsh.bundle.patch`, `dsh.client`, `exports`, `files`, MIT)
- `cordis.patch.yml`: bundle patch inserting the `id: ima` row with `config: {}`
- `index.js`: Host entry; `inject = ['tools', 'connection']`; registers 8 tools and the `/api/dsh-ima` route
- `lib/ima-api.js`: credential resolution/status/save, ima requests, timeouts and error sanitization
- `lib/service.js`: Host service actions (shared by agent tools and the Web UI)
- `lib/route.js`: `/api/dsh-ima` HTTP route
- `lib/tools.js`: 8 agent tool definitions, argument validation and rendering
- `test/service.test.mjs`: Host/tool/route integration tests (read-only, `npm test`)
- `client.js`: DSH Web client (sidebar entry, ima page, config dialog, Plugins config page); single file, no external dependencies
- `locale/{en,zh}.json`: plugin metadata and detail-page description
- `icon.svg`: plugin icon (36×36, no text)
- `docs/API.md`: Host ↔ Web Client contract
- `docs/UI-SPEC.md`: Web UI specification
- `docs/VECTOR-SEARCH.md`: vector retrieval necessity and feasibility assessment
- `README.md` / `README.en.md` / `LICENSE`

### Publishing to npm

Source is hosted on [GitHub](https://github.com/Lubin-Github/dsh-tencent-ima). To publish to npm (maintainers):

```sh
npm pack --dry-run   # confirm the package excludes .ref/ and any credentials
npm publish --access public
```

Before publishing, confirm the `dsh-tencent-ima` name is still available and bump the version. Never commit `~/.dsh/.credentials.yaml`, `.env` or a `cordis.patch.yml` containing secrets.

## Contributing

Issues and PRs are welcome: bug fixes, additional ima API capabilities, UI and docs improvements. Run the syntax checks and integration tests above, and make sure no real credentials or private knowledge-base content are included (redact knowledge-base IDs, note text and screenshots in tests).

## License

[MIT](LICENSE)

## Acknowledgements

- API reference: [xuewolai/ima-mcp-server](https://github.com/xuewolai/ima-mcp-server) (MCP implementation of the ima OpenAPI)
- UI and plugin examples: DSH's bundled `sticky-notes` and the `dsh-doc` plugin development docs
