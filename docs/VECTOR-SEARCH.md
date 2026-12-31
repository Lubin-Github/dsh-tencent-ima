# 向量检索接入：必要性与可行性分析（dsh-tencent-ima v0.3 实施状态与后续规划）

> 日期：2026-12-16 ｜ 分析基于 v0.2 代码、只读实测与本机原型；分析阶段**未调用任何 embedding 模型/付费 API**。v0.3 已按本文结论落地（本地全文 + 心跳同步 + 可选外部 embedding），并进一步改为只对用户手动添加的文章同步/索引/向量化；实现状态见下方「v0.3 实施状态」。
> 文中「实测」指分析阶段在本机运行得到的数据；「估算」为按公开价格与数据规模推算，均单独标注；embedding 延迟、成本与语义召回增益**待实测**。
> 复现脚本与原始输出保留在作者的本地开发目录 `.ref/vector/`（已加入 `.gitignore`，不随仓库或 npm 包分发）；关键数值与查询样例见下表，复现步骤见文末附录。v0.3 实现代码位于 `lib/local-index.js`、`lib/indexer.js`、`lib/embedding.js`（不随复现脚本分发）。

## v0.3/v0.4 实施状态

截至 v0.4.0（本仓库当前版本）：

- **已实施：本地全文检索**。Host 用 Node 内置 `node:sqlite` 建立独立 SQLite 索引（默认 `~/.dsh/ima-index/index.sqlite`，可用 `indexDir` 配置），只索引用户手动添加文章中的笔记与 Markdown 正文；应用层 CJK bigram + ASCII 词分词、FTS5/BM25（标题 3× 权重）。新增 `ima_search_content`（`mode`: `auto` / `local` / `hybrid`）与 `ima_sync_index` 两个本地索引工具，与其余 9 个在线工具合计 11 个，以及 `indexStatus`、`searchContent`、`startSync`、`knowledgeState`、`addKnowledgeBase`、`removeKnowledgeBase`、`addKnowledgeDocument`、`addAllKnowledgeDocuments`、`removeKnowledgeDocument` 等 action；Web 界面先搜索并手动添加知识库/文章，也可全选当前知识库的全部文档，再提供「标题 / 全文 / 语义」搜索、逐篇本地同步/向量状态、索引状态栏与「立即同步 / 深度同步 / 重建索引」按钮。无 Key；`local` 模式不产生任何外部请求。阅读器已支持 Markdown 富文本、图片、PDF 与 TXT 预览，但全文/语义索引只收已添加文章中的笔记与 Markdown 正文；PDF/TXT 不参与检索，Word 等类型仅提示暂不支持。
- **已实施：心跳同步**。`syncEnabled`（默认 `true`）、`syncIntervalMinutes`（5–1440，默认 30）、`deepSyncHours`（0–168，默认 24；`0` = 仅手动）控制 `quick` / `deep` / `rebuild` 三种同步；只处理手动添加文章所属的知识库和文章，自动同步在读不到这些文章时不会拉取其它内容。仅在 DSH 打开时运行，启动时补一次过期同步，遇 ima 限流（`200001`）提前结束并记录 `lastError`，下轮心跳重试。列表 API 没有 `updated_at`，正文编辑靠深度同步发现。
- **已实施（简化版 v0.3b）：可选外部 embedding**。默认关闭；配置 `embedding.{enabled,baseUrl,model,dimensions,batchSize,timeoutMs}`，Key 存 DSH 凭据存储 `IMA_EMBEDDING_API_KEY`（> 配置 > 环境变量）；调用 OpenAI 兼容 `POST {baseUrl}/embeddings`；只对已添加文章计算向量，向量以 float32 存本机 SQLite，查询时在 Host 内做余弦相似度，并与 BM25 结果按 RRF（k=60）融合；失败或当前向量缺失时自动降级为本地全文（`degraded`）。Base URL 仅允许 `https://` 或本机回环 `http://`。
- **未实施 / 延后**：远程向量数据库（Qdrant 等）延后到下一阶段；按 KB 排除 embedding（`excludeKbIds`）已由“只添加选定知识库/文章”的手动范围取代，无需另设排除项；标题 API 参与 RRF 融合、`topK` 配置、ANN/量化、PDF/docx/OCR 解析与检索均未纳入 v0.3（PDF/TXT 预览不等于正文入索引）。
- **仍待实测**：真实 embedding Provider 的延迟、费用与限流表现；语义混合检索相对 BM25 的实际召回增益（§2.3 / §3.2 的结论仍基于词法实测与估算）。

实现与接口契约以 [docs/API.md](API.md)、[docs/UI-SPEC.md](UI-SPEC.md) 与 [README.md](../README.md) 为准。

## 1. 结论摘要

