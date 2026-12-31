window.__ModuleLoader__.load({
  id: 'dsh-tencent-ima',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useRef, useState, useSyncExternalStore } = React;

    const API_PATH = 'api/dsh-ima';
    const IMA_SITE = 'https://ima.qq.com/agent-interface';
    const KB_PAGE_SIZE = 20;
    const ITEM_PAGE_SIZE = 20;
    const MAX_IMPORT_URLS = 10;
    const CONTENT_SEARCH_LIMIT = 30;
    const SYNC_POLL_MS = 1200;
    const SETTINGS_RELOAD_DELAY_MS = 1200;
    const SETTINGS_RELOAD_ATTEMPTS = 4;

    const dictionaries = {
      en: {
        langCode: 'en',
        navTitle: 'ima knowledge base',
        title: 'ima knowledge base',
        subtitle: 'Browse, search, and import content in your Tencent ima knowledge bases.',
        statusConnected: 'Connected',
        statusNotConfigured: 'Not configured',
        statusChecking: 'Checking…',
        statusUnknown: 'Status unknown',
        openConfig: 'Open ima configuration',
        refresh: 'Refresh',
        loading: 'Loading…',
        loadFailed: 'Failed to load',
        retry: 'Retry',
        dismiss: 'Dismiss',
        close: 'Close',
        networkError: 'Could not reach the DSH host. Please try again.',
        requestFailed: 'The request failed. Please try again.',
        onboardingTitle: 'Connect your ima knowledge base',
        onboardingDesc: 'Get a Client ID and API Key from the ima Open Platform to browse knowledge bases, search titles, and import links here.',
        onboardingStep1: 'Open the ima Open Platform, create an app, and copy its Client ID and API Key.',
        onboardingStep2: 'Select Configure, enter them, and save them to the DSH credential store.',
        onboardingStep3: 'Come back here to browse, search, and import.',
        onboardingLink: 'Open the ima Open Platform',
        config: 'Configure',
        configTitle: 'ima configuration',
        kbColumnTitle: 'Added knowledge bases',
        kbSearchPlaceholder: 'Search ima knowledge base names',
        kbSearchLabel: 'Search ima knowledge base names',
        search: 'Search',
        searching: 'Searching…',
        clearSearch: 'Clear search',
        kbEmptyAll: 'No knowledge bases have been added yet.',
        kbEmptySearch: 'No matching knowledge base was found in ima.',
        loadMore: 'Load more',
        loadingMore: 'Loading…',
        loadMoreError: 'Could not load more: {error}',
        contentCount: '{count} items',
        contentCountOne: '{count} item',
        charCount: '{count} characters',
        charCountOne: '{count} character',
        selectKbPrompt: 'Choose an added knowledge base on the left, or add one from ima',
        selectKbHint: 'Only the knowledge bases and articles you add are shown and synced locally.',
        titleSearchPlaceholder: 'Search titles',
        titleSearchLabel: 'Search titles',
        importButton: 'Import links',
        uploadButton: 'Upload files',
        uploadTarget: 'Upload to',
        uploadRoot: 'Root folder',
        uploadChange: 'Change destination',
        uploadHere: 'Use this folder',
        uploadBases: 'Writable knowledge bases',
        uploadNoFolders: 'No subfolders on this page.',
        uploadChoose: 'Choose files or drop them here',
        uploadHint: 'Files are sent to Tencent ima when you start the upload. Check the destination first.',
        uploadStart: 'Start upload ({count})',
        uploadQueued: 'Ready',
        uploadReading: 'Reading file…',
        uploadSending: 'Uploading…',
        uploadTransfer: 'Sending to DSH · {percent}%',
        uploadProcessing: 'Adding to ima…',
        uploadDone: 'Uploaded',
        uploadRemove: 'Remove {name}',
        uploadSummary: '{done} of {total} uploaded · {failed} failed · {unknown} to verify',
        uploadVerify: 'Check the original folder before retrying.',
        uploadChecked: 'Checked, retry',
        uploadRetry: 'Retry failed ({count})',
        uploadUnknown: 'Could not confirm the upload. Check the destination before retrying.',
        uploadTooLarge: 'The file exceeds the upload size limit.',
        uploadEmpty: 'Choose a non-empty file.',
        searchHint: 'Title search matches only the titles of added articles. Use Full text or Semantic to search the local index.',
        searchResultsFor: 'Results for “{query}”',
        searchLimitNote: 'Showing up to {limit} results.',
        backToDirectory: 'Back to added articles',
        breadcrumbLabel: 'Current location',
        folderEmpty: 'This folder is empty.',
        searchEmpty: 'No added articles matched your search.',
        searchEmptyHint: 'No matching title among the added articles; try a different keyword or switch search mode.',
        modeLabel: 'Search mode',
        modeTitle: 'Title',
        modeContent: 'Full text',
        modeSemantic: 'Semantic',
        contentSearchPlaceholder: 'Search note and Markdown content',
        contentSearchLabel: 'Search full text',
        semanticSearchPlaceholder: 'Search by meaning and keywords',
        semanticSearchLabel: 'Semantic search',
        hintContentSearch: 'Search note and Markdown body text in the local index; nothing is sent to ima or external services.',
        hintSemanticSearch: 'Hybrid keyword + semantic vector search; enable an embedding model in Configure and sync the index first. Your search query is sent to the configured embedding Base URL.',
        searchEmptyContent: 'The local index has no content yet.',
        searchEmptyContentHint: 'Sync the index to search note and Markdown bodies.',
        searchEmptyNoMatch: 'No content matched your search.',
        searchEmptyNoMatchHint: 'Try a different keyword, or switch to Title search.',
        searchEmptyUnavailableTitle: 'Full-text search is unavailable',
        searchEmptyUnavailableHint: 'The local index is unavailable. Title search and reading still work.',
        searchEmptyIndexHint: 'Sync the index, then search note and Markdown bodies here.',
        switchToTitleSearch: 'Switch to title search',
        degradedBanner: 'Semantic search is unavailable; fell back to local full-text search: {reason}',
        degradedNoReason: 'Semantic search is unavailable; fell back to local full-text search.',
        matchedFullText: 'Full text',
        matchedSemantic: 'Semantic',
        matchedBoth: 'Full text + semantic',
        matchedByLabel: 'Matched by: {match}',
        folderPathLabel: 'Folder path: {path}',
        snippetLabel: 'Matched excerpt',
        openResultAria: 'Open “{title}” in the reader',
        indexTitle: 'Local index',
        indexLoading: 'Loading index status…',
        indexStatusError: 'Could not load the local index status: {error}',
        indexSummary: 'Local index: {indexed} indexed · {skipped} skipped · {chunks} chunks · last sync {lastSync}',
        indexNextSync: 'next sync {next}',
        indexRunning: 'Syncing ({mode})…',
        indexRunningLabel: 'Index sync in progress',
        indexUnavailableGeneric: 'The local index is unavailable. Title search and reading still work.',
        indexUnavailable: 'Local index unavailable: {error}',
        syncModeQuick: 'quick sync',
        syncModeDeep: 'deep sync',
        syncNow: 'Sync now',
        syncDeep: 'Deep sync',
        syncRebuild: 'Rebuild index',
        syncDeepHelper: 'Re-read the bodies of added articles.',
        rebuildHelper: 'Rebuild the local index for added articles.',
        syncCurrent: 'Sync this base only',
        syncHint: 'Only added articles are indexed and synced.',
        rebuildConfirm: 'Clear and rebuild the local index for this scope? {scope}',
        rebuildConfirmYes: 'Rebuild',
        syncStarted: 'Index sync started ({mode}).',
        syncAlreadyRunning: 'A sync is already running.',
        syncCompleteBanner: 'Index sync complete: {indexed} documents indexed, {chunks} chunks.',
        syncCompleteBannerErrors: 'Index sync complete: {indexed} documents indexed, {chunks} chunks, {errors} failed.',
        syncFailedBanner: 'Index sync failed: {error}',
        syncFailedUnknown: 'Index sync failed; check the DSH logs for details.',
        syncStartFailed: 'Could not start the index sync: {error}',
        timeNever: 'Never',
        timeUnscheduled: 'Not scheduled',
        typeFolder: 'Folder',
        typeNote: 'Note',
        typeMarkdown: 'Markdown',
        typeImage: 'Image',
        typePdf: 'PDF',
        typeText: 'Text file',
        typeWord: 'Word document',
        typeUnknown: 'Type {type}',
        typeOther: 'Other',
        unsupportedPreview: 'Preview is not supported for this item',
        unsupportedDetail: 'Type: {type}. You can still open this item in ima to view it.',
        unsupportedHint: 'You can still open this item in ima to view it.',
        back: 'Back',
        copy: 'Copy',
        copied: 'Copied',
        copyFailed: 'Copy failed; select the text and copy it manually.',
        truncated: 'Content is too long; showing a truncated excerpt.',
        imageUnavailable: 'The image URL is unavailable.',
        fileUnavailable: 'The file URL is unavailable.',
        imagePreview: 'Preview image',
        footnotes: 'Footnotes',
        openInNewTab: 'Open in a new tab',
        pdfHint: 'Scroll and zoom here, or open the PDF in a new tab if the preview is blank.',
        emptyContent: '(This item has no text content.)',
        untitled: 'Untitled item',
        loadingContent: 'Loading content…',
        importTitle: 'Import links to ima',
        importTargetLabel: 'Target knowledge base',
        importTargetPlaceholder: 'Choose a target knowledge base',
        importTargetLoading: 'Loading knowledge bases that accept content…',
        importTargetEmpty: 'No knowledge bases accept content.',
        importTargetMore: 'Load more knowledge bases',
        importNotAddable: 'The knowledge base you are viewing does not accept imported content; links will be imported into the target selected above.',
        importUrlsLabel: 'Links (one per line)',
        importUrlsPlaceholder: 'One link per line, e.g. https://example.com/article',
        importNote: 'This adds content to ima (a write action); imported links are placed in the root of the selected knowledge base.',
        importCancel: 'Cancel',
        importSubmit: 'Import',
        importSubmitting: 'Importing…',
        importSuccess: 'Import request submitted ({count} links) for the root of the target knowledge base.',
        importSuccessOne: 'Import request submitted ({count} link) for the root of the target knowledge base.',
        importErrEmpty: 'Enter at least one link.',
        importErrLimit: 'You can import at most 10 links at a time ({count} provided).',
        importErrScheme: 'Line {line} is not a valid http/https link.',
        importErrDuplicate: 'Duplicate link: {url}',
        importErrTarget: 'Choose a target knowledge base.',
        configSummaryConfigured: 'Configured',
        configSummaryNotConfigured: 'Not configured',
        configSummaryChecking: 'Checking configuration…',
        configStatusError: 'Could not read the configuration status.',
        fieldClientId: 'Client ID',
        fieldApiKey: 'API Key',
        fieldConfigured: 'Configured',
        fieldNotConfigured: 'Not configured',
        sourceCredentials: 'DSH credential store',
        sourceConfig: 'cordis.patch.yml',
        sourceEnv: 'Environment variables',
        sourceFile: '~/.config/ima',
        sourceNone: 'Not configured',
        sourceMixed: 'Multiple sources',
        fieldSource: 'Source: {source}',
        maskedHint: 'Current Client ID: {masked}',
        fieldAlreadyConfigured: 'Already configured; leave blank to keep it',
        placeholderClientId: 'Enter Client ID',
        placeholderApiKey: 'Enter API Key',
        showApiKey: 'Show API Key',
        hideApiKey: 'Hide API Key',
        save: 'Save',
        saving: 'Saving…',
        saveSuccess: 'Saved to the DSH credential store.',
        testConnection: 'Test connection',
        testing: 'Testing…',
        testSuccess: 'Connection OK ({latency} ms).',
        testUnreachable: 'Could not reach the ima service; check your credentials and network.',
        clearSaved: 'Clear saved credentials',
        clearing: 'Clearing…',
        clearConfirmPrompt: 'Clear the ima credentials saved in the DSH credential store?',
        clearConfirm: 'Clear credentials',
        cancel: 'Cancel',
        cleared: 'Cleared the credentials from the DSH credential store.',
        configWhereTitle: 'Where do I get credentials?',
        configWhereBody: 'Create an app on the ima Open Platform to get a Client ID and API Key.',
        configWhereLink: 'ima Open Platform',
        configStorageNote: 'Credentials are saved in the DSH credential store, never in the repository or config file; the API Key is never shown again.',
        configPrecedence: 'Precedence: DSH credential store > cordis.patch.yml > environment variables > ~/.config/ima.',
        cfgCredentialsSection: 'ima credentials',
        cfgSyncSection: 'Local index and sync',
        cfgSyncFormLabel: 'Index and sync settings',
        cfgSyncEnabled: 'Enable automatic sync',
        cfgSyncEnabledHint: 'While DSH is open, a lightweight heartbeat syncs new, deleted, and metadata-changed entries; deep sync re-reads every document body. The heartbeat runs only while DSH is open, and the index is stored locally.',
        cfgSyncInterval: 'Sync interval (minutes)',
        cfgSyncIntervalHint: '5–1440 minutes.',
        cfgSyncNow: 'Sync now',
        cfgSyncing: 'Syncing…',
        cfgSyncStarted: 'Index sync started.',
        cfgDeepInterval: 'Deep sync interval (hours)',
        cfgDeepIntervalHint: '0–168 hours; 0 means manual deep sync only.',
        cfgIndexDir: 'Index location: {dir}',
        cfgIndexStatsLabel: 'Index status',
        cfgIndexStats: 'Indexed {indexed} documents · Skipped {skipped} · Failed {errors} · Chunks {chunks}',
        cfgIndexLastSyncLabel: 'Last sync',
        cfgIndexNextSyncLabel: 'Next sync',
        cfgNextSyncOff: 'Automatic sync is off',
        cfgIndexLastErrorLabel: 'Last sync error',
        cfgSaveSync: 'Save index settings',
        cfgSyncSaved: 'Index and sync settings saved.',
        cfgEmbeddingSection: 'Vector search (optional)',
        cfgEmbeddingFormLabel: 'Vector search settings',
        cfgEmbeddingEnabled: 'Enable vector search (embedding)',
        cfgEmbeddingBaseUrl: 'Base URL',
        cfgEmbeddingBaseUrlPlaceholder: 'https://api.siliconflow.cn/v1',
        cfgEmbeddingBaseUrlExample: 'Examples: SiliconFlow https://api.siliconflow.cn/v1 (BAAI/bge-m3); DashScope https://dashscope.aliyuncs.com/compatible-mode/v1 (text-embedding-v4); Ollama http://127.0.0.1:11434/v1. Use https, or http only for a loopback address.',
        cfgEmbeddingModel: 'Model',
        cfgEmbeddingModelPlaceholder: 'e.g. BAAI/bge-m3',
        cfgEmbeddingDimensions: 'Dimensions',
        cfgEmbeddingDimensionsHint: '0 uses the provider default; set a positive value to match the model output.',
        cfgEmbeddingBatchSize: 'Batch size',
        cfgEmbeddingBatchSizeHint: '1–64 chunks per request.',
        cfgEmbeddingTimeout: 'Timeout (ms)',
        cfgEmbeddingTimeoutHint: '1000–120000 ms.',
        cfgSaveEmbedding: 'Save vector search settings',
        cfgEmbeddingSaved: 'Vector search settings saved.',
        cfgEmbeddingTestHint: 'The test uses the saved settings and key; save changes first.',
        cfgEmbeddingKeyLabel: 'Embedding API Key',
        cfgEmbeddingKeyPlaceholder: 'Enter API key (never shown again)',
        cfgEmbeddingKeyPlaceholderConfigured: 'Saved; leave blank to keep it',
        cfgKeyStatusConfigured: 'API Key configured · source: {source} · masked: {masked}',
        cfgKeyNotConfigured: 'No embedding API key saved yet.',
        cfgSaveKey: 'Save key',
        cfgSavingKey: 'Saving key…',
        cfgClearKey: 'Clear key',
        cfgClearingKey: 'Clearing key…',
        cfgKeyClearConfirm: 'Clear the saved embedding API key?',
        cfgKeyClearConfirmYes: 'Clear key',
        cfgKeySaved: 'Embedding API key saved.',
        cfgKeyCleared: 'Embedding API key cleared.',
        cfgKeyEmpty: 'Enter an embedding API key.',
        cfgSaveKeyError: 'Could not save the embedding API key.',
        cfgKeyNotNeeded: 'Local full-text search does not need an API key or external service.',
        cfgTestEmbedding: 'Test embedding model',
        cfgTestingEmbedding: 'Testing…',
        cfgTestEmbeddingSuccess: 'Embedding model is available ({latency} ms, {dimensions} dimensions).',
        cfgTestEmbeddingSuccessModel: 'Embedding model “{model}” is available ({latency} ms, {dimensions} dimensions).',
        cfgVectorStatusTitle: 'Vector status',
        cfgVectorStatus: 'Vectors {vectors}/{total} · {state}',
        cfgVectorReady: 'ready',
        cfgVectorNotReady: 'not ready',
        cfgVectorDisabled: 'Vector search is off; local full-text search still works.',
        cfgVectorPending: 'Save, then select “Sync now” to generate vectors.',
        cfgVectorKeyMissing: 'Save an embedding API key before syncing vectors (or provide it via environment variables/config).',
        cfgVectorError: 'Embedding error: {error}',
        cfgVectorReadyHint: 'Vector search is ready; switch to Semantic in the knowledge base header.',
        cfgPrivacyTitle: 'Privacy and data flow',
        cfgPrivacyChunks: 'When vector search is enabled, note and Markdown chunk text — and search queries used in Semantic mode — are sent to the embedding Base URL you configure. Vectors are stored in the local index; no remote vector database is used.',
        cfgPrivacyLocal: 'Local full-text search runs entirely on this machine and sends nothing to ima or external services; it needs no API key.',
        cfgPrivacyKey: 'The embedding API key is stored in the DSH credential store and is never shown in full.',
        cfgSavedReloading: 'Saved. The plugin is reloading…',
        cfgSavedReloadFailed: 'Saved, but the plugin did not respond after reloading. Retry loading the status.',
        cfgRetryReload: 'Retry loading status',
        cfgReloadingStatus: 'Reloading plugin status…',
        kbAddToggle: 'Find and add knowledge bases',
        kbAddHint: 'Search ima by knowledge base name, then add only the exact results you choose.',
        kbAddSearchPlaceholder: 'Search ima knowledge base names',
        kbAddSearchLabel: 'Search ima knowledge base names',
        kbAddNeedQuery: 'Enter a knowledge base name to search ima.',
        kbAddNotFound: 'No knowledge base named “{query}” was found in ima. Check the name and current account permissions.',
        kbAddAction: 'Add',
        kbAddedBadge: 'Added',
        kbAddSuccess: 'Added knowledge base “{name}”.',
        kbEmptyAdded: 'No knowledge bases added yet.',
        kbEmptyAddedHint: 'Use “Find and add knowledge bases” above to search ima and add one.',
        kbRemoveAction: 'Remove',
        kbRemoveAria: 'Remove added knowledge base “{name}”',
        kbRemoveConfirm: 'Remove knowledge base “{name}” from this plugin? Its added articles and local index data will also be removed; nothing is deleted from ima.',
        kbRemoveConfirmYes: 'Remove from plugin',
        kbRemoveSuccess: 'Removed knowledge base “{name}”.',
        docAddToggle: 'Find and add articles',
        docAddHint: 'Search by title inside this knowledge base, then add only the articles you choose.',
        docAddAllAction: 'Select all documents in this knowledge base',
        docAddAllHint: 'Select every article in this knowledge base, including subfolders, and add them to the plugin list. Folders are not added and ima content is not changed.',
        docAddAllBusy: 'Selecting all documents…',
        docAddAllSuccess: 'Selected all articles in “{name}”: {added} added, {total} in the list in total. Local sync will start shortly.',
        docAddSearchPlaceholder: 'Search ima article titles',
        docAddSearchLabel: 'Search ima article titles',
        docAddNeedQuery: 'Enter an article title to search this knowledge base.',
        docAddNotFound: 'No article titled “{query}” was found in this knowledge base. Check the title and current account permissions.',
        docAddAction: 'Add',
        docAddedBadge: 'Added',
        docAddSuccess: 'Added article “{name}”. It will start local sync shortly.',
        docEmptyAdded: 'No articles added yet.',
        docEmptyAddedHint: 'Use “Find and add articles” above to search by title and add the ones you need.',
        docRemoveAction: 'Remove',
        docRemoveAria: 'Remove added article “{name}”',
        docRemoveConfirm: 'Remove article “{name}” from this plugin? Its local index and vectors will also be removed.',
        docRemoveConfirmYes: 'Remove from plugin',
        docRemoveSuccess: 'Removed article “{name}”.',
        folderNotAddable: 'Folders cannot be added',
        docSyncSynced: 'Local sync complete',
        docSyncPending: 'Waiting for local sync',
        docSyncSkipped: 'Not indexed (preview only)',
        docSyncError: 'Local sync failed',
        docSyncMissing: 'Missing in ima',
        docVectorComplete: 'Vectorized {vectors}/{chunks}',
        docVectorPartial: 'Partly vectorized {vectors}/{chunks}',
        docVectorNone: 'Not vectorized ({vectors}/{chunks})',
        docVectorNotApplicable: 'Vectorization not applicable',
        docStatusTitle: 'Local sync: {local}. Vector status: {vector}.',
        trackedDocCount: 'Added articles: {count}',
        trackedDocCountWithTotal: 'Added articles: {count} of {total}',
        trackedIndexSummary: 'Added articles: {synced}/{total} synced locally · {vectorized} vectorized · {chunks} chunks · last sync {lastSync}',
        trackedIndexIssues: 'Pending {pending} · skipped {skipped} · failed {error} · missing {missing}',
        trackedSyncScope: 'Only added articles are synced. Remove an article to stop syncing it.',
        rebuildConfirmTracked: 'Clear and rebuild the local index for all added articles?',
        addingText: 'Adding…',
        removeTitle: 'Remove from this plugin',
        removingText: 'Removing…',
        importNoTrackedBases: 'Add a knowledge base first, then import links into it.',
        importSuccessNeedAdd: 'After ima processes them, use “Find and add articles” to add the exact articles you need.',
        uploadNoTrackedBases: 'No knowledge base has been added yet. Add one under the ima panel first.',
        configReadOnlyNote: 'This DSH composition does not allow saving credentials from the UI; configure them through cordis.patch.yml or environment variables instead.',
      },
      zh: {
        langCode: 'zh',
        navTitle: 'ima 知识库',
        title: 'ima 知识库',
        subtitle: '浏览、搜索和导入腾讯 ima 知识库中的内容。',
        statusConnected: '已连接',
        statusNotConfigured: '未配置',
        statusChecking: '检查中…',
        statusUnknown: '状态未知',
        openConfig: '打开 ima 配置',
        refresh: '刷新',
        loading: '加载中…',
        loadFailed: '加载失败',
        retry: '重试',
        dismiss: '关闭',
        close: '关闭',
        networkError: '无法连接到 DSH 主机，请重试。',
        requestFailed: '请求失败，请重试。',
        onboardingTitle: '连接你的 ima 知识库',
        onboardingDesc: '在 ima 开放平台获取 Client ID 与 API Key 后，即可在这里浏览知识库、按标题搜索并导入链接。',
        onboardingStep1: '打开 ima 开放平台，创建应用并获取 Client ID 与 API Key。',
        onboardingStep2: '点击“配置”，填写并保存到 DSH 凭据存储。',
        onboardingStep3: '回到这里开始浏览、搜索与导入。',
        onboardingLink: '前往 ima 开放平台',
        config: '配置',
        configTitle: 'ima 配置',
        kbColumnTitle: '已添加知识库',
        kbSearchPlaceholder: '搜索 ima 知识库名称',
        kbSearchLabel: '搜索 ima 知识库名称',
        search: '搜索',
        searching: '搜索中…',
        clearSearch: '清除搜索',
        kbEmptyAll: '还没有添加知识库。',
        kbEmptySearch: 'ima 中没有找到匹配的知识库。',
        loadMore: '加载更多',
        loadingMore: '加载中…',
        loadMoreError: '加载更多失败：{error}',
        contentCount: '{count} 条内容',
        contentCountOne: '{count} 条内容',
        charCount: '{count} 字符',
        charCountOne: '{count} 字符',
        selectKbPrompt: '选择左侧已添加的知识库，或从 ima 查找并添加',
        selectKbHint: '只有手动添加的知识库和文章会展示，并进入本地同步范围。',
        titleSearchPlaceholder: '搜索标题',
        titleSearchLabel: '搜索标题',
        importButton: '导入链接',
        uploadButton: '上传文件',
        uploadTarget: '上传到',
        uploadRoot: '根目录',
        uploadChange: '更换位置',
        uploadHere: '选择此目录',
        uploadBases: '可写知识库',
        uploadNoFolders: '此页没有子文件夹。',
        uploadChoose: '选择文件或将多个文件拖到这里',
        uploadHint: '点击“开始上传”后，文件会发送到腾讯 ima，请先核对目标位置。',
        uploadStart: '开始上传（{count}）',
        uploadQueued: '待上传',
        uploadReading: '正在读取文件…',
        uploadSending: '正在上传…',
        uploadTransfer: '正在传至 DSH · {percent}%',
        uploadProcessing: '正在添加到 ima…',
        uploadDone: '已上传',
        uploadRemove: '移除 {name}',
        uploadSummary: '已上传 {done}/{total} 个文件 · 失败 {failed} 个 · 待核对 {unknown} 个',
        uploadVerify: '结果未知，请先核对原目录，确认文件未入库后再重试。',
        uploadChecked: '已核对，重试',
        uploadRetry: '重试失败项（{count}）',
        uploadUnknown: '未能确认上传结果，请先查看目标目录再重试。',
        uploadTooLarge: '文件超过上传大小限制。',
        uploadEmpty: '请选择非空文件。',
        searchHint: '标题搜索只在已添加文章里匹配标题；全文和语义搜索使用本地索引。',
        searchResultsFor: '搜索“{query}”的结果',
        searchLimitNote: '最多显示 {limit} 条结果。',
        backToDirectory: '返回已添加文章',
        breadcrumbLabel: '当前位置',
        folderEmpty: '这个文件夹里还没有内容。',
        searchEmpty: '已添加文章中没有匹配的标题。',
        searchEmptyHint: '已添加文章里没有匹配的标题，请尝试其他关键词或切换搜索模式。',
        modeLabel: '搜索方式',
        modeTitle: '标题',
        modeContent: '全文',
        modeSemantic: '语义',
        contentSearchPlaceholder: '搜索笔记与 Markdown 正文',
        contentSearchLabel: '搜索全文',
        semanticSearchPlaceholder: '按语义与关键词搜索',
        semanticSearchLabel: '语义搜索',
        hintContentSearch: '在本地索引中检索笔记与 Markdown 正文；不会把内容发送给 ima 或外部服务。',
        hintSemanticSearch: '全文关键词 + 语义向量混合检索；需要先在配置页启用向量模型并同步索引。检索词会发送到所配置的 embedding Base URL。',
        searchEmptyContent: '本地索引尚未建立。',
        searchEmptyContentHint: '同步索引后即可按正文搜索笔记与 Markdown 内容。',
        searchEmptyNoMatch: '没有找到匹配的正文内容。',
        searchEmptyNoMatchHint: '可以尝试更换关键词，或切换到“标题”搜索。',
        searchEmptyUnavailableTitle: '全文检索暂不可用',
        searchEmptyUnavailableHint: '本地索引不可用；标题搜索与阅读仍可正常使用。',
        searchEmptyIndexHint: '同步索引后，即可在这里搜索笔记与 Markdown 正文。',
        switchToTitleSearch: '切换到标题搜索',
        degradedBanner: '语义检索暂不可用，已回退为本地全文检索：{reason}',
        degradedNoReason: '语义检索暂不可用，已回退为本地全文检索。',
        matchedFullText: '全文',
        matchedSemantic: '语义',
        matchedBoth: '全文+语义',
        matchedByLabel: '匹配方式：{match}',
        folderPathLabel: '所在目录：{path}',
        snippetLabel: '匹配片段',
        openResultAria: '在阅读器中打开“{title}”',
        indexTitle: '本地索引',
        indexLoading: '正在加载索引状态…',
        indexStatusError: '无法读取本地索引状态：{error}',
        indexSummary: '本地索引：已索引 {indexed} 篇 · 跳过 {skipped} 项 · {chunks} 片段 · 上次同步 {lastSync}',
        indexNextSync: '下次同步 {next}',
        indexRunning: '正在同步（{mode}）…',
        indexRunningLabel: '索引同步进行中',
        indexUnavailableGeneric: '本地索引不可用；标题搜索与阅读仍可正常使用。',
        indexUnavailable: '本地索引不可用：{error}',
        syncModeQuick: '快速同步',
        syncModeDeep: '深度同步',
        syncNow: '立即同步',
        syncDeep: '深度同步',
        syncRebuild: '重建索引',
        syncDeepHelper: '重新读取已添加文章的正文。',
        rebuildHelper: '为已添加文章重新建立本地索引。',
        syncCurrent: '仅同步当前库',
        syncHint: '只有手动添加的文章会进入本地索引和同步范围。',
        rebuildConfirm: '确认清除并重建以下范围的本地索引？{scope}',
        rebuildConfirmYes: '确认重建',
        syncStarted: '已开始索引同步（{mode}）。',
        syncAlreadyRunning: '已有同步任务在运行。',
        syncCompleteBanner: '索引同步完成：已索引 {indexed} 篇，{chunks} 个片段。',
        syncCompleteBannerErrors: '索引同步完成：已索引 {indexed} 篇，{chunks} 个片段，{errors} 篇失败。',
        syncFailedBanner: '索引同步失败：{error}',
        syncFailedUnknown: '索引同步失败，请查看 DSH 日志了解详情。',
        syncStartFailed: '无法开始索引同步：{error}',
        timeNever: '从未',
        timeUnscheduled: '未计划',
        typeFolder: '文件夹',
        typeNote: '笔记',
        typeMarkdown: 'Markdown',
        typeImage: '图片',
        typePdf: 'PDF',
        typeText: '文本文件',
        typeWord: 'Word 文档',
        typeUnknown: '类型 {type}',
        typeOther: '其他',
        unsupportedPreview: '暂不支持预览该条目',
        unsupportedDetail: '类型：{type}。你仍可以在 ima 中打开该条目查看。',
        unsupportedHint: '你仍可以在 ima 中打开该条目查看。',
        back: '返回',
        copy: '复制',
        copied: '已复制',
        copyFailed: '复制失败，请手动选择文本复制。',
        truncated: '内容过长，已截断显示。',
        imageUnavailable: '图片地址不可用。',
        fileUnavailable: '文件地址不可用。',
        imagePreview: '查看大图',
        footnotes: '脚注',
        openInNewTab: '在新标签页打开',
        pdfHint: '可在这里滚动、缩放；如果预览为空白，可在新标签页打开。',
        emptyContent: '（该条目没有文本内容。）',
        untitled: '未命名条目',
        loadingContent: '正在加载内容…',
        importTitle: '导入链接到 ima',
        importTargetLabel: '目标知识库',
        importTargetPlaceholder: '请选择目标知识库',
        importTargetLoading: '正在加载可添加内容的知识库…',
        importTargetEmpty: '没有可添加内容的知识库。',
        importTargetMore: '加载更多知识库',
        importNotAddable: '当前浏览的知识库不在可添加列表中，链接将导入上方所选目标知识库。',
        importUrlsLabel: '链接（每行一个）',
        importUrlsPlaceholder: '每行一个链接，例如 https://example.com/article',
        importNote: '此操作会向 ima 知识库添加内容（写操作），导入的链接会出现在所选知识库的根目录。',
        importCancel: '取消',
        importSubmit: '导入',
        importSubmitting: '导入中…',
        importSuccess: '已提交导入请求（{count} 个链接），链接位于目标知识库根目录。',
        importSuccessOne: '已提交导入请求（{count} 个链接），链接位于目标知识库根目录。',
        importErrEmpty: '请至少输入一个链接。',
        importErrLimit: '一次最多导入 10 个链接（当前 {count} 个）。',
        importErrScheme: '第 {line} 行不是有效的 http/https 链接。',
        importErrDuplicate: '存在重复链接：{url}',
        importErrTarget: '请选择目标知识库。',
        configSummaryConfigured: '已配置',
        configSummaryNotConfigured: '未配置',
        configSummaryChecking: '正在检查配置…',
        configStatusError: '无法读取配置状态。',
        fieldClientId: 'Client ID',
        fieldApiKey: 'API Key',
        fieldConfigured: '已配置',
        fieldNotConfigured: '未配置',
        sourceCredentials: 'DSH 凭据存储',
        sourceConfig: 'cordis.patch.yml',
        sourceEnv: '环境变量',
        sourceFile: '~/.config/ima',
        sourceNone: '未配置',
        sourceMixed: '多个来源',
        fieldSource: '来源：{source}',
        maskedHint: '当前 Client ID：{masked}',
        fieldAlreadyConfigured: '已配置，留空保持不变',
        placeholderClientId: '输入 Client ID',
        placeholderApiKey: '输入 API Key',
        showApiKey: '显示 API Key',
        hideApiKey: '隐藏 API Key',
        save: '保存',
        saving: '保存中…',
        saveSuccess: '已保存到 DSH 凭据存储。',
        testConnection: '测试连接',
        testing: '测试中…',
        testSuccess: '连接正常（{latency} ms）。',
        testUnreachable: '无法连接到 ima 服务，请检查凭据与网络。',
        clearSaved: '清除已保存凭据',
        clearing: '清除中…',
        clearConfirmPrompt: '确定清除 DSH 凭据存储中的 ima 凭据吗？',
        clearConfirm: '确认清除',
        cancel: '取消',
        cleared: '已清除 DSH 凭据存储中的凭据。',
        configWhereTitle: '在哪里获取凭据？',
        configWhereBody: '在 ima 开放平台创建应用，获取 Client ID 与 API Key。',
        configWhereLink: 'ima 开放平台',
        configStorageNote: '凭据保存在 DSH 凭据存储中，不会写入仓库或配置文件；API Key 不会在界面中回显。',
        configPrecedence: '读取优先级：DSH 凭据存储 > cordis.patch.yml > 环境变量 > ~/.config/ima。',
        cfgCredentialsSection: 'ima 凭据',
        cfgSyncSection: '本地索引与同步',
        cfgSyncFormLabel: '索引与同步设置',
        cfgSyncEnabled: '开启自动同步',
        cfgSyncEnabledHint: 'DSH 运行期间通过轻量心跳同步新增、删除与元数据变化的条目；深度同步会重新读取全部文档正文。心跳仅在 DSH 运行时执行，索引保存在本机。',
        cfgSyncInterval: '同步间隔（分钟）',
        cfgSyncIntervalHint: '5–1440 分钟。',
        cfgSyncNow: '立即同步',
        cfgSyncing: '同步中…',
        cfgSyncStarted: '已开始索引同步。',
        cfgDeepInterval: '深度同步间隔（小时）',
        cfgDeepIntervalHint: '0–168 小时；0 表示仅手动深度同步。',
        cfgIndexDir: '索引位置：{dir}',
        cfgIndexStatsLabel: '索引状态',
        cfgIndexStats: '已索引 {indexed} 篇 · 跳过 {skipped} 项 · 失败 {errors} 篇 · 片段 {chunks}',
        cfgIndexLastSyncLabel: '上次同步',
        cfgIndexNextSyncLabel: '下次同步',
        cfgNextSyncOff: '自动同步已关闭',
        cfgIndexLastErrorLabel: '上次同步错误',
        cfgSaveSync: '保存索引与同步设置',
        cfgSyncSaved: '索引与同步设置已保存。',
        cfgEmbeddingSection: '向量检索（可选）',
        cfgEmbeddingFormLabel: '向量检索设置',
        cfgEmbeddingEnabled: '启用向量检索（embedding）',
        cfgEmbeddingBaseUrl: 'Base URL',
        cfgEmbeddingBaseUrlPlaceholder: 'https://api.siliconflow.cn/v1',
        cfgEmbeddingBaseUrlExample: '示例：SiliconFlow https://api.siliconflow.cn/v1（BAAI/bge-m3）；DashScope https://dashscope.aliyuncs.com/compatible-mode/v1（text-embedding-v4）；Ollama http://127.0.0.1:11434/v1。使用 https，或仅限本机回环地址的 http。',
        cfgEmbeddingModel: '模型',
        cfgEmbeddingModelPlaceholder: '例如 BAAI/bge-m3',
        cfgEmbeddingDimensions: '维度',
        cfgEmbeddingDimensionsHint: '0 表示使用服务默认值；也可填写与模型输出一致的维度。',
        cfgEmbeddingBatchSize: '批量大小',
        cfgEmbeddingBatchSizeHint: '每次请求 1–64 个片段。',
        cfgEmbeddingTimeout: '超时（毫秒）',
        cfgEmbeddingTimeoutHint: '1000–120000 毫秒。',
        cfgSaveEmbedding: '保存向量检索设置',
        cfgEmbeddingSaved: '向量检索设置已保存。',
        cfgEmbeddingTestHint: '测试使用已保存的设置与密钥，请先保存修改。',
        cfgEmbeddingKeyLabel: '向量模型 API Key',
        cfgEmbeddingKeyPlaceholder: '输入 API Key（保存后不再回显）',
        cfgEmbeddingKeyPlaceholderConfigured: '已保存，留空保持不变',
        cfgKeyStatusConfigured: 'API Key 已配置 · 来源：{source} · 掩码：{masked}',
        cfgKeyNotConfigured: '尚未保存向量模型 API Key。',
        cfgSaveKey: '保存密钥',
        cfgSavingKey: '保存密钥中…',
        cfgClearKey: '清除密钥',
        cfgClearingKey: '清除密钥中…',
        cfgKeyClearConfirm: '确定清除已保存的向量模型 API Key 吗？',
        cfgKeyClearConfirmYes: '确认清除',
        cfgKeySaved: '向量模型 API Key 已保存。',
        cfgKeyCleared: '向量模型 API Key 已清除。',
        cfgKeyEmpty: '请输入向量模型 API Key。',
        cfgSaveKeyError: '保存向量模型 API Key 失败。',
        cfgKeyNotNeeded: '本地全文检索不需要 API Key，也不依赖外部服务。',
        cfgTestEmbedding: '测试向量模型',
        cfgTestingEmbedding: '测试中…',
        cfgTestEmbeddingSuccess: '向量模型可用（{latency} ms，{dimensions} 维）。',
        cfgTestEmbeddingSuccessModel: '向量模型“{model}”可用（{latency} ms，{dimensions} 维）。',
        cfgVectorStatusTitle: '向量状态',
        cfgVectorStatus: '向量 {vectors}/{total} · {state}',
        cfgVectorReady: '已就绪',
        cfgVectorNotReady: '未就绪',
        cfgVectorDisabled: '向量检索未启用；本地全文检索仍可正常使用。',
        cfgVectorPending: '保存后点击“立即同步”生成向量。',
        cfgVectorKeyMissing: '生成向量前请先保存向量模型 API Key（或通过环境变量/配置提供）。',
        cfgVectorError: '向量生成错误：{error}',
        cfgVectorReadyHint: '向量检索已就绪；可在知识库标题栏切换到“语义”搜索。',
        cfgPrivacyTitle: '隐私与数据流',
        cfgPrivacyChunks: '启用向量检索后，笔记与 Markdown 的分块正文，以及“语义”模式下的检索词，都会发送到你所配置的 embedding Base URL；向量保存在本地索引中，不使用远程数据库。',
        cfgPrivacyLocal: '本地全文检索完全在本机运行，不会把内容发送给 ima 或外部服务，也不需要 API Key。',
        cfgPrivacyKey: '向量模型 API Key 保存在 DSH 凭据存储中，不会在界面中完整回显。',
        cfgSavedReloading: '已保存，插件正在重新加载…',
        cfgSavedReloadFailed: '已保存，但插件重载后暂未响应，请重试刷新状态。',
        cfgRetryReload: '重试加载状态',
        cfgReloadingStatus: '正在重新加载插件状态…',
        kbAddToggle: '查找并添加知识库',
        kbAddHint: '按知识库名称搜索 ima，只添加你确认需要的结果。',
        kbAddSearchPlaceholder: '搜索 ima 知识库名称',
        kbAddSearchLabel: '搜索 ima 知识库名称',
        kbAddNeedQuery: '请输入知识库名称再搜索 ima。',
        kbAddNotFound: 'ima 中没有找到名为“{query}”的知识库，请检查名称和当前账号权限。',
        kbAddAction: '添加',
        kbAddedBadge: '已添加',
        kbAddSuccess: '已添加知识库“{name}”。',
        kbEmptyAdded: '还没有添加知识库。',
        kbEmptyAddedHint: '使用上方“查找并添加知识库”，搜索 ima 并添加需要的知识库。',
        kbRemoveAction: '移除',
        kbRemoveAria: '移除已添加的知识库“{name}”',
        kbRemoveConfirm: '从插件中移除知识库“{name}”？它已添加的文章和本地索引数据也会被移除，但不会删除 ima 云端内容。',
        kbRemoveConfirmYes: '从插件移除',
        kbRemoveSuccess: '已移除知识库“{name}”。',
        docAddToggle: '查找并添加文章',
        docAddHint: '在该知识库内按标题搜索，只添加你确认需要的文章。',
        docAddAllAction: '全选当前知识库全部文档',
        docAddAllHint: '全选当前知识库（含子文件夹）的全部文章并加入插件列表；文件夹本身不会添加，也不会修改 ima 云端内容。',
        docAddAllBusy: '正在全选全部文档…',
        docAddAllSuccess: '已全选知识库“{name}”的全部文章：本次新增 {added} 篇，共 {total} 篇已加入列表；稍后会开始本地同步。',
        docAddSearchPlaceholder: '搜索 ima 文章标题',
        docAddSearchLabel: '搜索 ima 文章标题',
        docAddNeedQuery: '请输入文章标题再搜索该知识库。',
        docAddNotFound: '该知识库中没有找到标题为“{query}”的文章，请检查标题和当前账号权限。',
        docAddAction: '添加',
        docAddedBadge: '已添加',
        docAddSuccess: '已添加文章“{name}”，稍后会开始本地同步。',
        docEmptyAdded: '还没有添加文章。',
        docEmptyAddedHint: '使用上方“查找并添加文章”，按标题搜索并添加需要的文章。',
        docRemoveAction: '移除',
        docRemoveAria: '移除已添加的文章“{name}”',
        docRemoveConfirm: '从插件中移除文章“{name}”？它的本地索引和向量也会被移除。',
        docRemoveConfirmYes: '从插件移除',
        docRemoveSuccess: '已移除文章“{name}”。',
        folderNotAddable: '文件夹不可添加',
        docSyncSynced: '本地已同步',
        docSyncPending: '等待本地同步',
        docSyncSkipped: '不进入本地索引（仅预览）',
        docSyncError: '本地同步失败',
        docSyncMissing: 'ima 中已找不到',
        docVectorComplete: '已向量化 {vectors}/{chunks}',
        docVectorPartial: '部分向量化 {vectors}/{chunks}',
        docVectorNone: '未向量化（{vectors}/{chunks}）',
        docVectorNotApplicable: '不参与向量化',
        docStatusTitle: '本地同步：{local}。向量状态：{vector}。',
        trackedDocCount: '已添加文章：{count} 篇',
        trackedDocCountWithTotal: '已添加文章：{count} 篇 / 共 {total} 篇',
        trackedIndexSummary: '已添加文章：本地已同步 {synced}/{total} · 已向量化 {vectorized} 篇 · {chunks} 个片段 · 上次同步 {lastSync}',
        trackedIndexIssues: '待同步 {pending} · 跳过 {skipped} · 失败 {error} · 缺失 {missing}',
        trackedSyncScope: '只有已添加文章会同步；移除文章后不再同步。',
        rebuildConfirmTracked: '确认清除并重建所有已添加文章的本地索引？',
        addingText: '添加中…',
        removeTitle: '从插件中移除',
        removingText: '移除中…',
        importNoTrackedBases: '请先添加知识库，再向其中导入链接。',
        importSuccessNeedAdd: 'ima 处理完成后，请使用“查找并添加文章”添加你需要的文章。',
        uploadNoTrackedBases: '还没有添加知识库，请先在 ima 面板中查找并添加。',
        configReadOnlyNote: '当前 DSH 组合不支持从界面保存凭据，请通过 cordis.patch.yml 或环境变量配置。',
      },
    };

    function tr(t, key, vars) {
      let text = t(key);
      if (typeof text !== 'string') text = key;
      if (vars) {
        for (const name of Object.keys(vars)) {
          text = text.split('{' + name + '}').join(String(vars[name]));
        }
      }
      return text;
    }

    function formatCount(t, count, oneKey, manyKey) {
      return tr(t, count === 1 ? oneKey : manyKey, { count });
    }

    function btn(base, disabled) {
      return disabled ? { ...base, opacity: 0.55, cursor: 'not-allowed' } : base;
    }

    function shorten(text, max) {
      const value = String(text == null ? '' : text);
      return value.length > max ? value.slice(0, max - 1) + '…' : value;
    }

    class RequestError extends Error {
      constructor(message, network) {
        super(message);
        this.name = 'RequestError';
        this.network = !!network;
      }
    }

    async function post(action, params) {
      let response;
      try {
        response = await fetch(API_PATH, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action, ...(params || {}) }),
        });
      } catch (err) {
        throw new RequestError('', true);
      }
      let data = null;
      let parsed = true;
      try {
        data = await response.json();
      } catch (err) {
        parsed = false;
        data = null;
      }
      if (!response.ok || !data || data.ok !== true) {
        const message = data && typeof data.error === 'string' && data.error.trim() ? data.error : '';
        if (message) throw new RequestError(message, false);
        throw new RequestError('', response.ok && !parsed);
      }
      return data;
    }

    function englishHostError(message) {
      const m = String(message || '').trim();
      let hit;
      // Credentials
      if ((hit = m.match(/^未配置 ima 凭证：缺少 (Client ID|API Key)。/))) return `ima credentials are not configured: missing ${hit[1]}. Open Configure and save a Client ID and API key.`;
      if (/^插件内部错误/.test(m)) return 'Internal plugin error. Please try again; if it persists, check the DSH logs.';
      if (/^当前 DSH 组合不支持从界面保存插件配置/.test(m)) return 'This DSH setup does not allow saving plugin configuration from the UI. Edit the config in cordis.patch.yml and restart DSH.';
      if (/^当前 DSH 组合不支持写入凭据存储/.test(m)) {
        if (/向量|embedding/i.test(m)) return 'This DSH setup does not support saving the embedding API key. Use the IMA_EMBEDDING_API_KEY environment variable or the credentials file instead.';
        return 'This DSH setup does not support saving credentials. Use cordis.patch.yml, environment variables, or ~/.config/ima instead.';
      }
      if (/^当前 DSH 组合没有可清除/.test(m)) return 'There are no saved credentials to clear.';
      if (/^保存凭据失败/.test(m)) return 'Failed to save credentials.';
      if (/^清除凭据失败/.test(m)) return 'Failed to clear credentials.';
      // Local index
      if (/node:sqlite|不支持 node:sqlite/.test(m)) return 'This Node runtime does not support the built-in node:sqlite module, so the local index is unavailable. Title search and the reader still work.';
      if (/本地索引版本不兼容|索引版本不兼容/.test(m)) return 'The local index has an incompatible schema version. Rebuild the index or check the DSH logs.';
      if (/无法打开本地索引数据库/.test(m)) return 'Could not open the local index database. Check the index directory and DSH logs.';
      if (/无法创建本地索引目录/.test(m)) return 'Could not create the local index directory. Check permissions for the index directory.';
      if (/^(?:本地|全文)?索引.*(?:不可用|无法使用|不可读)|^本地索引不可用/.test(m)) return 'The local index is unavailable. Title search and the reader still work; check the local index directory and DSH logs.';
      if (/^(?:本地)?索引尚未建立|^本地索引为空|^尚未建立本地索引/.test(m)) return 'The local index has not been built yet. Run a sync first.';
      if (/^(?:本地)?索引.*(?:读取|查询|搜索)失败|^全文检索失败|^全文搜索失败/.test(m)) return 'Full-text search failed. Please try again.';
      if (/^本地索引为空[：:]/.test(m)) return 'The local index is empty. Run a sync first.';
      // Vector search fallbacks and readiness
      if (/^向量检索未启用，已回退到本地全文检索/.test(m)) return 'Vector search is not enabled; showing full-text results instead.';
      if (/^当前向量模型尚未生成向量，已回退到本地全文检索/.test(m)) return 'No vectors have been generated for the current embedding model yet; showing full-text results instead.';
      if (/^向量检索已启用，但缺少 Base URL 或模型名/.test(m)) return 'Vector search is enabled but the Base URL or model is missing. Complete it on the configuration page.';
      if ((hit = m.match(/^向量检索失败，已回退到本地全文检索[：:]\s*(.*)$/s))) return `Semantic search failed and fell back to local full-text search: ${englishHostError(hit[1])}`;
      if ((hit = m.match(/^本地全文检索失败[：:]\s*(.*)$/s))) return `Full-text search failed: ${englishHostError(hit[1])}`;
      if (/^向量模型未返回查询向量/.test(m)) return 'The embedding provider did not return a query vector.';
      if (/^本地索引中没有匹配/.test(m)) return 'No matching body content was found in the local index.';
      if ((hit = m.match(/^有 (\d+) 个文档上次同步失败/))) return `${hit[1]} document(s) failed to sync last time; try syncing again later. Indexed content is still searchable.`;
      // Tracked knowledge bases and articles
      if (/^未找到知识库/.test(m)) return `Knowledge base not found. Check the ID, access permissions, and whether it still exists. (${m})`;
      if (/^未找到文章/.test(m)) return `Article not found. Check the ID, access permissions, and whether it still exists. (${m})`;
      if (/未在知识库.*找到该文章/.test(m)) return 'The article was not found in this knowledge base. Check its ID, permissions, or whether it still exists.';
      if (/请先添加目标知识库/.test(m)) return 'Add the target knowledge base first, then add articles from it.';
      if (/仅支持添加文章/.test(m)) return 'Only articles can be added; folders are not supported.';
      if (/未找到或无权访问指定知识库/.test(m)) return 'One or more knowledge bases were not found or are not accessible.';
      if ((hit = m.match(/^添加知识库失败[：:]\s*(.*)$/s))) return `Failed to add the knowledge base: ${englishHostError(hit[1])}`;
      if ((hit = m.match(/^移除知识库失败[：:]\s*(.*)$/s))) return `Failed to remove the knowledge base: ${englishHostError(hit[1])}`;
      if ((hit = m.match(/^添加文章失败[：:]\s*(.*)$/s))) return `Failed to add the article: ${englishHostError(hit[1])}`;
      if ((hit = m.match(/^移除文章失败[：:]\s*(.*)$/s))) return `Failed to remove the article: ${englishHostError(hit[1])}`;
      if ((hit = m.match(/^查看已添加知识库失败[：:]\s*(.*)$/s))) return `Failed to read saved knowledge bases: ${englishHostError(hit[1])}`;
      // Sync
      if ((hit = m.match(/^同步完成，但有 (\d+) 篇已添加文章未完成本地同步[：:]\s*(.*)$/s))) return `Sync finished with ${hit[1]} added article(s) not synced locally: ${englishHostError(hit[2])}`;
      if ((hit = m.match(/^同步完成，但有 (\d+) 个文档失败[：:]\s*(.*)$/s))) return `Sync finished with ${hit[1]} failed document(s): ${englishHostError(hit[2])}`;
      if (/同步.*(?:已在运行|正在运行|进行中|已在进行)|^(?:已有|存在).*同步任务/.test(m)) return 'A sync is already running. Waiting for it to finish.';
      if (/^(?:启动|开始)同步失败|^无法(?:启动|开始)同步/.test(m)) return 'Could not start the sync. Please try again.';
      if ((hit = m.match(/^同步失败[：:]\s*(.*)$/s))) return `Sync failed: ${englishHostError(hit[1])}`;
      // Settings validation (specific fields first; generic field rules at the end of this block)
      if (/^参数错误：.*syncIntervalMinutes/.test(m)) return 'Sync interval must be an integer from 5 to 1440 minutes.';
      if (/^参数错误：.*deepSyncHours/.test(m)) return 'Deep sync interval must be an integer from 0 to 168 hours.';
      if (/^参数错误：.*embedding\.dimensions/.test(m)) return 'Embedding dimensions must be an integer from 0 to 8192.';
      if (/^参数错误：.*embedding\.batchSize/.test(m)) return 'Embedding batch size must be an integer from 1 to 64.';
      if (/^参数错误：.*embedding\.timeoutMs/.test(m)) return 'Embedding timeout must be an integer from 1000 to 120000 ms.';
      if (/^参数错误：.*embedding\.baseUrl 必须是合法的/.test(m)) return 'Embedding Base URL must be a valid http(s) URL.';
      if (/^参数错误：.*embedding\.baseUrl 只支持/.test(m)) return 'Embedding Base URL must use https, or http only for a loopback address (localhost / 127.0.0.1 / [::1]).';
      if (/^参数错误：.*启用向量检索时必须填写 embedding\.baseUrl/.test(m)) return 'Enter an embedding Base URL to enable vector search.';
      if (/^参数错误：.*启用向量检索时必须填写 embedding\.model/.test(m)) return 'Enter an embedding model to enable vector search.';
      if (/^参数错误：.*embedding 不接受字段/.test(m)) return 'The embedding API key cannot be sent as a setting. Use Save key in the vector search section instead.';
      if (/^参数错误：.*至少提供一个要保存的设置字段/.test(m)) return 'No settings were provided to save.';
      if (/^参数错误：.*embedding\.baseUrl/.test(m)) return 'Check the embedding Base URL. It must be required when enabled, a valid http(s) URL, and https or a loopback http address.';
      if (/^参数错误：.*embedding\.model/.test(m)) return 'Check the embedding model name. It is required when vector search is enabled.';
      if (/^参数错误：.*embedding/.test(m)) return 'Invalid embedding settings. Check the Base URL, model, dimensions, batch size, and timeout.';
      // Search queries
      if (/^参数错误：.*query.*(?:不能为空|为空|缺少)/.test(m) || /(?:搜索关键词|搜索词).*(?:不能为空|为空)/.test(m)) return 'Enter a search query.';
      if (/^参数错误：.*query.*(?:200|长度|过长|超过)/.test(m) || /(?:搜索关键词|搜索词).*(?:200|长度|过长|超过)/.test(m)) return 'The search query must be at most 200 characters.';
      if (/^参数错误：.*mode 必须是 quick 或 deep/.test(m)) return 'Invalid sync mode.';
      if (/^参数错误：.*mode 必须/.test(m)) return 'Invalid search mode.';
      if (/^参数错误：.*limit 必须/.test(m)) return 'Limit must be between 1 and 50.';
      if ((hit = m.match(/^参数错误：缺少必填参数 ([A-Za-z0-9_.]+)/))) return `Missing required parameter: ${hit[1]}.`;
      if ((hit = m.match(/^参数错误：([A-Za-z0-9_.]+) 必须在 (\d+) 到 (\d+) 之间/))) return `${hit[1]} must be between ${hit[2]} and ${hit[3]}.`;
      if ((hit = m.match(/^参数错误：([A-Za-z0-9_.]+) 必须是整数/))) return `${hit[1]} must be an integer.`;
      if ((hit = m.match(/^参数错误：([A-Za-z0-9_.]+) 必须是字符串/))) return `${hit[1]} must be a string.`;
      if ((hit = m.match(/^参数错误：([A-Za-z0-9_.]+) 必须是布尔/))) return `${hit[1]} must be true or false.`;
      if ((hit = m.match(/^参数错误：([A-Za-z0-9_.]+) 不能为空/))) return `${hit[1]} must not be empty.`;
      if (/^参数错误：apiKey (?:不能为空|为空)/.test(m)) return 'Enter an API key.';
      if (/^参数错误：clientId (?:不能为空|为空)/.test(m)) return 'Enter a Client ID.';
      if (/^参数错误：未知参数/.test(m)) return 'Invalid settings: an unknown parameter was rejected.';
      // Embedding key
      if (/(?:向量|embedding).*(?:apiKey|API Key|密钥)|(?:apiKey|API Key).*(?:向量|embedding)/i.test(m) && /(?:不能为空|为空|缺少|必填)/.test(m)) return 'Enter an embedding API key.';
      if (/^保存向量 API Key 失败/.test(m)) return 'Failed to save the embedding API key.';
      if (/^清除向量 API Key 失败/.test(m)) return 'Failed to clear the embedding API key.';
      if (/^(?:保存|写入|设置|更新).*(?:向量|embedding).*(?:Key|密钥|凭据).*失败/.test(m)) return 'Failed to save the embedding API key.';
      if (/^(?:清除|删除|移除).*(?:向量|embedding).*(?:Key|密钥|凭据).*失败/.test(m)) return 'Failed to clear the embedding API key.';
      if (/^读取.*(?:向量|embedding).*(?:Key|密钥).*失败/.test(m)) return 'Failed to read the embedding API key status.';
      if (/未配置.*(?:向量|embedding).*(?:apiKey|API Key|密钥)/i.test(m)) return 'No embedding API key is configured.';
      // Embedding test / provider requests
      if (/向量模型未配置|未配置向量模型|^请先配置.*(?:向量模型|embedding)/.test(m)) return 'Configure and save the embedding Base URL and model first.';
      if (/向量模型 Base URL 不安全/.test(m)) return 'The embedding Base URL is not allowed. Use https, or http only for a loopback address (localhost / 127.0.0.1 / [::1]).';
      if (/^(?:测试向量模型失败|向量模型|向量服务|向量接口|向量请求|向量化|embedding\b|无法连接向量模型|无法连接.*(?:embedding|向量)|(?:向量|embedding).*(?:请求|调用|测试).*(?:失败|错误|超时))/i.test(m)) {
        if (/超时|timeout/i.test(m)) return 'The embedding request timed out. Check the Base URL and network, or increase the timeout.';
        if (/429|限流|频率|rate/i.test(m)) return 'The embedding provider rate-limited the request (429). Try again later.';
        if (/401|403|鉴权|认证|未授权|无效.*(?:Key|密钥)|(?:Key|密钥).*无效/i.test(m)) return 'The embedding provider rejected the API key. Check the saved key.';
        if (/404|not found|不存在/i.test(m)) return 'The embedding endpoint or model was not found. Check the Base URL and model.';
        if (/无法连接|连接失败|网络|ECONN|ENOTFOUND|fetch failed/i.test(m)) return 'Could not reach the embedding provider. Check the Base URL and network.';
        if (/维度|dimension/i.test(m)) return 'The embedding provider returned vectors with unexpected dimensions.';
        if (/返回|响应|JSON|格式|解析/.test(m)) return 'The embedding provider returned an invalid response.';
        if (/HTTP 5\d\d|HTTP [5]\d\d/.test(m)) return 'The embedding provider returned a server error. Try again later.';
        return 'The embedding model is unavailable. Check the Base URL, model, and API key.';
      }
      // Settings read/save errors
      if ((hit = m.match(/^保存配置失败[：:]\s*(.*)$/s))) return `Failed to save the plugin configuration: ${englishHostError(hit[1])}`;
      if (/^保存配置失败/.test(m)) return 'Failed to save the plugin configuration.';
      if (/^读取配置失败/.test(m)) return 'Failed to read the plugin configuration.';
      if (/^读取本地索引状态失败|^获取索引状态失败/.test(m)) return 'Failed to read the local index status.';
      // ima upstream / files
      if ((hit = m.match(/^读取 ima 文件超时（(\d+) 秒）/))) return `Reading the ima file timed out after ${hit[1]} seconds. Please try again.`;
      if (/^读取 ima 文件失败/.test(m)) return 'Failed to read the ima file. Please try again.';
      if (/^ima 未返回可读取的文件地址/.test(m)) return 'ima did not return a downloadable file URL. Refresh and try again.';
      if (/^ima 未返回可显示的图片地址/.test(m)) return 'ima did not return a displayable image URL. Refresh and try again.';
      if ((hit = m.match(/^ima 接口错误 (\[[^\]]+\]) ([^：]+)：(.*)$/s))) return `ima API error ${hit[1]} at ${hit[2]}: ${hit[3]}`;
      if ((hit = m.match(/^ima 接口错误 (\[[^\]]+\]) ([^：]+)$/))) return `ima API error ${hit[1]} at ${hit[2]}.`;
      if (/^参数错误：请至少填写 Client ID 或 API Key 中的一项/.test(m)) return 'Enter at least a Client ID or an API key.';
      if (/^参数错误：/.test(m)) return `Invalid parameter: ${m.replace(/^参数错误：/, '')}`;
      if ((hit = m.match(/^未知操作：(.*)$/))) return `Unknown action: ${hit[1]}`;
      if (/^缺少 action 参数/.test(m)) return 'Missing action parameter.';
      if (/^请求体必须是/.test(m)) return 'Invalid request body.';
      if (/^不支持的请求方法/.test(m)) return 'Method not allowed.';
      return message;
    }

    function errorText(err, t) {
      if (err && err.network) return t('networkError');
      if (err && typeof err.message === 'string' && err.message.trim()) {
        return localizeHostMessage(err.message, t);
      }
      return t('requestFailed');
    }

    function localizeHostMessage(message, t) {
      const m = String(message == null ? '' : message).trim();
      if (!m) return '';
      return t('langCode') === 'en' ? englishHostError(m) : m;
    }

    function sleep(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }

    function indexCounts(index) {
      const docs = (index && index.docs) || {};
      return {
        indexed: typeof docs.indexed === 'number' && isFinite(docs.indexed) ? docs.indexed : 0,
        skipped: typeof docs.skipped === 'number' && isFinite(docs.skipped) ? docs.skipped : 0,
        errors: typeof docs.error === 'number' && isFinite(docs.error) ? docs.error : 0,
        total: typeof docs.total === 'number' && isFinite(docs.total) ? docs.total : 0,
        chunks: index && typeof index.chunks === 'number' && isFinite(index.chunks) ? index.chunks : 0,
      };
    }

    function defaultSearchMode(index) {
      if (index && index.available === false) return 'title';
      return indexCounts(index).indexed > 0 ? 'content' : 'title';
    }

    function embeddingReady(index) {
      return !!(index && index.embedding && index.embedding.ready === true);
    }

    function syncModeLabel(mode, t) {
      return mode === 'deep' ? t('syncModeDeep') : t('syncModeQuick');
    }

    function indexUnavailableText(index, t) {
      const raw = index && typeof index.error === 'string' ? index.error.trim() : '';
      if (!raw) return t('indexUnavailableGeneric');
      if (t('langCode') === 'en') {
        const localized = englishHostError(raw);
        if (/^(?:The local index is unavailable|Local index unavailable)/.test(localized)) return localized;
        return tr(t, 'indexUnavailable', { error: localized });
      }
      return tr(t, 'indexUnavailable', { error: raw });
    }

    function formatTimestamp(value, t) {
      if (typeof value !== 'number' || !isFinite(value) || value <= 0) return t('timeNever');
      const date = new Date(value);
      if (isNaN(date.getTime())) return t('timeNever');
      try {
        return date.toLocaleString(t('langCode') === 'en' ? 'en-US' : 'zh-CN', {
          year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
        });
      } catch (err) {
        return date.toLocaleString();
      }
    }

    // Next-sync display: null/undefined means "not scheduled"; an invalid non-null value shows "—".
    function formatNextTimestamp(value, t) {
      if (value == null) return null;
      if (typeof value !== 'number' || !isFinite(value) || value <= 0) return '—';
      const date = new Date(value);
      if (isNaN(date.getTime())) return '—';
      return formatTimestamp(value, t);
    }

    function searchModeMeta(mode, t) {
      if (mode === 'content') {
        return {
          hint: t('hintContentSearch'),
          placeholder: t('contentSearchPlaceholder'),
          label: t('contentSearchLabel'),
          emptyTitle: t('searchEmptyContent'),
          emptyHint: t('searchEmptyContentHint'),
        };
      }
      if (mode === 'semantic') {
        return {
          hint: t('hintSemanticSearch'),
          placeholder: t('semanticSearchPlaceholder'),
          label: t('semanticSearchLabel'),
          emptyTitle: t('searchEmptyContent'),
          emptyHint: t('searchEmptyContentHint'),
        };
      }
      return {
        hint: t('searchHint'),
        placeholder: t('titleSearchPlaceholder'),
        label: t('titleSearchLabel'),
        emptyTitle: t('searchEmpty'),
        emptyHint: t('searchEmptyHint'),
      };
    }

    function matchedByBadge(matchedBy, t) {
      const list = Array.isArray(matchedBy) ? matchedBy : [];
      const hasBm25 = list.indexOf('bm25') !== -1;
      const hasVector = list.indexOf('vector') !== -1;
      if (hasBm25 && hasVector) return t('matchedBoth');
      if (hasVector) return t('matchedSemantic');
      if (hasBm25) return t('matchedFullText');
      return '';
    }

    function normalizeContentItem(raw) {
      if (!raw || raw.mediaId == null || String(raw.mediaId) === '') return null;
      return {
        id: String(raw.mediaId),
        mediaId: String(raw.mediaId),
        title: typeof raw.title === 'string' ? raw.title : '',
        type: raw.type,
        parentFolderId: raw.parentFolderId,
        path: typeof raw.path === 'string' ? raw.path : '',
        snippet: typeof raw.snippet === 'string' ? raw.snippet : '',
        matchedBy: Array.isArray(raw.matchedBy) ? raw.matchedBy : [],
        knowledgeBaseId: raw.knowledgeBaseId,
        knowledgeBaseName: raw.knowledgeBaseName,
        score: raw.score,
      };
    }

    function parseIntStrict(raw) {
      const value = String(raw == null ? '' : raw).trim();
      if (!/^-?\d+$/.test(value)) return null;
      const parsed = Number(value);
      return Number.isSafeInteger(parsed) ? parsed : null;
    }

    function numberOrRaw(raw) {
      const parsed = parseIntStrict(raw);
      return parsed === null ? String(raw == null ? '' : raw).trim() : parsed;
    }

    function formFromSettings(data) {
      const settings = (data && data.settings) || {};
      const index = (data && data.index) || {};
      const embedding = settings.embedding || {};
      const indexEmbedding = index.embedding || {};
      return {
        syncEnabled: typeof settings.syncEnabled === 'boolean' ? settings.syncEnabled : index.syncEnabled !== false,
        syncIntervalMinutes: String(typeof settings.syncIntervalMinutes === 'number' ? settings.syncIntervalMinutes : (typeof index.syncIntervalMinutes === 'number' ? index.syncIntervalMinutes : 30)),
        deepSyncHours: String(typeof settings.deepSyncHours === 'number' ? settings.deepSyncHours : (typeof index.deepSyncHours === 'number' ? index.deepSyncHours : 24)),
        embeddingEnabled: typeof embedding.enabled === 'boolean' ? embedding.enabled : indexEmbedding.enabled === true,
        baseUrl: typeof embedding.baseUrl === 'string' ? embedding.baseUrl : (typeof indexEmbedding.baseUrl === 'string' ? indexEmbedding.baseUrl : ''),
        model: typeof embedding.model === 'string' ? embedding.model : (typeof indexEmbedding.model === 'string' ? indexEmbedding.model : ''),
        dimensions: String(typeof embedding.dimensions === 'number' ? embedding.dimensions : (typeof indexEmbedding.dimensions === 'number' ? indexEmbedding.dimensions : 0)),
        batchSize: String(typeof embedding.batchSize === 'number' ? embedding.batchSize : (typeof indexEmbedding.batchSize === 'number' ? indexEmbedding.batchSize : 10)),
        timeoutMs: String(typeof embedding.timeoutMs === 'number' ? embedding.timeoutMs : (typeof indexEmbedding.timeoutMs === 'number' ? indexEmbedding.timeoutMs : 30000)),
      };
    }

    function useLocaleSnapshot(ctx) {
      const subscribe = useCallback((callback) => ctx.locale.subscribe(callback), [ctx]);
      const getSnapshot = useCallback(() => ctx.locale.getSnapshot(), [ctx]);
      useSyncExternalStore(subscribe, getSnapshot);
    }

    function mergeUnique(prev, list, append) {
      const out = append ? prev.slice() : [];
      const seen = new Set();
      for (const entry of out) {
        if (entry && entry.id != null) seen.add(String(entry.id));
      }
      for (const entry of list) {
        if (!entry) continue;
        const id = entry.id != null ? String(entry.id) : null;
        if (id !== null) {
          if (seen.has(id)) continue;
          seen.add(id);
        }
        out.push(entry);
      }
      return out;
    }

    const SOURCE_KEYS = {
      credentials: 'sourceCredentials',
      config: 'sourceConfig',
      env: 'sourceEnv',
      file: 'sourceFile',
      mixed: 'sourceMixed',
    };

    function sourceLabel(source, t) {
      if (!source) return t('sourceNone');
      const key = SOURCE_KEYS[source];
      return key ? t(key) : String(source);
    }

    function itemIconName(type) {
      if (type === 99) return 'folder';
      if (type === 11) return 'note';
      if (type === 7) return 'markdown';
      if (type === 9) return 'image';
      return 'file';
    }

    function itemTypeLabel(type, t) {
      if (type === 99) return t('typeFolder');
      if (type === 11) return t('typeNote');
      if (type === 7) return t('typeMarkdown');
      if (type === 9) return t('typeImage');
      if (type === 1) return t('typePdf');
      if (type === 3) return t('typeWord');
      if (type === 13) return t('typeText');
      if (typeof type === 'number' && isFinite(type)) return tr(t, 'typeUnknown', { type });
      return t('typeOther');
    }

    function parseImportText(text) {
      const lines = String(text || '').split(/\r?\n/);
      const urls = [];
      for (let index = 0; index < lines.length; index += 1) {
        const value = lines[index].trim();
        if (!value) continue;
        let valid = false;
        if (/^https?:\/\//i.test(value)) {
          try {
            const parsed = new URL(value);
            valid = (parsed.protocol === 'http:' || parsed.protocol === 'https:') && !!parsed.hostname;
          } catch (err) {
            valid = false;
          }
        }
        if (!valid) return { error: { key: 'importErrScheme', vars: { line: index + 1 } } };
        urls.push(value);
      }
      if (urls.length === 0) return { error: { key: 'importErrEmpty' } };
      if (urls.length > MAX_IMPORT_URLS) return { error: { key: 'importErrLimit', vars: { count: urls.length } } };
      const seen = new Set();
      for (const url of urls) {
        if (seen.has(url)) return { error: { key: 'importErrDuplicate', vars: { url: shorten(url, 80) } } };
        seen.add(url);
      }
      return { urls };
    }

    function Icon({ name, size = 18, style }) {
      const svgProps = {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
        style: { display: 'block', flexShrink: 0, ...(style || {}) },
      };
      const s = { stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' };
      switch (name) {
        case 'ima':
          return h('svg', svgProps,
            h('path', { d: 'M3.5 7.4c0-1.1.9-2 2-2h3.7c.5 0 1 .2 1.4.6l1.4 1.4h6.5c1.1 0 2 .9 2 2v7.7c0 1.1-.9 2-2 2h-13c-1.1 0-2-.9-2-2V7.4Z', ...s }),
            h('path', { d: 'M12 9.9l1.25 2.55 2.55 1.25-2.55 1.25L12 17.5l-1.25-2.55L8.2 13.7l2.55-1.25L12 9.9Z', fill: 'currentColor' }),
          );
        case 'search':
          return h('svg', svgProps,
            h('circle', { cx: 10.8, cy: 10.8, r: 6.3, ...s }),
            h('path', { d: 'M15.4 15.4 20 20', ...s }),
          );
        case 'refresh':
          return h('svg', svgProps,
            h('path', { d: 'M20.5 12a8.5 8.5 0 1 1-2.5-6', ...s }),
            h('path', { d: 'M20.5 4.5V10H15', ...s }),
          );
        case 'upload':
          return h('svg', svgProps,
            h('path', { d: 'M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4', ...s }),
          );
        case 'link':
          return h('svg', svgProps,
            h('path', { d: 'M10.5 13.5a4 4 0 0 0 5.66 0l2.83-2.83a4 4 0 0 0-5.66-5.66l-1.42 1.42', ...s }),
            h('path', { d: 'M13.5 10.5a4 4 0 0 0-5.66 0L5.01 13.33a4 4 0 0 0 5.66 5.66l1.42-1.42', ...s }),
          );
        case 'arrow-left':
          return h('svg', svgProps, h('path', { d: 'M19 12H5M11 6l-6 6 6 6', ...s }));
        case 'chevron-right':
          return h('svg', svgProps, h('path', { d: 'M9 6l6 6-6 6', ...s }));
        case 'close':
          return h('svg', svgProps, h('path', { d: 'M6 6l12 12M18 6 6 18', ...s }));
        case 'check':
          return h('svg', svgProps, h('path', { d: 'M5 12.5l4.5 4.5L19 7.5', ...s }));
        case 'copy':
          return h('svg', svgProps,
            h('rect', { x: 8.5, y: 8.5, width: 11.5, height: 11.5, rx: 2, stroke: 'currentColor', strokeWidth: 1.6 }),
            h('path', { d: 'M5.5 15.5H5A1.5 1.5 0 0 1 3.5 14V5A1.5 1.5 0 0 1 5 3.5h9A1.5 1.5 0 0 1 15.5 5v.5', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
          );
        case 'external':
          return h('svg', svgProps,
            h('path', { d: 'M14 4h6v6M20 4l-8.5 8.5', ...s }),
            h('path', { d: 'M18.5 13.5V18a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V6.5A1.5 1.5 0 0 1 6 5h4.5', ...s }),
          );
        case 'eye':
          return h('svg', svgProps,
            h('path', { d: 'M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z', ...s }),
            h('circle', { cx: 12, cy: 12, r: 2.9, ...s }),
          );
        case 'eye-off':
          return h('svg', svgProps,
            h('path', { d: 'M3.5 3.5l17 17', ...s }),
            h('path', { d: 'M10.2 5.9A10 10 0 0 1 12 5.8c6 0 9.5 6.2 9.5 6.2a16.6 16.6 0 0 1-3.1 3.8M6.4 7.9A16.5 16.5 0 0 0 2.5 12S6 18.2 12 18.2c1.3 0 2.5-.25 3.6-.68', ...s }),
            h('path', { d: 'M9.9 9.9a3 3 0 0 0 4.2 4.2', ...s }),
          );
        case 'info':
          return h('svg', svgProps,
            h('circle', { cx: 12, cy: 12, r: 8.5, ...s }),
            h('path', { d: 'M12 11.2v5', ...s }),
            h('circle', { cx: 12, cy: 8, r: 0.9, fill: 'currentColor' }),
          );
        case 'alert':
          return h('svg', svgProps,
            h('circle', { cx: 12, cy: 12, r: 8.5, ...s }),
            h('path', { d: 'M12 7.6v5.2', ...s }),
            h('circle', { cx: 12, cy: 16.2, r: 0.9, fill: 'currentColor' }),
          );
        case 'settings':
          return h('svg', svgProps,
            h('path', { d: 'M4 7h9M17 7h3M4 17h3M11 17h9', ...s }),
            h('circle', { cx: 15, cy: 7, r: 2.1, ...s }),
            h('circle', { cx: 9, cy: 17, r: 2.1, ...s }),
          );
        case 'folder':
          return h('svg', svgProps, h('path', { d: 'M3.5 7.4c0-1.1.9-2 2-2h3.7c.5 0 1 .2 1.4.6l1.4 1.4h6.5c1.1 0 2 .9 2 2v7.7c0 1.1-.9 2-2 2h-13c-1.1 0-2-.9-2-2V7.4Z', ...s }));
        case 'note':
          return h('svg', svgProps,
            h('path', { d: 'M6 3.5h7l4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z', ...s }),
            h('path', { d: 'M13 3.5V8h4M8 12h6.4M8 15.5h6.4', ...s }),
          );
        case 'markdown':
          return h('svg', svgProps,
            h('path', { d: 'M6 3.5h7l4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z', ...s }),
            h('path', { d: 'M13 3.5V8h4', ...s }),
            h('path', { d: 'M7.6 17v-4.6l2 2.3 2-2.3V17M15.4 12.4V17m0 0-1.5-1.5m1.5 1.5 1.5-1.5', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          );
        case 'image':
          return h('svg', svgProps,
            h('rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2.5, ...s }),
            h('circle', { cx: 9, cy: 10, r: 1.6, ...s }),
            h('path', { d: 'M4.5 17.5l4.7-4.2a1.4 1.4 0 0 1 1.9 0l3.2 2.9 1.8-1.5a1.4 1.4 0 0 1 1.8 0l2.6 2.3', ...s }),
          );
        case 'file':
        default:
          return h('svg', svgProps,
            h('path', { d: 'M6 3.5h7l4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z', ...s }),
            h('path', { d: 'M13 3.5V8h4', ...s }),
          );
      }
    }

    const styles = {
      root: { height: '100%', overflow: 'auto', boxSizing: 'border-box', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)' },
      content: { width: '100%', maxWidth: 1180, margin: '0 auto', padding: '28px 32px 48px', boxSizing: 'border-box' },
      header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, marginBottom: 24 },
      headerMain: { display: 'flex', alignItems: 'center', gap: 14, flex: '1 1 320px', minWidth: 0 },
      headerIcon: { width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center', boxSizing: 'border-box', color: 'var(--dsw-alias-brand-primary)', background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l1)', flexShrink: 0 },
      title: { margin: 0, fontSize: 26, lineHeight: 1.25, fontWeight: 650, letterSpacing: '-0.02em', overflowWrap: 'anywhere' },
      subtitle: { margin: '5px 0 0', fontSize: 14, lineHeight: 1.5, color: 'var(--dsw-alias-label-secondary)' },
      headerActions: { display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 },
      statusPill: { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 999, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)', font: 'inherit', fontSize: 12.5, lineHeight: 1.4, cursor: 'pointer', whiteSpace: 'nowrap' },
      statusPillOff: { color: 'var(--dsw-alias-label-secondary)' },
      statusDot: { width: 7, height: 7, borderRadius: '50%', flexShrink: 0, display: 'inline-block' },
      iconButton: { width: 34, height: 34, display: 'grid', placeItems: 'center', padding: 0, borderRadius: 9, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer', flexShrink: 0 },
      layout: { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 20 },
      kbColumn: { flex: '1 1 280px', maxWidth: 320, minWidth: 0, boxSizing: 'border-box' },
      contentColumn: { flex: '2 1 520px', minWidth: 0, boxSizing: 'border-box' },
      kbCard: { padding: 14, borderRadius: 16, background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l1)', boxSizing: 'border-box' },
      kbCardHeading: { fontSize: 12, fontWeight: 600, letterSpacing: '0.02em', color: 'var(--dsw-alias-label-tertiary)', margin: '0 2px 9px' },
      kbSearchRow: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 },
      kbSearchInput: { flex: 1, minWidth: 0, width: 'auto', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 9, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)', font: 'inherit', fontSize: 13, lineHeight: 1.45 },
      clearButton: { width: 32, height: 32, flexShrink: 0, display: 'grid', placeItems: 'center', padding: 0, borderRadius: 9, border: '1px solid transparent', background: 'transparent', color: 'var(--dsw-alias-label-tertiary)', cursor: 'pointer' },
      kbList: { display: 'grid', gap: 5 },
      kbItem: { display: 'block', width: '100%', textAlign: 'left', padding: '9px 10px', borderRadius: 10, border: '1px solid transparent', background: 'transparent', color: 'inherit', font: 'inherit', cursor: 'pointer', boxSizing: 'border-box' },
      kbItemSelected: { background: 'var(--dsw-alias-card-fill)', border: '1px solid var(--dsw-alias-border-l2)', boxShadow: 'inset 2px 0 0 var(--dsw-alias-brand-primary)' },
      kbName: { display: 'block', fontSize: 13.5, fontWeight: 600, lineHeight: 1.4, color: 'var(--dsw-alias-label-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      kbItemDesc: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', marginTop: 3, fontSize: 12.5, lineHeight: 1.45, color: 'var(--dsw-alias-label-secondary)', overflowWrap: 'anywhere' },
      kbCount: { display: 'block', marginTop: 5, fontSize: 11.5, lineHeight: 1.4, color: 'var(--dsw-alias-label-tertiary)' },
      contentCard: { padding: '22px 22px 24px', borderRadius: 16, background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l1)', boxSizing: 'border-box', minWidth: 0 },
      kbHeader: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 },
      kbTitle: { margin: 0, fontSize: 20, lineHeight: 1.3, fontWeight: 650, letterSpacing: '-0.01em', overflowWrap: 'anywhere' },
      kbDescription: { margin: '5px 0 0', fontSize: 13.5, lineHeight: 1.55, color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
      kbMeta: { marginTop: 6, fontSize: 12.5, color: 'var(--dsw-alias-label-tertiary)' },
      actionRow: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
      titleSearchRow: { display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 260px', minWidth: 0 },
      searchHintRow: { display: 'flex', alignItems: 'flex-start', gap: 6, marginTop: 8, fontSize: 12, lineHeight: 1.55, color: 'var(--dsw-alias-label-tertiary)' },
      breadcrumb: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 2, margin: '10px 0 8px' },
      crumbButton: { padding: '3px 6px', border: 0, borderRadius: 6, background: 'transparent', color: 'var(--dsw-alias-label-secondary)', font: 'inherit', fontSize: 12.5, lineHeight: 1.4, cursor: 'pointer' },
      crumbCurrent: { padding: '3px 6px', color: 'var(--dsw-alias-label-primary)', fontSize: 12.5, lineHeight: 1.4, fontWeight: 550, overflowWrap: 'anywhere' },
      searchBar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', margin: '10px 0 8px' },
      searchResultLabel: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 550, color: 'var(--dsw-alias-label-primary)', minWidth: 0, overflowWrap: 'anywhere' },
      itemList: { display: 'grid', gap: 6 },
      itemRow: { display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '9px 10px', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-card-fill)', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer', boxSizing: 'border-box' },
      itemText: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 },
      itemTitle: { fontSize: 14, fontWeight: 550, lineHeight: 1.45, color: 'var(--dsw-alias-label-primary)', overflowWrap: 'anywhere' },
      itemSnippet: { fontSize: 12.5, lineHeight: 1.55, color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
      itemBadge: { flexShrink: 0, padding: '3px 7px', borderRadius: 7, border: '1px solid var(--dsw-alias-border-l1)', color: 'var(--dsw-alias-label-tertiary)', fontSize: 11.5, lineHeight: 1.4, whiteSpace: 'nowrap' },
      loadingBox: { padding: '26px 12px', textAlign: 'center', color: 'var(--dsw-alias-label-secondary)', fontSize: 13, lineHeight: 1.6 },
      emptyBox: { padding: '26px 14px', textAlign: 'center', color: 'var(--dsw-alias-label-secondary)', fontSize: 13, lineHeight: 1.6, borderRadius: 12, border: '1px dashed var(--dsw-alias-border-l2)', boxSizing: 'border-box', overflowWrap: 'anywhere' },
      emptyTitle: { color: 'var(--dsw-alias-label-primary)', fontWeight: 600, marginBottom: 4 },
      appendError: { marginTop: 8 },
      loadMoreButton: { width: '100%', marginTop: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '8px 12px', borderRadius: 9, border: '1px solid var(--dsw-alias-border-l2)', background: 'transparent', color: 'var(--dsw-alias-label-secondary)', font: 'inherit', fontSize: 12.5, fontWeight: 550, cursor: 'pointer', boxSizing: 'border-box' },
      primaryButton: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '9px 15px', border: '0', borderRadius: 9, background: 'var(--dsw-alias-brand-primary)', color: 'var(--dsw-alias-bg-layer-1)', cursor: 'pointer', font: 'inherit', fontSize: 13.5, fontWeight: 600, boxSizing: 'border-box' },
      secondaryButton: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px 13px', borderRadius: 9, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)', cursor: 'pointer', font: 'inherit', fontSize: 13, fontWeight: 550, boxSizing: 'border-box' },
      smallButton: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, padding: '5px 9px', borderRadius: 8, border: '1px solid var(--dsw-alias-border-l1)', background: 'transparent', color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer', font: 'inherit', fontSize: 12, fontWeight: 550, lineHeight: 1.4, boxSizing: 'border-box' },
      dangerOutlineButton: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px 13px', borderRadius: 9, border: '1px solid var(--dsw-alias-state-error-primary)', background: 'transparent', color: 'var(--dsw-alias-state-error-primary)', cursor: 'pointer', font: 'inherit', fontSize: 13, fontWeight: 550, boxSizing: 'border-box' },
      dangerButton: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px 13px', borderRadius: 9, border: '1px solid var(--dsw-alias-state-error-primary)', background: 'var(--dsw-alias-state-error-primary)', color: 'var(--dsw-alias-bg-base)', cursor: 'pointer', font: 'inherit', fontSize: 13, fontWeight: 600, boxSizing: 'border-box' },
      stateCard: { padding: '44px 24px', textAlign: 'center', borderRadius: 16, background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l1)', color: 'var(--dsw-alias-label-secondary)', fontSize: 14, lineHeight: 1.6 },
      stateCardInner: { maxWidth: 520, margin: '0 auto', textAlign: 'left' },
      onboardCard: { maxWidth: 640, margin: '8px auto 0', padding: '32px 28px', borderRadius: 16, background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l1)', boxSizing: 'border-box', textAlign: 'center' },
      onboardIcon: { width: 56, height: 56, borderRadius: 16, display: 'grid', placeItems: 'center', margin: '0 auto 12px', color: 'var(--dsw-alias-brand-primary)', background: 'var(--dsw-alias-bg-base)', border: '1px solid var(--dsw-alias-border-l1)' },
      onboardTitle: { margin: '0 0 8px', fontSize: 20, fontWeight: 650, lineHeight: 1.3 },
      onboardDesc: { margin: '0 auto', fontSize: 14, lineHeight: 1.65, color: 'var(--dsw-alias-label-secondary)', maxWidth: 520 },
      steps: { margin: '18px auto 0', paddingLeft: 22, display: 'grid', gap: 7, maxWidth: 520, textAlign: 'left', fontSize: 13.5, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)' },
      step: { paddingLeft: 2 },
      onboardActions: { display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 12, marginTop: 20 },
      externalLink: { display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13.5, color: 'var(--dsw-alias-link)', textDecoration: 'underline', textUnderlineOffset: 2, overflowWrap: 'anywhere' },
      link: { color: 'var(--dsw-alias-link)', textDecoration: 'underline', textUnderlineOffset: 2, overflowWrap: 'anywhere' },
      placeholder: { padding: '52px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 },
      placeholderIcon: { width: 52, height: 52, borderRadius: 15, display: 'grid', placeItems: 'center', color: 'var(--dsw-alias-brand-primary)', background: 'var(--dsw-alias-bg-base)', border: '1px solid var(--dsw-alias-border-l1)', marginBottom: 4 },
      placeholderTitle: { margin: 0, fontSize: 15.5, fontWeight: 600, color: 'var(--dsw-alias-label-primary)' },
      placeholderHint: { margin: 0, fontSize: 13, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)', maxWidth: 380 },
      banner: { display: 'flex', alignItems: 'flex-start', gap: 8, padding: '9px 10px', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l2)', marginBottom: 14, fontSize: 13, lineHeight: 1.5, boxSizing: 'border-box' },
      bannerSuccess: { borderColor: 'var(--dsw-alias-state-success-primary)', color: 'var(--dsw-alias-label-primary)' },
      bannerError: { borderColor: 'var(--dsw-alias-state-error-primary)', color: 'var(--dsw-alias-state-error-primary)' },
      bannerInfo: { borderColor: 'var(--dsw-alias-border-l2)', color: 'var(--dsw-alias-label-secondary)' },
      bannerWarn: { borderColor: 'var(--dsw-alias-state-warn-primary)', color: 'var(--dsw-alias-label-primary)' },
      bannerText: { flex: 1, minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' },
      bannerClose: { width: 22, height: 22, display: 'grid', placeItems: 'center', padding: 0, border: 0, borderRadius: 6, background: 'transparent', color: 'inherit', cursor: 'pointer', flexShrink: 0, opacity: 0.8 },
      errorBox: { padding: '10px 12px', borderRadius: 10, border: '1px solid var(--dsw-alias-state-error-primary)', color: 'var(--dsw-alias-state-error-primary)', fontSize: 13, lineHeight: 1.55, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', boxSizing: 'border-box' },
      readerTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 12 },
      copyArea: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' },
      copyFailed: { fontSize: 12, lineHeight: 1.5, color: 'var(--dsw-alias-state-warn-label)', overflowWrap: 'anywhere' },
      readerTitle: { margin: '0 0 6px', fontSize: 19, fontWeight: 650, lineHeight: 1.35, overflowWrap: 'anywhere' },
      readerMeta: { fontSize: 12.5, color: 'var(--dsw-alias-label-tertiary)', marginBottom: 12, lineHeight: 1.5 },
      readerPane: { maxHeight: '60vh', overflow: 'auto', padding: '14px 16px', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)', fontSize: 14.5, lineHeight: 1.7, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', boxSizing: 'border-box' },
      readerPaneMono: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace', fontSize: 13.5 },
      markdownPane: { maxHeight: '68vh', overflow: 'auto', padding: '18px 22px', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)', fontSize: 14.5, lineHeight: 1.7, whiteSpace: 'normal', overflowWrap: 'anywhere', boxSizing: 'border-box' },
      truncNotice: { display: 'flex', alignItems: 'flex-start', gap: 7, padding: '8px 10px', borderRadius: 9, border: '1px solid var(--dsw-alias-state-warn-primary)', color: 'var(--dsw-alias-state-warn-label)', fontSize: 12.5, lineHeight: 1.5, marginBottom: 10 },
      unsupportedBox: { display: 'flex', alignItems: 'flex-start', gap: 10, padding: '16px', borderRadius: 12, border: '1px dashed var(--dsw-alias-border-l2)', color: 'var(--dsw-alias-label-secondary)', fontSize: 13.5, lineHeight: 1.6 },
      unsupportedTitle: { color: 'var(--dsw-alias-label-primary)', fontWeight: 600, marginBottom: 3 },
      imagePane: { display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 10, borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-base)', overflow: 'hidden', boxSizing: 'border-box' },
      readerImage: { display: 'block', maxWidth: '100%', height: 'auto', borderRadius: 8 },
      imageTrigger: { display: 'block', maxWidth: '100%', padding: 0, border: 0, background: 'transparent', cursor: 'zoom-in', lineHeight: 0 },
      pdfToolbar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 10 },
      pdfPane: { overflow: 'hidden', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)', background: '#ffffff', boxSizing: 'border-box' },
      pdfFrame: { display: 'block', width: '100%', height: '64vh', minHeight: 360, border: 0 },
      overlay: { position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, boxSizing: 'border-box', background: 'var(--dsw-alias-bg-mask-1)' },
      dialog: { boxSizing: 'border-box', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', padding: 22, borderRadius: 16, background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l2)', color: 'var(--dsw-alias-label-primary)', outline: 'none' },
      dialogHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 },
      dialogTitle: { margin: 0, fontSize: 18, fontWeight: 650, lineHeight: 1.3, overflowWrap: 'anywhere' },
      form: { display: 'block' },
      field: { marginBottom: 12 },
      fieldLabel: { display: 'block', fontSize: 12.5, fontWeight: 600, color: 'var(--dsw-alias-label-primary)', marginBottom: 5 },
      input: { width: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: 9, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)', font: 'inherit', fontSize: 14, lineHeight: 1.45 },
      inputRow: { display: 'flex', alignItems: 'stretch', gap: 6 },
      eyeButton: { width: 40, flexShrink: 0, display: 'grid', placeItems: 'center', padding: 0, borderRadius: 9, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer' },
      textarea: { width: '100%', minHeight: 112, padding: '10px 11px', resize: 'vertical', boxSizing: 'border-box', borderRadius: 9, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)', font: 'inherit', fontSize: 13.5, lineHeight: 1.6 },
      select: { width: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: 9, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)', font: 'inherit', fontSize: 14, lineHeight: 1.45 },
      helper: { marginTop: 5, fontSize: 12, color: 'var(--dsw-alias-label-tertiary)', lineHeight: 1.5, overflowWrap: 'anywhere' },
      helperLine: { display: 'block' },
      formActions: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 14 },
      confirmBox: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', padding: '10px 11px', marginTop: 10, borderRadius: 10, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-base)' },
      confirmText: { fontSize: 12.5, lineHeight: 1.5, color: 'var(--dsw-alias-label-primary)', flex: '1 1 200px' },
      confirmActions: { display: 'flex', gap: 7, flexWrap: 'wrap' },
      formMessage: { marginTop: 10, padding: '9px 11px', borderRadius: 9, border: '1px solid var(--dsw-alias-border-l2)', fontSize: 12.5, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
      formMessageSuccess: { borderColor: 'var(--dsw-alias-state-success-primary)', color: 'var(--dsw-alias-label-primary)' },
      formMessageError: { borderColor: 'var(--dsw-alias-state-error-primary)', color: 'var(--dsw-alias-state-error-primary)' },
      statusBox: { padding: '11px 12px', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-base)', marginBottom: 14 },
      statusLine: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.5, fontWeight: 600, color: 'var(--dsw-alias-label-primary)' },
      statusFields: { display: 'grid', gap: 5, marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--dsw-alias-border-l1)' },
      statusFieldRow: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', fontSize: 12.5, lineHeight: 1.5 },
      statusFieldName: { color: 'var(--dsw-alias-label-secondary)', fontWeight: 550 },
      statusFieldValue: { color: 'var(--dsw-alias-label-tertiary)', textAlign: 'right', overflowWrap: 'anywhere' },
      warnBox: { display: 'flex', alignItems: 'flex-start', gap: 7, padding: '9px 11px', borderRadius: 9, border: '1px solid var(--dsw-alias-state-warn-primary)', color: 'var(--dsw-alias-state-warn-label)', fontSize: 12.5, lineHeight: 1.55, marginBottom: 14 },
      noteBox: { display: 'flex', alignItems: 'flex-start', gap: 8, padding: '9px 11px', borderRadius: 9, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-secondary)', fontSize: 12.5, lineHeight: 1.55, marginBottom: 12 },
      hintBox: { marginTop: 6, fontSize: 12, lineHeight: 1.5, color: 'var(--dsw-alias-label-tertiary)' },
      importTargetBlock: { marginBottom: 12 },
      importTargetList: { display: 'grid', gap: 6 },
      configCard: { padding: '20px 22px', borderRadius: 16, background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l1)', boxSizing: 'border-box', width: '100%' },
      configCardHeader: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 },
      configCardTitle: { margin: 0, fontSize: 17, fontWeight: 650, lineHeight: 1.3 },
      configHelp: { marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--dsw-alias-border-l1)' },
      helpTitle: { margin: '0 0 6px', fontSize: 13, fontWeight: 600, color: 'var(--dsw-alias-label-primary)' },
      helpText: { margin: '0 0 6px', fontSize: 12.5, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)', overflowWrap: 'anywhere' },
      modeSegmented: { display: 'inline-flex', alignItems: 'center', gap: 2, padding: 3, borderRadius: 10, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-base)', flexShrink: 0 },
      modeButton: { padding: '6px 11px', border: '0', borderRadius: 7, background: 'transparent', color: 'var(--dsw-alias-label-secondary)', font: 'inherit', fontSize: 12.5, fontWeight: 550, lineHeight: 1.4, cursor: 'pointer', whiteSpace: 'nowrap' },
      modeButtonActive: { background: 'var(--dsw-alias-card-fill)', color: 'var(--dsw-alias-label-primary)', boxShadow: '0 0 0 1px var(--dsw-alias-border-l2)' },
      indexBarWrap: { marginBottom: 10 },
      indexBar: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: '9px 11px', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-base)', boxSizing: 'border-box', fontSize: 12.5, lineHeight: 1.5 },
      indexBarMain: { flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 },
      indexSummary: { color: 'var(--dsw-alias-label-secondary)', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' },
      indexNext: { color: 'var(--dsw-alias-label-tertiary)' },
      indexActions: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
      indexRunningText: { display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--dsw-alias-label-primary)', fontWeight: 550 },
      indexErrorText: { color: 'var(--dsw-alias-state-error-primary)', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' },
      resultRow: { display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 5, width: '100%', padding: '10px 11px', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-card-fill)', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer', boxSizing: 'border-box' },
      resultHeader: { display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
      resultTitle: { flex: '1 1 160px', minWidth: 0, fontSize: 14, fontWeight: 550, lineHeight: 1.45, color: 'var(--dsw-alias-label-primary)', overflowWrap: 'anywhere' },
      matchBadge: { flexShrink: 0, padding: '2px 7px', borderRadius: 999, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-brand-primary)', fontSize: 11.5, lineHeight: 1.4, whiteSpace: 'nowrap' },
      resultSnippet: { fontSize: 12.5, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' },
      resultMeta: { display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, lineHeight: 1.5, color: 'var(--dsw-alias-label-tertiary)', minWidth: 0 },
      resultPath: { overflowWrap: 'anywhere', minWidth: 0 },
      emptyActions: { marginTop: 10, display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' },
      cfgSection: { marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--dsw-alias-border-l1)' },
      cfgSectionTitle: { margin: '0 0 10px', fontSize: 15, fontWeight: 650, lineHeight: 1.35 },
      cfgSubSection: { marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--dsw-alias-border-l1)' },
      cfgSubTitle: { margin: '0 0 6px', fontSize: 13, fontWeight: 600, lineHeight: 1.4, color: 'var(--dsw-alias-label-primary)' },
      fieldGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 },
      gridField: { marginBottom: 0, minWidth: 0 },
      checkboxRow: { display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer' },
      checkbox: { margin: '2px 0 0', flexShrink: 0, accentColor: 'var(--dsw-alias-brand-primary)' },
      checkboxLabel: { fontSize: 13.5, fontWeight: 550, lineHeight: 1.45, color: 'var(--dsw-alias-label-primary)', overflowWrap: 'anywhere' },
      keyStatusText: { fontSize: 12, lineHeight: 1.55, color: 'var(--dsw-alias-label-tertiary)', overflowWrap: 'anywhere', marginBottom: 4 },
      privacyList: { margin: 0, paddingLeft: 18, display: 'grid', gap: 4 },
      privacyItem: { fontSize: 12.5, lineHeight: 1.55, color: 'var(--dsw-alias-label-secondary)', overflowWrap: 'anywhere' },
      statusValueError: { color: 'var(--dsw-alias-state-error-primary)' },
      markdownBody: { minWidth: 0, fontSize: 14.5, lineHeight: 1.75, color: 'var(--dsw-alias-label-primary)' },
      mdParagraph: { margin: '0 0 12px', whiteSpace: 'normal' },
      mdParagraphTight: { margin: '2px 0' },
      mdHeading: { margin: '22px 0 10px', lineHeight: 1.4, fontWeight: 650, color: 'var(--dsw-alias-label-primary)', overflowWrap: 'anywhere' },
      mdStrong: { fontWeight: 650, color: 'var(--dsw-alias-label-primary)' },
      mdInlineCode: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace', fontSize: '0.9em', padding: '2px 5px', borderRadius: 5, background: 'var(--dsw-alias-card-fill)', border: '1px solid var(--dsw-alias-border-l1)', overflowWrap: 'anywhere' },
      mdCodeWrap: { margin: '12px 0', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)', overflow: 'hidden' },
      mdCodeBar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 10px', borderBottom: '1px solid var(--dsw-alias-border-l1)', color: 'var(--dsw-alias-label-tertiary)', fontSize: 12 },
      mdCodeLang: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace', textTransform: 'lowercase' },
      mdCodeCopy: { display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 7px', border: 0, borderRadius: 6, background: 'transparent', color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer', font: 'inherit', fontSize: 11.5 },
      mdCodePre: { margin: 0, padding: '12px 14px', overflowX: 'auto', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace', fontSize: 12.8, lineHeight: 1.65 },
      mdCode: { fontFamily: 'inherit', whiteSpace: 'pre' },
      mdBlockquote: { margin: '12px 0', padding: '4px 14px', borderLeft: '3px solid var(--dsw-alias-brand-primary)', background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-secondary)', borderRadius: '0 8px 8px 0' },
      mdList: { margin: '4px 0 12px', paddingLeft: 24 },
      mdListItem: { margin: '3px 0' },
      mdHr: { border: 0, borderTop: '1px solid var(--dsw-alias-border-l2)', margin: '18px 0' },
      mdTableWrap: { margin: '12px 0', overflowX: 'auto', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)' },
      mdTable: { width: '100%', borderCollapse: 'collapse', fontSize: 13.5, lineHeight: 1.6 },
      mdTh: { padding: '8px 10px', borderBottom: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-card-fill)', fontWeight: 600, whiteSpace: 'nowrap' },
      mdTd: { padding: '7px 10px', borderBottom: '1px solid var(--dsw-alias-border-l1)', verticalAlign: 'top' },
      mdLink: { color: 'var(--dsw-alias-link)', textDecoration: 'underline', textUnderlineOffset: 2, overflowWrap: 'anywhere' },
      mdImageButton: { display: 'inline-block', maxWidth: '100%', padding: 0, border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8, background: 'var(--dsw-alias-bg-layer-1)', cursor: 'zoom-in', verticalAlign: 'middle', overflow: 'hidden', lineHeight: 0 },
      mdImage: { display: 'block', maxWidth: '100%', height: 'auto', maxHeight: '60vh', objectFit: 'contain' },
      imageOverlay: { position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'var(--dsw-alias-bg-mask-1)', boxSizing: 'border-box' },
      imageDialog: { display: 'flex', flexDirection: 'column', maxWidth: 'calc(100vw - 40px)', maxHeight: 'calc(100vh - 40px)', minWidth: 'min(520px, calc(100vw - 40px))', borderRadius: 14, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)', overflow: 'hidden', boxSizing: 'border-box' },
      imageDialogHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 12px', borderBottom: '1px solid var(--dsw-alias-border-l1)' },
      imageDialogCaption: { fontSize: 13, fontWeight: 600, overflowWrap: 'anywhere', minWidth: 0 },
      imageDialogBody: { padding: 12, overflow: 'auto', display: 'flex', justifyContent: 'center', alignItems: 'center', background: 'var(--dsw-alias-bg-base)' },
      imageDialogImage: { display: 'block', maxWidth: '100%', maxHeight: 'calc(100vh - 120px)', width: 'auto', height: 'auto', objectFit: 'contain', borderRadius: 6 },
      sectionHeadingRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
      addPanel: { padding: 10, borderRadius: 12, border: '1px dashed var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-base)', marginBottom: 10, boxSizing: 'border-box' },
      addPanelTitle: { margin: '0 0 4px', fontSize: 12.5, fontWeight: 600, lineHeight: 1.45, color: 'var(--dsw-alias-label-primary)' },
      addPanelHint: { margin: '0 0 8px', fontSize: 11.5, lineHeight: 1.55, color: 'var(--dsw-alias-label-tertiary)', overflowWrap: 'anywhere' },
      addResultList: { display: 'grid', gap: 6, marginTop: 8 },
      addResult: { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 9px', borderRadius: 9, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)', boxSizing: 'border-box' },
      addResultMain: { flex: 1, minWidth: 0 },
      addResultTitle: { display: 'block', fontSize: 13, fontWeight: 550, lineHeight: 1.45, color: 'var(--dsw-alias-label-primary)', overflowWrap: 'anywhere' },
      addResultDesc: { display: 'block', marginTop: 2, fontSize: 11.5, lineHeight: 1.5, color: 'var(--dsw-alias-label-tertiary)', overflowWrap: 'anywhere' },
      rowWrap: { display: 'flex', alignItems: 'stretch', gap: 5, minWidth: 0 },
      rowMain: { flex: 1, minWidth: 0, width: 'auto' },
      rowRemove: { flexShrink: 0, width: 32, padding: 0, display: 'grid', placeItems: 'center', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)', background: 'transparent', color: 'var(--dsw-alias-label-tertiary)', cursor: 'pointer', boxSizing: 'border-box' },
      badgeRow: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginTop: 3 },
      statusBadge: { display: 'inline-flex', alignItems: 'center', padding: '2px 7px', borderRadius: 999, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-tertiary)', fontSize: 11, lineHeight: 1.45, whiteSpace: 'nowrap' },
      statusOk: { borderColor: 'var(--dsw-alias-state-success-primary)', color: 'var(--dsw-alias-state-success-primary)' },
      statusWarn: { borderColor: 'var(--dsw-alias-state-warn-primary)', color: 'var(--dsw-alias-state-warn-label)' },
      statusError: { borderColor: 'var(--dsw-alias-state-error-primary)', color: 'var(--dsw-alias-state-error-primary)' },
      itemMeta: { fontSize: 11.5, lineHeight: 1.45, color: 'var(--dsw-alias-label-tertiary)', overflowWrap: 'anywhere' },
    };

    function mdSafeUrl(raw, image) {
      const value = String(raw || '').trim().replace(/&amp;/g, '&');
      if (!value || /[\u0000-\u001F\u007F]/.test(value)) return '';
      try {
        const parsed = new URL(value);
        if (image) return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : '';
        return parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:' ? parsed.href : '';
      } catch (err) {
        return '';
      }
    }

    function mdListMatch(line) {
      const match = line.match(/^(\s*)([-+*]|\d+[.)])(\s+)(.*)$/);
      if (!match) return null;
      return {
        indent: match[1].length,
        marker: match[2],
        ordered: /\d/.test(match[2]),
        content: match[4],
        contentOffset: match[1].length + match[2].length + match[3].length,
      };
    }

    function mdIsHr(line) {
      const trimmed = line.trim();
      if (!trimmed || /[^\-*_\s]/.test(trimmed)) return false;
      const compact = trimmed.replace(/\s/g, '');
      return compact.length >= 3 && compact.split('').every((char) => char === compact[0]);
    }

    function mdFenceOpen(line) {
      const match = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
      if (!match) return null;
      if (match[1][0] === '`' && match[2].includes('`')) return null;
      return { fence: match[1], info: match[2].trim() };
    }

    function mdSplitRow(line) {
      let value = line.trim();
      if (value.startsWith('|')) value = value.slice(1);
      if (value.endsWith('|') && !value.endsWith('\\|')) value = value.slice(0, -1);
      const cells = [];
      let current = '';
      for (let i = 0; i < value.length; i++) {
        const char = value[i];
        if (char === '\\' && value[i + 1] === '|') {
          current += '\\|';
          i++;
          continue;
        }
        if (char === '|') {
          cells.push(current.trim());
          current = '';
          continue;
        }
        current += char;
      }
      cells.push(current.trim());
      return cells;
    }

    function mdIsTableSeparator(line) {
      const cells = mdSplitRow(line);
      return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
    }

    function mdIsTableStart(lines, index) {
      return lines[index].includes('|') && index + 1 < lines.length && mdIsTableSeparator(lines[index + 1]);
    }

    function mdStartsBlock(lines, index) {
      const line = lines[index];
      if (!line.trim()) return true;
      if (/^ {0,3}(#{1,6})(\s|$)/.test(line)) return true;
      if (/^ {0,3}(`{3,}|~{3,})/.test(line)) return true;
      if (/^ {0,3}>/.test(line)) return true;
      if (mdIsHr(line)) return true;
      if (mdListMatch(line)) return true;
      if (mdIsTableStart(lines, index)) return true;
      return false;
    }

    function mdParseList(lines, start) {
      const first = mdListMatch(lines[start]);
      if (!first) return null;
      const base = first.indent;
      const ordered = first.ordered;
      const startNumber = ordered ? parseInt(first.marker, 10) : 1;
      const items = [];
      let i = start;
      while (i < lines.length) {
        const marker = mdListMatch(lines[i]);
        if (!marker || marker.indent !== base || marker.ordered !== ordered) break;
        const itemLines = [marker.content];
        let j = i + 1;
        while (j < lines.length) {
          const line = lines[j];
          if (!line.trim()) {
            let k = j + 1;
            while (k < lines.length && !lines[k].trim()) k++;
            if (k >= lines.length) {
              j = k;
              break;
            }
            const next = lines[k];
            const nextIndent = next.match(/^\s*/)[0].length;
            const nextMarker = mdListMatch(next);
            if (nextIndent > base || (nextMarker && nextMarker.indent === base && nextMarker.ordered === ordered)) {
              itemLines.push('');
              j++;
              continue;
            }
            break;
          }
          const indent = line.match(/^\s*/)[0].length;
          const nextMarker = mdListMatch(line);
          if (indent > base) {
            const strip = Math.min(indent, marker.contentOffset);
            itemLines.push(line.slice(strip));
            j++;
            continue;
          }
          if (nextMarker && indent === base) break;
          if (indent === base && itemLines.length && itemLines[itemLines.length - 1].trim() && !mdStartsBlock(lines, j)) {
            itemLines.push(line.trim());
            j++;
            continue;
          }
          break;
        }
        while (itemLines.length && !itemLines[itemLines.length - 1].trim()) itemLines.pop();
        items.push(mdParseBlocks(itemLines.join('\n')));
        i = j;
        let nextIndex = i;
        while (nextIndex < lines.length && !lines[nextIndex].trim()) nextIndex++;
        if (nextIndex > i) {
          const sibling = mdListMatch(lines[nextIndex]);
          if (sibling && sibling.indent === base && sibling.ordered === ordered) {
            i = nextIndex;
            continue;
          }
          break;
        }
      }
      return { block: { type: 'list', ordered, start: startNumber, items }, next: i };
    }

    function mdParseBlocks(source) {
      const lines = String(source || '').replace(/\r\n?/g, '\n').split('\n');
      const blocks = [];
      let i = 0;
      while (i < lines.length) {
        const line = lines[i];
        if (!line.trim()) {
          i++;
          continue;
        }
        const fence = mdFenceOpen(line);
        if (fence) {
          const code = [];
          i++;
          while (i < lines.length) {
            const candidate = lines[i].trim();
            if (candidate.length >= fence.fence.length && candidate.split('').every((char) => char === fence.fence[0])) {
              i++;
              break;
            }
            code.push(lines[i]);
            i++;
          }
          blocks.push({ type: 'code', lang: (fence.info.split(/\s+/)[0] || ''), code: code.join('\n') });
          continue;
        }
        const heading = line.match(/^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/);
        if (heading) {
          blocks.push({ type: 'heading', level: heading[1].length, text: (heading[2] || '').replace(/[ \t]+#+[ \t]*$/, '') });
          i++;
          continue;
        }
        if (mdIsHr(line)) {
          blocks.push({ type: 'hr' });
          i++;
          continue;
        }
        if (/^ {0,3}>/.test(line)) {
          const quoted = [];
          while (i < lines.length && /^ {0,3}>/.test(lines[i])) {
            quoted.push(lines[i].replace(/^ {0,3}> ?/, ''));
            i++;
          }
          blocks.push({ type: 'blockquote', blocks: mdParseBlocks(quoted.join('\n')) });
          continue;
        }
        if (mdIsTableStart(lines, i)) {
          const headers = mdSplitRow(line);
          const separators = mdSplitRow(lines[i + 1]);
          const aligns = headers.map((cell, index) => {
            const separator = separators[index] || '';
            const left = separator.startsWith(':');
            const right = separator.endsWith(':');
            return left && right ? 'center' : right ? 'right' : 'left';
          });
          i += 2;
          const rows = [];
          while (i < lines.length && lines[i].trim() && lines[i].includes('|') && !mdStartsBlock(lines, i)) {
            const cells = mdSplitRow(lines[i]);
            while (cells.length < headers.length) cells.push('');
            rows.push(cells.slice(0, headers.length));
            i++;
          }
          blocks.push({ type: 'table', headers, aligns, rows });
          continue;
        }
        if (mdListMatch(line)) {
          const parsed = mdParseList(lines, i);
          if (parsed) {
            blocks.push(parsed.block);
            i = parsed.next;
            continue;
          }
        }
        const paragraph = [];
        while (i < lines.length && lines[i].trim() && (paragraph.length === 0 || !mdStartsBlock(lines, i))) {
          paragraph.push(lines[i].trim());
          i++;
        }
        blocks.push({ type: 'paragraph', text: paragraph.join('\n') });
      }
      return blocks;
    }

    function mdFindClosingBracket(text, openIndex) {
      let depth = 0;
      for (let i = openIndex; i < text.length; i++) {
        if (text[i] === '\\') {
          i++;
          continue;
        }
        if (text[i] === '[') depth++;
        else if (text[i] === ']') {
          depth--;
          if (depth === 0) return i;
        }
      }
      return -1;
    }

    function mdFindClosingParen(text, openIndex) {
      let depth = 0;
      for (let i = openIndex; i < text.length; i++) {
        if (text[i] === '\\') {
          i++;
          continue;
        }
        if (text[i] === '(') depth++;
        else if (text[i] === ')') {
          depth--;
          if (depth === 0) return i;
        }
      }
      return -1;
    }

    function mdParseDestination(inner) {
      let value = inner.trim();
      let url = '';
      let title = '';
      if (!value) return { url, title };
      if (value.startsWith('<')) {
        const end = value.indexOf('>');
        if (end > 0) {
          url = value.slice(1, end);
          value = value.slice(end + 1).trim();
        }
      } else {
        let depth = 0;
        let end = 0;
        for (; end < value.length; end++) {
          const char = value[end];
          if (char === '\\') {
            end++;
            continue;
          }
          if (char === '(') depth++;
          else if (char === ')') {
            if (depth === 0) break;
            depth--;
          } else if (/\s/.test(char) && depth === 0) break;
        }
        url = value.slice(0, end);
        value = value.slice(end).trim();
      }
      if (value) {
        const titleMatch = value.match(/^(?:"([\s\S]*)"|'([\s\S]*)'|\(([\s\S]*)\))$/);
        if (titleMatch) title = titleMatch[1] || titleMatch[2] || titleMatch[3] || '';
      }
      return { url: url.replace(/\\([\\()])/g, '$1'), title };
    }

    const MD_DELIMITERS = [
      { token: '***', kind: 'strongem' },
      { token: '___', kind: 'strongem' },
      { token: '**', kind: 'strong' },
      { token: '__', kind: 'strong' },
      { token: '~~', kind: 'delete' },
      { token: '*', kind: 'em' },
      { token: '_', kind: 'em' },
    ];

    function mdRenderInline(text, options, keyPrefix) {
      const nodes = [];
      let buffer = '';
      let seq = 0;
      const nextKey = () => `${keyPrefix}-${seq++}`;
      const push = (node) => {
        if (buffer) {
          nodes.push(buffer);
          buffer = '';
        }
        nodes.push(node);
      };
      let i = 0;
      while (i < text.length) {
        const rest = text.slice(i);
        const ch = text[i];
        if (ch === '\\' && i + 1 < text.length && /[\\`*_{}\[\]()#+\-.!|>~]/.test(text[i + 1])) {
          buffer += text[i + 1];
          i += 2;
          continue;
        }
        if (ch === '\n') {
          push(h('br', { key: nextKey() }));
          i++;
          continue;
        }
        if (ch === '`') {
          const match = rest.match(/^(`+)([\s\S]*?)\1/);
          if (match) {
            let code = match[2].replace(/\n/g, ' ');
            if (code.length >= 2 && code.startsWith(' ') && code.endsWith(' ') && code.trim()) code = code.slice(1, -1);
            push(h('code', { key: nextKey(), style: styles.mdInlineCode }, code));
            i += match[0].length;
            continue;
          }
        }
        const isImage = ch === '!' && text[i + 1] === '[';
        if (isImage || ch === '[') {
          const bracketStart = i + (isImage ? 1 : 0);
          const close = mdFindClosingBracket(text, bracketStart);
          if (close !== -1 && text[close + 1] === '(') {
            const closeParen = mdFindClosingParen(text, close + 1);
            if (closeParen !== -1) {
              const label = text.slice(bracketStart + 1, close);
              const destination = mdParseDestination(text.slice(close + 2, closeParen));
              const safe = mdSafeUrl(destination.url, isImage);
              i = closeParen + 1;
              if (isImage) {
                if (safe) {
                  const image = h('img', {
                    key: nextKey(),
                    src: safe,
                    alt: label,
                    title: destination.title || label || undefined,
                    loading: 'lazy',
                    referrerPolicy: 'no-referrer',
                    style: styles.mdImage,
                  });
                  if (options.inLink) {
                    push(image);
                  } else {
                    const previewLabel = options.t ? options.t('imagePreview') : 'Preview image';
                    push(h('button', {
                      type: 'button',
                      style: styles.mdImageButton,
                      title: previewLabel,
                      'aria-label': label ? `${previewLabel}: ${label}` : previewLabel,
                      onClick: () => { if (options.onImageClick) options.onImageClick({ src: safe, alt: label || previewLabel }); },
                    }, image));
                  }
                } else {
                  buffer += label || 'image';
                }
                continue;
              }
              if (safe) {
                const inner = mdRenderInline(label, { ...options, inLink: true }, `${keyPrefix}-a${seq}`);
                push(h('a', {
                  key: nextKey(),
                  href: safe,
                  title: destination.title || undefined,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  style: styles.mdLink,
                }, inner));
              } else {
                const inner = mdRenderInline(label, { ...options, inLink: options.inLink }, `${keyPrefix}-l${seq}`);
                inner.forEach((node) => push(node));
              }
              continue;
            }
          }
        }
        if (ch === '<') {
          const match = rest.match(/^<((?:https?:\/\/|mailto:)[^>\s]+)>/i);
          if (match && !options.inLink) {
            const safe = mdSafeUrl(match[1], false);
            if (safe) {
              push(h('a', { key: nextKey(), href: safe, target: '_blank', rel: 'noopener noreferrer', style: styles.mdLink }, match[1]));
              i += match[0].length;
              continue;
            }
          }
        }
        if (!options.inLink && /^https?:\/\//i.test(rest)) {
          const match = rest.match(/^https?:\/\/[^\s<>"']+/i);
          if (match) {
            let urlText = match[0];
            while (/[.,;:!?]$/.test(urlText)) urlText = urlText.slice(0, -1);
            while (urlText.endsWith(')') && (urlText.match(/\(/g) || []).length < (urlText.match(/\)/g) || []).length) {
              urlText = urlText.slice(0, -1);
            }
            const safe = mdSafeUrl(urlText, false);
            if (safe) {
              push(h('a', { key: nextKey(), href: safe, target: '_blank', rel: 'noopener noreferrer', style: styles.mdLink }, urlText));
              i += urlText.length;
              continue;
            }
          }
        }
        let emphasized = false;
        for (const delimiter of MD_DELIMITERS) {
          if (!rest.startsWith(delimiter.token)) continue;
          const token = delimiter.token;
          if (token[0] === '_' && i > 0 && /[A-Za-z0-9]/.test(text[i - 1])) continue;
          if (!rest[token.length] || /\s/.test(rest[token.length])) continue;
          const close = rest.indexOf(token, token.length);
          if (close <= token.length) continue;
          const innerText = rest.slice(token.length, close);
          if (!innerText.trim() || /^\s|\s$/.test(innerText)) continue;
          if (token[0] === '_' && /[A-Za-z0-9]/.test(rest[close + token.length] || '')) continue;
          const inner = mdRenderInline(innerText, options, `${keyPrefix}-m${seq}`);
          if (delimiter.kind === 'em') push(h('em', { key: nextKey() }, inner));
          else if (delimiter.kind === 'delete') push(h('del', { key: nextKey() }, inner));
          else if (delimiter.kind === 'strongem') push(h('strong', { key: nextKey(), style: styles.mdStrong }, h('em', null, inner)));
          else push(h('strong', { key: nextKey(), style: styles.mdStrong }, inner));
          i += close + token.length;
          emphasized = true;
          break;
        }
        if (emphasized) continue;
        buffer += ch;
        i++;
      }
      if (buffer) nodes.push(buffer);
      return nodes;
    }

    function MarkdownCodeBlock({ code, lang, t }) {
      const [copied, setCopied] = useState(false);
      const timer = useRef(null);
      useEffect(() => () => {
        if (timer.current) clearTimeout(timer.current);
      }, []);
      const copy = async () => {
        let ok = false;
        try {
          if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(code);
            ok = true;
          }
        } catch (err) {
          ok = false;
        }
        if (!ok) return;
        setCopied(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), 1600);
      };
      return h('div', { style: styles.mdCodeWrap },
        h('div', { style: styles.mdCodeBar },
          h('span', { style: styles.mdCodeLang }, lang || 'code'),
          h('button', { type: 'button', style: styles.mdCodeCopy, onClick: copy, 'aria-live': 'polite' },
            h(Icon, { name: copied ? 'check' : 'copy', size: 12 }),
            copied ? t('copied') : t('copy'),
          ),
        ),
        h('pre', { style: styles.mdCodePre }, h('code', { style: styles.mdCode }, code)),
      );
    }

    function mdRenderBlocks(blocks, options, keyPrefix, inList = false) {
      return blocks.map((block, index) => {
        const key = `${keyPrefix}-${index}`;
        if (block.type === 'heading') {
          const size = block.level === 1 ? 22 : block.level === 2 ? 18.5 : block.level === 3 ? 16 : 14.5;
          return h(`h${block.level}`, { key, style: { ...styles.mdHeading, fontSize: size } },
            mdRenderInline(block.text, options, `${key}-h`));
        }
        if (block.type === 'paragraph') {
          return h('p', { key, style: inList ? styles.mdParagraphTight : styles.mdParagraph },
            mdRenderInline(block.text, options, `${key}-p`));
        }
        if (block.type === 'code') {
          return h(MarkdownCodeBlock, { key, code: block.code, lang: block.lang, t: options.t });
        }
        if (block.type === 'blockquote') {
          return h('blockquote', { key, style: styles.mdBlockquote },
            mdRenderBlocks(block.blocks, options, `${key}-q`, inList));
        }
        if (block.type === 'hr') return h('hr', { key, style: styles.mdHr });
        if (block.type === 'table') {
          return h('div', { key, style: styles.mdTableWrap },
            h('table', { style: styles.mdTable },
              h('thead', null,
                h('tr', null, block.headers.map((cell, column) => h('th', {
                  key: `h${column}`,
                  style: { ...styles.mdTh, textAlign: block.aligns[column] },
                }, mdRenderInline(cell, options, `${key}-th${column}`)))),
              ),
              h('tbody', null, block.rows.map((row, rowIndex) => h('tr', { key: `r${rowIndex}` },
                row.map((cell, column) => h('td', {
                  key: `c${column}`,
                  style: { ...styles.mdTd, textAlign: block.aligns[column] },
                }, mdRenderInline(cell, options, `${key}-td${rowIndex}-${column}`)))))),
            ),
          );
        }
        if (block.type === 'list') {
          const Tag = block.ordered ? 'ol' : 'ul';
          return h(Tag, {
            key,
            start: block.ordered && block.start !== 1 ? block.start : undefined,
            style: styles.mdList,
          }, block.items.map((item, itemIndex) => h('li', { key: `li${itemIndex}`, style: styles.mdListItem },
            mdRenderBlocks(item, options, `${key}-li${itemIndex}`, true))));
        }
        return null;
      });
    }

    function MarkdownContent({ text, t, onImageClick }) {
      const blocks = React.useMemo(() => mdParseBlocks(text), [text]);
      return h('div', { style: styles.markdownBody }, mdRenderBlocks(blocks, { t, onImageClick }, 'md'));
    }

    function ImagePreview({ src, alt, t, onClose }) {
      const closeRef = useRef(null);
      useEffect(() => {
        const previous = typeof document !== 'undefined' ? document.activeElement : null;
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            onClose();
          }
        };
        window.addEventListener('keydown', onKeyDown);
        try { if (closeRef.current) closeRef.current.focus(); } catch (err) { /* best effort */ }
        return () => {
          window.removeEventListener('keydown', onKeyDown);
          if (previous && typeof previous.focus === 'function') {
            try { previous.focus(); } catch (err) { /* best effort */ }
          }
        };
      }, [onClose]);
      return h('div', {
        style: styles.imageOverlay,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': alt || t('imagePreview'),
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) onClose();
        },
      },
        h('div', { style: styles.imageDialog },
          h('div', { style: styles.imageDialogHeader },
            h('div', { style: styles.imageDialogCaption }, alt || t('imagePreview')),
            h('button', {
              ref: closeRef,
              type: 'button',
              style: styles.iconButton,
              'aria-label': t('close'),
              title: t('close'),
              onClick: onClose,
            }, h(Icon, { name: 'close', size: 17 })),
          ),
          h('div', { style: styles.imageDialogBody },
            h('img', {
              src,
              alt: alt || t('imagePreview'),
              referrerPolicy: 'no-referrer',
              style: styles.imageDialogImage,
            }),
          ),
        ),
      );
    }

    function ErrorNotice({ text, onRetry, retryLabel, t, style }) {
      return h('div', { role: 'alert', style: { ...styles.errorBox, ...(style || {}) } },
        h('div', { style: { minWidth: 0 } }, text || t('requestFailed')),
        onRetry
          ? h('button', {
              type: 'button',
              style: { ...styles.smallButton, marginTop: 8, color: 'var(--dsw-alias-state-error-primary)', borderColor: 'var(--dsw-alias-state-error-primary)' },
              onClick: onRetry,
            }, retryLabel || t('retry'))
          : null,
      );
    }

    function Banner({ kind, text, onDismiss, t }) {
      const alert = kind === 'error' || kind === 'warning';
      const iconName = kind === 'success' ? 'check' : alert ? 'alert' : 'info';
      const iconColor = kind === 'success'
        ? 'var(--dsw-alias-state-success-primary)'
        : kind === 'error' ? 'var(--dsw-alias-state-error-primary)'
          : kind === 'warning' ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-label-tertiary)';
      const kindStyle = kind === 'success' ? styles.bannerSuccess : kind === 'error' ? styles.bannerError : kind === 'warning' ? styles.bannerWarn : styles.bannerInfo;
      return h('div', { role: kind === 'error' ? 'alert' : 'status', style: { ...styles.banner, ...kindStyle } },
        h(Icon, { name: iconName, size: 15, style: { color: iconColor, marginTop: 2 } }),
        h('span', { style: styles.bannerText }, text),
        h('button', {
          type: 'button', style: styles.bannerClose, onClick: onDismiss,
          'aria-label': t('dismiss'), title: t('dismiss'),
        }, h(Icon, { name: 'close', size: 13 })),
      );
    }

    function Modal({ title, onClose, busy, t, children, width = 560 }) {
      const panelRef = useRef(null);
      const onCloseRef = useRef(onClose);
      const busyRef = useRef(busy);
      onCloseRef.current = onClose;
      busyRef.current = busy;
      useEffect(() => {
        const panel = panelRef.current;
        const doc = panel && panel.ownerDocument;
        const previous = doc && doc.activeElement;
        const focusables = () => {
          if (!panel) return [];
          return Array.from(panel.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
            .filter((el) => !el.disabled && el.getAttribute('aria-hidden') !== 'true');
        };
        const handleKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            if (!busyRef.current && onCloseRef.current) onCloseRef.current();
            return;
          }
          if (event.key !== 'Tab' || !panel) return;
          const nodes = focusables();
          if (nodes.length === 0) {
            event.preventDefault();
            panel.focus();
            return;
          }
          const active = doc && doc.activeElement;
          const first = nodes[0];
          const last = nodes[nodes.length - 1];
          if (event.shiftKey) {
            if (active === first || active === panel || !panel.contains(active)) {
              event.preventDefault();
              last.focus();
            }
          } else if (active === last || !panel.contains(active)) {
            event.preventDefault();
            first.focus();
          }
        };
        window.addEventListener('keydown', handleKeyDown);
        const initial = focusables();
        const preferred = panel ? panel.querySelector('[data-autofocus]') : null;
        if (preferred && !preferred.disabled) {
          try { preferred.focus(); } catch (err) { /* best effort */ }
        } else if (initial.length > 0) {
          try { initial[0].focus(); } catch (err) { /* best effort */ }
        } else if (panel && typeof panel.focus === 'function') {
          try { panel.focus(); } catch (err) { /* best effort */ }
        }
        return () => {
          window.removeEventListener('keydown', handleKeyDown);
          if (previous && typeof previous.focus === 'function') {
            try { previous.focus(); } catch (err) { /* best effort */ }
          }
        };
      }, []);
      const handleBackdrop = (event) => {
        if (event.target === event.currentTarget && !busy && onClose) onClose();
      };
      return h('div', { style: styles.overlay, onMouseDown: handleBackdrop },
        h('div', {
          ref: panelRef,
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': title,
          tabIndex: -1,
          style: { ...styles.dialog, width, maxWidth: 'calc(100vw - 32px)' },
        },
          h('div', { style: styles.dialogHeader },
            h('h2', { style: styles.dialogTitle }, title),
            h('button', {
              type: 'button',
              style: { ...styles.iconButton, border: '1px solid transparent', background: 'transparent', ...(busy ? { opacity: 0.55, cursor: 'not-allowed' } : null) },
              'aria-label': t('close'),
              title: t('close'),
              disabled: busy,
              onClick: onClose,
            }, h(Icon, { name: 'close', size: 17 })),
          ),
          children,
        ),
      );
    }

    function Reader({ item, state, onBack, onRetry, t }) {
      const [copyState, setCopyState] = useState('idle');
      const [previewImage, setPreviewImage] = useState(null);
      const alive = useRef(true);
      const timer = useRef(null);
      const data = state && state.data;
      const loading = !!(state && state.loading);
      const error = state && state.error;
      const content = data && typeof data.content === 'string' ? data.content : null;

      useEffect(() => {
        alive.current = true;
        return () => {
          alive.current = false;
          if (timer.current) clearTimeout(timer.current);
        };
      }, []);

      useEffect(() => {
        setCopyState('idle');
        if (timer.current) {
          clearTimeout(timer.current);
          timer.current = null;
        }
        setPreviewImage(null);
      }, [item && item.id, data]);

      const copy = async () => {
        if (content == null || content.length === 0) return;
        let ok = false;
        try {
          if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(content);
            ok = true;
          }
        } catch (err) {
          ok = false;
        }
        if (!alive.current) return;
        setCopyState(ok ? 'copied' : 'failed');
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          if (alive.current) setCopyState('idle');
        }, 2400);
      };

      const kind = data ? data.kind : null;
      const mediaType = data && typeof data.mediaType === 'number' ? data.mediaType : null;
      let typeLabel = itemTypeLabel(item && item.type, t);
      if (kind === 'note') typeLabel = t('typeNote');
      else if (kind === 'markdown') typeLabel = t('typeMarkdown');
      else if (kind === 'image') typeLabel = t('typeImage');
      else if (kind === 'pdf') typeLabel = t('typePdf');
      else if (kind === 'text') typeLabel = t('typeText');
      else if (kind === 'unsupported' && mediaType !== null) typeLabel = tr(t, 'typeUnknown', { type: mediaType });

      const isText = kind === 'note' || kind === 'markdown' || kind === 'text';
      const fullLength = data && typeof data.length === 'number'
        ? data.length
        : content != null ? content.length : null;
      const hasCopy = content != null && content.length > 0;
      const title = (item && (item.title || item.id)) || t('untitled');

      let meta = null;
      if (data) {
        const parts = [typeLabel];
        if (isText && fullLength != null) parts.push(formatCount(t, fullLength, 'charCountOne', 'charCount'));
        meta = h('div', { style: styles.readerMeta }, parts.join(' · '));
      }

      let body = null;
      if (loading) {
        body = h('div', { style: styles.loadingBox, role: 'status' }, t('loadingContent'));
      } else if (error) {
        body = h(ErrorNotice, { text: error, onRetry, t });
      } else if (data) {
        if (kind === 'image') {
          if (typeof data.url === 'string' && data.url.trim()) {
            const image = h('img', {
              src: data.url,
              alt: title,
              referrerPolicy: 'no-referrer',
              style: styles.readerImage,
            });
            body = h('div', { style: styles.imagePane },
              h('button', {
                type: 'button',
                style: styles.imageTrigger,
                title: t('imagePreview'),
                'aria-label': `${title}: ${t('imagePreview')}`,
                onClick: () => setPreviewImage({ src: data.url, alt: title }),
              }, image),
            );
          } else {
            body = h('div', { style: styles.emptyBox }, t('imageUnavailable'));
          }
        } else if (kind === 'pdf') {
          if (typeof data.url === 'string' && data.url.trim()) {
            body = [
              h('div', { key: 'toolbar', style: styles.pdfToolbar },
                h('span', { style: styles.readerMeta }, t('pdfHint')),
                h('a', {
                  href: data.url,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  style: styles.externalLink,
                }, h(Icon, { name: 'external', size: 14 }), t('openInNewTab')),
              ),
              h('div', { key: 'pdf', style: styles.pdfPane },
                h('iframe', {
                  src: data.url,
                  title,
                  style: styles.pdfFrame,
                }),
              ),
            ];
          } else {
            body = h('div', { style: styles.emptyBox }, t('fileUnavailable'));
          }
        } else if (isText) {
          const markdown = content && content.length > 0 && kind === 'markdown';
          body = [
            data.truncated === true
              ? h('div', { key: 'truncated', style: styles.truncNotice, role: 'status' },
                  h(Icon, { name: 'alert', size: 14, style: { marginTop: 2 } }),
                  h('span', null, t('truncated')),
                )
              : null,
            content && content.length > 0
              ? markdown
                ? h('div', { key: 'content', style: styles.markdownPane },
                    h(MarkdownContent, {
                      text: content,
                      t,
                      onImageClick: (image) => setPreviewImage(image),
                    }),
                  )
                : h('div', { key: 'content', style: styles.readerPane }, content)
              : h('div', { key: 'empty', style: styles.emptyBox }, t('emptyContent')),
          ];
        } else {
          body = h('div', { style: styles.unsupportedBox },
            h(Icon, { name: 'info', size: 20, style: { color: 'var(--dsw-alias-label-tertiary)', marginTop: 1 } }),
            h('div', { style: { minWidth: 0 } },
              h('div', { style: styles.unsupportedTitle }, t('unsupportedPreview')),
              h('div', null, mediaType !== null ? tr(t, 'unsupportedDetail', { type: mediaType }) : t('unsupportedHint')),
            ),
          );
        }
      }

      return h(React.Fragment, null,
        h('div', { style: { display: 'block' } },
        h('div', { style: styles.readerTop },
          h('button', { type: 'button', style: styles.smallButton, onClick: onBack },
            h(Icon, { name: 'arrow-left', size: 14 }),
            t('back'),
          ),
          data && hasCopy
            ? h('div', { style: styles.copyArea },
                copyState === 'failed' ? h('span', { role: 'status', style: styles.copyFailed }, t('copyFailed')) : null,
                h('button', {
                  type: 'button',
                  style: styles.smallButton,
                  onClick: copy,
                  'aria-live': 'polite',
                },
                  h(Icon, { name: copyState === 'copied' ? 'check' : 'copy', size: 14 }),
                  copyState === 'copied' ? t('copied') : t('copy'),
                ),
              )
            : null,
        ),
        h('h2', { style: styles.readerTitle }, title),
        meta,
          body,
        ),
        previewImage
          ? h(ImagePreview, {
              src: previewImage.src,
              alt: previewImage.alt,
              t,
              onClose: () => setPreviewImage(null),
            })
          : null,
      );
    }

    function ConfigForm({ ctx, t, mode, onStatusChange, onBusyChange, onIndexChange }) {
      useLocaleSnapshot(ctx);
      const alive = useRef(true);
      const seq = useRef(0);
      const idxSeq = useRef(0);
      const indexRef = useRef(null);
      const syncDirtyRef = useRef(false);
      const embeddingDirtyRef = useRef(false);
      const expectSyncRef = useRef(false);
      const timersRef = useRef([]);
      const [status, setStatus] = useState(null);
      const [statusLoading, setStatusLoading] = useState(true);
      const [statusError, setStatusError] = useState(null);
      const [clientId, setClientId] = useState('');
      const [apiKey, setApiKey] = useState('');
      const [showKey, setShowKey] = useState(false);
      const [saveBusy, setSaveBusy] = useState(false);
      const [testBusy, setTestBusy] = useState(false);
      const [clearBusy, setClearBusy] = useState(false);
      const [confirmClear, setConfirmClear] = useState(false);
      const [message, setMessage] = useState(null);
      const [index, setIndex] = useState(null);
      const [indexLoading, setIndexLoading] = useState(true);
      const [indexError, setIndexError] = useState(null);
      const [syncForm, setSyncForm] = useState({ syncEnabled: true, syncIntervalMinutes: '30', deepSyncHours: '24' });
      const [embeddingForm, setEmbeddingForm] = useState({ embeddingEnabled: false, baseUrl: '', model: '', dimensions: '0', batchSize: '10', timeoutMs: '30000' });
      const [syncBusy, setSyncBusy] = useState(false);
      const [syncActionBusy, setSyncActionBusy] = useState(false);
      const [embeddingBusy, setEmbeddingBusy] = useState(false);
      const [reloadBusy, setReloadBusy] = useState(false);
      const [syncMessage, setSyncMessage] = useState(null);
      const [embeddingMessage, setEmbeddingMessage] = useState(null);
      const [embTestMessage, setEmbTestMessage] = useState(null);
      const [embTestBusy, setEmbTestBusy] = useState(false);
      const [embKey, setEmbKey] = useState('');
      const [showEmbKey, setShowEmbKey] = useState(false);
      const [keyBusy, setKeyBusy] = useState(false);
      const [keyConfirm, setKeyConfirm] = useState(false);
      const [keyMessage, setKeyMessage] = useState(null);

      useEffect(() => {
        alive.current = true;
        return () => {
          alive.current = false;
          for (const timer of timersRef.current) clearTimeout(timer);
          timersRef.current = [];
        };
      }, []);

      const fetchStatus = useCallback(async () => {
        const id = ++seq.current;
        setStatusLoading(true);
        setStatusError(null);
        try {
          const data = await post('status');
          if (!alive.current || id !== seq.current) return;
          setStatus(data);
          setStatusError(null);
          setStatusLoading(false);
        } catch (err) {
          if (!alive.current || id !== seq.current) return;
          setStatusError(errorText(err, t));
          setStatusLoading(false);
        }
      }, [t]);

      const applyIndexData = useCallback((data) => {
        const idx = (data && data.index) || null;
        if (!idx) return;
        indexRef.current = idx;
        setIndex(idx);
        setIndexError(null);
        setIndexLoading(false);
        const next = formFromSettings(data);
        if (!syncDirtyRef.current) {
          setSyncForm({ syncEnabled: next.syncEnabled, syncIntervalMinutes: next.syncIntervalMinutes, deepSyncHours: next.deepSyncHours });
        }
        if (!embeddingDirtyRef.current) {
          setEmbeddingForm({
            embeddingEnabled: next.embeddingEnabled,
            baseUrl: next.baseUrl,
            model: next.model,
            dimensions: next.dimensions,
            batchSize: next.batchSize,
            timeoutMs: next.timeoutMs,
          });
        }
        if (onIndexChange) {
          const expectSync = expectSyncRef.current;
          expectSyncRef.current = false;
          onIndexChange(idx, expectSync ? { expectSync: true } : undefined);
        }
      }, [onIndexChange]);

      const fetchIndex = useCallback(async (silent) => {
        const id = ++idxSeq.current;
        if (!silent) {
          setIndexLoading(true);
          setIndexError(null);
        }
        try {
          const data = await post('indexStatus');
          if (!alive.current || id !== idxSeq.current) return null;
          if (!data || !data.index) {
            if (!silent) {
              setIndexError(t('requestFailed'));
              setIndexLoading(false);
            }
            return null;
          }
          applyIndexData(data);
          return data;
        } catch (err) {
          if (!alive.current || id !== idxSeq.current) return null;
          if (!silent) {
            setIndexError(errorText(err, t));
            setIndexLoading(false);
          }
          return null;
        }
      }, [t, applyIndexData]);

      useEffect(() => {
        fetchStatus();
        fetchIndex(false);
      }, [fetchStatus, fetchIndex]);

      const anyBusy = saveBusy || testBusy || clearBusy || syncBusy || syncActionBusy || embeddingBusy || reloadBusy || embTestBusy || keyBusy;

      useEffect(() => {
        if (onBusyChange) onBusyChange(anyBusy);
      }, [anyBusy, onBusyChange]);

      const indexRunningConfig = !!(index && index.running);

      useEffect(() => {
        if (!indexRunningConfig) return undefined;
        const timer = setInterval(() => { fetchIndex(true); }, 1200);
        return () => clearInterval(timer);
      }, [indexRunningConfig, fetchIndex]);

      const runConfigSync = async () => {
        if (anyBusy || !index || index.available === false || index.running) return;
        setSyncMessage(null);
        setSyncActionBusy(true);
        try {
          const data = await post('startSync', { mode: 'quick' });
          if (!alive.current) return;
          if (data && data.index) applyIndexData({ index: data.index });
          setSyncMessage({ kind: 'success', text: data && data.alreadyRunning ? t('syncAlreadyRunning') : t('cfgSyncStarted') });
        } catch (err) {
          if (!alive.current) return;
          setSyncMessage({ kind: 'error', text: errorText(err, t) });
        } finally {
          if (alive.current) setSyncActionBusy(false);
        }
      };

      const fields = (status && status.fields) || {};
      const clientStatus = fields.clientId || {};
      const keyStatus = fields.apiKey || {};
      const canSave = !!status && status.writable !== false && (clientId.trim() !== '' || apiKey.trim() !== '');
      const hasCredSource = !!(status && (clientStatus.source === 'credentials' || keyStatus.source === 'credentials'));

      const scheduleIndexRefresh = (delays) => {
        for (const delay of delays) {
          const timer = setTimeout(() => {
            if (alive.current) fetchIndex(true);
          }, delay);
          timersRef.current.push(timer);
        }
      };

      const runSave = async () => {
        const id = clientId.trim();
        const key = apiKey.trim();
        if (anyBusy || !status || status.writable === false || (!id && !key)) return;
        setMessage(null);
        setSaveBusy(true);
        try {
          const params = {};
          if (id) params.clientId = id;
          if (key) params.apiKey = key;
          const data = await post('saveCredentials', params);
          if (!alive.current) return;
          setClientId('');
          setApiKey('');
          setShowKey(false);
          setConfirmClear(false);
          setMessage({ kind: 'success', text: t('saveSuccess') });
          if (data.status) {
            setStatus(data.status);
            if (onStatusChange) onStatusChange(data.status);
          }
          if (data.syncScheduled) {
            expectSyncRef.current = true;
            scheduleIndexRefresh([1400, 3600]);
          }
        } catch (err) {
          if (!alive.current) return;
          setMessage({ kind: 'error', text: errorText(err, t) });
        } finally {
          if (alive.current) setSaveBusy(false);
        }
      };

      const runTest = async () => {
        if (anyBusy || !status) return;
        setMessage(null);
        setTestBusy(true);
        try {
          const data = await post('testConnection');
          if (!alive.current) return;
          if (data && data.reachable === false) {
            setMessage({ kind: 'error', text: t('testUnreachable') });
          } else {
            const latency = data && typeof data.latencyMs === 'number' && isFinite(data.latencyMs) ? Math.round(data.latencyMs) : '—';
            setMessage({ kind: 'success', text: tr(t, 'testSuccess', { latency }) });
          }
        } catch (err) {
          if (!alive.current) return;
          setMessage({ kind: 'error', text: errorText(err, t) });
        } finally {
          if (alive.current) setTestBusy(false);
        }
      };

      const runClear = async () => {
        if (anyBusy) return;
        setMessage(null);
        setClearBusy(true);
        try {
          const data = await post('clearCredentials');
          if (!alive.current) return;
          setClientId('');
          setApiKey('');
          setShowKey(false);
          setConfirmClear(false);
          setMessage({ kind: 'success', text: t('cleared') });
          if (data.status) {
            setStatus(data.status);
            if (onStatusChange) onStatusChange(data.status);
          }
        } catch (err) {
          if (!alive.current) return;
          setMessage({ kind: 'error', text: errorText(err, t) });
        } finally {
          if (alive.current) setClearBusy(false);
        }
      };

      const handleSubmit = (event) => {
        event.preventDefault();
        if (canSave && !anyBusy) runSave();
      };

      const mergeEmbedding = (embedding) => {
        if (!embedding) return;
        const base = indexRef.current || {};
        const updated = { ...base, embedding: { ...((base && base.embedding) || {}), ...embedding } };
        indexRef.current = updated;
        setIndex(updated);
        if (onIndexChange) onIndexChange(updated);
      };

      const reloadPluginState = useCallback(async () => {
        for (let attempt = 0; attempt < SETTINGS_RELOAD_ATTEMPTS; attempt += 1) {
          await sleep(SETTINGS_RELOAD_DELAY_MS);
          if (!alive.current) return null;
          const results = await Promise.all([
            post('status').catch(() => null),
            post('indexStatus').catch(() => null),
          ]);
          if (!alive.current) return null;
          const statusData = results[0];
          const indexData = results[1];
          if (statusData) {
            seq.current += 1;
            setStatus(statusData);
            setStatusError(null);
            setStatusLoading(false);
          }
          if (indexData && indexData.index) {
            idxSeq.current += 1;
            applyIndexData(indexData);
          }
          if (statusData || (indexData && indexData.index)) {
            return { status: statusData || null, index: (indexData && indexData.index) || null };
          }
        }
        return null;
      }, [applyIndexData]);

      const runSaveSync = async (event) => {
        if (event && event.preventDefault) event.preventDefault();
        if (anyBusy) return;
        setSyncMessage(null);
        setSyncBusy(true);
        try {
          const payload = {
            syncEnabled: !!syncForm.syncEnabled,
            syncIntervalMinutes: numberOrRaw(syncForm.syncIntervalMinutes),
            deepSyncHours: numberOrRaw(syncForm.deepSyncHours),
          };
          await post('saveSettings', payload);
          if (!alive.current) return;
          syncDirtyRef.current = false;
          setSyncMessage({ kind: 'success', text: t('cfgSavedReloading') });
          setReloadBusy(true);
          const reloaded = await reloadPluginState();
          if (!alive.current) return;
          setReloadBusy(false);
          if (reloaded) {
            setSyncMessage({ kind: 'success', text: t('cfgSyncSaved') });
          } else {
            setSyncMessage({ kind: 'error', text: t('cfgSavedReloadFailed'), retry: true, savedKey: 'cfgSyncSaved' });
          }
        } catch (err) {
          if (!alive.current) return;
          setSyncMessage({ kind: 'error', text: errorText(err, t) });
        } finally {
          if (alive.current) setSyncBusy(false);
        }
      };

      const runSaveEmbedding = async (event) => {
        if (event && event.preventDefault) event.preventDefault();
        if (anyBusy) return;
        setEmbeddingMessage(null);
        setEmbTestMessage(null);
        setEmbeddingBusy(true);
        try {
          const payload = {
            embedding: {
              enabled: !!embeddingForm.embeddingEnabled,
              baseUrl: embeddingForm.baseUrl.trim(),
              model: embeddingForm.model.trim(),
              dimensions: numberOrRaw(embeddingForm.dimensions),
              batchSize: numberOrRaw(embeddingForm.batchSize),
              timeoutMs: numberOrRaw(embeddingForm.timeoutMs),
            },
          };
          await post('saveSettings', payload);
          if (!alive.current) return;
          embeddingDirtyRef.current = false;
          setEmbeddingMessage({ kind: 'success', text: t('cfgSavedReloading') });
          setReloadBusy(true);
          const reloaded = await reloadPluginState();
          if (!alive.current) return;
          setReloadBusy(false);
          if (reloaded) {
            setEmbeddingMessage({ kind: 'success', text: t('cfgEmbeddingSaved') });
          } else {
            setEmbeddingMessage({ kind: 'error', text: t('cfgSavedReloadFailed'), retry: true, savedKey: 'cfgEmbeddingSaved' });
          }
        } catch (err) {
          if (!alive.current) return;
          setEmbeddingMessage({ kind: 'error', text: errorText(err, t) });
        } finally {
          if (alive.current) setEmbeddingBusy(false);
        }
      };

      const runTestEmbedding = async () => {
        if (anyBusy) return;
        setEmbTestMessage(null);
        setEmbTestBusy(true);
        try {
          const data = await post('testEmbedding');
          if (!alive.current) return;
          const latency = data && typeof data.latencyMs === 'number' && isFinite(data.latencyMs) ? Math.round(data.latencyMs) : '—';
          const dimensions = data && typeof data.dimensions === 'number' && isFinite(data.dimensions) ? data.dimensions : '—';
          const model = data && typeof data.model === 'string' && data.model.trim() ? data.model.trim() : '';
          setEmbTestMessage({
            kind: 'success',
            text: model
              ? tr(t, 'cfgTestEmbeddingSuccessModel', { model, latency, dimensions })
              : tr(t, 'cfgTestEmbeddingSuccess', { latency, dimensions }),
          });
        } catch (err) {
          if (!alive.current) return;
          setEmbTestMessage({ kind: 'error', text: errorText(err, t) });
        } finally {
          if (alive.current) setEmbTestBusy(false);
        }
      };

      const runSaveKey = async (event) => {
        if (event && event.preventDefault) event.preventDefault();
        if (anyBusy) return;
        const key = embKey.trim();
        if (!key) {
          setKeyMessage({ kind: 'error', text: t('cfgKeyEmpty') });
          return;
        }
        setKeyMessage(null);
        setKeyBusy(true);
        try {
          const data = await post('saveEmbeddingKey', { apiKey: key });
          if (!alive.current) return;
          setEmbKey('');
          setShowEmbKey(false);
          setKeyConfirm(false);
          setKeyMessage({ kind: 'success', text: t('cfgKeySaved') });
          if (data && data.embedding) {
            mergeEmbedding(data.embedding);
          } else {
            await fetchIndex(true);
          }
        } catch (err) {
          if (!alive.current) return;
          setKeyMessage({ kind: 'error', text: errorText(err, t) });
        } finally {
          if (alive.current) setKeyBusy(false);
        }
      };

      const runClearKey = async () => {
        if (anyBusy) return;
        setKeyMessage(null);
        setKeyBusy(true);
        try {
          const data = await post('clearEmbeddingKey');
          if (!alive.current) return;
          setEmbKey('');
          setShowEmbKey(false);
          setKeyConfirm(false);
          setKeyMessage({ kind: 'success', text: t('cfgKeyCleared') });
          if (data && data.embedding) {
            mergeEmbedding(data.embedding);
          } else {
            await fetchIndex(true);
          }
        } catch (err) {
          if (!alive.current) return;
          setKeyMessage({ kind: 'error', text: errorText(err, t) });
        } finally {
          if (alive.current) setKeyBusy(false);
        }
      };

      const retryReload = async () => {
        if (anyBusy) return;
        setReloadBusy(true);
        try {
          const reloaded = await reloadPluginState();
          if (!alive.current) return;
          if (reloaded) {
            setSyncMessage((prev) => (prev && prev.retry ? { kind: 'success', text: t(prev.savedKey || 'cfgSyncSaved') } : prev));
            setEmbeddingMessage((prev) => (prev && prev.retry ? { kind: 'success', text: t(prev.savedKey || 'cfgEmbeddingSaved') } : prev));
          } else {
            setSyncMessage((prev) => (prev && prev.retry ? { ...prev, text: t('cfgSavedReloadFailed') } : prev));
            setEmbeddingMessage((prev) => (prev && prev.retry ? { ...prev, text: t('cfgSavedReloadFailed') } : prev));
          }
        } finally {
          if (alive.current) setReloadBusy(false);
        }
      };

      const renderMessage = (msg) => {
        if (!msg) return null;
        const isError = msg.kind === 'error';
        return h('div', {
          role: isError ? 'alert' : 'status',
          style: { ...styles.formMessage, ...(isError ? styles.formMessageError : styles.formMessageSuccess) },
        },
          h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 } },
            h('span', null, msg.text),
            msg.retry
              ? h('button', { type: 'button', style: btn(styles.smallButton, anyBusy), disabled: anyBusy, onClick: retryReload }, reloadBusy ? t('cfgReloadingStatus') : t('cfgRetryReload'))
              : null,
          ),
        );
      };

      const retryAll = () => {
        fetchStatus();
        fetchIndex(false);
      };

      const renderIndexStats = () => {
        if (!index) return null;
        const counts = indexCounts(index);
        const available = index.available !== false;
        const running = !!index.running;
        const nextSyncValue = formatNextTimestamp(index.nextSyncAt, t);
        const nextSyncText = nextSyncValue != null
          ? nextSyncValue
          : (index.syncEnabled ? t('timeUnscheduled') : t('cfgNextSyncOff'));
        const row = (key, label, value, isError) => h('div', { key, style: styles.statusFieldRow },
          h('span', { style: styles.statusFieldName }, label),
          h('span', { style: { ...styles.statusFieldValue, ...(isError ? styles.statusValueError : {}) } }, value),
        );
        return h('div', { style: styles.statusBox },
          h('div', { style: styles.statusLine },
            h('span', { style: { ...styles.statusDot, background: available ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-label-tertiary)' } }),
            h('span', null, running ? tr(t, 'indexRunning', { mode: syncModeLabel(index.runningMode || 'quick', t) }) : t('cfgIndexStatsLabel')),
          ),
          available
            ? null
            : h('div', { style: { ...styles.helper, color: 'var(--dsw-alias-state-error-primary)' }, role: 'status' }, indexUnavailableText(index, t)),
          h('div', { style: styles.statusFields },
            row('stats', t('cfgIndexStatsLabel'), tr(t, 'cfgIndexStats', { indexed: counts.indexed, skipped: counts.skipped, errors: counts.errors, chunks: counts.chunks })),
            row('last-sync', t('cfgIndexLastSyncLabel'), formatTimestamp(index.lastSyncAt, t)),
            row('next-sync', t('cfgIndexNextSyncLabel'), nextSyncText),
            index.lastError ? row('last-error', t('cfgIndexLastErrorLabel'), localizeHostMessage(index.lastError, t), !/^同步完成，但有/.test(String(index.lastError))) : null,
          ),
          index.dir ? h('div', { style: styles.helper }, tr(t, 'cfgIndexDir', { dir: index.dir })) : null,
        );
      };

      const renderStatusSummary = () => {
        if (statusLoading && !status) {
          return h('div', { style: styles.loadingBox, role: 'status' }, t('configSummaryChecking'));
        }
        if (!status) return null;
        const configured = !!status.configured;
        const fieldRow = (label, field) => {
          const enabled = !!(field && field.configured);
          return h('div', { style: styles.statusFieldRow },
            h('span', { style: styles.statusFieldName }, label),
            h('span', { style: styles.statusFieldValue },
              enabled ? `${t('fieldConfigured')} · ${tr(t, 'fieldSource', { source: sourceLabel(field.source, t) })}` : t('fieldNotConfigured'),
            ),
          );
        };
        return h('div', { style: styles.statusBox },
          h('div', { style: styles.statusLine },
            h('span', { style: { ...styles.statusDot, background: configured ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-label-tertiary)' } }),
            h('span', null, configured ? t('configSummaryConfigured') : t('configSummaryNotConfigured')),
          ),
          h('div', { style: styles.statusFields },
            fieldRow(t('fieldClientId'), clientStatus),
            fieldRow(t('fieldApiKey'), keyStatus),
          ),
        );
      };

      const renderVectorStatus = () => {
        const emb = (index && index.embedding) || {};
        const vectors = typeof emb.vectors === 'number' && isFinite(emb.vectors) ? emb.vectors : 0;
        const total = typeof emb.vectorsTotal === 'number' && isFinite(emb.vectorsTotal) ? emb.vectorsTotal : 0;
        const ready = emb.ready === true;
        const enabled = emb.enabled === true;
        const keyConfigured = emb.keyConfigured === true;
        const embError = (index && index.embeddingError) || emb.embeddingError || '';
        const lines = [];
        if (!enabled) {
          lines.push(h('div', { key: 'vec-off', style: styles.helper }, t('cfgVectorDisabled')));
        } else {
          lines.push(h('div', { key: 'vec-status', style: styles.statusLine },
            h('span', { style: { ...styles.statusDot, background: ready ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-label-tertiary)' } }),
            h('span', null, tr(t, 'cfgVectorStatus', { vectors, total, state: ready ? t('cfgVectorReady') : t('cfgVectorNotReady') })),
          ));
          if (ready) {
            lines.push(h('div', { key: 'vec-ready', style: styles.helper }, t('cfgVectorReadyHint')));
          } else {
            if (!keyConfigured) lines.push(h('div', { key: 'vec-key', style: styles.helper }, t('cfgVectorKeyMissing')));
            lines.push(h('div', { key: 'vec-pending', style: styles.helper }, t('cfgVectorPending')));
          }
          if (embError) {
            lines.push(h('div', { key: 'vec-error', style: { ...styles.indexErrorText, marginTop: 5 } }, tr(t, 'cfgVectorError', { error: localizeHostMessage(embError, t) })));
          }
        }
        return h('div', { style: styles.statusBox }, lines);
      };

      const privacyBox = h('div', { style: styles.noteBox },
        h(Icon, { name: 'info', size: 15, style: { marginTop: 2, flexShrink: 0 } }),
        h('div', { style: { minWidth: 0 } },
          h('div', { style: { fontWeight: 600, color: 'var(--dsw-alias-label-primary)', marginBottom: 4 } }, t('cfgPrivacyTitle')),
          h('ul', { style: styles.privacyList },
            h('li', { style: styles.privacyItem }, t('cfgPrivacyChunks')),
            h('li', { style: styles.privacyItem }, t('cfgPrivacyLocal')),
            h('li', { style: styles.privacyItem }, t('cfgPrivacyKey')),
          ),
        ),
      );

      const renderIndexSections = () => {
        if (!index && indexLoading) {
          return h('div', { style: styles.cfgSection },
            h('div', { style: styles.loadingBox, role: 'status' }, t('loading')),
          );
        }
        if (!index) {
          return h('div', { style: styles.cfgSection },
            h(ErrorNotice, { text: indexError || t('requestFailed'), onRetry: () => fetchIndex(false), t }),
          );
        }
        const emb = index.embedding || {};
        const keyConfigured = emb.keyConfigured === true;
        const keySource = keyConfigured ? sourceLabel(emb.keySource, t) : '';
        const keyMasked = keyConfigured && typeof emb.keyMasked === 'string' && emb.keyMasked ? emb.keyMasked : '—';

        const syncSection = h('section', { style: styles.cfgSection, 'aria-label': t('cfgSyncSection') },
          h('h4', { style: styles.cfgSectionTitle }, t('cfgSyncSection')),
          renderIndexStats(),
          h('form', { onSubmit: runSaveSync, noValidate: true, style: styles.form, 'aria-label': t('cfgSyncFormLabel') },
            h('div', { style: styles.field },
              h('label', { style: styles.checkboxRow, htmlFor: 'dsh-ima-sync-enabled' },
                h('input', {
                  id: 'dsh-ima-sync-enabled',
                  type: 'checkbox',
                  checked: !!syncForm.syncEnabled,
                  disabled: anyBusy,
                  style: styles.checkbox,
                  onChange: (event) => {
                    syncDirtyRef.current = true;
                    setSyncForm((prev) => ({ ...prev, syncEnabled: event.target.checked }));
                  },
                }),
                h('span', { style: styles.checkboxLabel }, t('cfgSyncEnabled')),
              ),
              h('div', { style: styles.helper }, t('cfgSyncEnabledHint')),
              h('div', { style: styles.helper }, t('cfgSyncScopeNote')),
            ),
            h('div', { style: styles.fieldGrid },
              h('div', { style: styles.gridField },
                h('label', { htmlFor: 'dsh-ima-sync-interval', style: styles.fieldLabel }, t('cfgSyncInterval')),
                h('input', {
                  id: 'dsh-ima-sync-interval',
                  type: 'number',
                  min: 5,
                  max: 1440,
                  step: 1,
                  inputMode: 'numeric',
                  value: syncForm.syncIntervalMinutes,
                  disabled: anyBusy,
                  style: styles.input,
                  onChange: (event) => {
                    syncDirtyRef.current = true;
                    setSyncForm((prev) => ({ ...prev, syncIntervalMinutes: event.target.value }));
                  },
                }),
                h('div', { style: styles.helper }, t('cfgSyncIntervalHint')),
              ),
              h('div', { style: styles.gridField },
                h('label', { htmlFor: 'dsh-ima-deep-interval', style: styles.fieldLabel }, t('cfgDeepInterval')),
                h('input', {
                  id: 'dsh-ima-deep-interval',
                  type: 'number',
                  min: 0,
                  max: 168,
                  step: 1,
                  inputMode: 'numeric',
                  value: syncForm.deepSyncHours,
                  disabled: anyBusy,
                  style: styles.input,
                  onChange: (event) => {
                    syncDirtyRef.current = true;
                    setSyncForm((prev) => ({ ...prev, deepSyncHours: event.target.value }));
                  },
                }),
                h('div', { style: styles.helper }, t('cfgDeepIntervalHint')),
              ),
            ),
            h('div', { style: styles.formActions },
              h('button', {
                type: 'button',
                style: btn(styles.secondaryButton, anyBusy || !index || index.available === false || indexRunningConfig || !(index.tracked && index.tracked.total > 0)),
                disabled: anyBusy || !index || index.available === false || indexRunningConfig || !(index.tracked && index.tracked.total > 0),
                onClick: runConfigSync,
              }, indexRunningConfig || syncActionBusy ? t('cfgSyncing') : t('cfgSyncNow')),
              h('button', { type: 'submit', style: btn(styles.primaryButton, anyBusy || indexRunningConfig), disabled: anyBusy || indexRunningConfig }, syncBusy || reloadBusy ? t('saving') : t('cfgSaveSync')),
            ),
            renderMessage(syncMessage),
          ),
        );

        const embeddingSection = h('section', { style: styles.cfgSection, 'aria-label': t('cfgEmbeddingSection') },
          h('h4', { style: styles.cfgSectionTitle }, t('cfgEmbeddingSection')),
          h('form', { onSubmit: runSaveEmbedding, noValidate: true, style: styles.form, 'aria-label': t('cfgEmbeddingFormLabel') },
            h('div', { style: styles.field },
              h('label', { style: styles.checkboxRow, htmlFor: 'dsh-ima-embedding-enabled' },
                h('input', {
                  id: 'dsh-ima-embedding-enabled',
                  type: 'checkbox',
                  checked: !!embeddingForm.embeddingEnabled,
                  disabled: anyBusy,
                  style: styles.checkbox,
                  onChange: (event) => {
                    embeddingDirtyRef.current = true;
                    setEmbeddingForm((prev) => ({ ...prev, embeddingEnabled: event.target.checked }));
                  },
                }),
                h('span', { style: styles.checkboxLabel }, t('cfgEmbeddingEnabled')),
              ),
            ),
            h('div', { style: styles.field },
              h('label', { htmlFor: 'dsh-ima-embedding-base-url', style: styles.fieldLabel }, t('cfgEmbeddingBaseUrl')),
              h('input', {
                id: 'dsh-ima-embedding-base-url',
                type: 'text',
                value: embeddingForm.baseUrl,
                placeholder: t('cfgEmbeddingBaseUrlPlaceholder'),
                autoComplete: 'off',
                spellCheck: false,
                autoCapitalize: 'off',
                disabled: anyBusy,
                style: styles.input,
                onChange: (event) => {
                  embeddingDirtyRef.current = true;
                  setEmbeddingForm((prev) => ({ ...prev, baseUrl: event.target.value }));
                },
              }),
              h('div', { style: styles.helper }, t('cfgEmbeddingBaseUrlExample')),
            ),
            h('div', { style: styles.field },
              h('label', { htmlFor: 'dsh-ima-embedding-model', style: styles.fieldLabel }, t('cfgEmbeddingModel')),
              h('input', {
                id: 'dsh-ima-embedding-model',
                type: 'text',
                value: embeddingForm.model,
                placeholder: t('cfgEmbeddingModelPlaceholder'),
                autoComplete: 'off',
                spellCheck: false,
                autoCapitalize: 'off',
                disabled: anyBusy,
                style: styles.input,
                onChange: (event) => {
                  embeddingDirtyRef.current = true;
                  setEmbeddingForm((prev) => ({ ...prev, model: event.target.value }));
                },
              }),
            ),
            h('div', { style: styles.fieldGrid },
              h('div', { style: styles.gridField },
                h('label', { htmlFor: 'dsh-ima-embedding-dimensions', style: styles.fieldLabel }, t('cfgEmbeddingDimensions')),
                h('input', {
                  id: 'dsh-ima-embedding-dimensions',
                  type: 'number',
                  min: 0,
                  max: 8192,
                  step: 1,
                  inputMode: 'numeric',
                  value: embeddingForm.dimensions,
                  disabled: anyBusy,
                  style: styles.input,
                  onChange: (event) => {
                    embeddingDirtyRef.current = true;
                    setEmbeddingForm((prev) => ({ ...prev, dimensions: event.target.value }));
                  },
                }),
                h('div', { style: styles.helper }, t('cfgEmbeddingDimensionsHint')),
              ),
              h('div', { style: styles.gridField },
                h('label', { htmlFor: 'dsh-ima-embedding-batch-size', style: styles.fieldLabel }, t('cfgEmbeddingBatchSize')),
                h('input', {
                  id: 'dsh-ima-embedding-batch-size',
                  type: 'number',
                  min: 1,
                  max: 64,
                  step: 1,
                  inputMode: 'numeric',
                  value: embeddingForm.batchSize,
                  disabled: anyBusy,
                  style: styles.input,
                  onChange: (event) => {
                    embeddingDirtyRef.current = true;
                    setEmbeddingForm((prev) => ({ ...prev, batchSize: event.target.value }));
                  },
                }),
                h('div', { style: styles.helper }, t('cfgEmbeddingBatchSizeHint')),
              ),
              h('div', { style: styles.gridField },
                h('label', { htmlFor: 'dsh-ima-embedding-timeout', style: styles.fieldLabel }, t('cfgEmbeddingTimeout')),
                h('input', {
                  id: 'dsh-ima-embedding-timeout',
                  type: 'number',
                  min: 1000,
                  max: 120000,
                  step: 100,
                  inputMode: 'numeric',
                  value: embeddingForm.timeoutMs,
                  disabled: anyBusy,
                  style: styles.input,
                  onChange: (event) => {
                    embeddingDirtyRef.current = true;
                    setEmbeddingForm((prev) => ({ ...prev, timeoutMs: event.target.value }));
                  },
                }),
                h('div', { style: styles.helper }, t('cfgEmbeddingTimeoutHint')),
              ),
            ),
            h('div', { style: styles.formActions },
              h('button', { type: 'submit', style: btn(styles.primaryButton, anyBusy), disabled: anyBusy }, embeddingBusy || reloadBusy ? t('saving') : t('cfgSaveEmbedding')),
              h('button', { type: 'button', style: btn(styles.secondaryButton, anyBusy), disabled: anyBusy, onClick: runTestEmbedding }, embTestBusy ? t('cfgTestingEmbedding') : t('cfgTestEmbedding')),
            ),
            h('div', { style: styles.helper }, t('cfgEmbeddingTestHint')),
            renderMessage(embeddingMessage),
            renderMessage(embTestMessage),
          ),
          h('form', { onSubmit: runSaveKey, noValidate: true, style: styles.cfgSubSection, 'aria-label': t('cfgEmbeddingKeyLabel') },
            h('h5', { style: styles.cfgSubTitle }, t('cfgEmbeddingKeyLabel')),
            h('div', { style: styles.keyStatusText, role: 'status' },
              keyConfigured ? tr(t, 'cfgKeyStatusConfigured', { source: keySource, masked: keyMasked }) : t('cfgKeyNotConfigured'),
            ),
            h('div', { style: { ...styles.field, marginTop: 8 } },
              h('label', { htmlFor: 'dsh-ima-embedding-key', style: styles.fieldLabel }, t('cfgEmbeddingKeyLabel')),
              h('div', { style: styles.inputRow },
                h('input', {
                  id: 'dsh-ima-embedding-key',
                  type: showEmbKey ? 'text' : 'password',
                  value: embKey,
                  placeholder: keyConfigured ? t('cfgEmbeddingKeyPlaceholderConfigured') : t('cfgEmbeddingKeyPlaceholder'),
                  autoComplete: 'off',
                  spellCheck: false,
                  autoCapitalize: 'off',
                  disabled: anyBusy,
                  style: { ...styles.input, flex: '1 1 auto', minWidth: 0, width: 'auto' },
                  onChange: (event) => {
                    setEmbKey(event.target.value);
                    if (keyMessage) setKeyMessage(null);
                  },
                }),
                h('button', {
                  type: 'button',
                  style: btn(styles.eyeButton, anyBusy),
                  'aria-label': showEmbKey ? t('hideApiKey') : t('showApiKey'),
                  title: showEmbKey ? t('hideApiKey') : t('showApiKey'),
                  'aria-pressed': showEmbKey,
                  disabled: anyBusy,
                  onClick: () => setShowEmbKey((value) => !value),
                }, h(Icon, { name: showEmbKey ? 'eye-off' : 'eye', size: 17 })),
              ),
              h('div', { style: styles.helper }, t('cfgKeyNotNeeded')),
            ),
            h('div', { style: styles.formActions },
              h('button', { type: 'submit', style: btn(styles.secondaryButton, anyBusy || embKey.trim() === ''), disabled: anyBusy || embKey.trim() === '' }, keyBusy ? t('cfgSavingKey') : t('cfgSaveKey')),
              keyConfigured && !keyConfirm
                ? h('button', { type: 'button', style: btn(styles.dangerOutlineButton, anyBusy), disabled: anyBusy, onClick: () => { setKeyMessage(null); setKeyConfirm(true); } }, t('cfgClearKey'))
                : null,
            ),
            keyConfirm
              ? h('div', { style: styles.confirmBox, role: 'group', 'aria-label': t('cfgKeyClearConfirm') },
                  h('span', { style: styles.confirmText }, t('cfgKeyClearConfirm')),
                  h('div', { style: styles.confirmActions },
                    h('button', { type: 'button', style: btn(styles.dangerButton, anyBusy), disabled: anyBusy, onClick: runClearKey }, keyBusy ? t('cfgClearingKey') : t('cfgKeyClearConfirmYes')),
                    h('button', { type: 'button', style: btn(styles.secondaryButton, anyBusy), disabled: anyBusy, onClick: () => setKeyConfirm(false) }, t('cancel')),
                  ),
                )
              : null,
            renderMessage(keyMessage),
          ),
          h('div', { style: styles.cfgSubSection },
            h('h5', { style: styles.cfgSubTitle }, t('cfgVectorStatusTitle')),
            renderVectorStatus(),
          ),
          privacyBox,
        );

        return h('div', null, syncSection, embeddingSection);
      };

      const help = h('div', { style: styles.configHelp },
        h('div', { style: styles.helpTitle }, t('configWhereTitle')),
        h('p', { style: styles.helpText },
          t('configWhereBody'), ' ',
          h('a', { href: IMA_SITE, target: '_blank', rel: 'noreferrer', style: styles.link }, t('configWhereLink')),
        ),
        h('p', { style: styles.helpText }, t('configStorageNote')),
        h('p', { style: { ...styles.helpText, marginBottom: 0 } }, t('configPrecedence')),
      );

      let body;
      if (status) {
        const messageBox = message
          ? h('div', {
              role: message.kind === 'error' ? 'alert' : 'status',
              style: { ...styles.formMessage, ...(message.kind === 'error' ? styles.formMessageError : styles.formMessageSuccess) },
            }, message.text)
          : null;

        const credentialsSection = h('section', { 'aria-label': t('cfgCredentialsSection') },
          h('h4', { style: styles.cfgSectionTitle }, t('cfgCredentialsSection')),
          h('form', { onSubmit: handleSubmit, noValidate: true, style: styles.form },
          renderStatusSummary(),
          status.writable === false
            ? h('div', { style: styles.warnBox, role: 'note' },
                h(Icon, { name: 'alert', size: 15, style: { marginTop: 2 } }),
                h('span', null, t('configReadOnlyNote')),
              )
            : null,
          h('div', { style: styles.field },
            h('label', { htmlFor: 'dsh-ima-client-id', style: styles.fieldLabel }, t('fieldClientId')),
            h('input', {
              id: 'dsh-ima-client-id',
              type: 'text',
              value: clientId,
              placeholder: t('placeholderClientId'),
              autoComplete: 'off',
              spellCheck: false,
              autoCapitalize: 'off',
              disabled: anyBusy,
              style: styles.input,
              onChange: (event) => setClientId(event.target.value),
            }),
            (clientStatus.configured || (typeof clientStatus.masked === 'string' && clientStatus.masked)) ? h('div', { style: styles.helper },
              clientStatus.configured ? h('span', { style: styles.helperLine }, t('fieldAlreadyConfigured')) : null,
              typeof clientStatus.masked === 'string' && clientStatus.masked
                ? h('span', { style: styles.helperLine }, tr(t, 'maskedHint', { masked: clientStatus.masked }))
                : null,
            ) : null,
          ),
          h('div', { style: styles.field },
            h('label', { htmlFor: 'dsh-ima-api-key', style: styles.fieldLabel }, t('fieldApiKey')),
            h('div', { style: styles.inputRow },
              h('input', {
                id: 'dsh-ima-api-key',
                type: showKey ? 'text' : 'password',
                value: apiKey,
                placeholder: t('placeholderApiKey'),
                autoComplete: 'off',
                spellCheck: false,
                autoCapitalize: 'off',
                disabled: anyBusy,
                style: { ...styles.input, flex: '1 1 auto', minWidth: 0, width: 'auto' },
                onChange: (event) => setApiKey(event.target.value),
              }),
              h('button', {
                type: 'button',
                style: btn(styles.eyeButton, anyBusy),
                'aria-label': showKey ? t('hideApiKey') : t('showApiKey'),
                title: showKey ? t('hideApiKey') : t('showApiKey'),
                'aria-pressed': showKey,
                disabled: anyBusy,
                onClick: () => setShowKey((value) => !value),
              }, h(Icon, { name: showKey ? 'eye-off' : 'eye', size: 17 })),
            ),
            keyStatus.configured ? h('div', { style: styles.helper }, t('fieldAlreadyConfigured')) : null,
          ),
          h('div', { style: styles.formActions },
            h('button', { type: 'submit', style: btn(styles.primaryButton, !canSave || anyBusy), disabled: !canSave || anyBusy }, saveBusy ? t('saving') : t('save')),
            h('button', { type: 'button', style: btn(styles.secondaryButton, anyBusy || !status), disabled: anyBusy || !status, onClick: runTest }, testBusy ? t('testing') : t('testConnection')),
            hasCredSource && !confirmClear
              ? h('button', { type: 'button', style: btn(styles.dangerOutlineButton, anyBusy), disabled: anyBusy, onClick: () => { setMessage(null); setConfirmClear(true); } }, t('clearSaved'))
              : null,
          ),
          confirmClear
            ? h('div', { style: styles.confirmBox, role: 'group', 'aria-label': t('clearConfirmPrompt') },
                h('span', { style: styles.confirmText }, t('clearConfirmPrompt')),
                h('div', { style: styles.confirmActions },
                  h('button', { type: 'button', style: btn(styles.dangerButton, anyBusy), disabled: anyBusy, onClick: runClear }, clearBusy ? t('clearing') : t('clearConfirm')),
                  h('button', { type: 'button', style: btn(styles.secondaryButton, anyBusy), disabled: anyBusy, onClick: () => setConfirmClear(false) }, t('cancel')),
                ),
              )
            : null,
          messageBox,
          ),
          help,
        );
        body = h('div', null, credentialsSection, renderIndexSections());
      } else if (statusError) {
        body = h(ErrorNotice, { text: statusError, onRetry: retryAll, t });
      } else {
        body = h('div', { style: styles.loadingBox, role: 'status' }, t('configSummaryChecking'));
      }

      if (mode === 'page') {
        return h('section', { style: styles.configCard, 'aria-label': t('configTitle') },
          h('div', { style: styles.configCardHeader },
            h('h3', { style: styles.configCardTitle }, t('configTitle')),
          ),
          body,
        );
      }
      return h('div', null, body);
    }

    function ConfigDialog({ ctx, t, onClose, onStatusChange, onIndexChange }) {
      const [busy, setBusy] = useState(false);
      useEffect(() => {
        if (busy) setBusy(false);
      }, []);
      return h(Modal, { title: t('configTitle'), onClose, busy, t, width: 640 },
        h(ConfigForm, { ctx, t, mode: 'dialog', onStatusChange, onBusyChange: setBusy, onIndexChange }),
      );
    }

    const uploadPath = (path, t) => path.length === 1
      ? `${path[0].name} / ${t('uploadRoot')}`
      : path.map((part) => part.name).join(' / ');

    function UploadDestination({ t, onSelect, onCancel, trackedKbs = [] }) {
      const [path, setPath] = useState([]);
      const [cursor, setCursor] = useState('');
      const [items, setItems] = useState([]);
      const [next, setNext] = useState('');
      const [error, setError] = useState('');
      const [loading, setLoading] = useState(true);
      const [retry, setRetry] = useState(0);
      const navigate = (parts) => {
        setItems([]);
        setCursor('');
        setNext('');
        setError('');
        setLoading(true);
        setPath(parts);
      };
      useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError('');
        if (!path.length) {
          setItems(trackedKbs.map((kb) => ({ id: kb.id, name: kb.name || kb.id })));
          setNext('');
          setLoading(false);
          return () => { cancelled = true; };
        }
        const params = { cursor };
        if (path.length) params.knowledgeBaseId = path[0].id;
        if (path.length > 1) params.folderId = path[path.length - 1].id;
        post(path.length ? 'listKnowledge' : 'addableKnowledgeBases', params).then((data) => {
          if (cancelled) return;
          const folders = data.items.filter((item) => item.id && (!path.length || item.type === 99));
          setItems((prev) => mergeUnique(prev, folders, !!cursor));
          setNext(!data.isEnd && data.nextCursor !== cursor ? data.nextCursor : '');
        }).catch((err) => {
          if (!cancelled) setError(errorText(err, t));
        }).finally(() => {
          if (!cancelled) setLoading(false);
        });
        return () => { cancelled = true; };
      }, [path, cursor, retry, t, trackedKbs]);
      return h('div', null,
        h('div', { style: styles.actionRow },
          h('button', { type: 'button', style: styles.smallButton, onClick: () => navigate([]) }, t('uploadBases')),
          path.map((part, i) => h('button', {
            type: 'button', key: part.id, style: { ...styles.smallButton, overflowWrap: 'anywhere' },
            onClick: () => navigate(path.slice(0, i + 1)),
          }, part.name)),
        ),
        h('div', { style: { ...styles.kbList, marginTop: 10, maxHeight: '36vh', overflowY: 'auto' } },
          items.map((item) => {
            const name = item.name || item.title || item.id;
            return h('button', {
              key: item.id, type: 'button', style: styles.kbItem,
              onClick: () => navigate([...path, { id: item.id, name }]),
            }, h('span', { style: styles.actionRow }, h(Icon, { name: path.length ? 'folder' : 'ima', size: 16 }), name));
          }),
          !items.length && !error && !loading ? h('div', { style: styles.helper }, t(path.length ? 'uploadNoFolders' : 'uploadNoTrackedBases')) : null,
          loading ? h('div', { role: 'status' }, t('loading'))
            : error ? h(ErrorNotice, { text: error, onRetry: () => setRetry((n) => n + 1), t })
              : next ? h('button', { type: 'button', style: styles.smallButton, onClick: () => setCursor(next) }, t('loadMore')) : null,
        ),
        h('div', { style: styles.formActions },
          h('button', { type: 'button', style: styles.secondaryButton, onClick: onCancel }, t('cancel')),
          path.length ? h('button', {
            type: 'button', style: btn(styles.primaryButton, loading || !!error), disabled: loading || !!error,
            onClick: () => onSelect(path),
          }, t('uploadHere')) : null,
        ),
      );
    }

    async function sendUpload(file, path, signal, report, t) {
      if (!file.size) throw new Error(t('uploadEmpty'));
      if (file.size > 200 * 1024 * 1024) throw new Error(t('uploadTooLarge'));
      const url = `${API_PATH}/upload`;
      const headers = {
        'Content-Type': 'application/octet-stream',
        'X-Ima-Name': encodeURIComponent(file.name),
        'X-Ima-Kb': encodeURIComponent(path[0].id),
      };
      if (path.length > 1) headers['X-Ima-Folder'] = encodeURIComponent(path[path.length - 1].id);
      let status, data;
      if (window.location.protocol === 'file:' || typeof XMLHttpRequest === 'undefined') {
        // Desktop's fetch bridge transports the bytes over IPC.
        report('uploadReading');
        const body = await file.arrayBuffer();
        signal.throwIfAborted();
        report('uploadSending');
        const response = await fetch(url, { method: 'POST', headers, body, signal }).catch(() => {
          throw new Error(t('uploadUnknown'));
        });
        status = response.status;
        data = await response.json().catch(() => null);
      } else {
        const xhr = new XMLHttpRequest();
        const abort = () => xhr.abort();
        signal.addEventListener('abort', abort, { once: true });
        try {
          await new Promise((resolve, reject) => {
            xhr.open('POST', url);
            xhr.responseType = 'json';
            for (const [key, value] of Object.entries(headers)) xhr.setRequestHeader(key, value);
            xhr.upload.onprogress = (event) => {
              if (event.lengthComputable && event.total) report('uploadTransfer', Math.floor(100 * event.loaded / event.total));
            };
            xhr.upload.onload = () => report('uploadProcessing');
            xhr.onload = resolve;
            xhr.onerror = xhr.onabort = xhr.ontimeout = () => reject(new Error(t('uploadUnknown')));
            xhr.send(file);
          });
          status = xhr.status;
          data = xhr.response;
        } finally {
          signal.removeEventListener('abort', abort);
        }
      }
      if (status < 200 || status >= 300 || data?.ok !== true) {
        throw Object.assign(new Error(data?.error || t(status === 413 ? 'uploadTooLarge' : 'uploadUnknown')), { status });
      }
      return data;
    }

    function UploadDialog({ initialPath, trackedKbs = [], t, onClose, onUploaded }) {
      const [target, setTarget] = useState(initialPath);
      const [choosing, setChoosing] = useState(false);
      const [queue, setQueue] = useState([]);
      const [busy, setBusy] = useState(false);
      const [dragging, setDragging] = useState(false);
      const input = useRef(null);
      const request = useRef(null);
      const sequence = useRef(0);
      useEffect(() => () => { request.current?.abort(); }, []);
      const add = (files) => {
        if (request.current || choosing) return;
        const entries = Array.from(files, (file) => {
          const error = !file.size ? t('uploadEmpty') : file.size > 200 * 1024 * 1024 ? t('uploadTooLarge') : '';
          return { id: ++sequence.current, file, error, phase: error ? 'invalid' : 'uploadQueued' };
        });
        setQueue((prev) => [...prev, ...entries]);
      };
      const update = (id, patch) => setQueue((prev) => prev.map((row) => row.id === id ? { ...row, ...patch } : row));
      const run = async (entries, destination = target) => {
        if (!entries.length || request.current || choosing) return;
        const controller = new AbortController();
        request.current = controller;
        setBusy(true);
        let uploaded = 0, scheduled = false;
        try {
          for (const { id, file } of entries) {
            if (controller.signal.aborted) break;
            const report = (phase, percent) => update(id, { phase, percent, error: '' });
            report('uploadSending');
            try {
              const result = await sendUpload(file, destination, controller.signal, report, t);
              uploaded++;
              scheduled ||= !!result.syncScheduled;
              update(id, { phase: 'uploadDone', path: destination });
            } catch (err) {
              const phase = err.status === 413 ? 'invalid' : err.status >= 400 && err.status < 500 ? 'failed' : 'unknown';
              const message = errorText(err, t);
              update(id, { phase, path: destination, error: phase === 'unknown' ? `${message} ${t('uploadVerify')}` : message });
            }
          }
        } finally {
          request.current = null;
          setBusy(false);
          if (uploaded && !controller.signal.aborted) onUploaded(destination, scheduled);
        }
      };
      const ready = queue.filter((row) => row.phase === 'uploadQueued');
      const failed = queue.filter((row) => row.phase === 'failed');
      const retryable = failed.filter((row) => row.path === target);
      const unknown = queue.filter((row) => row.phase === 'unknown').length;
      const invalid = queue.filter((row) => row.phase === 'invalid').length;
      const done = queue.filter((row) => row.phase === 'uploadDone').length;
      const preventDrop = (event) => { event.stopPropagation(); event.preventDefault(); };
      return h(Modal, { title: t('uploadButton'), onClose, busy, t, width: 580 },
        choosing ? h(UploadDestination, {
          t, trackedKbs, onCancel: () => setChoosing(false), onSelect: (path) => { setTarget(path); setChoosing(false); },
        }) : h('div', {
          onDragOver: (event) => { preventDrop(event); if (!busy) setDragging(true); },
          onDragLeave: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); },
          onDrop: (event) => { preventDrop(event); setDragging(false); add(event.dataTransfer.files); },
        },
          h('div', { style: styles.actionRow },
            h('span', { style: styles.fieldLabel }, t('uploadTarget')),
            h('strong', { style: { flex: '1 1 160px', fontSize: 14, overflowWrap: 'anywhere' } }, uploadPath(target, t)),
            h('button', { type: 'button', style: btn(styles.smallButton, busy), disabled: busy, onClick: () => setChoosing(true) }, t('uploadChange')),
          ),
          h('input', {
            type: 'file', multiple: true, hidden: true, 'aria-hidden': true, ref: input, disabled: busy,
            onChange: (event) => { add(event.target.files); event.target.value = ''; },
          }),
          h('button', {
            type: 'button', disabled: busy, 'data-autofocus': true, onClick: () => input.current.click(),
            style: btn({ ...styles.secondaryButton, width: '100%', padding: '24px 10px', marginTop: 14, borderStyle: 'dashed',
              borderColor: dragging ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l2)' }, busy),
          }, h(Icon, { name: 'upload' }), t('uploadChoose')),
          h('div', { style: styles.helper }, t('uploadHint')),
          queue.length ? h('div', { style: { maxHeight: '35vh', overflowY: 'auto', marginTop: 10 } },
            queue.map((row) => h('div', { key: row.id, style: { ...styles.actionRow, padding: '8px 0', borderBottom: '1px solid var(--dsw-alias-border-l1)' } },
              h('div', { style: { flex: '1 1 145px', fontSize: 13, overflowWrap: 'anywhere' } },
                row.file.name,
                h('div', { style: styles.helper }, row.file.size < 1048576 ? `${Math.ceil(row.file.size / 1024)} KB` : `${(row.file.size / 1048576).toFixed(1)} MB`,
                  row.path ? ` · ${uploadPath(row.path, t)}` : null),
                row.error ? h('div', { style: { ...styles.helper, color: 'var(--dsw-alias-state-error-primary)' } }, row.error) : null,
              ),
              row.phase === 'invalid' ? null : row.error ? h('button', { type: 'button', disabled: busy, style: btn(styles.smallButton, busy), onClick: () => run([row], row.path) }, t(row.phase === 'unknown' ? 'uploadChecked' : 'retry'))
                : h('span', { style: styles.helper }, tr(t, row.phase, { percent: row.percent })),
              row.phase !== 'uploadDone' && !busy ? h('button', {
                type: 'button', style: styles.iconButton, 'aria-label': tr(t, 'uploadRemove', { name: row.file.name }),
                onClick: () => setQueue((prev) => prev.filter((item) => item.id !== row.id)),
              }, h(Icon, { name: 'close', size: 14 })) : null,
            )),
          ) : null,
          queue.length ? h('div', { role: 'status', style: styles.helper }, tr(t, 'uploadSummary', { done, total: queue.length, failed: failed.length + invalid, unknown })) : null,
          h('div', { style: { ...styles.formActions, justifyContent: 'flex-end' } },
            busy ? h('button', { type: 'button', style: styles.secondaryButton, onClick: () => request.current?.abort() }, t('cancel'))
              : h('button', { type: 'button', style: styles.secondaryButton, onClick: onClose }, t('close')),
            !busy && retryable.length > 1 ? h('button', { type: 'button', style: styles.secondaryButton, onClick: () => run(retryable) }, tr(t, 'uploadRetry', { count: retryable.length })) : null,
            !busy && ready.length ? h('button', { type: 'button', style: styles.primaryButton, onClick: () => run(ready) }, tr(t, 'uploadStart', { count: ready.length })) : null,
          ),
        ),
      );
    }

    function ImportDialog({ kb, trackedKbs = [], t, onClose, onImported }) {
      const alive = useRef(true);
      const [targetId, setTargetId] = useState('');
      const [urlsText, setUrlsText] = useState('');
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState(null);
      const targets = (Array.isArray(trackedKbs) ? trackedKbs : [])
        .filter((entry) => entry && entry.id != null && String(entry.id) !== '');

      useEffect(() => {
        alive.current = true;
        return () => { alive.current = false; };
      }, []);

      useEffect(() => {
        if (targetId && targets.some((entry) => String(entry.id) === String(targetId))) return;
        const preferred = kb && targets.some((entry) => String(entry.id) === String(kb.id))
          ? String(kb.id)
          : (targets[0] ? String(targets[0].id) : '');
        setTargetId(preferred);
      }, [kb, targets, targetId]);

      const submit = useCallback(async () => {
        if (busy) return;
        const parsed = parseImportText(urlsText);
        if (parsed.error) {
          setError(tr(t, parsed.error.key, parsed.error.vars));
          return;
        }
        if (!targetId) {
          setError(t('importErrTarget'));
          return;
        }
        setError(null);
        setBusy(true);
        try {
          const data = await post('importUrls', { knowledgeBaseId: targetId, urls: parsed.urls });
          if (!alive.current) return;
          const count = data && typeof data.submitted === 'number' ? data.submitted : parsed.urls.length;
          onImported({ kbId: targetId, count });
        } catch (err) {
          if (!alive.current) return;
          setError(errorText(err, t));
        } finally {
          if (alive.current) setBusy(false);
        }
      }, [busy, urlsText, targetId, t, onImported]);

      const handleSubmit = (event) => {
        event.preventDefault();
        if (!busy) submit();
      };

      const targetControl = targets.length === 0
        ? h('div', { style: styles.emptyBox }, t('importNoTrackedBases'))
        : h('select', {
            id: 'dsh-ima-import-target',
            value: targetId,
            disabled: busy,
            style: styles.select,
            onChange: (event) => {
              setTargetId(event.target.value);
              if (error) setError(null);
            },
          },
            targetId === '' ? h('option', { value: '' }, t('importTargetPlaceholder')) : null,
            targets.map((entry) => h('option', { key: String(entry.id), value: String(entry.id) }, entry.name || String(entry.id))),
          );

      return h(Modal, { title: t('importTitle'), onClose, busy, t, width: 580 },
        h('form', { onSubmit: handleSubmit, noValidate: true, style: styles.form },
          h('div', { style: styles.importTargetBlock },
            h('label', { htmlFor: 'dsh-ima-import-target', style: styles.fieldLabel }, t('importTargetLabel')),
            targetControl,
          ),
          h('div', { style: styles.noteBox },
            h(Icon, { name: 'info', size: 15, style: { color: 'var(--dsw-alias-label-tertiary)', marginTop: 2 } }),
            h('span', { style: { minWidth: 0 } }, t('importNote')),
          ),
          h('div', { style: styles.field },
            h('label', { htmlFor: 'dsh-ima-import-urls', style: styles.fieldLabel }, t('importUrlsLabel')),
            h('textarea', {
              id: 'dsh-ima-import-urls',
              value: urlsText,
              rows: 6,
              placeholder: t('importUrlsPlaceholder'),
              spellCheck: false,
              autoCapitalize: 'off',
              disabled: busy,
              style: styles.textarea,
              onChange: (event) => {
                setUrlsText(event.target.value);
                if (error) setError(null);
              },
              'data-autofocus': 'true',
              onKeyDown: (event) => {
                if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault();
                  if (!busy) submit();
                }
              },
            }),
          ),
          error ? h('div', { role: 'alert', style: styles.errorBox }, error) : null,
          h('div', { style: styles.formActions },
            h('button', { type: 'button', style: btn(styles.secondaryButton, busy), disabled: busy, onClick: onClose }, t('importCancel')),
            h('button', { type: 'submit', style: btn(styles.primaryButton, busy || targets.length === 0), disabled: busy || targets.length === 0 }, busy ? t('importSubmitting') : t('importSubmit')),
          ),
        ),
      );
    }

    function SidebarEntry({ active, size = 22, ctx, t }) {
      useLocaleSnapshot(ctx);
      return h('span', {
        title: t('navTitle'),
        style: {
          color: active ? 'var(--dsw-alias-brand-primary)' : 'currentColor',
          display: 'grid',
          placeItems: 'center',
        },
      }, h(Icon, { name: 'ima', size }));
    }

    function ImaPage({ ctx, t }) {
      useLocaleSnapshot(ctx);
      const alive = useRef(true);
      const statusSeq = useRef(0);
      const knowledgeSeq = useRef(0);
      const kbSearchSeq = useRef(0);
      const docSearchSeq = useRef(0);
      const searchSeq = useRef(0);
      const readerSeq = useRef(0);
      const bannerSeq = useRef(0);
      const bannerTimer = useRef(null);
      const indexSeq = useRef(0);
      const prevRunningRef = useRef(false);
      const refreshTimersRef = useRef([]);
      const syncBusyRef = useRef(false);
      const finishSyncRef = useRef(null);
      const modeTouchedRef = useRef(false);
      const pollCountRef = useRef(0);

      const [status, setStatus] = useState(null);
      const [statusLoading, setStatusLoading] = useState(true);
      const [statusError, setStatusError] = useState(null);
      const [index, setIndex] = useState(null);
      const [indexLoading, setIndexLoading] = useState(true);
      const [indexError, setIndexError] = useState(null);
      const [knowledge, setKnowledge] = useState(null);
      const [knowledgeLoading, setKnowledgeLoading] = useState(false);
      const [knowledgeError, setKnowledgeError] = useState(null);
      const [selectedKbId, setSelectedKbId] = useState(null);
      const [searchMode, setSearchMode] = useState('title');
      const [syncBusy, setSyncBusy] = useState(false);
      const [rebuildConfirm, setRebuildConfirm] = useState(false);

      const [kbPanelOpen, setKbPanelOpen] = useState(false);
      const [kbInput, setKbInput] = useState('');
      const [kbQuery, setKbQuery] = useState('');
      const [kbResults, setKbResults] = useState([]);
      const [kbEnd, setKbEnd] = useState(true);
      const [kbCursor, setKbCursor] = useState('');
      const [kbLoading, setKbLoading] = useState(false);
      const [kbMore, setKbMore] = useState(false);
      const [kbError, setKbError] = useState(null);
      const [addingKb, setAddingKb] = useState(null);

      const [docPanelOpen, setDocPanelOpen] = useState(false);
      const [docInput, setDocInput] = useState('');
      const [docQuery, setDocQuery] = useState('');
      const [docResults, setDocResults] = useState([]);
      const [docEnd, setDocEnd] = useState(true);
      const [docCursor, setDocCursor] = useState('');
      const [docLoading, setDocLoading] = useState(false);
      const [docMore, setDocMore] = useState(false);
      const [docError, setDocError] = useState(null);
      const [addingDocId, setAddingDocId] = useState(null);
      const [addingAllDocs, setAddingAllDocs] = useState(false);

      const [titleInput, setTitleInput] = useState('');
      const [search, setSearch] = useState(null);
      const [reader, setReader] = useState(null);

      const [banner, setBanner] = useState(null);
      const [configOpen, setConfigOpen] = useState(false);
      const [importOpen, setImportOpen] = useState(false);
      const [uploadOpen, setUploadOpen] = useState(false);
      const [refreshing, setRefreshing] = useState(false);
      const [removeTarget, setRemoveTarget] = useState(null);
      const [removing, setRemoving] = useState(false);
      const [removeError, setRemoveError] = useState(null);

      const knowledgeBases = knowledge && Array.isArray(knowledge.knowledgeBases) ? knowledge.knowledgeBases : [];
      const allDocuments = knowledge && Array.isArray(knowledge.documents) ? knowledge.documents : [];
      const selectedKb = selectedKbId == null
        ? null
        : knowledgeBases.find((kb) => kb && String(kb.id) === String(selectedKbId)) || null;
      const selectedDocuments = selectedKb
        ? allDocuments.filter((doc) => doc && String(doc.knowledgeBaseId) === String(selectedKb.id))
        : [];
      const addedDocIds = new Set(selectedDocuments.map((doc) => String(doc.mediaId)));
      const docsByMedia = new Map(selectedDocuments.map((doc) => [String(doc.mediaId), doc]));
      const overview = knowledge && knowledge.overview ? knowledge.overview : {};
      const indexRunning = !!(index && index.running);

      useEffect(() => {
        alive.current = true;
        return () => {
          alive.current = false;
          if (bannerTimer.current) clearTimeout(bannerTimer.current);
          bannerTimer.current = null;
          for (const timer of refreshTimersRef.current) clearTimeout(timer);
          refreshTimersRef.current = [];
        };
      }, []);

      const showBanner = useCallback((kind, text) => {
        const id = ++bannerSeq.current;
        setBanner({ id, kind, text });
        if (bannerTimer.current) clearTimeout(bannerTimer.current);
        bannerTimer.current = null;
        if (kind !== 'error') {
          bannerTimer.current = setTimeout(() => {
            bannerTimer.current = null;
            if (alive.current) setBanner((prev) => (prev && prev.id === id ? null : prev));
          }, 4000);
        }
      }, []);

      const clearBanner = useCallback(() => {
        bannerSeq.current += 1;
        if (bannerTimer.current) {
          clearTimeout(bannerTimer.current);
          bannerTimer.current = null;
        }
        setBanner(null);
      }, []);

      const loadStatus = useCallback(async (silent) => {
        const id = ++statusSeq.current;
        if (!silent) {
          setStatusLoading(true);
          setStatusError(null);
        }
        try {
          const data = await post('status');
          if (!alive.current || id !== statusSeq.current) return null;
          setStatus(data);
          setStatusError(null);
          setStatusLoading(false);
          return data;
        } catch (err) {
          if (!alive.current || id !== statusSeq.current) return null;
          const text = errorText(err, t);
          if (silent) {
            showBanner('error', text);
          } else {
            setStatusError(text);
            setStatusLoading(false);
          }
          return null;
        }
      }, [t, showBanner]);

      const loadIndexStatus = useCallback(async (silent) => {
        const id = ++indexSeq.current;
        if (!silent) {
          setIndexLoading(true);
          setIndexError(null);
        }
        try {
          const data = await post('indexStatus');
          if (!alive.current || id !== indexSeq.current) return null;
          if (!data || !data.index) {
            if (!silent) {
              setIndexError(t('requestFailed'));
              setIndexLoading(false);
            }
            return null;
          }
          const idx = data.index;
          const wasRunning = prevRunningRef.current;
          prevRunningRef.current = !!idx.running;
          setIndex(idx);
          setIndexError(null);
          setIndexLoading(false);
          if (wasRunning && !idx.running) {
            const finish = finishSyncRef.current;
            if (finish) Promise.resolve(finish(idx)).catch(() => {});
          }
          return idx;
        } catch (err) {
          if (!alive.current || id !== indexSeq.current) return null;
          if (!silent) {
            setIndexError(errorText(err, t));
            setIndexLoading(false);
          }
          return null;
        }
      }, [t]);

      const loadKnowledge = useCallback(async (silent) => {
        const id = ++knowledgeSeq.current;
        if (!silent) {
          setKnowledgeLoading(true);
          setKnowledgeError(null);
        }
        try {
          const data = await post('knowledgeState');
          if (!alive.current || id !== knowledgeSeq.current) return null;
          if (!data || !Array.isArray(data.knowledgeBases)) {
            if (!silent) {
              setKnowledgeError(t('requestFailed'));
              setKnowledgeLoading(false);
            }
            return null;
          }
          setKnowledge(data);
          setKnowledgeError(null);
          setKnowledgeLoading(false);
          return data;
        } catch (err) {
          if (!alive.current || id !== knowledgeSeq.current) return null;
          if (!silent) setKnowledgeError(errorText(err, t));
          setKnowledgeLoading(false);
          return null;
        }
      }, [t]);

      const clearKbSearch = () => {
        kbSearchSeq.current += 1;
        setKbInput('');
        setKbQuery('');
        setKbResults([]);
        setKbEnd(true);
        setKbCursor('');
        setKbLoading(false);
        setKbMore(false);
        setKbError(null);
      };
      const resetKbAdd = () => {
        clearKbSearch();
        setKbPanelOpen(false);
        setAddingKb(null);
      };
      const clearDocSearch = () => {
        docSearchSeq.current += 1;
        setDocInput('');
        setDocQuery('');
        setDocResults([]);
        setDocEnd(true);
        setDocCursor('');
        setDocLoading(false);
        setDocMore(false);
        setDocError(null);
      };
      const resetDocAdd = () => {
        clearDocSearch();
        setDocPanelOpen(false);
        setAddingDocId(null);
        setAddingAllDocs(false);
      };
      const resetKnowledgeScene = () => {
        knowledgeSeq.current += 1;
        searchSeq.current += 1;
        readerSeq.current += 1;
        setSelectedKbId(null);
        setSearch(null);
        setTitleInput('');
        setReader(null);
        setRebuildConfirm(false);
        setKnowledge(null);
        setKnowledgeError(null);
        setKnowledgeLoading(false);
        setKnowledgeError(null);
        resetKbAdd();
        resetDocAdd();
        setRemoveTarget(null);
        setRemoveError(null);
        setRemoving(false);
        setUploadOpen(false);
        setImportOpen(false);
      };

      const scheduleRefresh = useCallback(() => {
        for (const timer of refreshTimersRef.current) clearTimeout(timer);
        refreshTimersRef.current = [];
        if (!alive.current) return;
        for (const delay of [1200, 3600]) {
          const timer = setTimeout(() => {
            if (!alive.current) return;
            loadIndexStatus(true);
            loadKnowledge(true);
          }, delay);
          refreshTimersRef.current.push(timer);
        }
      }, [loadIndexStatus, loadKnowledge]);

      const applyIndexSnapshot = useCallback((idx, meta) => {
        if (!idx) return;
        indexSeq.current += 1;
        const expectSync = !!(meta && meta.expectSync);
        const wasRunning = prevRunningRef.current || (expectSync && !idx.running);
        prevRunningRef.current = !!idx.running;
        setIndex(idx);
        setIndexError(null);
        setIndexLoading(false);
        if (wasRunning && !idx.running) {
          const finish = finishSyncRef.current;
          if (finish) Promise.resolve(finish(idx)).catch(() => {});
        }
      }, []);

      const startSync = async (mode, rebuild, knowledgeBaseIds) => {
        if (syncBusyRef.current) return;
        if (index && index.available === false) return;
        syncBusyRef.current = true;
        setSyncBusy(true);
        setRebuildConfirm(false);
        try {
          const params = rebuild ? { mode: 'deep', rebuild: true } : { mode: mode === 'deep' ? 'deep' : 'quick' };
          if (knowledgeBaseIds) params.knowledgeBaseIds = knowledgeBaseIds;
          const res = await post('startSync', params);
          if (!alive.current) return;
          const idx = (res && res.index) || null;
          const usedMode = (res && res.mode) || params.mode;
          if (idx) {
            const wasRunning = prevRunningRef.current;
            const running = !!idx.running;
            prevRunningRef.current = running;
            setIndex(idx);
            setIndexError(null);
            setIndexLoading(false);
            if (!running && (wasRunning || (res && res.started))) {
              const finish = finishSyncRef.current;
              if (finish) await finish(idx);
            }
          }
          if (res && res.alreadyRunning) {
            showBanner('info', t('syncAlreadyRunning'));
          } else if (res && res.started) {
            showBanner('info', tr(t, 'syncStarted', { mode: syncModeLabel(usedMode, t) }));
          }
          if (!idx || idx.running) await loadIndexStatus(true);
        } catch (err) {
          if (!alive.current) return;
          showBanner('error', tr(t, 'syncStartFailed', { error: errorText(err, t) }));
        } finally {
          syncBusyRef.current = false;
          if (alive.current) setSyncBusy(false);
        }
      };

      const openConfig = () => setConfigOpen(true);
      const closeConfig = () => setConfigOpen(false);
      const openImport = () => {
        if (selectedKb) setImportOpen(true);
      };
      const closeImport = () => setImportOpen(false);

      const openReader = useCallback(async (item) => {
        if (!item || item.id == null) return;
        const id = ++readerSeq.current;
        setReader({ item, loading: true, error: null, data: null });
        try {
          const data = await post('readMedia', { mediaId: item.id });
          if (!alive.current || id !== readerSeq.current) return;
          setReader({ item, loading: false, error: null, data });
        } catch (err) {
          if (!alive.current || id !== readerSeq.current) return;
          setReader({ item, loading: false, error: errorText(err, t), data: null });
        }
      }, [t]);

      const closeReader = useCallback(() => {
        readerSeq.current += 1;
        setReader(null);
      }, []);

      const exitSearch = useCallback(() => {
        searchSeq.current += 1;
        setSearch(null);
        setTitleInput('');
      }, []);

      const selectMode = useCallback((mode) => {
        if (mode !== 'title' && mode !== 'content' && mode !== 'semantic') return;
        if (mode === 'semantic' && !embeddingReady(index)) return;
        if (mode === searchMode) return;
        modeTouchedRef.current = true;
        searchSeq.current += 1;
        readerSeq.current += 1;
        setSearch(null);
        setReader(null);
        setTitleInput('');
        setSearchMode(mode);
      }, [searchMode, index]);

      const performSearch = async (rawQuery, requestedMode) => {
        const q = String(rawQuery || '').trim();
        if (!selectedKb || !q) return;
        const kind = requestedMode === 'content' || requestedMode === 'semantic' ? requestedMode : 'title';
        const id = ++searchSeq.current;
        if (kind === 'title') {
          setSearch({
            query: q, mode: 'title', items: [], isEnd: true, nextCursor: '',
            loading: false, loadingMore: false, error: null, degraded: false, degradedReason: '', hint: '', total: 0,
          });
          return;
        }
        const addedNow = new Set(selectedDocuments.map((doc) => String(doc.mediaId)));
        setSearch({
          query: q, mode: kind, items: [], isEnd: true, nextCursor: '',
          loading: true, loadingMore: false, error: null, degraded: false, degradedReason: '', hint: '', total: 0,
        });
        try {
          const data = await post('searchContent', {
            knowledgeBaseId: selectedKb.id,
            query: q,
            limit: CONTENT_SEARCH_LIMIT,
            mode: kind === 'semantic' ? 'hybrid' : 'local',
          });
          if (!alive.current || id !== searchSeq.current) return;
          const rawList = data && Array.isArray(data.items) ? data.items : [];
          const list = rawList.map(normalizeContentItem).filter((item) => item && addedNow.has(String(item.mediaId)));
          const degradedReason = data && typeof data.degraded === 'string' ? data.degraded.trim() : '';
          setSearch({
            query: q,
            mode: kind,
            items: list,
            isEnd: true,
            nextCursor: '',
            loading: false,
            loadingMore: false,
            error: null,
            degraded: !!(data && (data.degraded === true || degradedReason)),
            degradedReason,
            hint: data && typeof data.hint === 'string' ? data.hint : '',
            total: list.length,
          });
        } catch (err) {
          if (!alive.current || id !== searchSeq.current) return;
          setSearch((prev) => (prev ? { ...prev, loading: false, loadingMore: false, error: errorText(err, t) } : prev));
        }
      };

      const startSearch = (rawQuery) => {
        const q = String(rawQuery || '').trim();
        if (!selectedKb || !q) return;
        const mode = searchMode === 'semantic' && !embeddingReady(index) ? defaultSearchMode(index) : searchMode;
        performSearch(q, mode);
      };

      const clearTitleSearch = () => {
        if (search) exitSearch();
        else setTitleInput('');
      };

      const loadKbResults = async (query, append, cursor) => {
        const q = String(query || '').trim();
        if (!q) return;
        const id = ++kbSearchSeq.current;
        if (append) {
          setKbMore(true);
          setKbError(null);
        } else {
          setKbLoading(true);
          setKbError(null);
          setKbResults([]);
          setKbEnd(true);
          setKbCursor('');
          setKbQuery(q);
        }
        try {
          const params = { query: q, limit: KB_PAGE_SIZE };
          if (append && cursor) params.cursor = cursor;
          const data = await post('listKnowledgeBases', params);
          if (!alive.current || id !== kbSearchSeq.current) return;
          const list = Array.isArray(data.items) ? data.items : [];
          setKbResults((prev) => mergeUnique(prev, list, append));
          setKbEnd(data.isEnd !== false);
          setKbCursor(typeof data.nextCursor === 'string' ? data.nextCursor : '');
          setKbError(null);
        } catch (err) {
          if (!alive.current || id !== kbSearchSeq.current) return;
          setKbError(errorText(err, t));
        } finally {
          if (alive.current && id === kbSearchSeq.current) {
            setKbLoading(false);
            setKbMore(false);
          }
        }
      };

      const submitKbSearch = () => {
        const q = kbInput.trim();
        if (!q) {
          setKbError(t('kbAddNeedQuery'));
          return;
        }
        loadKbResults(q, false, '');
      };

      const loadDocResults = async (query, append, cursor) => {
        const q = String(query || '').trim();
        if (!selectedKb || !q) return;
        const id = ++docSearchSeq.current;
        if (append) {
          setDocMore(true);
          setDocError(null);
        } else {
          setDocLoading(true);
          setDocError(null);
          setDocResults([]);
          setDocEnd(true);
          setDocCursor('');
          setDocQuery(q);
        }
        try {
          const params = { knowledgeBaseId: selectedKb.id, query: q };
          if (append && cursor) params.cursor = cursor;
          const data = await post('searchKnowledge', params);
          if (!alive.current || id !== docSearchSeq.current) return;
          const list = Array.isArray(data.items) ? data.items : [];
          setDocResults((prev) => mergeUnique(prev, list, append));
          setDocEnd(data.isEnd !== false);
          setDocCursor(typeof data.nextCursor === 'string' ? data.nextCursor : '');
          setDocError(null);
        } catch (err) {
          if (!alive.current || id !== docSearchSeq.current) return;
          setDocError(errorText(err, t));
        } finally {
          if (alive.current && id === docSearchSeq.current) {
            setDocLoading(false);
            setDocMore(false);
          }
        }
      };

      const submitDocSearch = () => {
        const q = docInput.trim();
        if (!q) {
          setDocError(t('docAddNeedQuery'));
          return;
        }
        loadDocResults(q, false, '');
      };

      const addKnowledgeBase = async (item) => {
        if (!item || item.id == null) return;
        const id = String(item.id);
        const name = item.name || id;
        setAddingKb(id);
        setKbError(null);
        try {
          await post('addKnowledgeBase', { knowledgeBaseId: item.id });
          if (!alive.current) return;
          resetKbAdd();
          resetDocAdd();
          searchSeq.current += 1;
          readerSeq.current += 1;
          setReader(null);
          setSearch(null);
          setTitleInput('');
          setRebuildConfirm(false);
          setSelectedKbId(id);
          await loadKnowledge(false);
          await loadIndexStatus(true);
          if (!alive.current) return;
          showBanner('success', tr(t, 'kbAddSuccess', { name }));
        } catch (err) {
          if (alive.current) setKbError(errorText(err, t));
        } finally {
          if (alive.current) setAddingKb(null);
        }
      };

      const addKnowledgeDocument = async (item) => {
        if (!selectedKb || !item || item.id == null || addingAllDocs) return;
        const id = String(item.id);
        const name = item.title || id;
        setAddingDocId(id);
        setDocError(null);
        try {
          await post('addKnowledgeDocument', { knowledgeBaseId: selectedKb.id, mediaId: item.id });
          if (!alive.current) return;
          resetDocAdd();
          await loadKnowledge(false);
          if (!alive.current) return;
          showBanner('success', tr(t, 'docAddSuccess', { name }));
          scheduleRefresh();
        } catch (err) {
          if (alive.current) setDocError(errorText(err, t));
        } finally {
          if (alive.current) setAddingDocId(null);
        }
      };

      const addAllKnowledgeDocuments = async () => {
        if (!selectedKb || addingAllDocs || addingDocId != null) return;
        const kbName = selectedKb.name || selectedKb.id;
        setAddingAllDocs(true);
        setDocError(null);
        try {
          const data = await post('addAllKnowledgeDocuments', { knowledgeBaseId: selectedKb.id });
          if (!alive.current) return;
          clearDocSearch();
          await loadKnowledge(false);
          if (!alive.current) return;
          showBanner('success', tr(t, 'docAddAllSuccess', {
            name: kbName,
            added: Number(data?.added) || 0,
            total: Number(data?.total) || 0,
          }));
          scheduleRefresh();
        } catch (err) {
          if (alive.current) setDocError(errorText(err, t));
        } finally {
          if (alive.current) setAddingAllDocs(false);
        }
      };

      const openKb = (kb) => {
        if (!kb || kb.id == null) return;
        setRebuildConfirm(false);
        if (selectedKb && String(selectedKb.id) === String(kb.id)) {
          if (search || reader) {
            searchSeq.current += 1;
            readerSeq.current += 1;
            setReader(null);
            setSearch(null);
            setTitleInput('');
            setBanner(null);
          }
          return;
        }
        readerSeq.current += 1;
        searchSeq.current += 1;
        setReader(null);
        setSearch(null);
        setTitleInput('');
        setBanner(null);
        setSelectedKbId(String(kb.id));
        resetDocAdd();
        resetKbAdd();
        setRebuildConfirm(false);
      };

      const expandKbAdd = () => {
        if (kbPanelOpen) resetKbAdd();
        else {
          setKbPanelOpen(true);
          setKbError(null);
        }
      };
      const expandDocAdd = () => {
        if (docPanelOpen) resetDocAdd();
        else {
          setDocPanelOpen(true);
          setDocError(null);
        }
      };

      const chooseRemoveKb = (kb) => {
        if (!kb || kb.id == null) return;
        setRemoveError(null);
        setRemoveTarget({ kind: 'kb', kbId: kb.id, mediaId: null, name: kb.name || String(kb.id) });
      };
      const chooseRemoveDoc = (doc) => {
        if (!doc || doc.mediaId == null) return;
        setRemoveError(null);
        setRemoveTarget({
          kind: 'doc',
          kbId: doc.knowledgeBaseId || (selectedKb && selectedKb.id),
          mediaId: doc.mediaId,
          name: doc.title || String(doc.mediaId),
        });
      };
      const cancelRemove = () => {
        if (removing) return;
        setRemoveTarget(null);
        setRemoveError(null);
      };
      const confirmRemove = async () => {
        if (!removeTarget || removing) return;
        const target = removeTarget;
        setRemoving(true);
        setRemoveError(null);
        try {
          if (target.kind === 'kb') {
            await post('removeKnowledgeBase', { knowledgeBaseId: target.kbId });
          } else {
            await post('removeKnowledgeDocument', { knowledgeBaseId: target.kbId, mediaId: target.mediaId });
          }
          if (!alive.current) return;
          if (target.kind === 'kb' && selectedKbId != null && String(selectedKbId) === String(target.kbId)) {
            readerSeq.current += 1;
            searchSeq.current += 1;
            setReader(null);
            setSearch(null);
            setTitleInput('');
            setSelectedKbId(null);
            setRebuildConfirm(false);
            resetDocAdd();
          } else if (target.kind === 'doc') {
            if (reader && reader.item && String(reader.item.id) === String(target.mediaId)) {
              readerSeq.current += 1;
              setReader(null);
            }
            searchSeq.current += 1;
            setSearch(null);
            setTitleInput('');
          }
          await loadKnowledge(false);
          await loadIndexStatus(true);
          if (!alive.current) return;
          setRemoveTarget(null);
          showBanner('success', tr(t, target.kind === 'kb' ? 'kbRemoveSuccess' : 'docRemoveSuccess', { name: target.name }));
        } catch (err) {
          if (alive.current) setRemoveError(errorText(err, t));
        } finally {
          if (alive.current) setRemoving(false);
        }
      };

      const handleStatusChange = (next) => {
        if (!next) return;
        setStatus(next);
        setStatusError(null);
        setStatusLoading(false);
        clearBanner();
        resetKnowledgeScene();
        if (next.configured) {
          loadIndexStatus(false);
          loadKnowledge(false);
        } else {
          indexSeq.current += 1;
          prevRunningRef.current = false;
          setIndex(null);
          setIndexError(null);
          setIndexLoading(false);
        }
      };

      const handleUploaded = (destination, scheduled) => {
        if (!alive.current) return;
        setUploadOpen(false);
        const target = destination && destination.length > 0 ? destination[0] : null;
        const targetId = target && target.id != null ? String(target.id) : null;
        readerSeq.current += 1;
        searchSeq.current += 1;
        setReader(null);
        setSearch(null);
        setTitleInput('');
        setRebuildConfirm(false);
        resetDocAdd();
        setBanner(null);
        if (targetId != null && knowledgeBases.some((kb) => kb && String(kb.id) === targetId)) {
          setSelectedKbId(targetId);
        }
        loadKnowledge(false).then(() => {
          if (alive.current) loadIndexStatus(true);
        });
        if (scheduled) scheduleRefresh();
      };

      const handleImported = (result) => {
        if (!alive.current) return;
        const kbId = result && result.kbId;
        const count = result && typeof result.count === 'number' ? result.count : 0;
        setImportOpen(false);
        const successText = tr(t, count === 1 ? 'importSuccessOne' : 'importSuccess', { count });
        showBanner('success', successText + ' ' + t('importSuccessNeedAdd'));
        const target = kbId == null ? null : knowledgeBases.find((kb) => kb && String(kb.id) === String(kbId));
        if (target) {
          readerSeq.current += 1;
          searchSeq.current += 1;
          setReader(null);
          setSearch(null);
          setTitleInput('');
          setRebuildConfirm(false);
          setSelectedKbId(String(target.id));
          resetDocAdd();
        }
        loadKnowledge(false);
      };

      const retryInitial = async () => {
        const [data] = await Promise.all([loadStatus(false), loadIndexStatus(false)]);
        if (!alive.current || !data) return;
        if (data.configured) await loadKnowledge(false);
        else resetKnowledgeScene();
      };

      const refreshCurrent = async () => {
        if (refreshing) return;
        setRefreshing(true);
        setBanner(null);
        try {
          const [next] = await Promise.all([loadStatus(true), loadIndexStatus(false)]);
          if (!alive.current || !next) return;
          if (!next.configured) {
            resetKnowledgeScene();
            return;
          }
          const data = await loadKnowledge(false);
          if (!alive.current) return;
          const stillSelected = selectedKbId != null && data && Array.isArray(data.knowledgeBases)
            && data.knowledgeBases.some((kb) => kb && String(kb.id) === String(selectedKbId));
          if (!stillSelected) return;
          if (reader) {
            await openReader(reader.item);
          } else if (search && search.query) {
            const currentMode = search.mode || 'title';
            const effectiveMode = currentMode === 'semantic' && !embeddingReady(index)
              ? defaultSearchMode(index)
              : currentMode;
            if (effectiveMode !== searchMode) setSearchMode(effectiveMode);
            await performSearch(search.query, effectiveMode);
          }
        } finally {
          if (alive.current) setRefreshing(false);
        }
      };

      finishSyncRef.current = async (idx) => {
        const counts = indexCounts(idx);
        const lastError = idx && idx.lastError ? String(idx.lastError) : '';
        const partial = /^同步完成，但有/.test(lastError);
        if (lastError && !partial) {
          showBanner('error', tr(t, 'syncFailedBanner', { error: localizeHostMessage(lastError, t) }));
        } else {
          const partialMatch = lastError.match(/^同步完成，但有\s*(\d+)\s*(?:篇已添加文章未完成本地同步|个文档失败)/);
          const failed = partialMatch ? Number(partialMatch[1]) : counts.errors;
          const key = counts.errors > 0 || partial ? 'syncCompleteBannerErrors' : 'syncCompleteBanner';
          showBanner(partial || counts.errors > 0 ? 'warning' : 'success',
            tr(t, key, { indexed: counts.indexed, chunks: counts.chunks, errors: failed }));
        }
        const data = await loadKnowledge(true);
        if (!alive.current) return;
        if (data && search && selectedKb && search.query) {
          const currentMode = search.mode || 'title';
          const effectiveMode = currentMode === 'semantic' && !embeddingReady(idx)
            ? defaultSearchMode(idx)
            : currentMode;
          if (effectiveMode !== searchMode) setSearchMode(effectiveMode);
          if (effectiveMode !== 'title') {
            await performSearch(search.query, effectiveMode);
          } else if (currentMode !== 'title') {
            setSearch({
              query: search.query, mode: 'title', items: [], isEnd: true, nextCursor: '',
              loading: false, loadingMore: false, error: null, degraded: false, degradedReason: '', hint: '', total: 0,
            });
          }
        }
      };

      useEffect(() => {
        (async () => {
          const [data] = await Promise.all([loadStatus(false), loadIndexStatus(false)]);
          if (!alive.current || !data) return;
          if (data.configured) await loadKnowledge(false);
          else resetKnowledgeScene();
        })();
      }, [loadStatus, loadIndexStatus, loadKnowledge]);

      useEffect(() => {
        if (!indexRunning) return undefined;
        pollCountRef.current = 0;
        const timer = setInterval(() => {
          loadIndexStatus(true);
          pollCountRef.current += 1;
          if (pollCountRef.current % 3 === 0) loadKnowledge(true);
        }, SYNC_POLL_MS);
        return () => clearInterval(timer);
      }, [indexRunning, loadIndexStatus, loadKnowledge]);

      useEffect(() => {
        if (!selectedKb || !index || modeTouchedRef.current || search || reader || titleInput.trim() !== '') return;
        const next = defaultSearchMode(index);
        if (next !== searchMode) setSearchMode(next);
      }, [index, selectedKb, search, reader, titleInput, searchMode]);

      useEffect(() => {
        if (!index || searchMode !== 'semantic' || embeddingReady(index)) return;
        searchSeq.current += 1;
        readerSeq.current += 1;
        setSearch(null);
        setReader(null);
        setTitleInput('');
        setSearchMode(defaultSearchMode(index));
      }, [index, searchMode]);

      const localStatusMeta = (statusValue) => {
        switch (statusValue) {
          case 'synced':
            return { key: 'docSyncSynced', extra: styles.statusOk };
          case 'pending':
            return { key: 'docSyncPending', extra: styles.statusWarn };
          case 'skipped':
            return { key: 'docSyncSkipped', extra: null };
          case 'error':
            return { key: 'docSyncError', extra: styles.statusError };
          case 'missing':
            return { key: 'docSyncMissing', extra: styles.statusError };
          default:
            return { key: 'docSyncPending', extra: styles.statusWarn };
        }
      };
      const vectorStatusMeta = (statusValue) => {
        switch (statusValue) {
          case 'complete':
            return { key: 'docVectorComplete', extra: styles.statusOk };
          case 'partial':
            return { key: 'docVectorPartial', extra: styles.statusWarn };
          case 'not-applicable':
            return { key: 'docVectorNotApplicable', extra: null };
          case 'none':
          default:
            return { key: 'docVectorNone', extra: null };
        }
      };
      const renderDocStatusBadges = (doc) => {
        const local = localStatusMeta(doc.localStatus);
        const vector = vectorStatusMeta(doc.vectorStatus);
        return h('div', { style: styles.badgeRow },
          h('span', { style: { ...styles.statusBadge, ...(local.extra || {}) } }, t(local.key)),
          h('span', { style: { ...styles.statusBadge, ...(vector.extra || {}) } },
            tr(t, vector.key, { vectors: doc.vectors || 0, chunks: doc.chunks || 0 })),
        );
      };
      const renderAddedDocRow = (doc, index, allowRemove, keyPrefix) => {
        const type = doc ? doc.mediaType : undefined;
        const title = (doc && (doc.title || doc.mediaId)) || t('untitled');
        const mediaId = doc && doc.mediaId != null ? String(doc.mediaId) : '';
        const local = localStatusMeta(doc && doc.localStatus);
        const vector = vectorStatusMeta(doc && doc.vectorStatus);
        const localText = t(local.key);
        const vectorText = tr(t, vector.key, { vectors: (doc && doc.vectors) || 0, chunks: (doc && doc.chunks) || 0 });
        return h('div', { key: (keyPrefix || 'doc') + '-' + mediaId + '-' + index, style: styles.rowWrap },
          h('button', {
            type: 'button',
            style: { ...styles.itemRow, ...styles.rowMain, alignItems: 'flex-start' },
            title: localText + ' · ' + vectorText,
            onClick: () => openReader({ ...doc, id: doc.mediaId, type: doc.mediaType }),
          },
            h(Icon, { name: itemIconName(type), size: 18, style: { color: 'var(--dsw-alias-label-secondary)', flexShrink: 0, marginTop: 2 } }),
            h('span', { style: styles.itemText },
              h('span', { style: styles.itemTitle }, title),
              h('div', { style: styles.badgeRow },
                h('span', { style: styles.itemBadge }, itemTypeLabel(type, t)),
                renderDocStatusBadges(doc),
              ),
              doc && doc.error
                ? h('span', { style: { ...styles.itemMeta, color: 'var(--dsw-alias-state-error-primary)' } }, localizeHostMessage(String(doc.error), t))
                : null,
              doc && doc.folderPath ? h('span', { style: styles.itemMeta }, doc.folderPath) : null,
            ),
            h(Icon, { name: 'chevron-right', size: 14, style: { color: 'var(--dsw-alias-label-tertiary)', flexShrink: 0, marginTop: 3 } }),
          ),
          allowRemove ? h('button', {
            type: 'button',
            style: styles.rowRemove,
            title: t('docRemoveAction'),
            'aria-label': tr(t, 'docRemoveAria', { name: title }),
            onClick: () => chooseRemoveDoc(doc),
          }, h(Icon, { name: 'close', size: 14 })) : null,
        );
      };

      const renderKbAddResults = () => {
        if (kbLoading && kbResults.length === 0) {
          return h('div', { style: styles.loadingBox, role: 'status' }, t('loading'));
        }
        if (kbError && kbResults.length === 0) {
          return h('div', { style: styles.appendError },
            h(ErrorNotice, { text: kbError, onRetry: submitKbSearch, t }));
        }
        if (kbQuery && !kbLoading && kbResults.length === 0) {
          return h('div', { style: styles.emptyBox }, tr(t, 'kbAddNotFound', { query: kbQuery }));
        }
        if (kbResults.length === 0) return null;
        const list = kbResults.map((item, i) => {
          const id = item && item.id != null ? String(item.id) : 'kb-result-' + i;
          const name = (item && (item.name || item.id)) || '';
          const description = item && typeof item.description === 'string' ? item.description.trim() : '';
          const tracked = knowledgeBases.some((kb) => kb && String(kb.id) === id);
          const adding = addingKb === id;
          const count = item && typeof item.contentCount === 'number' && isFinite(item.contentCount) ? item.contentCount : null;
          return h('div', { key: id, style: styles.addResult },
            h('div', { style: styles.addResultMain },
              h('span', { style: styles.addResultTitle }, name),
              description ? h('span', { style: styles.addResultDesc }, description) : null,
              count !== null ? h('span', { style: styles.addResultDesc }, formatCount(t, count, 'contentCountOne', 'contentCount')) : null,
            ),
            tracked
              ? h('span', { style: { ...styles.statusBadge, ...styles.statusOk } }, t('kbAddedBadge'))
              : h('button', {
                type: 'button',
                style: btn(styles.smallButton, addingKb != null),
                disabled: addingKb != null,
                onClick: () => addKnowledgeBase(item),
              }, adding ? t('addingText') : t('kbAddAction')),
          );
        });
        const children = [h('div', { key: 'kb-result-list', style: styles.addResultList }, list)];
        if (kbError) {
          children.push(h('div', { key: 'kb-more-error', style: styles.appendError },
            h(ErrorNotice, {
              text: kbError,
              onRetry: () => loadKbResults(kbQuery, true, kbCursor),
              t,
            })));
        } else if (!kbEnd) {
          children.push(h('button', {
            key: 'kb-more',
            type: 'button',
            style: btn(styles.loadMoreButton, kbMore),
            disabled: kbMore,
            onClick: () => loadKbResults(kbQuery, true, kbCursor),
          }, kbMore ? t('loadingMore') : t('loadMore')));
        }
        return h(React.Fragment, null, children);
      };

      const renderKbAddPanel = () => h('div', { id: 'ima-kb-add-panel', style: styles.addPanel },
        h('h3', { style: styles.addPanelTitle }, t('kbAddToggle')),
        h('p', { style: styles.addPanelHint }, t('kbAddHint')),
        h('div', { style: styles.kbSearchRow },
          h('input', {
            type: 'text',
            value: kbInput,
            placeholder: t('kbAddSearchPlaceholder'),
            'aria-label': t('kbAddSearchLabel'),
            enterKeyHint: 'search',
            style: styles.kbSearchInput,
            onChange: (event) => {
              setKbInput(event.target.value);
              setKbError(null);
            },
            onKeyDown: (event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                submitKbSearch();
              }
            },
          }),
          kbInput !== ''
            ? h('button', {
              type: 'button', style: styles.clearButton, 'aria-label': t('clearSearch'), title: t('clearSearch'),
              onClick: clearKbSearch,
            }, h(Icon, { name: 'close', size: 14 }))
            : null,
          h('button', {
            type: 'button',
            style: btn({ ...styles.secondaryButton, padding: '8px 11px' }, kbLoading),
            disabled: kbLoading,
            onClick: submitKbSearch,
          }, kbLoading ? t('searching') : t('search')),
        ),
        renderKbAddResults(),
      );

      const renderKbList = () => {
        if (!knowledge && !knowledgeError) {
          return h('div', { style: styles.loadingBox, role: 'status' }, t('loading'));
        }
        if (knowledgeError && knowledgeBases.length === 0) {
          return h(ErrorNotice, { text: knowledgeError, onRetry: () => loadKnowledge(false), t });
        }
        if (knowledgeBases.length === 0) {
          return h('div', { style: styles.emptyBox },
            h('div', { style: styles.emptyTitle }, t('kbEmptyAdded')),
            h('div', null, t('kbEmptyAddedHint')),
          );
        }
        const rows = knowledgeBases.map((kb, i) => {
          const id = kb && kb.id != null ? String(kb.id) : 'kb-' + i;
          const selected = selectedKbId != null && String(selectedKbId) === id;
          const name = (kb && (kb.name || kb.id)) || '';
          const description = kb && typeof kb.description === 'string' ? kb.description.trim() : '';
          const count = kb && typeof kb.contentCount === 'number' && isFinite(kb.contentCount) ? kb.contentCount : null;
          return h('div', { key: id, style: styles.rowWrap },
            h('button', {
              type: 'button',
              style: { ...styles.kbItem, ...styles.rowMain, ...(selected ? styles.kbItemSelected : {}) },
              'aria-pressed': selected,
              onClick: () => openKb(kb),
            },
              h('span', { style: styles.kbName }, name),
              description ? h('span', { style: styles.kbItemDesc }, description) : null,
              count !== null ? h('span', { style: styles.kbCount }, formatCount(t, count, 'contentCountOne', 'contentCount')) : null,
            ),
            h('button', {
              type: 'button',
              style: styles.rowRemove,
              title: t('kbRemoveAction'),
              'aria-label': tr(t, 'kbRemoveAria', { name }),
              onClick: () => chooseRemoveKb(kb),
            }, h(Icon, { name: 'close', size: 14 })),
          );
        });
        return h(React.Fragment, null,
          h('div', { style: styles.kbList }, rows),
          knowledgeError
            ? h('div', { style: styles.appendError },
                h(ErrorNotice, { text: knowledgeError, onRetry: () => loadKnowledge(false), t }))
            : null,
        );
      };

      const renderKbColumn = () => h('aside', { style: styles.kbColumn, 'aria-label': t('kbColumnTitle') },
        h('div', { style: styles.kbCard },
          h('div', { style: { ...styles.sectionHeadingRow, flexWrap: 'wrap' } },
            h('span', { style: { ...styles.kbCardHeading, margin: 0 } }, t('kbColumnTitle')),
            h('button', {
              type: 'button',
              style: styles.smallButton,
              'aria-expanded': kbPanelOpen,
              'aria-controls': 'ima-kb-add-panel',
              onClick: expandKbAdd,
            }, t('kbAddToggle')),
          ),
          kbPanelOpen ? renderKbAddPanel() : null,
          renderKbList(),
        ),
      );

      const renderDocAddResults = () => {
        if (docLoading && docResults.length === 0) {
          return h('div', { style: styles.loadingBox, role: 'status' }, t('loading'));
        }
        if (docError && docResults.length === 0) {
          return h('div', { style: styles.appendError },
            h(ErrorNotice, { text: docError, onRetry: submitDocSearch, t }));
        }
        if (docQuery && !docLoading && docResults.length === 0) {
          return h('div', { style: styles.emptyBox }, tr(t, 'docAddNotFound', { query: docQuery }));
        }
        if (docResults.length === 0) return null;
        const list = docResults.map((item, i) => {
          const rawId = item && item.id != null ? String(item.id) : 'doc-result-' + i;
          const candidateId = item && item.id != null ? String(item.id) : '';
          const folder = (item && item.type === 99) || /^folder_/.test(candidateId);
          const added = !folder && addedDocIds.has(candidateId);
          const adding = addingDocId === candidateId;
          const busy = addingDocId != null || addingAllDocs;
          const title = (item && (item.title || item.id)) || t('untitled');
          const snippet = item && typeof item.snippet === 'string' ? item.snippet.trim() : '';
          return h('div', { key: rawId, style: styles.addResult },
            h(Icon, { name: itemIconName(item && item.type), size: 15, style: { color: 'var(--dsw-alias-label-secondary)', flexShrink: 0 } }),
            h('div', { style: styles.addResultMain },
              h('span', { style: styles.addResultTitle }, title),
              snippet ? h('span', { style: styles.addResultDesc }, snippet) : null,
            ),
            folder
              ? h('span', { style: { ...styles.statusBadge, ...styles.statusWarn } }, t('folderNotAddable'))
              : added
                ? h('span', { style: { ...styles.statusBadge, ...styles.statusOk } }, t('docAddedBadge'))
                : h('button', {
                  type: 'button',
                  style: btn(styles.smallButton, busy),
                  disabled: busy,
                  onClick: () => addKnowledgeDocument(item),
                }, adding ? t('addingText') : t('docAddAction')),
          );
        });
        const children = [h('div', { key: 'doc-result-list', style: styles.addResultList }, list)];
        if (docError) {
          children.push(h('div', { key: 'doc-more-error', style: styles.appendError },
            h(ErrorNotice, { text: docError, onRetry: () => loadDocResults(docQuery, true, docCursor), t })));
        } else if (!docEnd) {
          children.push(h('button', {
            key: 'doc-more',
            type: 'button',
            style: btn(styles.loadMoreButton, docMore),
            disabled: docMore,
            onClick: () => loadDocResults(docQuery, true, docCursor),
          }, docMore ? t('loadingMore') : t('loadMore')));
        }
        return h(React.Fragment, null, children);
      };

      const renderDocAddPanel = () => h('div', { id: 'ima-doc-add-panel', style: styles.addPanel },
        h('div', { style: { ...styles.sectionHeadingRow, flexWrap: 'wrap', marginBottom: 4 } },
          h('h3', { style: { ...styles.addPanelTitle, margin: 0 } }, t('docAddToggle')),
          h('button', {
            type: 'button',
            style: btn(styles.smallButton, addingAllDocs || docLoading || addingDocId != null),
            disabled: addingAllDocs || docLoading || addingDocId != null,
            onClick: addAllKnowledgeDocuments,
          }, addingAllDocs ? t('docAddAllBusy') : t('docAddAllAction')),
        ),
        h('p', { style: styles.addPanelHint }, t('docAddHint')),
        h('p', { style: styles.addPanelHint }, t('docAddAllHint')),
        h('div', { style: styles.kbSearchRow },
          h('input', {
            type: 'text',
            value: docInput,
            placeholder: t('docAddSearchPlaceholder'),
            'aria-label': t('docAddSearchLabel'),
            enterKeyHint: 'search',
            disabled: addingAllDocs,
            style: styles.kbSearchInput,
            onChange: (event) => {
              setDocInput(event.target.value);
              setDocError(null);
            },
            onKeyDown: (event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                submitDocSearch();
              }
            },
          }),
          docInput !== ''
            ? h('button', {
              type: 'button', style: styles.clearButton, 'aria-label': t('clearSearch'), title: t('clearSearch'),
              onClick: clearDocSearch,
            }, h(Icon, { name: 'close', size: 14 }))
            : null,
          h('button', {
            type: 'button',
            style: btn({ ...styles.secondaryButton, padding: '8px 11px' }, docLoading || addingAllDocs),
            disabled: docLoading || addingAllDocs,
            onClick: submitDocSearch,
          }, docLoading ? t('searching') : t('search')),
        ),
        renderDocAddResults(),
      );

      const renderAddedDocuments = () => {
        if (!selectedKb) return null;
        if (selectedDocuments.length === 0) {
          return h('div', { style: styles.emptyBox },
            h('div', { style: styles.emptyTitle }, t('docEmptyAdded')),
            h('div', null, t('docEmptyAddedHint')),
          );
        }
        return h('div', { style: styles.itemList },
          selectedDocuments.map((doc, i) => renderAddedDocRow(doc, i, true, 'added-doc')));
      };

      const renderIndexBar = () => {
        if (!index) {
          if (indexError) {
            return h('div', { style: styles.indexBarWrap },
              h(ErrorNotice, { text: indexError, onRetry: () => loadIndexStatus(false), t }));
          }
          return h('div', { style: styles.indexBarWrap },
            h('div', { style: styles.loadingBox, role: 'status' }, indexLoading ? t('loading') : t('requestFailed')));
        }
        const available = index.available !== false;
        const running = !!index.running;
        const busy = running || syncBusy;
        const totalTracked = Number(overview.total) || 0;
        const selectedDocCount = selectedDocuments.length;
        const counts = indexCounts(index);
        const lastSyncText = formatTimestamp(index.lastSyncAt, t);
        const nextSyncText = formatNextTimestamp(index.nextSyncAt, t);
        const summaryText = tr(t, 'trackedIndexSummary', {
          synced: Number(overview.synced) || 0,
          total: totalTracked,
          vectorized: Number(overview.vectorized) || 0,
          chunks: Number(overview.chunks) || 0,
          lastSync: lastSyncText,
        });
        const issueParts = [];
        if ((Number(overview.pending) || 0) > 0) issueParts.push(tr(t, 'trackedIndexPending', { count: overview.pending }));
        if ((Number(overview.skipped) || 0) > 0) issueParts.push(tr(t, 'trackedIndexSkipped', { count: overview.skipped }));
        if ((Number(overview.error) || 0) > 0) issueParts.push(tr(t, 'trackedIndexError', { count: overview.error }));
        if ((Number(overview.missing) || 0) > 0) issueParts.push(tr(t, 'trackedIndexMissing', { count: overview.missing }));
        const issueText = tr(t, 'trackedIndexIssues', {
          pending: Number(overview.pending) || 0,
          skipped: Number(overview.skipped) || 0,
          error: Number(overview.error) || 0,
          missing: Number(overview.missing) || 0,
        });
        const hasDocs = totalTracked > 0;
        const actionsDisabled = !available || busy || !hasDocs;
        const currentDisabled = actionsDisabled || selectedDocCount === 0;
        const mainLines = [];
        if (!available) {
          mainLines.push(h('div', { key: 'unavailable', style: styles.indexErrorText }, indexUnavailableText(index, t)));
        } else {
          mainLines.push(h('div', { key: 'summary', style: styles.indexSummary }, summaryText));
          if (totalTracked > 0 && issueParts.length > 0) {
            mainLines.push(h('div', { key: 'issues', style: styles.indexNext, title: issueText }, issueParts.join(' · ')));
          }
          if (nextSyncText !== '') {
            mainLines.push(h('div', { key: 'next', style: styles.indexNext }, tr(t, 'indexNextSync', { next: nextSyncText })));
          }
          if (running) {
            mainLines.push(h('div', { key: 'running', style: styles.indexRunningText },
              h(Icon, { name: 'refresh', size: 13 }),
              tr(t, 'indexRunning', { mode: syncModeLabel(index.runningMode || 'quick', t) }),
            ));
          }
          if (!running && index.lastError) {
            const partial = /^同步完成，但有/.test(String(index.lastError));
            mainLines.push(h('div', { key: 'last-error', style: partial ? styles.indexNext : styles.indexErrorText, role: 'status' },
              localizeHostMessage(String(index.lastError), t),
            ));
          }
        }
        const parts = [
          h('div', { key: 'index-main', style: styles.indexBar },
            h('div', { style: styles.indexBarMain }, mainLines),
            h('div', { style: styles.indexActions, role: 'group', 'aria-label': t('indexTitle') },
              selectedKb && selectedDocCount > 0 ? h('button', {
                type: 'button', style: btn(styles.smallButton, currentDisabled), disabled: currentDisabled,
                onClick: () => startSync('quick', false, [selectedKb.id]),
              }, t('syncCurrent')) : null,
              h('button', {
                type: 'button', style: btn(styles.smallButton, actionsDisabled), disabled: actionsDisabled,
                onClick: () => startSync('quick', false),
              }, t('syncNow')),
              h('button', {
                type: 'button', style: btn(styles.smallButton, actionsDisabled), disabled: actionsDisabled,
                title: t('syncDeepHelper'),
                onClick: () => startSync('deep', false),
              }, t('syncDeep')),
              h('button', {
                type: 'button', style: btn(styles.smallButton, actionsDisabled), disabled: actionsDisabled,
                title: t('rebuildHelper'),
                'aria-expanded': rebuildConfirm,
                'aria-controls': 'index-rebuild-confirm',
                onClick: () => setRebuildConfirm((value) => !value),
              }, t('syncRebuild')),
            ),
          ),
          h('div', { key: 'index-scope', style: styles.indexNext }, t('trackedSyncScope')),
        ];
        if (rebuildConfirm) {
          const confirmText = t('rebuildConfirmTracked');
          parts.push(h('div', {
            key: 'rebuild-confirm',
            id: 'index-rebuild-confirm',
            style: { ...styles.confirmBox, marginTop: 8, marginBottom: 0 },
            role: 'group',
            'aria-label': confirmText,
          },
            h('span', { style: styles.confirmText }, confirmText),
            h('div', { style: styles.confirmActions },
              h('button', {
                type: 'button',
                style: btn(styles.dangerButton, actionsDisabled),
                disabled: actionsDisabled,
                onClick: () => {
                  setRebuildConfirm(false);
                  startSync('deep', true);
                },
              }, t('rebuildConfirmYes')),
              h('button', { type: 'button', style: styles.secondaryButton, onClick: () => setRebuildConfirm(false) }, t('cancel')),
            ),
          ));
        }
        return h('div', { style: styles.indexBarWrap }, parts);
      };

      const renderSearchResultRow = (item, i) => {
        const type = item ? item.type : undefined;
        const title = (item && (item.title || item.mediaId)) || t('untitled');
        const snippet = item && typeof item.snippet === 'string' ? item.snippet : '';
        const badge = matchedByBadge(item && item.matchedBy, t);
        const doc = item && item.mediaId != null ? docsByMedia.get(String(item.mediaId)) : null;
        return h('button', {
          key: 'search-result-' + (item && item.mediaId != null ? item.mediaId : i) + '-' + i,
          type: 'button',
          style: styles.resultRow,
          title: tr(t, 'openResultAria', { title }),
          onClick: () => openReader(item),
        },
          h('span', { style: styles.resultHeader },
            h(Icon, { name: itemIconName(type), size: 15, style: { color: 'var(--dsw-alias-label-secondary)', flexShrink: 0 } }),
            h('span', { style: styles.resultTitle }, title),
            badge ? h('span', { style: styles.matchBadge }, badge) : null,
            h('span', { style: styles.itemBadge }, itemTypeLabel(type, t)),
          ),
          doc ? renderDocStatusBadges(doc) : null,
          snippet ? h('span', { style: styles.resultSnippet }, snippet) : null,
          item.path ? h('span', { style: styles.resultMeta }, item.path) : null,
        );
      };

      const renderSearch = () => {
        const current = search;
        if (!current) return null;
        const mode = current.mode || 'title';
        const q = String(current.query || '');
        const titleItems = mode === 'title'
          ? selectedDocuments.filter((doc) => String(doc.title || '').toLocaleLowerCase().includes(q.toLocaleLowerCase()))
          : [];
        const items = mode === 'title' ? titleItems : (Array.isArray(current.items) ? current.items : []);
        const parts = [
          h('div', { key: 'search-bar', style: styles.searchBar },
            h('span', { style: styles.searchResultLabel },
              h(Icon, { name: 'search', size: 14, style: { color: 'var(--dsw-alias-label-tertiary)' } }),
              tr(t, 'searchResultsFor', { query: q }),
            ),
            h('button', { type: 'button', style: styles.smallButton, onClick: exitSearch },
              h(Icon, { name: 'arrow-left', size: 13 }),
              t('backToDirectory'),
            ),
          ),
        ];
        if (mode !== 'title' && !current.loading && !current.error && items.length > 0) {
          parts.push(h('div', { key: 'search-limit', style: styles.indexNext }, tr(t, 'searchLimitNote', { limit: CONTENT_SEARCH_LIMIT })));
        }
        if (mode !== 'title' && current.degraded) {
          const reason = current.degradedReason ? localizeHostMessage(current.degradedReason, t) : '';
          parts.push(h('div', { key: 'search-degraded', style: styles.warnBox, role: 'status' },
            h(Icon, { name: 'alert', size: 15, style: { marginTop: 2, flexShrink: 0 } }),
            h('span', null, reason ? tr(t, 'degradedBanner', { reason }) : t('degradedNoReason')),
          ));
        }
        if (mode === 'title') {
          if (items.length === 0) {
            parts.push(h('div', { key: 'search-empty', style: styles.emptyBox },
              h('div', { style: styles.emptyTitle }, t('searchEmpty')),
              h('div', null, t('searchEmptyHint')),
            ));
          } else {
            parts.push(h('div', { key: 'title-results', style: styles.itemList },
              items.map((doc, i) => renderAddedDocRow(doc, i, true, 'title-search'))));
          }
          return h(React.Fragment, null, parts);
        }
        if (current.loading) {
          parts.push(h('div', { key: 'search-loading', style: styles.loadingBox, role: 'status' }, t('searching')));
        } else if (current.error && items.length === 0) {
          parts.push(h(ErrorNotice, {
            key: 'search-error',
            text: current.error,
            onRetry: () => performSearch(q, mode),
            t,
          }));
        } else if (items.length === 0) {
          const hostHint = current.hint ? localizeHostMessage(current.hint, t) : '';
          const emptyIndex = indexCounts(index).indexed === 0 || /^本地索引为空|^The local index is empty/.test(current.hint || '');
          const canSync = !!index && index.available !== false && !index.running && !syncBusy && selectedKb;
          parts.push(h('div', { key: 'search-empty', style: styles.emptyBox, role: 'status' },
            h('div', { style: styles.emptyTitle }, emptyIndex ? t('searchEmptyContent') : t('searchEmptyNoMatch')),
            h('div', null, hostHint || (emptyIndex ? t('searchEmptyContentHint') : t('searchEmptyNoMatchHint'))),
            emptyIndex && canSync
              ? h('div', { style: styles.emptyActions },
                  h('button', {
                    type: 'button', style: styles.secondaryButton,
                    onClick: () => startSync('quick', false, [selectedKb.id]),
                  }, h(Icon, { name: 'refresh', size: 14 }), t('syncCurrent')))
              : null,
          ));
        } else {
          parts.push(h('div', { key: 'content-results', style: styles.itemList },
            items.map((item, i) => renderSearchResultRow(item, i))));
          if (current.error) {
            parts.push(h('div', { key: 'search-error-more', style: styles.appendError },
              h(ErrorNotice, { text: current.error, onRetry: () => performSearch(q, mode), t })));
          }
        }
        return h(React.Fragment, null, parts);
      };

      const configured = !!(status && status.configured);
      const pillText = configured
        ? t('statusConnected')
        : status ? t('statusNotConfigured') : statusError ? t('statusUnknown') : t('statusChecking');

      const renderContentColumn = () => {
        if (!selectedKb) {
          return h('div', { style: styles.contentCard },
            banner ? h(Banner, { kind: banner.kind, text: banner.text, onDismiss: clearBanner, t }) : null,
            h('div', { style: styles.placeholder },
              h('div', { style: styles.placeholderIcon }, h(Icon, { name: 'ima', size: 26 })),
              h('h2', { style: styles.placeholderTitle }, t('selectKbPrompt')),
              h('p', { style: styles.placeholderHint }, t('selectKbHint')),
            ),
            renderIndexBar(),
          );
        }
        const kb = selectedKb;
        const kbDescription = typeof kb.description === 'string' ? kb.description.trim() : '';
        const kbCount = typeof kb.contentCount === 'number' && isFinite(kb.contentCount) ? kb.contentCount : null;
        const meta = searchModeMeta(searchMode, t);
        const contentUnavailable = searchMode !== 'title' && !!(index && index.available === false);
        const searchLoading = !!(search && search.loading);
        const searchDisabled = titleInput.trim() === '' || searchLoading || contentUnavailable;
        const modeOptions = [
          { mode: 'title', label: t('modeTitle') },
          { mode: 'content', label: t('modeContent') },
        ];
        if (embeddingReady(index)) modeOptions.push({ mode: 'semantic', label: t('modeSemantic') });
        const modeControl = h('div', { style: styles.modeSegmented, role: 'group', 'aria-label': t('modeTitle') },
          modeOptions.map((opt) => h('button', {
            key: opt.mode,
            type: 'button',
            style: { ...styles.modeButton, ...(searchMode === opt.mode ? styles.modeButtonActive : {}) },
            'aria-pressed': searchMode === opt.mode,
            onClick: () => selectMode(opt.mode),
          }, opt.label)),
        );
        const renderUnavailable = () => h('div', { style: styles.emptyBox, role: 'status' },
          h('div', { style: styles.emptyTitle }, t('searchEmptyUnavailableTitle')),
          h('div', null, indexUnavailableText(index, t)),
          h('div', { style: styles.emptyActions },
            h('button', { type: 'button', style: styles.secondaryButton, onClick: () => selectMode('title') }, t('switchToTitleSearch')),
          ),
        );
        const renderSearchControls = () => h(React.Fragment, null,
          h('div', { style: { ...styles.actionRow, marginTop: 12 } },
            h('div', { style: styles.titleSearchRow },
              h('input', {
                type: 'text',
                value: titleInput,
                placeholder: meta.placeholder,
                'aria-label': meta.label,
                enterKeyHint: 'search',
                disabled: contentUnavailable,
                style: { ...styles.input, flex: 1, minWidth: 0, width: 'auto' },
                onChange: (event) => setTitleInput(event.target.value),
                onKeyDown: (event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    if (!searchDisabled) startSearch(titleInput);
                  }
                },
              }),
              (titleInput !== '' || search)
                ? h('button', {
                    type: 'button', style: styles.clearButton, 'aria-label': t('clearSearch'), title: t('clearSearch'), onClick: clearTitleSearch,
                  }, h(Icon, { name: 'close', size: 14 }))
                : null,
              h('button', {
                type: 'button',
                style: btn({ ...styles.secondaryButton, padding: '9px 12px' }, searchDisabled),
                disabled: searchDisabled,
                onClick: () => startSearch(titleInput),
              }, searchLoading ? t('searching') : t('search')),
            ),
            modeControl,
          ),
          h('div', { style: styles.searchHintRow },
            h(Icon, { name: 'info', size: 14, style: { color: 'var(--dsw-alias-label-tertiary)', marginTop: 2 } }),
            h('span', { style: { flex: 1, minWidth: 0 } }, meta.hint),
          ),
        );
        const hasDocs = selectedDocuments.length > 0;
        const totalTracked = Number(overview.total) || 0;
        const kbMeta = [];
        if (kbCount !== null) kbMeta.push(formatCount(t, kbCount, 'contentCountOne', 'contentCount'));
        if (totalTracked > 0) kbMeta.push(tr(t, 'trackedDocCountWithTotal', { count: selectedDocuments.length, total: totalTracked }));
        else kbMeta.push(tr(t, 'trackedDocCount', { count: selectedDocuments.length }));
        return h('div', { style: styles.contentCard },
          banner ? h(Banner, { kind: banner.kind, text: banner.text, onDismiss: clearBanner, t }) : null,
          h('div', { style: styles.kbHeader },
            h('div', { style: { minWidth: 0, flex: '1 1 240px' } },
              h('h2', { style: styles.kbTitle }, kb.name || kb.id || ''),
              kbDescription ? h('p', { style: styles.kbDescription }, kbDescription) : null,
              h('div', { style: styles.kbMeta }, kbMeta.join(' · ')),
            ),
          ),
          h('div', { style: styles.actionRow },
            h('button', {
              type: 'button',
              style: { ...styles.secondaryButton, padding: '9px 12px' },
              'aria-expanded': docPanelOpen,
              'aria-controls': 'ima-doc-add-panel',
              onClick: expandDocAdd,
            }, h(Icon, { name: 'search', size: 15 }), t('docAddToggle')),
            h('button', {
              type: 'button',
              style: { ...styles.secondaryButton, padding: '9px 12px' },
              onClick: openImport,
            }, h(Icon, { name: 'link', size: 15 }), t('importButton')),
            h('button', {
              type: 'button',
              'aria-haspopup': 'dialog',
              style: { ...styles.secondaryButton, padding: '9px 12px' },
              onClick: () => setUploadOpen(true),
            }, h(Icon, { name: 'upload', size: 15 }), t('uploadButton')),
          ),
          docPanelOpen ? renderDocAddPanel() : null,
          renderIndexBar(),
          (hasDocs || search) ? renderSearchControls() : null,
          reader
            ? h(Reader, {
                key: reader.item && reader.item.id != null ? String(reader.item.id) : 'reader',
                item: reader.item,
                state: reader,
                onBack: closeReader,
                onRetry: () => openReader(reader.item),
                t,
              })
            : search
              ? renderSearch()
              : contentUnavailable
                ? renderUnavailable()
                : renderAddedDocuments(),
        );
      };

      const renderRemoveConfirm = () => {
        if (!removeTarget) return null;
        const isKb = removeTarget.kind === 'kb';
        const confirmText = tr(t, isKb ? 'kbRemoveConfirm' : 'docRemoveConfirm', { name: removeTarget.name });
        const yesText = t(isKb ? 'kbRemoveConfirmYes' : 'docRemoveConfirmYes');
        return h(Modal, {
          title: t('removeTitle'),
          t,
          width: 520,
          busy: removing,
          onClose: cancelRemove,
        },
          h('p', { style: { margin: '0 0 12px', fontSize: 13.5, lineHeight: 1.65, overflowWrap: 'anywhere' } }, confirmText),
          removeError ? h(ErrorNotice, { text: removeError, t }) : null,
          h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap', marginTop: 14 } },
            h('button', { type: 'button', style: styles.secondaryButton, disabled: removing, onClick: cancelRemove }, t('cancel')),
            h('button', {
              type: 'button',
              style: btn(styles.dangerButton, removing),
              disabled: removing,
              onClick: confirmRemove,
            }, removing ? t('removingText') : yesText),
          ),
        );
      };

      let body;
      if (status && status.configured) {
        body = h('div', { style: styles.layout },
          renderKbColumn(),
          h('div', { style: styles.contentColumn }, renderContentColumn()),
        );
      } else if (status) {
        body = h('div', { style: styles.onboardCard },
          h('div', { style: styles.onboardIcon }, h(Icon, { name: 'ima', size: 30 })),
          h('h2', { style: styles.onboardTitle }, t('onboardingTitle')),
          h('p', { style: styles.onboardDesc }, t('onboardingDesc')),
          h('ol', { style: styles.steps },
            h('li', { style: styles.step }, t('onboardingStep1')),
            h('li', { style: styles.step }, t('onboardingStep2')),
            h('li', { style: styles.step }, t('onboardingStep3')),
          ),
          h('div', { style: styles.onboardActions },
            h('button', { type: 'button', style: styles.primaryButton, onClick: openConfig },
              h(Icon, { name: 'settings', size: 16 }),
              t('config'),
            ),
            h('a', { href: IMA_SITE, target: '_blank', rel: 'noreferrer', style: styles.externalLink },
              t('onboardingLink'),
              h(Icon, { name: 'external', size: 14 }),
            ),
          ),
        );
      } else if (statusError) {
        body = h('div', { style: styles.stateCard },
          h('div', { style: styles.stateCardInner },
            h(ErrorNotice, { text: statusError, onRetry: retryInitial, t }),
          ),
        );
      } else {
        body = h('div', { style: styles.stateCard, role: 'status' }, t('loading'));
      }

      return h('section', { style: styles.root, 'aria-label': t('navTitle') },
        h('div', { style: styles.content },
          h('header', { style: styles.header },
            h('div', { style: styles.headerMain },
              h('div', { style: styles.headerIcon }, h(Icon, { name: 'ima', size: 24 })),
              h('div', { style: { minWidth: 0 } },
                h('h1', { style: styles.title }, t('title')),
                h('p', { style: styles.subtitle }, t('subtitle')),
              ),
            ),
            h('div', { style: styles.headerActions },
              h('button', {
                type: 'button',
                style: configured ? styles.statusPill : { ...styles.statusPill, ...styles.statusPillOff },
                onClick: openConfig,
                title: t('openConfig'),
                'aria-label': t('openConfig'),
                'aria-haspopup': 'dialog',
              },
                h('span', { style: { ...styles.statusDot, background: configured ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-label-tertiary)' } }),
                h('span', null, pillText),
                h(Icon, { name: 'chevron-right', size: 12, style: { color: 'var(--dsw-alias-label-tertiary)' } }),
              ),
              h('button', {
                type: 'button',
                style: btn(styles.iconButton, refreshing || !status),
                disabled: refreshing || !status,
                onClick: refreshCurrent,
                'aria-label': t('refresh'),
                title: t('refresh'),
                'aria-busy': refreshing,
              }, h(Icon, { name: 'refresh', size: 17 })),
            ),
          ),
          body,
        ),
        configOpen
          ? h(ConfigDialog, { ctx, t, onClose: closeConfig, onStatusChange: handleStatusChange, onIndexChange: applyIndexSnapshot })
          : null,
        uploadOpen && selectedKb ? h(UploadDialog, {
          initialPath: [{ id: selectedKb.id, name: selectedKb.name || selectedKb.id }],
          trackedKbs: knowledgeBases,
          t,
          onClose: () => setUploadOpen(false),
          onUploaded: handleUploaded,
        }) : null,
        importOpen && selectedKb ? h(ImportDialog, {
          kb: selectedKb,
          trackedKbs: knowledgeBases,
          t,
          onClose: closeImport,
          onImported: handleImported,
        }) : null,
        renderRemoveConfirm(),
      );
    }
    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => {
          const disposers = [
            ctx.locale.register('dshIma', 'en', dictionaries.en),
            ctx.locale.register('dshIma', 'zh-CN', dictionaries.zh),
            ctx.locale.register('dshIma', 'zh', dictionaries.zh),
          ];
          return () => disposers.forEach((dispose) => dispose());
        });
        const t = ctx.locale.bind('dshIma');
        const Page = () => h(ImaPage, { ctx, t });
        const ConfigPage = () => h(ConfigForm, { ctx, t, mode: 'page' });
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'ima',
          order: 16,
          label: () => t('navTitle'),
        }, (props) => h(SidebarEntry, { ...props, ctx, t })));
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          id: 'ima',
          key: 'ima',
          order: 16,
        }, Page));
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config',
          key: 'dsh-tencent-ima',
          locale: 'dshIma',
        }, ConfigPage));
      },
    };
  },
});
