# dsh-tencent-ima

把腾讯 ima 知识库接入 [DeepSeek Harness](https://github.com/deepseek-ai)（DSH）的开源插件：提供 11 个 Agent 工具与内置 Web 界面。你可以先在 Web 里**搜索并手动添加**需要关注的知识库与文章，再浏览、检索、**富预览**和导入 ima 内容；阅读器支持 Markdown 富文本、图片大图预览、PDF 内嵌查看与 TXT 文本预览。v0.3 起内置**本地全文索引与心跳同步**，以及**可选的 OpenAI 兼容向量检索**（向量保存在本机，默认关闭）；v0.4 起只同步、索引与向量化手动添加的文章，支持全选指定知识库的全部文档，并兼容 DSH 0.4。远程向量数据库暂不支持，延后到下一阶段。

本插件移植了 QClaw / WorkBuddy 连接器 `ima-mcp` 背后的 ima OpenAPI 能力（知识库 `openapi/wiki/v1`、笔记 `openapi/note/v1`），不需要 WorkBuddy 或 OAuth 连接器；凭据使用 ima 开放平台签发的 Client ID 与 API Key。

- 许可证：MIT（见 [LICENSE](LICENSE)）
- 版本：0.4.0
- 兼容：DSH `^0.3.0-rc.1 || ^0.4.0-rc.1`
- 仓库：[Lubin-Github/dsh-tencent-ima](https://github.com/Lubin-Github/dsh-tencent-ima)
- 无运行时依赖、无构建步骤；Host 代码为普通 ESM，Web 客户端为单文件 `client.js`；本地索引使用 Node 内置的 `node:sqlite`（不新增 npm 依赖）
- 富预览阅读器：Markdown 渲染标题、列表、表格、引用、代码块、安全链接与图片；图片支持点击放大；PDF 内嵌显示并可另开标签页；TXT 与笔记按纯文本显示
- v0.3 新增：本地全文检索（CJK bigram FTS5 / BM25，零密钥、零外发）、心跳同步（快速 / 深度 / 重建）、可选外部 embedding（向量存本地，默认关闭）、Web 界面「标题 / 全文 / 语义」搜索模式与索引状态栏
- v0.4 新增：知识库与文章都需先搜索再手动添加，只同步与索引手动添加的文章；支持全选指定知识库的全部文档（含子文件夹）；每篇文章显示本地同步与向量化状态；兼容 DSH 0.4
- English README：[README.en.md](README.en.md)

## 功能

启用插件后，新会话和继续使用的已有会话在查资料、调研方案或追溯需求时，会收到主动检索 ima 的指引。默认先查本地索引，最多取 3 条结果。可直接说「只查官网」来限定来源。首次使用请在「ima 知识库」页面搜索并手动添加知识库与文章；未添加的内容不会显示在插件页面，也不会被本地索引或向量化。

### Agent 工具

v0.3 新增 `ima_search_content` 与 `ima_sync_index`，共 11 个工具：

| 工具 | 作用 |
| --- | --- |
| `ima_search_knowledge_base` | 搜索或列出当前账号可见的知识库（自建与订阅）；`query` 留空列出全部。实测**只匹配知识库名称** |
| `ima_get_knowledge_base` | 按 ID 批量读取知识库详情（1-20 个，不可重复） |
| `ima_get_knowledge_list` | 分页浏览知识库根目录或指定文件夹里的条目（含面包屑路径） |
| `ima_search_knowledge` | 在指定知识库内按关键词检索。实测**只匹配条目标题**，不检索正文；按正文查找请用 `ima_search_content`，或先列出条目再逐个读取 |
| `ima_get_media_info` | 获取条目信息与访问地址；笔记条目会自动附带正文，超过 8000 字符时截断并提示用 `ima_get_note_content` 读取全文 |
| `ima_get_note_content` | 读取笔记的完整正文 |
| `ima_get_addable_knowledge_base_list` | 列出有权限添加内容的知识库，配合 `ima_import_urls` 使用 |
| `ima_import_urls` | **写操作**：把 1-10 个 http/https 链接添加到指定知识库（可选文件夹），不支持删除或修改已有内容 |
| `ima_upload_file` | **写操作**。使用 `knowledge_base_id` 和本地会话工作区的相对路径 `file_path`，可用 `folder_id` 指定已有文件夹。每次上传一个文件，默认上传到根目录。 |
| `ima_search_content`（v0.3 新增） | 在**已手动添加文章**的本地索引中检索笔记与 Markdown **正文**（标题按 3× 权重计入 BM25）。参数：`query`（必填，≤200 字符）、`knowledge_base_id`（可选，限定单个已添加知识库）、`limit`（1-50，默认 10）、`mode`（`auto` / `local` / `hybrid`，默认 `auto`：有可用向量时混合检索，否则本地全文）。不调用 ima；`local` 模式不产生外部请求。返回每个文档的最佳片段（snippet）、命中方式与索引状态；未添加文章不会拉取正文，索引为空时提示先同步 |
| `ima_sync_index` | 同步**已手动添加文章**的本地索引。`knowledge_base_ids` 可指定本次同步的已添加知识库 ID 数组，省略时同步全部已添加文章；指定未添加的知识库会报错。`mode` 支持 `quick`（默认）和 `deep`，`rebuild: true` 会只重建所选已添加文章的本地数据。返回的 `result` 表示本次同步结果，`index` 汇总本地索引。 |

列表和检索结果里的 `media_type`：`1` 为 PDF、`3` 为 Word 文档、`7` 为文件/Markdown、`9` 为图片、`11` 为笔记、`13` 为 TXT 文本、`99` 为文件夹。阅读器可预览 PDF、Markdown、图片、笔记与 TXT；Word 及其他类型会给出“暂不支持预览”的说明。分页时仅当结果 `is_end` 为 `false` 才继续翻页；`is_end` 为 `true` 表示已到末页（此时 `next_cursor` 可能仍有值，忽略即可）。

### Web 界面

启用插件后，DSH Web GUI 会出现：

- **侧栏入口「ima 知识库」**：打开 ima 主页面（也可以在会话里让模型调工具，两者走同一套 Host 服务）。
  - 左侧只显示**手动添加的知识库**。点击「查找并添加知识库」后输入名称搜索 ima；找到后可添加，找不到会提示，已添加项有标记。插件不会一次列出账号下的全部知识库。移除知识库只清除插件中的添加记录与相关本地索引，不会删除 ima 云端内容。
  - 右侧只显示选中知识库中**手动添加的文章**。点击「查找并添加文章」按标题搜索并逐篇添加；也可点击「全选当前知识库全部文档」，一次加入该知识库（含子文件夹）的全部文章。文件夹本身不会添加，找不到会提示，已添加项有标记。移除文章同样只影响插件与本地索引，不会删除 ima 云端内容。
  - **逐篇状态**：每篇已添加文章显示本地同步状态（待同步 / 已同步 / 已跳过 / 失败 / 远端缺失）和向量化状态（完整 / 部分 / 未向量化 / 不适用），并显示已建立的 chunk 与向量数量。只有已添加的笔记与 Markdown 会读取正文、建立本地索引和向量；图片、PDF、TXT 等可预览但不会进入全文索引。
  - **搜索模式**：内容列顶部提供「标题 / 全文 / 语义」分段切换（「语义」仅在启用向量检索且当前向量可用时出现；默认在已添加文章已建立索引时用「全文」，否则用「标题」）。
    - **标题**：只过滤当前知识库中已添加文章的标题，不调用 ima API。
    - **全文**：检索已添加的笔记与 Markdown 正文（标题也参与 BM25 加权），结果带命中片段与匹配方式标记（全文 / 语义 / 全文+语义）。
    - **语义**：对已添加文章执行本地 BM25 + 本地向量混合检索（RRF，k=60）；向量模型不可用或当前向量缺失时自动回退为本地全文，并在结果上方给出回退提示。
  - **本地索引状态栏与同步按钮**：汇总已添加文章的本地同步数量、向量化数量、chunk 数与上次同步时间，并显示待同步 / 跳过 / 失败 / 缺失数量；提供「仅同步当前库」（当前库有已添加文章时显示）、「立即同步」（快速）、「深度同步」（重新读取已添加文章正文以发现编辑，说明文字始终可见）和「重建索引」（二次确认后只重建已添加文章的本地数据）。索引栏在未选择知识库时也会显示；同步中轮询进度并禁用按钮；完成后按结果提示成功、部分失败（警告样式）或错误，并自动刷新状态/搜索。全文 / 语义搜索最多返回 30 条结果（界面有说明）。
  - 没有已添加文章时，「全文 / 语义」模式给出引导；本地索引不可用时给出警告，标题过滤、添加文章、导入与阅读仍可使用。
  - **富预览阅读器**：在内容列内直接打开条目，保留“返回”上一次列表或搜索结果的能力。
    - Markdown（`7`）：渲染标题、强调、删除线、列表、表格、引用、围栏代码块/行内代码、http(s) 与 mailto 安全链接，以及 http(s) 图片；原始 HTML 仅作为文本显示，不会执行或注入页面。图片点击后打开大图预览。
    - 图片（`9`）：直接显示，点击打开大图预览；从 ima 返回的签名 URL 加载，不发送来源页地址。
    - PDF（`1`）：在阅读器内以 iframe 预览，并提供“在新标签页打开”链接。
    - TXT（`13`）与笔记（`11`）：按纯文本显示，保留换行；笔记正文仍通过 `target_content_format: 0` 读取。
    - Word（`3`）等不支持的类型：显示说明，不会尝试解析或执行。
    - 文本类内容保留复制按钮、加载失败重试，以及超过 200,000 字符时的截断提示。
  - 导入链接、状态胶囊与配置对话框保持原有能力；导入成功后，新文章不会自动加入已添加列表，需要使用「查找并添加文章」搜索后逐篇添加，或点击「全选当前知识库全部文档」批量加入。添加文章或上传后识别到新文章时，若自动同步开启，Host 会排队一次快速同步。
- **Plugins 详情页配置区**：在 DSH 的 **Plugins** 页面打开 `dsh-tencent-ima` 详情页即可看到配置面板，分为「ima 凭据」「本地索引与同步」「向量检索（可选）」三块：查看凭据来源、保存/清除凭据、测试连接；开关自动同步、设置同步间隔与深度同步间隔、查看索引状态与索引目录；配置 embedding 的 Base URL / 模型 / 维度 / 批量大小 / 超时，单独保存或清除 embedding 密钥，并测试向量模型。
- 保存设置会通过 DSH 的配置编辑器写入 profile 的插件配置（可能触发插件重载，界面随后会等待并重新读取状态）；ima 凭据与 embedding 密钥则单独保存在 DSH 凭据存储中，不写入配置文件。
- 界面中英文跟随 DSH 语言；所有密钥只在 Host 侧使用，不会回传到浏览器；embedding 密钥只在调用配置的向量模型服务时作为 `Authorization: Bearer` 发送。

### 上传文件

先在左侧选中**已添加的知识库**，进入目标文件夹，点击「上传文件」，选择文件并确认目标后开始上传。插件先检查重名，再将文件发送到腾讯 COS 并添加到 ima。遇到重名请先改名。如果提交后网络中断，先在目标目录确认文件是否已入库，再决定是否重试。上传到已添加知识库后，插件会尝试识别新条目并将其加入已添加文章，便于本地同步。

单文件上限为 Excel、CSV、TXT、Markdown、HTML、XMind 10 MiB，PNG、JPEG、WebP 30 MiB，EPUB 50 MiB，PDF、Word、PPT、MP3、M4A、WAV、AAC 200 MiB。上传到已添加知识库且识别到新文章后，若开启自动同步，插件会合并近期变更并只同步已添加文章。本地全文索引覆盖已添加的笔记与 Markdown 正文。

### 本地索引、同步与向量检索（v0.3 起）

- **先按文章添加**：添加知识库只是建立分组，**不会**自动加入该库的全部文章。请在知识库中点击「查找并添加文章」，按标题搜索并逐篇添加需要同步的文章；也可以点击「全选当前知识库全部文档」一次加入当前库（含子文件夹）的所有文章。本地同步、全文索引和向量化只处理这些已添加文章。
- **只同步一个库**：选中已添加的知识库，点击「仅同步当前库」快速同步该库的已添加文章（该库没有已添加文章时不显示此按钮）。
- **工具调用**：例如 `ima_sync_index({ "knowledge_base_ids": ["kb_a"], "mode": "deep" })`。`knowledge_base_ids` 只能指定已添加的知识库；省略时同步全部已添加文章。空数组、未添加的知识库会报错。未添加任何文章时不会向远端拉取正文，也不会创建索引内容。
- **旧数据迁移**：从旧版本升级后首次打开索引时，会清空旧的未按文章选择的索引缓存（`tracked_scope_v1` 迁移），旧同步范围设置不再生效。请重新搜索并添加需要的知识库与文章，再同步。

- **本地全文索引**：Host 用 Node 内置的 `node:sqlite` 建立独立 SQLite 索引（默认 `~/.dsh/ima-index/index.sqlite`，可用 `indexDir` 修改），索引笔记与 Markdown 正文；中文按重叠 bigram、ASCII 按小写词分词，FTS5 + BM25 排序，标题权重 3×。无需任何密钥，也不向外部发送内容。
- **心跳同步**：开启自动同步时，Host 按间隔（默认 30 分钟，带小幅抖动）执行快速同步，启动时若已过期会补一次；按 `deepSyncHours`（默认 24 小时，`0` 为仅手动）执行深度同步。只在 DSH 打开时运行；DSH 关闭期间不同步。
- **可选外部 embedding**：默认关闭；开启后调用 OpenAI 兼容的 `POST {baseUrl}/embeddings` 为 chunk 生成向量并保存在本机 SQLite，查询时在 Host 内做余弦相似度并与 BM25 结果 RRF 融合。未启用时只使用本地全文，不需要任何向量密钥；v0.3 不使用远程向量数据库。

## 安装

### 从 npm 安装

直接使用 DSH CLI 安装：

```sh
dsh plugin --profile web add dsh-tencent-ima
```

Desktop 使用时将 `--profile web` 改为 `--profile desktop`。也可以在 DSH 里让 Agent 使用 `plugin_manager` 安装，或通过 Plugins 页面安装，目标是 npm 包名：

```text
plugin_manager install_bundle target: "dsh-tencent-ima"
```

安装后在 **Plugins** 页面启用插件。更新版本时可再次安装（`dsh-tencent-ima@<version>`）；替换或升级后需重启 DSH 或重新打开会话使新代码生效。

### 从 GitHub Release 安装（固定版本）

[v0.4.0 发布包](https://github.com/Lubin-Github/dsh-tencent-ima/releases/download/v0.4.0/dsh-tencent-ima-0.4.0.tgz) 固定在对应版本，可绕过 npm 发布冷却或同步延迟：

```sh
dsh plugin --profile web add https://github.com/Lubin-Github/dsh-tencent-ima/releases/download/v0.4.0/dsh-tencent-ima-0.4.0.tgz
```

Desktop 使用时将 `--profile web` 改为 `--profile desktop`。安装后刷新 DSH 界面，在 **Plugins** 页面启用或确认 `dsh-tencent-ima` 已启用。

### 通过 DSH「发现」安装（自定义插件索引）

1. 打开 **插件 → 实验性插件**，启用 **自定义插件索引**。
2. 在 **发现 → 添加索引源** 中粘贴 [`plugin-index.json`](https://raw.githubusercontent.com/Lubin-Github/dsh-tencent-ima/main/plugin-index.json)。
3. 搜索 **Tencent ima** 或 `dsh-tencent-ima`，确认来源是 `Lubin-Github/dsh-tencent-ima` 后安装。

索引将每个版本固定到对应的 Git 提交。若当前 DSH 版本不支持自定义索引，请使用 npm、GitHub Release 或下方源码方式。

### 从源码本地安装

```sh
git clone https://github.com/Lubin-Github/dsh-tencent-ima.git
```

然后在 DSH 中安装这个目录（`target` 为仓库的绝对路径；本地目录会以 `link:` 方式链接）：

```text
plugin_manager install_bundle target: "C:/path/to/dsh-tencent-ima"
```

> 本地链接方式下修改代码不会自动加载到已有会话：请在 **Plugins** 页面停用再启用插件，或重启 DSH。

要求：支持 Web 客户端插件的 DSH 版本（本插件使用 `plugins.bundle.config`、`connection.fetch` 等 Host/Client 插件能力）。本地全文索引依赖 Node 内置的 `node:sqlite`（Node 22.23 / 24.21 实测可用）；若当前 DSH/Node 组合不可用，`indexStatus.available` 会为 `false`，标题搜索、导入与阅读仍然可用。

### 作为 Stillpoint 托管插件运行（仅 Host）

[Stillpoint](https://github.com/Lubin-Github/stillpoint) 1.0.14 起支持从 Host 本机目录导入普通 DSH 插件，不再需要作者提供专用构建脚本，也不再生成旧版的 `dist/ima-stillpoint.cjs`。在 Stillpoint 中使用本插件：

1. 在 Stillpoint 设置中选择 **Host 本机插件目录**，填写本仓库的绝对路径（目录需保留 `package.json` 和现成 JavaScript 文件；本插件无运行时依赖、无构建步骤，无需运行 `npm install` 或打包）。
2. 本插件声明了 `dsh.client`，必须勾选 **仅导入 Host 部分**。此时只提供 Host 工具与路由，**不提供** DSH Web 界面（侧栏、ima 页面、阅读器和插件配置页）；需要完整界面时请使用普通安装方式。
3. 若普通安装的 `dsh-tencent-ima` 仍处于启用状态，可能产生同名工具或路由冲突；请先在 DSH 的 **Plugins** 页面停用普通条目。
4. 托管条目使用 Stillpoint 的 **配置** 入口完整替换 JSON 配置（例如 `indexDir`、同步与向量设置）。插件自带的 `saveSettings` 依赖 DSH 配置编辑器，不能写回 Stillpoint 的加密库（界面保存会失败）；请以 Stillpoint 的配置保存为准。
5. 详细限制（包括凭据、索引与原始目录的关系）以 Stillpoint 的 README 为准；凭据仍建议保存在 DSH 凭据存储中，不要把密钥写进仓库或提交记录。

## 配置与凭据

### 推荐：在界面里配置

1. 打开 **Plugins** 页面 → `dsh-tencent-ima` 详情页 → 配置区（也可在「ima 知识库」页面点击右上角状态胶囊，或未配置引导里的「配置」按钮）。
2. **ima 凭据**：填入 ima 开放平台（<https://ima.qq.com/agent-interface>）签发的 **Client ID** 与 **API Key**，点击保存。
3. 凭据写入 DSH 凭据存储（默认 `~/.dsh/.credentials.yaml` 的 `refs:` 下 `IMA_CLIENT_ID` / `IMA_API_KEY`），不会写入插件仓库或 `cordis.patch.yml`，也**不会**回显给浏览器。
4. 点「测试连接」确认可用；之后打开「ima 知识库」页面，搜索并手动添加需要的知识库与文章。首次保存 ima 凭据后，如果已添加文章且开启了自动同步，Host 约 0.8 秒后会自动恢复同步（无需等到下一个心跳间隔）。
5. **本地索引与同步**（可选调整）：开关「开启自动同步」（`syncEnabled`），设置「同步间隔（分钟）」（`syncIntervalMinutes`，5–1440，默认 30）与「深度同步间隔（小时）」（`deepSyncHours`，0–168，默认 24，`0` = 仅手动深度同步）。保存后插件可能重载，界面会自动重新读取状态。配置好凭据后，主页面索引栏（未选知识库时也显示）与配置页里的「立即同步 / 深度同步 / 重建索引」按钮即可使用；它们只处理已添加文章，没有已添加文章时为空操作，即使关闭自动同步也可以手动同步。
6. **向量检索（可选，默认关闭）**：填写 Base URL、模型、维度（`0` = 服务默认）、批量大小（默认 10）与可选的超时（默认 30000 ms），保存设置；再单独保存 embedding 的 API Key（「保存密钥」写入 DSH 凭据存储的 `IMA_EMBEDDING_API_KEY`，与设置保存分开）。可先用「测试向量模型」验证端点与密钥（未启用时也可测试）；启用后点击配置页或主页面索引栏的「立即同步」为**已添加文章**生成向量。生成向量后，主页面搜索模式会出现「语义」；语义搜索时查询文本也会发送到配置的 embedding Base URL。

界面会显示每项 ima 凭据的来源（DSH 凭据存储 / 插件配置 / 环境变量 / 文件）、Client ID 的脱敏预览（如 `abcd…wxyz`），API Key 只显示“已配置”；embedding 密钥只显示是否已配置、来源，以及可用的脱敏预览，不显示明文。

> 保存/清除 ima 凭据只影响 DSH 凭据存储里的 `IMA_CLIENT_ID` / `IMA_API_KEY`。如果 `cordis.patch.yml`、环境变量或 `~/.config/ima` 里仍有凭证，清除后会自动回退到下一个来源；界面会如实显示来源。

> 保存索引/同步/向量设置会通过 DSH 的配置编辑器（`configEditor`）写入 profile 的插件配置，可能触发插件重载；若当前 DSH 组合不支持编辑配置，界面会提示直接编辑 `cordis.patch.yml`。`.ref/` 仅用于本地开发与接口探测，**不会**随仓库或 npm 包分发。

### 其他配置方式（按优先级从高到低）

插件解析 ima 凭据时逐项回退，前一项缺失才使用后一项：

1. **DSH 凭据存储**：`~/.dsh/.credentials.yaml` 的 `refs:` 中写入 `IMA_CLIENT_ID` 与 `IMA_API_KEY`（界面保存即写这里；值优先于环境变量，保存后下一个请求即生效）。
2. **插件配置 `cordis.patch.yml`** 的 `config.clientId` / `config.apiKey`（不推荐放密钥；这是 v0.1 的遗留方式，仅适合本地临时使用）。
3. **环境变量**：`IMA_CLIENT_ID` / `IMA_API_KEY`（兼容 `IMA_OPENAPI_CLIENTID` / `IMA_OPENAPI_APIKEY`；也支持 DSH 的 `.env` 回退）。
4. **文件**：`~/.config/ima/client_id` 与 `~/.config/ima/api_key`。

`config` 字段（写在插件的 `cordis.patch.yml` 的 `config` 中；索引/同步与向量字段也可通过配置页保存）：

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `clientId` | — | ima OpenAPI Client ID（推荐用界面保存到 DSH 凭据存储） |
| `apiKey` | — | ima OpenAPI API Key（推荐用界面保存到 DSH 凭据存储） |
| `timeoutMs` | `60000` | ima 单次请求超时（毫秒），范围 1000-300000 |
| `syncEnabled` | `true` | 是否在 Host 侧运行心跳自动同步 |
| `syncIntervalMinutes` | `30` | 快速同步间隔（分钟），范围 5-1440 |
| `deepSyncHours` | `24` | 深度同步间隔（小时），范围 0-168；`0` 表示不自动深度同步，仅手动触发 |
| `indexDir` | `~/.dsh/ima-index/` | 本地索引目录；数据库文件为 `<indexDir>/index.sqlite`（默认 `$DSH_HOME/ima-index/index.sqlite`）。仅通过插件配置修改，界面只展示当前目录 |
| `embedding.enabled` | `false` | 是否启用外部 embedding 向量检索 |
| `embedding.baseUrl` | `""` | OpenAI 兼容 Base URL；启用时必须是 `https://`，或仅限本机回环的 `http://`（`localhost` / `127.0.0.1` / `[::1]`） |
| `embedding.model` | `""` | 嵌入模型名，如 `BAAI/bge-m3`、`text-embedding-v4`、`Embedding-3` |
| `embedding.dimensions` | `0` | 向量维度；`0` 表示请求中不传 `dimensions`，使用服务默认值（范围 0-8192） |
| `embedding.batchSize` | `10` | 每批发送给向量模型的 chunk 数（1-64；默认 10 也兼容 DashScope 的 10 行/请求限制） |
| `embedding.timeoutMs` | `30000` | 向量模型请求超时（毫秒），范围 1000-120000 |
| `embedding.apiKey` | `""` | fallback，**不推荐**；推荐用界面保存到 DSH 凭据存储（`IMA_EMBEDDING_API_KEY`）或环境变量 |

> **Client ID 与 API Key 都是使用 ima 所必需的**：两者必须同时具备，缺任何一个都无法调用 ima。上表这两项的默认值为 `—`，只表示它们**不必写在 `cordis.patch.yml` 的 `config` 里**——只要通过界面保存到 DSH 凭据存储、环境变量或 `~/.config/ima/` 任一方式提供即可。如果所有来源都缺失，工具与界面会明确提示“未配置 ima 凭证：缺少 Client ID / API Key”，并给出获取地址。

`cordis.patch.yml` 随仓库分发时不包含任何密钥；请勿把自己填入了密钥的副本提交到公开仓库或发给他人。`.gitignore` 已忽略 `~/.dsh/.credentials.yaml` 的本地副本、`.env` 与 `.ref/` 开发目录。

### 获取 ima 凭据

访问 <https://ima.qq.com/agent-interface>，按页面提示创建或查看 Client ID 与 API Key。插件不提供 OAuth 登录（WorkBuddy 的 `ima-mcp` 由连接器侧管理 token），也不保存 ima 账号密码。

### 向量检索（embedding）配置

v0.3 的向量检索是**可选**的：不启用时，本地全文检索不需要任何密钥，也不会有内容离开本机。

**密钥与优先级**：embedding 的 API Key 按以下顺序解析，前一项缺失才回退到后一项：

1. **DSH 凭据存储**：`IMA_EMBEDDING_API_KEY`（界面「保存密钥」写入；优先于配置文件与环境变量）。
2. **插件配置** `config.embedding.apiKey`（fallback，**不推荐**；仅为兼容/临时使用保留）。
3. **环境变量**：`IMA_EMBEDDING_API_KEY`（兼容 `IMA_EMBEDDING_APIKEY`）。

任何接口都不会返回密钥明文；界面只显示是否已配置、来源，以及可用的脱敏预览。清除密钥（「清除密钥」）只影响 DSH 凭据存储中的 `IMA_EMBEDDING_API_KEY`。

**请求形状**：

- `POST {baseUrl}/embeddings`：OpenAI 兼容接口；`baseUrl` 已以 `/embeddings` 结尾时直接使用，否则自动补 `/embeddings`。
- 请求体：`{ "model": "...", "input": ["...", ...] }`；配置了非 0 的 `dimensions` 时附带 `"dimensions": N`。
- 配置了密钥时附带请求头 `Authorization: Bearer <key>`；未配置密钥时不带该头（如本机 Ollama）。
- 按 `batchSize` 分批发送（默认 10，即每批最多 10 个 chunk）；响应需包含 `data[i].embedding` 数值数组，数量与请求一致；配置了 `dimensions` 时返回维度必须一致，否则报错并回退本地全文。
- 向量以 float32 保存在本机 SQLite，按 `baseUrl | model | dimensions` 标记；改动任一项后旧向量不再使用，下次同步会直接从已存正文重新向量化，无需重新拉取 ima。
- 「测试向量模型」调用同一接口发送短文本，返回延迟、维度与模型名；即使未启用向量检索也可以测试，但要求已填写 Base URL 与模型。

**允许的 URL**：启用向量检索时，`baseUrl` 必须是合法的 `http(s)` URL，且仅允许：

- `https://...`；
- 或仅限本机回环地址的 `http://`：`localhost`、`127.0.0.1`、`[::1]`（用于本机 Ollama）。

其他 `http://` 地址会被拒绝。

**Provider 示例**（均为 OpenAI 兼容 `/embeddings`；价格、限额与模型可用性以服务商为准；embedding 延迟与成本待实测）：

| 服务 | Base URL | 模型示例 | 说明 |
| --- | --- | --- | --- |
| SiliconFlow | `https://api.siliconflow.cn/v1` | `BAAI/bge-m3` | 常用中文嵌入模型，1024 维；免费额度以服务商为准 |
| 阿里云 DashScope | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `text-embedding-v4` | 单请求最多 10 行；默认 `batchSize=10` 已适配 |
| 智谱 BigModel | `https://open.bigmodel.cn/api/paas/v4` | `Embedding-3` | 默认 2048 维，建议显式设置 `dimensions`（如 1024） |
| 本机 Ollama | `http://127.0.0.1:11434/v1` | `bge-m3`（或其他已下载模型） | 本机回环 `http://` 允许；需自行安装 Ollama 并拉取模型；完全离线 |

> 成本估算、隐私权衡与原型实测见 [docs/VECTOR-SEARCH.md](docs/VECTOR-SEARCH.md)（其中 embedding 延迟与成本为估算，尚未实测）。

## 搜索与向量检索

v0.3 起有三种搜索方式，界面与 Agent 工具分别对应：

| 方式 | 界面入口 | Agent 工具 | 数据来源 | 说明 |
| --- | --- | --- | --- | --- |
| 标题 | 「标题」模式 | `ima_search_knowledge` | 界面：本地已添加文章；工具：ima API（`search_knowledge`） | 界面只过滤当前知识库中已添加文章的标题，不调用 ima；Agent 工具仍远程匹配标题，受 ima 频率限制（`200001`） |
| 全文 | 「全文」模式 | `ima_search_content`（`mode: local`） | 本地 SQLite 索引 | 检索**已添加文章**中的笔记/Markdown 正文，标题按 3× 权重计入 BM25；不调用 ima、不产生外部请求 |
| 语义 | 「语义」模式 | `ima_search_content`（`mode: auto` / `hybrid`） | 本地索引 + 本地向量 | 仅覆盖已添加文章；BM25 + 向量 RRF（k=60）混合；仅在启用 embedding 且当前向量可用时出现；失败时回退本地全文 |

**标题搜索**：Web 主内容列的「标题」模式只在当前知识库中已添加文章的标题里过滤，不调用 ima。Agent 工具 `ima_search_knowledge` 与「查找并添加文章」面板仍调用 ima 的 `search_knowledge`，只匹配条目标题（`search_knowledge_base` 只匹配知识库名称），不检索正文。批量或高频调用容易触发限流：实测快速批约 50 次调用后返回 `code 200001 请求频率超限`；插件同步过程中遇到限流会提前结束本轮、记录 `lastError`，并在下一轮心跳重试（不会无限重试）。

**全文搜索**：在本地索引中检索**已添加文章**中的笔记与 Markdown 正文，未添加的文章不会拉取或命中。中文按重叠 bigram（2 字滑窗）分词、ASCII 按小写词分词，标题 token 以 3× 权重参与 BM25；返回每个文档得分最佳的一个 chunk（`snippet` 为命中词周围的有限纯文本窗口），并附 `matchedBy`（`bm25` / `vector`）与所在文件夹路径。多个 token 之间按 OR 匹配再由 BM25 排序：较长的自然语言句子也可能命中只共享个别词的文档；想提高精确度，请使用更短的关键词，或启用语义模式。已添加但非文本的图片、PDF、docx 等记为 `skipped`，不参与全文检索。没有已添加文章或索引为空时返回空结果与提示（先添加文章/同步索引）；索引不可用时返回 503，但标题过滤、添加文章、导入与阅读不受影响。`searchContent` / `ima_search_content` 不调用 ima；`local` 模式下没有任何外部请求。

**语义搜索**：`mode: hybrid` 时同时运行本地 BM25 与向量检索，按 RRF（`Σ 1/(60+rank)`）融合后按文档去重取最佳 chunk；只覆盖已添加文章，仅在 `embedding.enabled` 且存在当前 `baseUrl | model | dimensions` 标记的向量时可用（界面据此显示「语义」）。查询 embedding 失败或当前向量缺失时自动回退为本地全文，并在响应中给出 `degraded` 原因（界面显示非阻塞提示）。混合检索只把查询文本发送给配置的 embedding Base URL；已添加文章的正文 chunk 文本仅在启用 embedding 后的同步/向量化阶段以 `batchSize` 分批发送。v0.3 不向任何远程向量数据库发送数据。

**同步模式**：

- **快速同步（`quick`，界面「立即同步」）**：只核对含已添加文章的知识库，处理其中已添加的文章：新添加、上次失败或跳过的笔记/Markdown 读取正文并建立/更新索引，非文本记为 `skipped`，远端已不存在的保留为 `missing` 并清除其 chunk/向量，并为缺少当前向量的 chunk 生成向量。**不会重新读取已索引文章的正文**，因此不会发现正文编辑。移出添加列表的文章会清除本地数据。
- **深度同步（`deep`，界面「深度同步」）**：额外重新读取每篇已添加且可索引文章（笔记/Markdown）的正文（笔记：`get_media_info` + `get_doc_content`；Markdown：`get_media_info` + 签名 URL 下载），按内容 hash 比对，变化时重新切块/重新向量化；每篇约 1–2 次上游调用，串行执行并带小延迟，遇 ima 限流提前结束。历史原型全量拉取 23 篇的耗时见 [docs/VECTOR-SEARCH.md](docs/VECTOR-SEARCH.md) §2.2。
- **重建索引（`rebuild`，界面「重建索引」）**：只读取所选已添加知识库、已添加文章，清除这些文章的本地数据后再深度同步，不影响其他库或其他远程内容。拉取失败会记为 `error`，并在后续同步重试。
- **心跳**：`syncEnabled` 为 `true` 时，Host 在每轮同步结束后按 `syncIntervalMinutes`（默认 30 分钟，加小幅抖动）安排下一次；启动时若已过期会很快补一次；距上次深度同步达到 `deepSyncHours`（默认 24 小时）时自动选择深度同步；已有同步在运行时不会并发启动。DSH 关闭期间不会同步；手动触发同步后会重新安排下一次心跳。`deepSyncHours` 设为 `0` 表示只手动深度同步。保存 ima 凭据且已有添加文章、添加文章、上传识别到新文章或保存 embedding 密钥后，若自动同步开启，Host 会排队一次快速同步（已有同步运行时延后到当前同步结束后接着执行）；导入不会自动排队。
- **正文编辑检测**：ima 列表接口不返回 `updated_at`，因此只靠快速同步无法发现正文修改；需要深度同步（自动默认 24 小时，或手动触发）。

索引的实时状态（最近成功/尝试时间、模式、错误、下次同步时间、已索引/跳过/错误计数、chunk 数、向量就绪情况）由 `indexStatus` 提供；Agent 可通过 `ima_sync_index` 触发同步。三种模式的取舍、实测数据与局限见 [docs/VECTOR-SEARCH.md](docs/VECTOR-SEARCH.md)。

## 网络与数据

- 知识库、条目、笔记与导入 API 只发往 `https://ima.qq.com`。
- 读取 Markdown 文件时，Host 会请求 ima 返回的签名文件地址（当前实测域名为 `skb.ima.myqcloud.com`，随 ima 返回的 `url_info.url` 变化），并只透传 `X-IMA-*` 头；签名链接会过期，插件每次读取都重新获取。
- 图片预览由浏览器直接加载 ima 返回的签名图片 URL；Notes/Markdown 内容由 Host 读取后返回给界面或工具。
- **本地索引**保存在本机 `~/.dsh/ima-index/`（可用 `indexDir` 修改），只包含**已添加文章**中笔记/Markdown 的片段文本、元数据与可选的向量，均为明文 SQLite 文件；这是本机数据，请注意保护（可修改 `indexDir`、重建索引或删除该目录清理）。索引文件不会上传到任何地方。
- **启用 embedding 时**，已添加文章的笔记/Markdown chunk 文本（标题 + 片段，按 `batchSize` 分批）会发送到配置的 embedding Base URL 进行向量化；查询时仅发送查询文本。向量存回本机 SQLite。**v0.3 不向任何远程向量数据库发送数据**；未启用 embedding 时，除 ima 外不向任何外部服务发送内容。
- 凭据与 embedding 密钥只用于请求头（ima 请求使用 ima 凭据；向量模型请求使用 `Authorization: Bearer`）；不会出现在工具/接口响应、工具输出或错误信息中。ima 错误文本会截断并带 `request_id` 便于排查；embedding 错误会脱敏，不包含密钥。
- Web 界面通过 DSH 的连接路由 `/api/dsh-ima` 与 Host 通信，沿用 DSH Web GUI 自身的会话鉴权。

## 限制

- **无远程向量数据库**：v0.3 只把向量保存在本机 SQLite；Qdrant 等远程向量数据库延后到下一阶段。
- **仅索引已添加的文本文章**：只有手动添加的笔记与 Markdown 正文进入本地索引；未添加文章不显示、不拉取、不索引。图片、PDF、docx、other 等非文本条目即使已添加也只记为 `skipped`，不做 PDF/docx 解析、OCR 或图片理解（`kol`、UI 风格等仅存在于图片或未入库的信息无法被检索）。阅读器可以预览图片、PDF 与 TXT，但这不代表它们会被全文索引。
- **心跳同步只在 DSH 打开时运行**：DSH 关闭期间不同步；下次启动时若已过期会补一次。
- **深度同步成本**：深度同步需要重新读取所有已添加且可索引文章的正文，每篇约 1–2 次上游调用；已添加文章很多时耗时较长，遇 ima 限流（`200001`）会提前结束并记录 `lastError`，等下一轮心跳重试。
- **快速同步发现不了正文修改**：ima 列表接口没有 `updated_at`，正文编辑只能靠深度同步（自动默认 24 小时或手动）发现。
- **向量检索为暴力计算**：在 Host 内对全部当前向量做余弦相似度；当前实测规模（23 篇 / 279 chunks）足够快，语料增长到万级 chunk 后需要 ANN/量化（尚未实现）。
- **语义与成本待实测**：语义检索带来的召回增益、embedding 查询/批量延迟与费用尚无实测数据；[docs/VECTOR-SEARCH.md](docs/VECTOR-SEARCH.md) 中的相关数字为估算。
- **`node:sqlite` 可用性**：本地索引依赖 Node 内置 `node:sqlite`（Node 22.23 / 24.21 可用，可能输出实验性警告）；若当前 DSH/Node 组合不可用，`indexStatus.available` 为 `false`，全文/语义搜索不可用，标题搜索、导入与阅读仍然可用。
- **远程标题工具仍受限**：Agent 工具 `ima_search_knowledge` / `ima_search_knowledge_base` 与「查找并添加文章/知识库」仍调用 ima，只匹配标题与名称（服务端限制）；高频调用易被限流。Web 主内容列的标题搜索只在本地过滤已添加文章。
- 仅支持 ima OpenAPI 当前提供的能力：搜索、浏览、读取、导入链接；不能删除、重命名、移动或新建知识库。
- `ima_import_urls` 和 `ima_upload_file` 会向知识库写入内容。`npm run test:offline` 使用模拟数据验证上传、索引和同步。
- 笔记正文格式使用 `target_content_format: 0`（纯文本）；Markdown 在 Web 阅读器中按富文本渲染，原始 HTML 仅按文本显示；PDF 通过 iframe 显示，TXT 按纯文本显示。
- 图片、Markdown、PDF 与 TXT 由 ima 返回的签名链接有有效期，过期后重新打开条目即可刷新。
- 工具结果不缓存；长笔记/长文件会占用对话上下文（`ima_get_media_info` 内联的 `note_content` 超过 8000 字符会截断并提示改用 `ima_get_note_content`；后者返回完整正文；Web 阅读器中的笔记、Markdown 与 TXT 最多显示 200,000 字符）。

## 开发

```sh
# 语法检查（Host 与 Web Client）
node --check index.js lib/ima-api.js lib/service.js lib/route.js lib/tools.js lib/local-index.js lib/indexer.js lib/embedding.js
node --check client.js

# 本地集成测试（需要可用的 ima 凭据；只读 + 参数校验 + 凭据管理 + 索引/同步/embedding，不向真实知识库写入）
npm test
```

`test/` 下的集成测试随仓库发布，可用 `npm test` 运行：它从 `~/.dsh/.credentials.yaml`（可用 `DSH_HOME` 或 `IMA_TEST_CREDENTIALS` 指定路径）的 `refs:` 读取 `IMA_CLIENT_ID` / `IMA_API_KEY`，缺少凭据时会失败。测试覆盖凭据解析与管理、路由参数校验、只读接口与 Agent 工具，以及 v0.3 的本地索引、同步与 embedding（使用临时索引目录与本地 mock 的 OpenAI 兼容 embedding 端点，不调用真实向量模型，也不会向真实知识库写入内容）；导入（写）接口的检查仅用不存在的知识库 ID 验证上游失败路径。设置 `IMA_TEST_KB_ID=<有权限的知识库 ID>` 会追加知识库相关实测检查（浏览、搜索、阅读）；`IMA_TEST_QUERY` 指定标题搜索词，默认 `架构`。`npm run test:offline` 额外覆盖手动添加与全选添加知识库/文章、不存在/文件夹拒绝、逐篇同步/向量状态与只索引已添加文章的行为。`.ref/` 仅用于本地开发、接口探测与临时脚本，**不会随仓库或 npm 包分发**（见 `.gitignore` 与 `package.json` 的 `files`）。

文件结构：

- `package.json`：bundle 清单（`dsh.bundle.patch`、`dsh.client`、`exports`、`files`、MIT）
- `cordis.patch.yml`：bundle patch，插入 `id: ima` 的插件行，附默认 `config: {}`
- `index.js`：Host 入口，注册 11 个工具、`/api/dsh-ima` 和 `/api/dsh-ima/upload` 路由，并启动本地索引与心跳同步
- `lib/ima-api.js`：凭据解析/状态/保存、ima 请求、超时与错误脱敏
- `lib/service.js`：Host 服务动作（与 Agent 工具共用同一套 ima 接口与索引；Web 界面调用它；含 `knowledgeState`、`addKnowledgeBase`、`removeKnowledgeBase`、`addKnowledgeDocument`、`addAllKnowledgeDocuments`、`removeKnowledgeDocument`、`indexStatus`、`saveSettings`、`saveEmbeddingKey`、`clearEmbeddingKey`、`testEmbedding`、`startSync`、`searchContent` 等动作）
- `lib/local-index.js`：本地 SQLite 索引（`node:sqlite`；已添加知识库/文章记录、文档目录、chunk、CJK bigram FTS5/BM25、可选的 chunk 向量与余弦检索）
- `lib/indexer.js`：索引同步器（只同步已添加文章；快速 / 深度 / 重建、内容 hash 比对、逐篇状态、心跳调度、限流提前结束）
- `lib/embedding.js`：OpenAI 兼容 embedding 客户端（密钥解析与优先级、URL 校验、分批请求、超时、错误脱敏、测试连接）
- `lib/route.js`：`/api/dsh-ima` HTTP 路由
- `lib/tools.js`：11 个 Agent 工具定义、参数校验与结果渲染
- `test/`：`npm test` 运行的集成测试（凭据/路由/工具/只读接口，以及手动添加/全选添加、逐篇状态、索引、同步、embedding 测试）
- `client.js`：DSH Web 客户端（侧栏入口、ima 主页面、查找并添加知识库/文章、逐篇同步/向量状态、搜索模式与索引状态栏、配置对话框、Plugins 配置页），单文件、无外部依赖
- `locale/{en,zh}.json`：插件元数据与详情页描述
- `icon.svg`：插件图标（36×36，无文字）
- `docs/API.md`：Host 与 Web Client 的接口契约（v0.4）
- `docs/UI-SPEC.md`：Web 界面规格（v0.4）
- `docs/VECTOR-SEARCH.md`：向量检索必要性与可行性评估（含 v0.3/v0.4 实施状态与实测数据）
- `README.md` / `README.en.md` / `LICENSE`

### 发布与分发

源码托管在 [GitHub](https://github.com/Lubin-Github/dsh-tencent-ima)。维护者发布新版本时：

1. 更新 `package.json` 版本号、`README.md` / `README.en.md` 和对应版本说明 `docs/releases/<version>.md`。
2. 运行离线测试并检查包内容：

   ```sh
   npm run test:offline
   npm pack --dry-run   # 确认不含 .ref/、凭据或无关文件
   ```

3. 发布 npm 包（需要有效的 npm 登录与发布权限）：

   ```sh
   npm publish --access public
   ```

4. 生成发布包并创建 GitHub Release，上传 `dsh-tencent-ima-<version>.tgz` 并记录 SHA-256：

   ```sh
   npm pack
   gh release create v<version> dsh-tencent-ima-<version>.tgz --target <release-commit>
   ```

5. 在 `plugin-index.json` 中追加该版本，将 `source.commit` 固定到经过测试的代码提交，更新 `publishTimestamp` 后推送。已经发布的索引版本不可静默改写。

发布前确认 `dsh-tencent-ima` 包名可用；不要把 `~/.dsh/.credentials.yaml`、`.env` 或填过密钥的 `cordis.patch.yml` 提交进仓库。若 npm 发布暂时不可用，GitHub Release 与自定义插件索引仍可作为安装渠道，但应在版本说明中明确标注 npm 尚未发布。

## 参与贡献

欢迎 issue 与 PR：修复问题、补充 ima API 能力、改进界面与文档。提交前请运行上面的语法检查与集成测试，并确保不包含任何真实凭据或私有知识库内容（测试中的知识库 ID、笔记内容与截图请脱敏）。

## 社区收录声明

本项目授权 [DSH Plugin](https://dsh-plugin.org/) 收录本仓库，并在该站展示插件信息。

## 许可证

[MIT](LICENSE)

## 致谢

- 接口参考：[xuewolai/ima-mcp-server](https://github.com/xuewolai/ima-mcp-server)（ima OpenAPI 的 MCP 实现）
- 界面与插件示例参考：DSH 内置的 `sticky-notes` 与 `dsh-doc` 插件开发文档