1. **问题真实，但"缺的不是向量，是正文检索"。** ima OpenAPI 的 `search_knowledge` 只匹配**标题**：已核实查询中仅 `架构`（项目库 2 + 性能案例库 1）与 `性能`（性能案例库 2）有标题命中；`部署/用户/代码/测试/抖音/流程/工作流/界面/风格/支付/kol/怎么保证代码质量/代码审查怎么做/项目怎么部署上线/怎么避免重复造轮子` 全部 0 命中，而正文实际含这些词（如 `用户` 41 次、`部署` 44 次、`抖音` 2 次）。
2. **本地全文索引已能补上关键词缺口，且零依赖、零外发。** 用 `node:sqlite`（Node 内置，Electron 24.21 自带）建 CJK bigram 索引/BM25：23 篇正文 11.2 万字，11 个关键词在项目库内或全库 Top-5 均能命中（`部署`→CI 文档 #1、`抖音`→规划报告 #1、`用户`→需求文档 #1、`架构`→架构文档 A #1 等）；建索引 60 ms 内、查询 0.1–0.2 ms、DB 0.7–1.3 MB。**但 FTS5 自带 trigram 对 2 字中文查询返回 0**，必须应用层切 bigram（详见 §3.1）。
3. **仅词法检索不够：改写/语义查询确有死角。** 实测 `怎么避免重复造轮子` 的目标文档 规范文档 仅排全库 #9（只共享"重复"；答案原文是"能复用现有封装的，一律先复用"）；`页面为什么很慢` 的目标（发货单文档）仅排 #6（只共享"页面"；原文用"卡顿/渲染慢"）；`怎么保证代码质量` Top-1 是 CI 文档 而非规范文档（#12）。这类同义/改写需要向量或 LLM 语义重排；**向量增益为预估，本次未实测**（本机无 Ollama/本地模型，未调用任何付费 embedding API）。
4. **有些问题任何检索都解决不了：非文本内容与"根本没上传"。** 34 条记录中 10 条 API 不可读（项目库 4 张 PNG、云平台库 2 个 PDF、ai 1 个 other、个人知识库 2 个 docx + 锁文件）；`kol`、`工作流程`、`界面设计/前端页面风格` 在 23 篇可读正文中 0 次出现，答案大概率在 UI 图片/PDF 或尚未入库。向量模型不会凭空召回不存在的内容。
5. **决策与落地：本地全文优先，v0.3 已实施；向量为可选增强；远程向量库延后。**
   - **已实施（本报告原 v0.3a）**：本地全文索引（SQLite + FTS5 bigram/BM25，`node:sqlite`，无新依赖）+ `ima_search_content` 工具 + 心跳同步（`ima_sync_index` / `indexStatus`）+ UI「标题/全文/语义」开关、索引状态栏与「立即同步 / 深度同步 / 重建索引」按钮。无 Key、无隐私外发，解决绝大多数关键词/2 字中文查询。
   - **已实施（简化版，原 v0.3b）**：OpenAI 兼容 embedding 混合检索（BM25 + 本地向量 RRF，k=60）；默认关闭，仅在用户配置 `baseUrl/model/key` 后启用；Provider 失败或向量缺失自动降级本地全文。标题 API 命中不参与 RRF 融合（保留为独立「标题」模式）。隐私敏感或 KB 很少的用户可以只用本地全文。
   - **未实施 / 延后**：不建议为向量引入独立向量库/重型依赖/常驻服务；远程向量数据库（Qdrant 等）延后到下一阶段；也不建议直接把正文批量发给第三方而不做开关与告知。
6. **成本不是障碍，决策点是隐私与复杂度。** 当前全量 embedding 估算约 9 万–15 万 tokens，免费额度可覆盖或 <0.1 元（按 0.5 元/M）；向量存储 1024 维 float32 约 1.1 MB/279 chunks；查询多 0.15–0.8 s 网络延迟（估算，待实测）。详见 §5。

## 2. 实测证据

### 2.1 ima API 现状：只搜标题

- 既有实测：项目知识库 中 `架构` 返回 2 条标题命中；`部署/代码/测试/数据库/阿里云/抖音/前端/后端/支付/用户` 全 0（需求文档 正文 2,771 字里实际有 `用户`×11、`抖音`×1、`代码`×1、`架构`×1）。`search_knowledge_base` 也只匹配知识库名称。
- 本次复核（全 8 KB、只读）：慢速 104 次调用、0 错误、251 s，`性能`→性能案例库 2 条，其余 12 个查询全 0；快速批 50 次调用后触发 `code 200001 请求频率超限`，后续 222 次失败（48.2 s）。**结论：标题检索不仅召回差，批量调用还易被限流，不能依赖它做"批量搜索"。**
- 依据实现：[lib/service.js](../lib/service.js) 的 `searchKnowledge` 直接透传 `search_knowledge`；契约见 [docs/API.md](API.md)。

### 2.2 语料盘点（只读拉取）

