# dsh-tencent-ima

把腾讯 ima 知识库接入 [DeepSeek Harness](https://github.com/deepseek-ai)（DSH）的开源插件：既提供 8 个 Agent 工具，也提供内置 Web 界面，让你在 DSH 里直接浏览、搜索、阅读和导入 ima 内容，并在界面里配置凭据。

本插件移植了 QClaw / WorkBuddy 连接器 `ima-mcp` 背后的 ima OpenAPI 能力（知识库 `openapi/wiki/v1`、笔记 `openapi/note/v1`），不需要 WorkBuddy 或 OAuth 连接器；凭据使用 ima 开放平台签发的 Client ID 与 API Key。

- 许可证：MIT（见 [LICENSE](LICENSE)）
- 版本：0.2.0
- 仓库：[Lubin-Github/dsh-tencent-ima](https://github.com/Lubin-Github/dsh-tencent-ima)
- 无运行时依赖、无构建步骤；Host 代码为普通 ESM，Web 客户端为单文件 `client.js`
- English README：[README.en.md](README.en.md)

## 功能

### Agent 工具

| 工具 | 作用 |
| --- | --- |
| `ima_search_knowledge_base` | 搜索或列出当前账号可见的知识库（自建与订阅）；`query` 留空列出全部。实测**只匹配知识库名称** |
| `ima_get_knowledge_base` | 按 ID 批量读取知识库详情（1-20 个，不可重复） |
| `ima_get_knowledge_list` | 分页浏览知识库根目录或指定文件夹里的条目（含面包屑路径） |
| `ima_search_knowledge` | 在指定知识库内按关键词检索。实测**只匹配条目标题**，不检索正文；按正文找内容请先列出条目再逐个读取 |
| `ima_get_media_info` | 获取条目信息与访问地址；笔记条目会自动附带正文，超过 8000 字符时截断并提示用 `ima_get_note_content` 读取全文 |
| `ima_get_note_content` | 读取笔记的完整正文 |
| `ima_get_addable_knowledge_base_list` | 列出有权限添加内容的知识库，配合 `ima_import_urls` 使用 |
| `ima_import_urls` | **写操作**：把 1-10 个 http/https 链接添加到指定知识库（可选文件夹），不支持删除或修改已有内容 |

列表和检索结果里的 `media_type`：`7` 为文件/Markdown、`9` 为图片、`11` 为笔记、`99` 为文件夹。分页时仅当结果 `is_end` 为 `false` 才继续翻页；`is_end` 为 `true` 表示已到末页（此时 `next_cursor` 可能仍有值，忽略即可）。

### Web 界面

启用插件后，DSH Web GUI 会出现：

- **侧栏入口「ima 知识库」**：打开 ima 主页面（也可以在会话里让模型调工具，两者走同一套 Host 服务）。
  - 左侧浏览知识库（搜索 / 全部知识库），右侧显示条目列表与面包屑路径，支持进入文件夹、返回上级。
  - 条目列表内按标题搜索；顶部提示“ima 搜索仅匹配标题与名称”，避免误以为能搜正文。
  - 阅读视图：笔记与 Markdown 显示正文并保留段落/源码，图片直接预览；未知类型给出“暂不支持”的说明。
  - 导入链接：确认对话框选择目标知识库并粘贴链接列表，明确标注“写操作”，提交后给出结果并跳转到目标知识库根目录（导入的链接位于根目录）；界面暂不支持选择目标文件夹（Agent 工具 `ima_import_urls` 支持 `folder_id`）；不提供删除、改名或新建知识库。
  - 页面右上角的状态胶囊（「已连接」/「未配置」）点击打开配置对话框；未配置时显示引导卡片与「配置」按钮。
- **Plugins 详情页配置区**：在 DSH 的 Plugins 页面打开 `dsh-tencent-ima` 的详情页，即可看到凭据配置面板（查看当前凭据来源、保存/清除凭据、测试连接），无需改文件。
- 界面中英文跟随 DSH 语言；所有密钥只在 Host 侧使用，不会回传到浏览器。

## 安装

### 从 npm 安装（发布后）

在 DSH 里让 Agent 使用 `plugin_manager` 安装（或通过 Plugins 页面安装），目标是 npm 包名：

```text
plugin_manager install_bundle target: "dsh-tencent-ima"
```

安装后在 **Plugins** 页面启用插件。更新版本时可再次安装（`dsh-tencent-ima@<version>`）；替换或升级后需重启 DSH 或重新打开会话使新代码生效。

### 从源码本地安装

```sh
git clone https://github.com/Lubin-Github/dsh-tencent-ima.git
```

然后在 DSH 中安装这个目录（`target` 为仓库的绝对路径；本地目录会以 `link:` 方式链接）：

```text
plugin_manager install_bundle target: "C:/path/to/dsh-tencent-ima"
```

> 本地链接方式下修改代码不会自动加载到已有会话：请在 **Plugins** 页面停用再启用插件，或重启 DSH。

要求：支持 Web 客户端插件的 DSH 版本（本插件使用 `plugins.bundle.config`、`connection.fetch` 等 Host/Client 插件能力）。

## 配置与凭据

### 推荐：在界面里配置

1. 打开 **Plugins** 页面 → `dsh-tencent-ima` 详情页 → 凭据配置区（也可在「ima 知识库」页面点击右上角状态胶囊，或未配置引导里的「配置」按钮）。
2. 填入 ima 开放平台（<https://ima.qq.com/agent-interface>）签发的 **Client ID** 与 **API Key**，点击保存。
3. 凭据写入 DSH 凭据存储（默认 `~/.dsh/.credentials.yaml` 的 `refs:` 下 `IMA_CLIENT_ID` / `IMA_API_KEY`），不会写入插件仓库或 `cordis.patch.yml`，也**不会**回显给浏览器。
4. 点「测试连接」确认可用；之后打开「ima 知识库」页面即可浏览和阅读。

界面会显示每项凭据的来源（DSH 凭据存储 / 插件配置 / 环境变量 / 文件）、Client ID 的脱敏预览（如 `abcd…wxyz`），API Key 只显示“已配置”。

> 保存/清除只影响 DSH 凭据存储里的 `IMA_CLIENT_ID` / `IMA_API_KEY`。如果 `cordis.patch.yml`、环境变量或 `~/.config/ima` 里仍有凭证，清除后会自动回退到下一个来源；界面会如实显示来源。

### 其他配置方式（按优先级从高到低）

插件解析凭据时逐项回退，前一项缺失才使用后一项：

1. **DSH 凭据存储**：`~/.dsh/.credentials.yaml` 的 `refs:` 中写入 `IMA_CLIENT_ID` 与 `IMA_API_KEY`（界面保存即写这里；值优先于环境变量，保存后下一个请求即生效）。
2. **插件配置 `cordis.patch.yml`** 的 `config.clientId` / `config.apiKey`（不推荐放密钥；这是 v0.1 的遗留方式，仅适合本地临时使用）。
3. **环境变量**：`IMA_CLIENT_ID` / `IMA_API_KEY`（兼容 `IMA_OPENAPI_CLIENTID` / `IMA_OPENAPI_APIKEY`；也支持 DSH 的 `.env` 回退）。
4. **文件**：`~/.config/ima/client_id` 与 `~/.config/ima/api_key`。

`config` 字段（写在插件的 `cordis.patch.yml` 的 `config` 中）：

| 字段 | `config` 中必填 | 说明 |
| --- | --- | --- |
| `clientId` | 否（见下） | ima OpenAPI Client ID（推荐用界面保存到 DSH 凭据存储） |
| `apiKey` | 否（见下） | ima OpenAPI API Key（推荐用界面保存到 DSH 凭据存储） |
| `timeoutMs` | 否 | 单次请求超时，默认 60000，范围 1000-300000 |

> **Client ID 与 API Key 都是使用插件所必需的**：两者必须同时具备，缺任何一个都无法调用 ima。上表写“否”只表示它们**不必写在 `cordis.patch.yml` 的 `config` 里**——只要通过界面保存到 DSH 凭据存储、环境变量或 `~/.config/ima/` 任一方式提供即可。如果所有来源都缺失，工具与界面会明确提示“未配置 ima 凭证：缺少 Client ID / API Key”，并给出获取地址。

`cordis.patch.yml` 随仓库分发时不包含任何密钥；请勿把自己填入了密钥的副本提交到公开仓库或发给他人。`.gitignore` 已忽略 `~/.dsh/.credentials.yaml` 的本地副本、`.env` 与 `.ref/` 开发目录。

### 获取 ima 凭据

访问 <https://ima.qq.com/agent-interface>，按页面提示创建或查看 Client ID 与 API Key。插件不提供 OAuth 登录（WorkBuddy 的 `ima-mcp` 由连接器侧管理 token），也不保存 ima 账号密码。

## 搜索与向量检索

ima OpenAPI 的 `search_knowledge` 目前只匹配标题，`search_knowledge_base` 只匹配知识库名称，**不检索正文**。因此“按内容找笔记”目前只能通过列出条目再逐个读取 / 让 Agent 阅读完成。是否需要本地向量索引、可行方案、成本与风险，见 [docs/VECTOR-SEARCH.md](docs/VECTOR-SEARCH.md)（含实测数据与建议）。

## 网络与数据

- 知识库与笔记 API 只发往 `https://ima.qq.com`。
- 读取 Markdown 文件时，Host 会请求 ima 返回的签名文件地址（当前实测域名为 `skb.ima.myqcloud.com`，随 ima 返回的 `url_info.url` 变化），并只透传 `X-IMA-*` 头；签名链接会过期，插件每次读取都重新获取。
- 图片预览由浏览器直接加载 ima 返回的签名图片 URL；Notes/Markdown 内容由 Host 读取后返回给界面或工具。
- 凭据只用于发往 ima 的请求头与状态检查；不会出现在工具输出、HTTP 响应或错误信息中。错误文本会截断到 800 字符并带 `request_id` 便于排查。
- 插件不缓存知识库内容到磁盘，也不把内容发送到任何其他服务。
- Web 界面通过 DSH 的连接路由 `/api/dsh-ima` 与 Host 通信，沿用 DSH Web GUI 自身的会话鉴权。

## 限制

- 仅支持 ima OpenAPI 当前提供的能力：搜索、浏览、读取、导入链接；不能删除、重命名、移动或新建知识库。
- `ima_search_knowledge` / `ima_search_knowledge_base` 只匹配标题与名称（ima 服务端限制），不检索笔记正文。
- `ima_import_urls` 是唯一写操作，且只接受 http/https 链接；不向真实知识库自动写入测试数据。
- 笔记正文格式使用 `target_content_format: 0`（纯文本）；Markdown 按源码展示。
- 图片等由 ima 返回的签名链接有有效期，过期后重新打开条目即可。
- 工具结果不缓存；长笔记/长文件会占用对话上下文（`ima_get_media_info` 内联的 `note_content` 超过 8000 字符会截断并提示改用 `ima_get_note_content`；后者返回完整正文；Web 阅读器最多 200,000 字符）。

## 开发

```sh
# 语法检查（Host 与 Web Client）
node --check index.js lib/ima-api.js lib/service.js lib/route.js lib/tools.js
node --check client.js

# 本地集成测试（需要可用的 ima 凭据；只读 + 参数校验 + 凭据管理，不向真实知识库写入）
npm test
```

`test/service.test.mjs` 随仓库发布，可用 `npm test` 运行：它从 `~/.dsh/.credentials.yaml`（可用 `DSH_HOME` 或 `IMA_TEST_CREDENTIALS` 指定路径）的 `refs:` 读取 `IMA_CLIENT_ID` / `IMA_API_KEY`，缺少凭据时会失败；测试只调用只读接口与参数校验；导入（写）接口的检查仅用不存在的知识库 ID 验证上游失败路径，不会向真实知识库写入内容。默认运行 14 项通用检查；设置 `IMA_TEST_KB_ID=<有权限的知识库 ID>` 会再运行 3 项知识库相关检查（浏览、搜索、阅读），共 17 项（可用 `IMA_TEST_QUERY` 指定标题搜索词，默认 `架构`）。`.ref/` 仅用于本地开发、接口探测与临时脚本，**不会随仓库或 npm 包分发**（见 `.gitignore` 与 `package.json` 的 `files`）。

文件结构：

- `package.json`：bundle 清单（`dsh.bundle.patch`、`dsh.client`、`exports`、`files`、MIT）
- `cordis.patch.yml`：bundle patch，插入 `id: ima` 的插件行，附默认 `config: {}`
- `index.js`：Host 入口，`inject = ['tools', 'connection']`，注册 8 个工具与 `/api/dsh-ima` 路由
- `lib/ima-api.js`：凭据解析/状态/保存、ima 请求、超时与错误脱敏
- `lib/service.js`：Host 服务动作（与 Agent 工具共用同一套 ima 接口；Web 界面调用它）
- `lib/route.js`：`/api/dsh-ima` HTTP 路由
- `lib/tools.js`：8 个 Agent 工具定义、参数校验与结果渲染
- `test/service.test.mjs`：Host/工具/路由集成测试（只读，`npm test`）
- `client.js`：DSH Web 客户端（侧栏入口、ima 主页面、配置对话框、Plugins 配置页），单文件、无外部依赖
- `locale/{en,zh}.json`：插件元数据与详情页描述
- `icon.svg`：插件图标（36×36，无文字）
- `docs/API.md`：Host 与 Web Client 的接口契约
- `docs/UI-SPEC.md`：Web 界面规格
- `docs/VECTOR-SEARCH.md`：向量检索必要性与可行性评估
- `README.md` / `README.en.md` / `LICENSE`

### 发布到 npm

源码托管在 [GitHub](https://github.com/Lubin-Github/dsh-tencent-ima)。发布到 npm（维护者）：

```sh
npm pack --dry-run   # 检查打包内容，确认不含 .ref/ 与任何凭据
npm publish --access public
```

发布前确认 `dsh-tencent-ima` 包名仍可用、`package.json` 的版本号已更新；不要把 `~/.dsh/.credentials.yaml`、`.env` 或填过密钥的 `cordis.patch.yml` 提交进仓库。

## 参与贡献

欢迎 issue 与 PR：修复问题、补充 ima API 能力、改进界面与文档。提交前请运行上面的语法检查与集成测试，并确保不包含任何真实凭据或私有知识库内容（测试中的知识库 ID、笔记内容与截图请脱敏）。

## 许可证

[MIT](LICENSE)

## 致谢

- 接口参考：[xuewolai/ima-mcp-server](https://github.com/xuewolai/ima-mcp-server)（ima OpenAPI 的 MCP 实现）
- 界面与插件示例参考：DSH 内置的 `sticky-notes` 与 `dsh-doc` 插件开发文档