| 知识库 | 可读文本 | 非文本/不可读 | 文本字数 |
|---|---|---|---|
| 项目库 | 6 note + 1 md | 4 PNG + 1 文件夹 | 30,080 |
| 云平台库 | 3 note + 规范文档 | 2 PDF | 12,386 |
| AI 库 | 2 note | 1 other | 2,990 |
| 运营后台库 | 1 note | — | 465 |
| 个人知识库 | 7 md/note | 2 docx + 锁文件 | 58,665 |
| 性能案例库 | 2 note | — | 7,332 |
| 空知识库 1 / 空知识库 2 | 0 | — | — |
| **合计** | **23 篇（12 note + 11 md）** | **10 项** | **111,918** |

- 分析阶段拉取 23 篇耗时 **28.4 s**（并发 2 + 120 ms 间隔；note 需 2 次调用：`get_media_info` + `get_doc_content`；md 为 `get_media_info` + 签名 URL 下载），0 失败；这是历史全量原型的范围，当前 v0.3 只对已添加文章执行读取/同步。项目库的 4 张 PNG 位于其 `UI` 文件夹下；当时 PDF/docx/other 类型经 `get_media_info` 拿不到正文，当时的 [lib/service.js](../lib/service.js) `readMedia` 也只支持 note/markdown/image；当前 v0.3 阅读器另支持 PDF 与 TXT 预览（不解析正文、不入全文索引）。
- 列表项字段只有 `media_id/title/media_type/parent_folder_id/tags` 等，**没有更新时间** → 增量同步必须重新取正文并按 hash 比对。

### 2.3 本地原型与实测结果

- 切块：600 字 / 120 重叠（按段落、换行、标点回退）→ **279 chunks**，平均 511 字/chunk；分词为 CJK bigram + ASCII 词（长度≥2）；三条路径对比：FTS5 原生 trigram、应用层预分词 bigram + FTS5、内存 BM25（k1=1.2, b=0.75，标题+正文）。
- 构建：tokenize 12 ms、trigram FTS 23 ms、bigram FTS 13 ms、BM25 12 ms；DB：trigram 1,268 KB、bigram 716 KB；堆 13.2 MB / RSS 70.3 MB。查询均值：BM25 0.14 ms、FTS bigram 0.21 ms、trigram 0.10 ms。
- **FTS5 trigram 原生不可用**：2 字查询（`架构/部署/代码/测试/用户/抖音/前端/后端/支付/卡顿/上线/复用/流程/界面/风格`）全部 0 行；只有 ≥3 字（`数据库/阿里云/工作流`）命中 5 个 chunk。应用层 bigram 的 FTS/BM25 才能覆盖 2 字中文。

**（a）正文关键词：11 个查询全部可召回**（项目库内 BM25 排名；API 标题列 = 本次/既有实测）

| 查询 | API 标题命中 | 本地 BM25（项目库内） |
|---|---|---|
| 架构 | 项目库:2 + 性能案例库:1 | 架构文档 A #1、架构文档 B #2、CI 文档 #3 |
| 部署 | 0 | CI 文档 #1、CI/CD #2、架构文档 A #3、架构文档 B #4 |
| 用户 | 0 | 需求文档 #1、决策报告 #3、规划报告 #6 |
| 代码 | 0 | CI 文档 #1、架构文档 B #2、架构文档 A #3、需求文档 #4 |
| 测试 | 0 | CI 文档 #1、CI/CD #2 |
| 数据库 | 0 | CI 文档 #1、架构文档 A #2、架构文档 B #3 |
| 阿里云 | 0 | CI/CD #1、CI 文档 #2、架构文档 A #3、架构文档 B #4 |
| 抖音 | 0 | 规划报告 #1、需求文档 #2（全库仅此 2 篇含"抖音"） |
| 前端 | 0 | CI 文档 #1、架构文档 A #2、CI/CD #3 |
| 后端 | 0 | CI 文档 #1、架构文档 B #2 |
| 支付 | 0 | 项目库 0 命中；全库仅 AI 库的 Git Worktree 笔记（"支付功能"流程示例，正文 1 次）——**与内容事实一致，属正确空结果** |

**（b）自然语言/语义查询：混合结果，清晰暴露词法边界**

| 查询 | 本地 BM25 结果 | 评价 |
|---|---|---|
| 项目怎么部署上线 | 项目库：CI/CD #1、CI 文档 #2、架构文档 A #3；全库 Top-5 均相关 | 好 |
| 代码审查怎么做 | 教程文档 #1（含 code-review skill）、规范文档 #4 | 好 |
| 页面卡顿怎么办 | 性能文档 A #1、性能文档 B #2（`卡顿` 字面命中） | 好 |
| 工作流程 | 项目库：需求文档 #1、CI 文档 #2、架构文档 A #3；全库 Top-1 是个人月报 | 可用（KB 内更准） |
| 怎么保证代码质量 | Top-1 CI 文档（`代码+保证`）；规范文档 仅 #12、架构文档 A #7 | 差/噪声大：匹配到"保证"但答非所问 |
| 怎么避免重复造轮子 | 规范文档全库 #9（只共享"重复"；答案原文用"复用"）；Top 结果是 个人证据稿 | **失败**（同义改写） |
| 页面为什么很慢 | 发货单文档全库 #6（只共享"页面"；原文用"卡顿/渲染"）；Top-1 规范文档 因"页面+为什么"虚高 | **失败**（同义改写） |
| 界面应该怎么设计 / 前端页面风格 / 怎么保证界面风格统一 / kol | 正文无目标；`界面` 仅 1 次且是"界面仍卡住"；`kol` 0 次 | **无答案**（不在可读内容里） |

**判断**：纯词法已能把"用户明确知道关键词"的查询从 0 变为可用；同义/改写与"用问题描述现象"的查询需要语义能力。另一条不依赖向量的路是现有 Agent 的推理：先本地全文取 Top-5 片段，再用 `ima_read_media` 读 1–3 篇原文自行归纳——对 23 篇/11 万字的规模往往已够，且不增加外部服务。

## 3. 方案对比

### 3.1 纯本地：FTS5 / BM25 / 子串
- **FTS5 trigram**：零分词，但 2 字中文 0 命中（实测），只能当辅助，不能作为唯一索引。
- **应用层 bigram + FTS5（预分词文本）/ BM25**：覆盖 2 字及以上关键词，毫秒级、零外发、零新依赖；实测 Top-5 关键词召回良好。
- **子串/JS n-gram 暴力匹配**：实现更简单，但无语义、排序差、大语料性能差，不推荐。
- 局限：同义词、改写、跨语言、现象描述型查询弱；对"没写进正文"的内容无能为力。当前规模（11 万字/279 chunks）内存 BM25 仅 13 MB 堆，可接受；增长到百万字以上建议用 SQLite FTS5 bigram 持久化（DB 716 KB，查询 0.2 ms），避免内存膨胀。

### 3.2 向量检索（语义召回）
- 价值：把"重复造轮子/复用"、"慢/卡顿"、"代码质量/规范"等不同表述映射到同一语义空间；对自然语言提问更稳。**价值大小取决于用户实际提问方式；本次未实测语义增益，需做 A/B 或先用小样本验证。**
- 依赖：嵌入模型。可选路线对比（价格/规格为 2026-12-15 官方文档抓取，端点形状待接入前用真实 Key 验证）：

| 方案 | 端点（预期） | 模型/维度 | 价格（官方） | 备注 |
|---|---|---|---|---|
| SiliconFlow | `https://api.siliconflow.cn/v1/embeddings`（OpenAI 兼容，待验证） | `BAAI/bge-m3`，1024 维，8K 上下文 | **免费**（RPM 2000 / TPM 500k）；Pro 版 0.07 元/M | 中文效果口碑好，首选试水；免费额度有波动风险 |
| 阿里云 DashScope | `https://dashscope.aliyuncs.com/compatible-mode/v1/embeddings`（OpenAI 兼容） | `text-embedding-v4`，默认 1024 维（64–2048 可选），8192 tokens/行，**10 行/请求** | 0.5 元/M（Batch 0.25 元/M）；**新用户 100 万 tokens/90 天免费** | 国内合规/稳定性好；批量请求多（279 chunks ≈ 28 次） |
| 智谱 BigModel | `https://open.bigmodel.cn/api/paas/v4/embeddings` | `Embedding-3`，默认 2048 维（256–2048 可选），单条 ≤3072 tokens，数组 ≤64 | 0.5 元/M | 单条 3072 tokens 对 600 字 chunk 足够；2048 维存储翻倍，建议显式设 1024 |
| 本机 Ollama | `http://127.0.0.1:11434`（`/v1/embeddings` 或 `/api/embed`） | bge-m3 / nomic-embed-text 等 | 免费、离线 | **本机未安装**（PATH 无 ollama、11434 等端口均未监听、无进程）；需用户自行安装并下载模型（约 0.5–2 GB） |
| DeepSeek 官方 API | `https://api.deepseek.com` | — | — | **官方文档当前未列出 embedding 端点**；不可假定可用 |
| DSH 已配置 chat provider | 现有对话 Provider 端点（已隐去） | — | — | 现有两条为对话用途的 OpenAI 兼容配置；是否开放 `/embeddings` **未验证**，且不应未经确认用 chat Key 调 embedding；本次未调用 |

- 成本估算：当前语料 111,918 字 + 重叠 ≈ 14.5 万字输入；中文 BPE 约 0.6–1 token/字 → **约 9 万–15 万 tokens（估算）**。0.5 元/M 下约 **0.05–0.08 元/全量重建**；SiliconFlow 免费或 DashScope 90 天免费额度可覆盖。日常只重算变更文档（增量）。
- 存储估算：1024 维 float32 = 4 KB/chunk；当前 279 chunks → **1.14 MB**（int8 量化 285 KB）。10,000 chunks（约 600 万字）→ 41 MB float32 / 10 MB int8。向量查询在 JS 中暴力点积：279 chunks 可忽略；1 万 chunks 约 10M 次乘加（十毫秒级，估算）；再大再考虑 ANN/量化。
- 延迟：查询 embedding 1 次 HTTP（估 0.15–0.8 s，未实测）；本地 BM25 <1 ms；索引构建首轮 = 拉取 28 s + 向量化（10 行/批时 ~28 次请求；64 行/批时 ~5 次）约 2–10 s + 网络。
- 局限：正文将发送给第三方（隐私/合规）；Provider 可用性与限流；模型/维度变更需重建；对非文本内容依旧无效；跨语言能力取决于模型（bge-m3 多语言较好）。

### 3.3 LLM 重排 / 直接作答（不新增向量服务）
- 路径：本地全文 Top-K → 截取片段 → Agent 已有的 `ima_read_media` 读原文 → 归纳回答。
- 优点：无需 embedding Key/隐私外发（仅走现有对话模型）；能处理同义改写、跨文档综合；当前 23 篇规模完全可行。
- 代价：多消耗上下文与对话费用（读 3 篇 ≈ 1.5 万–2 万字 ≈ 1–2 万 tokens）；延迟 1–3 s；依赖 Agent 主动读原文，UI 侧仍需要一个全文检索入口。**v0.3 的落地方式是"全文检索 + 可选外部 embedding（默认关闭）"：未启用 embedding 时，Agent 仍可先本地全文取片段、再读原文归纳，作为零外发的语义兜底。**

### 3.4 混合检索（v0.3 已实施：BM25 + 本地向量 RRF）
- 本地 BM25 Top + 向量 Top → **RRF 融合**（`score = Σ 1/(60+rank)`）→ 按文档去重取最佳 chunk → 每个文档返回 1 条结果（得分最佳 chunk 的片段）。标题 API 不参与 RRF 融合（在 v0.3 中作为独立「标题」模式保留）。
- 去重/片段：chunk 分数聚合到 `mediaId`；snippet 取命中词周围的有限纯文本窗口；返回 `matchedBy: ['bm25','vector']` 便于解释与调参。
- 降级：向量失败/超时或当前向量缺失 → 仅 BM25 并返回 `degraded` 原因；界面显示「语义检索暂不可用，已回退为本地全文检索」。无 embedding 配置或未生成当前向量（`embedding.ready` 为 false）→ 不显示「语义」选项。

## 4. 架构与落地（v0.2 基线 → v0.3 已实施）

### 4.1 v0.2 基线（v0.3 增量演进）
- 8 个 `ima_*` 工具 + `/api/dsh-ima` Host 路由（[lib/tools.js](../lib/tools.js)、[lib/route.js](../lib/route.js)、[docs/API.md](API.md)）；Web UI 知识库/内容/阅读/导入与配置（[docs/UI-SPEC.md](UI-SPEC.md)）。
- v0.3 以增量方式加入索引/同步/向量能力：在原有 8 个工具、既有路由 action 与数据字段基础上扩展；新增工具与 action 见 §4.2 / §4.3 与 [docs/API.md](API.md)。v0.3 已更新 README、版本号与测试，并新增 `lib/local-index.js`、`lib/indexer.js`、`lib/embedding.js`。v0.4 的 tracked scope 变更已移除 `syncKnowledgeBaseIds`、收紧同步范围并清理旧缓存（见 §4.4）。
- 标题搜索保留为独立模式：Agent 工具 `ima_search_knowledge` 仍走 ima 远程标题搜索；当前主界面的「标题」模式只过滤**已添加文章**的标题，远程标题搜索用于“查找并添加文章”。UI 继续提示两种搜索都不要按正文理解。

### 4.2 v0.3a：本地全文检索与心跳同步（已实施）
- **索引存储**：独立 SQLite 文件（`$DSH_HOME/ima-index/index.sqlite`，默认 `~/.dsh/ima-index/index.sqlite`，可用 `config.indexDir` 修改；**不用 `ctx.storageDomain`**——它是 schema 校验的 KV，无 FTS/向量查询能力，且当前仅 json 后端）。使用 Node 内置 `node:sqlite`，无需新依赖；启动时打开、关闭时释放；不可用时 `indexStatus.available` 为 `false`，标题搜索/导入/阅读回退可用。
- **表（设计）**：`docs(media_id PK, kb_id, title, kind, path, content_hash, content_len, fetched_at, index_state)`；`chunks(media_id, ord, text, start, end, token_count, ...)`；`chunks_fts` 为预分词 bigram 文本的 FTS5 虚表；`chunk_vectors` 保存可选的 float32 向量；`meta(key, value)` 记录版本与同步时间。具体列以 `lib/local-index.js` 实现为准。
- **切块**：目标 500–800 字，实测 600 字 + 120 重叠（约 10%–20%）→ 平均 511 字；按段落/标题/换行/句读回退；chunk 保留 `start/end` 以便回链原文；BM25 用 3× 标题权重；`readMedia` 200k 上限足够（现有最长 12,393 字）。
- **同步/刷新**：列表无 `update_time`，因此分 `quick` / `deep` / `rebuild` 三种模式（契约见 [docs/API.md](API.md)「Sync modes」与 [README.md](../README.md)）：范围始终为用户手动添加的文章。`quick` 只检查含有已添加文章的知识库，增删已添加文章并更新元数据（不重读旧正文）；`deep` 重新读取全部已添加文本正文并按 sha256 比对，变更才重切/重嵌，串行 + 小延迟、遇 `200001` 提前结束；`rebuild` 清空已添加文章对应的本地数据后深度同步。图片/PDF/docx 记为 `skipped`，不重试（只有重建后才再次尝试）；新条目读取失败记为 `error`，后续同步重试；远端已删除/无权限的已添加文章记为 `missing`，保留在添加列表并等待恢复或用户移除。分析阶段全量拉取曾实测 28.4 s（23 篇）；心跳默认 30 分钟（`syncIntervalMinutes`），深度同步默认 24 小时（`deepSyncHours`，`0` = 仅手动），启动补同步，仅在 DSH 打开时运行；手动同步后重新计时。
- **检索**：`ima_search_content`（`query`、可选 `knowledge_base_id`、`limit` 默认 10、`mode`: `auto` / `local` / `hybrid`，默认 `auto`：有当前向量时 `hybrid`，否则 `local`）只检索已添加文章的本地正文；返回 `{items:[{knowledgeBaseId, knowledgeBaseName, mediaId, title, type, parentFolderId, path, chunkIndex, snippet, score, matchedBy}], mode, degraded, hint, index}`，每个文档返回最佳 chunk；snippet 为命中词周围的有限纯文本窗口。当前共 11 个工具（新增 `ima_search_content` 第 9 个与 `ima_sync_index` 第 10 个后，后续上传能力扩至 11 个）；旧版按配置选库同步的 `syncKnowledgeBaseIds` 已移除。
- **UI**：主页面只显示手动添加的知识库与文章——库和文章都要先输入非空名称搜索、验证并点击添加，找不到时会提示；不会自动列出全部知识库或整库条目。已添加文章逐篇显示本地同步状态与向量化状态（`localStatus` / `vectorStatus` 及 vectors/chunks）；搜索框旁「标题 / 全文 / 语义」切换（「标题」只过滤已添加文章标题，「语义」仅在 `embedding.ready` 时出现；已索引文章时默认「全文」，否则「标题」）；索引状态栏汇总已添加文章，提供「仅同步当前库 / 立即同步 / 深度同步 / 重建索引」并轮询进度；结果行显示片段、匹配方式与文件夹路径，点击复用现有阅读器；配置页保留「本地索引与同步」「向量检索（可选）」分区，但不再提供全库同步范围选择。无索引时给出空状态与同步引导。隐私说明：全文索引全部在本机，`local` 模式零外发。
- **Agent 集成**：工具描述明确"标题搜索 vs 正文搜索"差异；Agent 用 `ima_search_content` 拿 Top-K 片段，必要时 `ima_read_media` 读 1–3 篇原文；同步用 `ima_sync_index`，索引状态用 `indexStatus`。

### 4.3 v0.3b：可选外部 embedding 混合检索（已实施简化版，默认关闭）
- **配置**（`cordis.patch.yml` 的 `embedding` 段，通过配置页写入；Key 只存 DSH 凭据库，新 ref `IMA_EMBEDDING_API_KEY`，**不进配置文件、不打印**；优先级：DSH 凭据库 > `config.embedding.apiKey`（不推荐）> 环境变量 `IMA_EMBEDDING_API_KEY` / `IMA_EMBEDDING_APIKEY`）：`enabled`（默认 `false`）、`baseUrl`、`model`、`dimensions`（默认 `0`，即使用 Provider 默认维度；可显式设 1024）、`batchSize`（默认 10）、`timeoutMs`（默认 30000）；`apiKey` 仅作不推荐的 fallback。原方案的 `apiKeyRef`、`topK`、`excludeKbIds` 未纳入 v0.3。
- **接入**：OpenAI 兼容 `POST {baseUrl}/embeddings`（`baseUrl` 已以 `/embeddings` 结尾则直接使用），`{ model, input: [...] }`（`dimensions` > 0 时附带），Key 通过 `Authorization: Bearer` 发送；按 `batchSize` 分批（默认 10，兼容 DashScope 10 行/请求；智谱 64 行可调大）；请求超时/401/429/额度不足或返回格式异常 → 本轮向量化失败或跳过、保留 BM25，`hybrid` 查询自动降级本地全文并返回 `degraded`；向量按 `baseUrl | model | dimensions` 标记，变更后旧向量失效，下次同步从已存正文重嵌而无需重新拉取 ima。
- **隐私/安全**：配置页在启用时明示"已添加文章中笔记/Markdown 的 chunk 文本（标题 + 片段，按 `batchSize` 分批）将发送给 {baseUrl} 进行向量化"；仅发送已添加文章的 chunk 文本与查询文本，不发送 ima 凭据；日志与错误信息不记录正文与 Key；`baseUrl` 只允许 `https://` 或本机回环 `http://`（`localhost` / `127.0.0.1` / `[::1]`）。按 KB 排除的范围控制已由手动添加知识库/文章取代；"仅本机全文 + 对话模型归纳"仍可作为可选路线。
- **状态/失败**：UI 与 `indexStatus` 显示 Provider 配置状态、Key 来源/脱敏、当前向量数/总数、`ready`、最后一次同步/向量化时间与脱敏失败原因；修改配置或索引损坏时可「重建索引」；ima 侧 `200001` 时退避并继续用旧索引。

### 4.4 兼容性与边界
- 新增能力为**增量**：保留现有工具、路由 action 与主要数据字段；v0.3 新增工具 `ima_search_content`、`ima_sync_index`，以及同步/向量 action：`indexStatus`、`saveSettings`、`saveEmbeddingKey`、`clearEmbeddingKey`、`testEmbedding`、`startSync`、`searchContent`；v0.4 加入 `knowledgeState`、`addKnowledgeBase`、`removeKnowledgeBase`、`addKnowledgeDocument`、`addAllKnowledgeDocuments`、`removeKnowledgeDocument`（契约见 [docs/API.md](API.md)）。行为上的有意变化是：`syncIndex` / 心跳 / embedding 只覆盖手动添加的文章，旧的 `syncKnowledgeBaseIds` 设置不再生效并会在升级后清理旧缓存；其它调用方会看到新增的 `tracked`/状态字段。
- 无新 npm 依赖：`node:sqlite`（Node 22.23/24.21 均可用；Electron 24.21 实测通过，注意仅实验性警告）、`fetch`、`node:crypto`、`node:fs`。
- 非文本（PDF/docx/图片/OCR）不进入全文索引与向量方案：ima API 不返回可检索正文；v0.3 把非文本记为 `skipped`，不做解析/OCR/vision。阅读器另行支持 PDF/TXT 预览，但仍不将其写入索引。`kol`/UI 风格这类内容可能仅存在于图片，是否值得单独做解析属于后续决策。
- 远程向量数据库（Qdrant 等）不在 v0.3 范围内，延后到下一阶段；v0.3 的向量仅存本机 SQLite，查询为 Host 内暴力余弦（万级 chunk 以上再考虑 ANN/量化）。

## 5. 成本、性能与风险小结

| 项 | 当前规模（23 篇 / 11.2 万字 / 279 chunks） | 放大到 10 倍（≈600 万字 / 10k chunks） |
|---|---|---|
| 本地索引构建 | tokenize 12 ms + FTS 13 ms + BM25 12 ms（实测） | 约 1–2 s（估算） |
| 索引磁盘 | 全文 DB 0.7–1.3 MB + 向量 1.14 MB（F32）/0.29 MB（int8） | 全文约 7–13 MB + 向量 41 MB（F32）/10 MB（int8） |
| 全量 embedding | 约 9 万–15 万 tokens（估算）→ 免费或 0.05–0.08 元（**待实测**） | 约 900 万–1500 万 tokens → 4.5–7.5 元（0.5 元/M；待实测） |
| 查询延迟 | BM25 0.1–0.2 ms（实测）；向量检索 + 0.15–0.8 s 网络（估算，**待实测**） | 本地向量暴力约 10–30 ms；建议 ANN/量化 |
| 首次同步 | 28.4 s（实测拉取）+ 向量化 2–10 s（估算，**待实测**） | 数分钟（串行 + 小延迟/退避） |
| 外部依赖/风险 | 无（仅本地全文）/ 1 个 Provider + Key（启用 embedding 时） | Provider 限流/配额/可用性；数据外发合规 |

- v0.3 已按上述机制实现（本地全文 + 心跳同步 + 可选 embedding），并把同步/索引/向量范围限定为手动添加文章；表中 embedding 相关延迟、成本与语义召回增益仍为估算，**待实测**；历史全量原型的数值不直接代表当前只同步已添加文章后的耗时与存储。
- 主要风险与缓解（v0.3 实际做法）：Provider 不可用 → 本地全文/BM25 降级并返回 `degraded`；查询 embedding 失败或超时（`embedding.timeoutMs`，默认 30 s）→ 回退本地全文；Key 泄漏 → 仅存凭据库或环境变量、不打印/不回显；正文外发 → 默认关闭 + 启用时明示，只发送手动添加文章的 chunk 与查询；索引过期 → `indexStatus` 展示 `lastSyncAt`/`nextSyncAt` 与计数；内容变化无时间戳 → deep 同步按 hash 比对；ima 限流 → 同步串行 + 小延迟、遇 `200001` 提前结束并等下轮心跳；模型/维度/Base URL 变更 → 向量按 `baseUrl | model | dimensions` 标记，旧向量失效后从已存正文重嵌；sqlite 实验性 → 封装访问、不可用时 `available: false`，标题搜索/导入/阅读仍可用。
- 明确不解决：非文本内容（10 项不可读）、正文未提及的信息（`kol`/UI 风格等）、ima 侧权限/共享模型问题。

## 6. 决策记录与待定事项

**已确认（v0.3 已落地）**：

1. **本地全文优先**：v0.3 已实施本地全文索引 + 心跳同步（`quick` / `deep` / `rebuild`）+ `ima_search_content` / `ima_sync_index` 工具 + UI「标题 / 全文 / 语义」与索引状态栏；无 Key、正文不外发。
2. **向量为可选增强，用户自行配置**：v0.3 已实施 OpenAI 兼容外部 embedding 混合检索，默认关闭；向量存本机 SQLite；Key 由用户保存到 DSH 凭据库 `IMA_EMBEDDING_API_KEY`（或环境变量）。是否启用、选哪家 Provider 由用户决定，并非插件默认行为。
3. **远程向量数据库延后**：Qdrant 等远程向量库不在 v0.3 范围内，延后到下一阶段评估。
4. **隐私边界**：默认（不启用 embedding）只有 ima 请求；启用 embedding 后仅把笔记/Markdown 的 chunk 文本与查询文本发送到用户配置的 Base URL；配置页启用时明示。手动添加的知识库/文章是唯一进入索引和向量的范围，无需另设 `excludeKbIds`。
5. **索引位置与保留**：默认 `~/.dsh/ima-index/`（可用 `indexDir` 修改）；UI 提供「立即同步 / 深度同步 / 重建索引」（清空后深度同步）。
6. **默认行为**：UI 在已索引文章时默认「全文」，否则「标题」；主界面标题模式只本地过滤已添加文章，远程标题搜索用于查找并添加文章；Agent 工具 `ima_search_content` 默认 `mode: auto`（有当前向量走 hybrid，否则 local）。
7. **手动添加范围**：只同步、索引和向量化用户在页面搜索后明确添加的知识库/文章。知识库只是容器，添加知识库不会自动同步其全部文章；每篇文章需单独添加并可单独移除。升级后首次打开会清空旧未按文章选择的索引缓存。

**仍需决定 / 待验证**：

1. **embedding Provider、模型与密钥**：SiliconFlow `BAAI/bge-m3`（1024 维）、阿里云 DashScope `text-embedding-v4`、智谱 `Embedding-3`（建议显式 1024）或本机 Ollama（需安装并下载模型）——由用户按隐私/成本/可用性选择；真实延迟、费用与限流表现**待实测**。
2. **非文本内容是否纳入范围**：项目库的 4 张 UI PNG、云平台库的 2 个 PDF、个人知识库的 2 个 docx（以及 `kol`/UI 风格等 0 命中主题）——是否需要后续单独做解析/OCR/图片理解，还是先接受"仅文本可搜"的边界。
3. **远程向量数据库选型（下一阶段）**：是否真的需要 Qdrant 等独立向量库、部署形态与触发规模（当前 23 篇 / 279 chunks 用本机暴力余弦足够；万级 chunk 以上再评估 ANN/量化或远程库）。
4. **现有 DSH 对话 Provider 是否可用于 embedding**：对话用途的 chat 路由是否开放 `/embeddings` 未验证，且不应擅自用于付费 embedding；v0.3 要求用户显式配置独立的 `baseUrl` / `model` / Key（或选择本机 Ollama）。
5. **可选增强项**：按 KB 排除 embedding、标题 API 参与 RRF 融合、ANN/量化、非文本解析——均未在 v0.3 实现，是否排入下一阶段待定。

---

### 附：复现方式

复现脚本（`fetch-cache.mjs`、`api-baseline*.mjs`、`index-eval.mjs`）保留在作者的开发目录 `.ref/vector/`，未随仓库发布；所有脚本仅调用只读接口（list/get/search/get_note_content/get_media_info + 签名 URL 下载），未调用任何写入/导入接口，未调用 embedding API。复现思路：

1. 从 DSH 凭据库读取凭据，只读拉取全部知识库与内容到本地缓存（不打印凭据）；这是历史全量原型的做法，当前 v0.3 只拉取用户手动添加文章所属的知识库与其文章。
2. 记录 API 标题检索基线与限流表现（慢速执行，约 4 分钟）；
3. 按 600 字 / 120 字重叠切块，应用层 CJK bigram 分词，写入 `node:sqlite` 的 FTS5 表并用 BM25 打分（查询集见 §2.3 表格）；
4. 对比 API 标题检索与本地全文检索的 Top-5 命中与排序；
5. v0.3 起可用 [docs/API.md](API.md) 中的 `indexStatus` / `startSync` / `searchContent` action 或 `ima_search_content` / `ima_sync_index` 工具复现本地索引与同步行为（需要可用的 ima 凭据；embedding 部分需自备 Provider 或本机 Ollama）。
