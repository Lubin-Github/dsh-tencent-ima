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
        kbColumnTitle: 'Knowledge bases',
        kbSearchPlaceholder: 'Search knowledge base names',
        kbSearchLabel: 'Search knowledge base names',
        search: 'Search',
        searching: 'Searching…',
        clearSearch: 'Clear search',
        kbEmptyAll: 'No knowledge bases are visible yet.',
        kbEmptySearch: 'No knowledge bases matched your search.',
        loadMore: 'Load more',
        loadingMore: 'Loading…',
        loadMoreError: 'Could not load more: {error}',
        contentCount: '{count} items',
        contentCountOne: '{count} item',
        charCount: '{count} characters',
        charCountOne: '{count} character',
        selectKbPrompt: 'Choose a knowledge base on the left to start browsing',
        selectKbHint: 'Once selected, you can browse folders, search titles, read notes and images, and import links.',
        titleSearchPlaceholder: 'Search titles',
        titleSearchLabel: 'Search titles',
        importButton: 'Import links',
        searchHint: 'ima search matches titles only, not note bodies. To find content by text, browse the folders and open items in the reader.',
        searchResultsFor: 'Results for “{query}”',
        backToDirectory: 'Back to directory',
        breadcrumbLabel: 'Current location',
        folderEmpty: 'This folder is empty.',
        searchEmpty: 'No items matched your search.',
        searchEmptyHint: 'ima search matches titles only; try a different keyword.',
        typeFolder: 'Folder',
        typeNote: 'Note',
        typeMarkdown: 'Markdown',
        typeImage: 'Image',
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
        kbColumnTitle: '知识库',
        kbSearchPlaceholder: '搜索知识库名称',
        kbSearchLabel: '搜索知识库名称',
        search: '搜索',
        searching: '搜索中…',
        clearSearch: '清除搜索',
        kbEmptyAll: '还没有可见的知识库。',
        kbEmptySearch: '没有找到匹配的知识库。',
        loadMore: '加载更多',
        loadingMore: '加载中…',
        loadMoreError: '加载更多失败：{error}',
        contentCount: '{count} 条内容',
        contentCountOne: '{count} 条内容',
        charCount: '{count} 字符',
        charCountOne: '{count} 字符',
        selectKbPrompt: '选择左侧知识库开始浏览',
        selectKbHint: '选中后可以浏览目录、按标题搜索、阅读笔记与图片，以及导入链接。',
        titleSearchPlaceholder: '搜索标题',
        titleSearchLabel: '搜索标题',
        importButton: '导入链接',
        searchHint: 'ima 搜索只匹配标题，不搜正文；需要按正文查找时，可浏览目录并逐篇打开阅读。',
        searchResultsFor: '搜索“{query}”的结果',
        backToDirectory: '返回目录',
        breadcrumbLabel: '当前位置',
        folderEmpty: '这个文件夹里还没有内容。',
        searchEmpty: '没有找到匹配的条目。',
        searchEmptyHint: 'ima 搜索只匹配标题，可以尝试更换关键词。',
        typeFolder: '文件夹',
        typeNote: '笔记',
        typeMarkdown: 'Markdown',
        typeImage: '图片',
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
      if ((hit = m.match(/^未配置 ima 凭证：缺少 (Client ID|API Key)。/))) return `ima credentials are not configured: missing ${hit[1]}. Open Configure and save a Client ID and API key.`;
      if (/^插件内部错误/.test(m)) return 'Internal plugin error. Please try again; if it persists, check the DSH logs.';
      if (/^当前 DSH 组合不支持写入凭据存储/.test(m)) return 'This DSH setup does not support saving credentials. Use cordis.patch.yml, environment variables, or ~/.config/ima instead.';
      if (/^当前 DSH 组合没有可清除/.test(m)) return 'There are no saved credentials to clear.';
      if (/^保存凭据失败/.test(m)) return 'Failed to save credentials.';
      if (/^清除凭据失败/.test(m)) return 'Failed to clear credentials.';
      if ((hit = m.match(/^读取 ima 文件超时（(\d+) 秒）/))) return `Reading the ima file timed out after ${hit[1]} seconds. Please try again.`;
      if (/^读取 ima 文件失败/.test(m)) return 'Failed to read the ima file. Please try again.';
      if ((hit = m.match(/^ima 接口错误 (\[[^\]]+\]) ([^：]+)：(.*)$/s))) return `ima API error ${hit[1]} at ${hit[2]}: ${hit[3]}`;
      if ((hit = m.match(/^ima 接口错误 (\[[^\]]+\]) ([^：]+)$/))) return `ima API error ${hit[1]} at ${hit[2]}.`;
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
        return t('langCode') === 'en' ? englishHostError(err.message) : err.message;
      }
      return t('requestFailed');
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
      truncNotice: { display: 'flex', alignItems: 'flex-start', gap: 7, padding: '8px 10px', borderRadius: 9, border: '1px solid var(--dsw-alias-state-warn-primary)', color: 'var(--dsw-alias-state-warn-label)', fontSize: 12.5, lineHeight: 1.5, marginBottom: 10 },
      unsupportedBox: { display: 'flex', alignItems: 'flex-start', gap: 10, padding: '16px', borderRadius: 12, border: '1px dashed var(--dsw-alias-border-l2)', color: 'var(--dsw-alias-label-secondary)', fontSize: 13.5, lineHeight: 1.6 },
      unsupportedTitle: { color: 'var(--dsw-alias-label-primary)', fontWeight: 600, marginBottom: 3 },
      imagePane: { display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 10, borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-base)', overflow: 'hidden', boxSizing: 'border-box' },
      readerImage: { display: 'block', maxWidth: '100%', height: 'auto', borderRadius: 8 },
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
    };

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
      const iconName = kind === 'success' ? 'check' : kind === 'error' ? 'alert' : 'info';
      const iconColor = kind === 'success'
        ? 'var(--dsw-alias-state-success-primary)'
        : kind === 'error' ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-label-tertiary)';
      const kindStyle = kind === 'success' ? styles.bannerSuccess : kind === 'error' ? styles.bannerError : styles.bannerInfo;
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
        if (initial.length > 0) {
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
      else if (kind === 'unsupported' && mediaType !== null) typeLabel = tr(t, 'typeUnknown', { type: mediaType });

      const isText = kind === 'note' || kind === 'markdown';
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
            body = h('div', { style: styles.imagePane },
              h('img', {
                src: data.url,
                alt: title,
                referrerPolicy: 'no-referrer',
                style: styles.readerImage,
              }),
            );
          } else {
            body = h('div', { style: styles.emptyBox }, t('imageUnavailable'));
          }
        } else if (isText) {
          body = [
            data.truncated === true
              ? h('div', { key: 'truncated', style: styles.truncNotice, role: 'status' },
                  h(Icon, { name: 'alert', size: 14, style: { marginTop: 2 } }),
                  h('span', null, t('truncated')),
                )
              : null,
            content && content.length > 0
              ? h('div', { key: 'content', style: kind === 'markdown' ? { ...styles.readerPane, ...styles.readerPaneMono } : styles.readerPane }, content)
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

      return h('div', { style: { display: 'block' } },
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
      );
    }

    function ConfigForm({ ctx, t, mode, onStatusChange, onBusyChange }) {
      useLocaleSnapshot(ctx);
      const alive = useRef(true);
      const seq = useRef(0);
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

      useEffect(() => {
        alive.current = true;
        return () => { alive.current = false; };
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

      useEffect(() => {
        fetchStatus();
      }, [fetchStatus]);

      const anyBusy = saveBusy || testBusy || clearBusy;

      useEffect(() => {
        if (onBusyChange) onBusyChange(anyBusy);
      }, [anyBusy, onBusyChange]);

      const fields = (status && status.fields) || {};
      const clientStatus = fields.clientId || {};
      const keyStatus = fields.apiKey || {};
      const canSave = !!status && status.writable !== false && (clientId.trim() !== '' || apiKey.trim() !== '');
      const hasCredSource = !!(status && (clientStatus.source === 'credentials' || keyStatus.source === 'credentials'));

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

        body = h('form', { onSubmit: handleSubmit, noValidate: true, style: styles.form },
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
        );
      } else if (statusError) {
        body = h(ErrorNotice, { text: statusError, onRetry: fetchStatus, t });
      } else {
        body = h('div', { style: styles.loadingBox, role: 'status' }, t('configSummaryChecking'));
      }

      if (mode === 'page') {
        return h('section', { style: styles.configCard, 'aria-label': t('configTitle') },
          h('div', { style: styles.configCardHeader },
            h('h3', { style: styles.configCardTitle }, t('configTitle')),
          ),
          body,
          help,
        );
      }
      return h('div', null, body, help);
    }

    function ConfigDialog({ ctx, t, onClose, onStatusChange }) {
      const [busy, setBusy] = useState(false);
      useEffect(() => {
        if (busy) setBusy(false);
      }, []);
      return h(Modal, { title: t('configTitle'), onClose, busy, t, width: 560 },
        h(ConfigForm, { ctx, t, mode: 'dialog', onStatusChange, onBusyChange: setBusy }),
      );
    }

    function ImportDialog({ kb, t, onClose, onImported }) {
      const alive = useRef(true);
      const seq = useRef(0);
      const [targets, setTargets] = useState([]);
      const [targetsEnd, setTargetsEnd] = useState(true);
      const [targetsCursor, setTargetsCursor] = useState('');
      const [targetsLoading, setTargetsLoading] = useState(true);
      const [targetsMore, setTargetsMore] = useState(false);
      const [targetsError, setTargetsError] = useState(null);
      const [targetId, setTargetId] = useState('');
      const [urlsText, setUrlsText] = useState('');
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState(null);

      useEffect(() => {
        alive.current = true;
        return () => { alive.current = false; };
      }, []);

      const loadTargets = useCallback(async (append, cursor) => {
        const id = ++seq.current;
        if (append) {
          setTargetsMore(true);
          setTargetsError(null);
        } else {
          setTargetsLoading(true);
          setTargetsError(null);
        }
        try {
          const params = {};
          if (append && cursor) params.cursor = cursor;
          const data = await post('addableKnowledgeBases', params);
          if (!alive.current || id !== seq.current) return;
          const raw = Array.isArray(data.items) ? data.items : [];
          const list = raw.filter((entry) => entry && entry.id != null && String(entry.id) !== '');
          setTargets((prev) => mergeUnique(prev, list, append));
          setTargetsEnd(data.isEnd !== false);
          setTargetsCursor(typeof data.nextCursor === 'string' ? data.nextCursor : '');
          setTargetsError(null);
        } catch (err) {
          if (!alive.current || id !== seq.current) return;
          setTargetsError(errorText(err, t));
        } finally {
          if (alive.current && id === seq.current) {
            setTargetsLoading(false);
            setTargetsMore(false);
          }
        }
      }, [t]);

      useEffect(() => {
        loadTargets(false, '');
      }, [loadTargets]);

      useEffect(() => {
        if (targetId) return;
        if (!targets.length) return;
        const hasKb = kb && targets.some((entry) => String(entry.id) === String(kb.id));
        setTargetId(hasKb ? String(kb.id) : String(targets[0].id));
      }, [targets, kb, targetId]);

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

      const notAddable = !!(kb && !targetsLoading && !targetsError && targets.length > 0 && !targets.some((entry) => String(entry.id) === String(kb.id)));

      let targetControl;
      if (targetsLoading && targets.length === 0) {
        targetControl = h('div', { style: styles.loadingBox, role: 'status' }, t('importTargetLoading'));
      } else if (targetsError && targets.length === 0) {
        targetControl = h(ErrorNotice, { text: targetsError, onRetry: () => loadTargets(false, ''), t });
      } else if (targets.length === 0) {
        targetControl = h('div', { style: styles.emptyBox }, t('importTargetEmpty'));
      } else {
        targetControl = [
          h('select', {
            key: 'select',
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
          ),
          notAddable ? h('div', { key: 'not-addable', style: styles.hintBox }, t('importNotAddable')) : null,
          targetsError
            ? h('div', { key: 'more-error', style: styles.appendError },
                h(ErrorNotice, { text: tr(t, 'loadMoreError', { error: targetsError }), onRetry: () => loadTargets(true, targetsCursor), t }),
              )
            : null,
          !targetsError && !targetsEnd
            ? h('button', {
                key: 'more',
                type: 'button',
                style: { ...btn(styles.smallButton, targetsMore), marginTop: 8 },
                disabled: targetsMore,
                onClick: () => loadTargets(true, targetsCursor),
              }, targetsMore ? t('loadingMore') : t('importTargetMore'))
            : null,
        ];
      }

      return h(Modal, { title: t('importTitle'), onClose, busy, t, width: 580 },
        h('form', { onSubmit: handleSubmit, noValidate: true, style: styles.form },
          h('div', { style: styles.importTargetBlock },
            h('label', { htmlFor: 'dsh-ima-import-target', style: styles.fieldLabel }, t('importTargetLabel')),
            Array.isArray(targetControl)
              ? h('div', { style: styles.importTargetList }, targetControl)
              : targetControl,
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
            h('button', { type: 'submit', style: btn(styles.primaryButton, busy), disabled: busy }, busy ? t('importSubmitting') : t('importSubmit')),
          ),
        ),
      );
    }

    function SidebarEntry({ active, ctx, t }) {
      useLocaleSnapshot(ctx);
      return h('span', {
        title: t('navTitle'),
        style: {
          color: active ? 'var(--dsw-alias-brand-primary)' : 'currentColor',
          display: 'grid',
          placeItems: 'center',
        },
      }, h(Icon, { name: 'ima', size: 22 }));
    }

    function ImaPage({ ctx, t }) {
      useLocaleSnapshot(ctx);
      const alive = useRef(true);
      const statusSeq = useRef(0);
      const kbSeq = useRef(0);
      const itemSeq = useRef(0);
      const searchSeq = useRef(0);
      const readerSeq = useRef(0);
      const bannerSeq = useRef(0);
      const bannerTimer = useRef(null);

      const [status, setStatus] = useState(null);
      const [statusLoading, setStatusLoading] = useState(true);
      const [statusError, setStatusError] = useState(null);

      const [kbInput, setKbInput] = useState('');
      const [kbQuery, setKbQuery] = useState('');
      const [kbItems, setKbItems] = useState([]);
      const [kbEnd, setKbEnd] = useState(true);
      const [kbCursor, setKbCursor] = useState('');
      const [kbLoading, setKbLoading] = useState(false);
      const [kbMore, setKbMore] = useState(false);
      const [kbError, setKbError] = useState(null);

      const [selectedKb, setSelectedKb] = useState(null);
      const [items, setItems] = useState([]);
      const [itemsEnd, setItemsEnd] = useState(true);
      const [itemsCursor, setItemsCursor] = useState('');
      const [itemsLoading, setItemsLoading] = useState(false);
      const [itemsMore, setItemsMore] = useState(false);
      const [itemsError, setItemsError] = useState(null);
      const [path, setPath] = useState([]);
      const [folderId, setFolderId] = useState(null);

      const [titleInput, setTitleInput] = useState('');
      const [search, setSearch] = useState(null);
      const [reader, setReader] = useState(null);

      const [banner, setBanner] = useState(null);
      const [configOpen, setConfigOpen] = useState(false);
      const [importOpen, setImportOpen] = useState(false);
      const [refreshing, setRefreshing] = useState(false);

      useEffect(() => {
        alive.current = true;
        return () => { alive.current = false; };
      }, []);

      useEffect(() => () => {
        if (bannerTimer.current) clearTimeout(bannerTimer.current);
      }, []);

      const showBanner = useCallback((kind, text) => {
        const id = ++bannerSeq.current;
        setBanner({ id, kind, text });
        if (bannerTimer.current) clearTimeout(bannerTimer.current);
        bannerTimer.current = null;
        if (kind !== 'error') {
          bannerTimer.current = setTimeout(() => {
            if (alive.current) setBanner((prev) => (prev && prev.id === id ? null : prev));
          }, 4000);
        }
      }, []);

      const clearBanner = useCallback(() => {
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

      const loadKbs = useCallback(async (query, append, cursor) => {
        const id = ++kbSeq.current;
        const applied = query || '';
        if (append) {
          setKbMore(true);
          setKbError(null);
        } else {
          setKbLoading(true);
          setKbError(null);
          setKbItems([]);
          setKbEnd(true);
          setKbCursor('');
          setKbQuery(applied);
        }
        try {
          const params = { query: applied, limit: KB_PAGE_SIZE };
          if (append && cursor) params.cursor = cursor;
          const data = await post('listKnowledgeBases', params);
          if (!alive.current || id !== kbSeq.current) return;
          const list = Array.isArray(data.items) ? data.items : [];
          setKbItems((prev) => mergeUnique(prev, list, append));
          setKbEnd(data.isEnd !== false);
          setKbCursor(typeof data.nextCursor === 'string' ? data.nextCursor : '');
          setKbError(null);
        } catch (err) {
          if (!alive.current || id !== kbSeq.current) return;
          setKbError(errorText(err, t));
        } finally {
          if (alive.current && id === kbSeq.current) {
            setKbLoading(false);
            setKbMore(false);
          }
        }
      }, [t]);

      const loadItems = useCallback(async (kbId, targetFolderId, append, cursor) => {
        const id = ++itemSeq.current;
        if (append) {
          setItemsMore(true);
          setItemsError(null);
        } else {
          setItemsLoading(true);
          setItemsError(null);
          setItems([]);
          setItemsEnd(true);
          setItemsCursor('');
        }
        try {
          const params = { knowledgeBaseId: kbId, limit: ITEM_PAGE_SIZE };
          if (targetFolderId) params.folderId = targetFolderId;
          if (append && cursor) params.cursor = cursor;
          const data = await post('listKnowledge', params);
          if (!alive.current || id !== itemSeq.current) return;
          const list = Array.isArray(data.items) ? data.items : [];
          setItems((prev) => mergeUnique(prev, list, append));
          setItemsEnd(data.isEnd !== false);
          setItemsCursor(typeof data.nextCursor === 'string' ? data.nextCursor : '');
          setItemsError(null);
          if (Array.isArray(data.path) && data.path.length > 0) {
            setPath(data.path.map((entry) => ({
              id: entry && entry.id != null ? entry.id : '',
              name: (entry && (entry.name || entry.id)) || '',
            })));
          }
        } catch (err) {
          if (!alive.current || id !== itemSeq.current) return;
          setItemsError(errorText(err, t));
        } finally {
          if (alive.current && id === itemSeq.current) {
            setItemsLoading(false);
            setItemsMore(false);
          }
        }
      }, [t]);

      const performSearch = useCallback(async (kbId, query, append, cursor) => {
        const q = String(query || '').trim();
        if (!kbId || !q) return;
        const id = ++searchSeq.current;
        if (append) {
          setSearch((prev) => (prev ? { ...prev, loadingMore: true, error: null } : prev));
        } else {
          setSearch({ query: q, items: [], isEnd: true, nextCursor: '', loading: true, loadingMore: false, error: null });
        }
        try {
          const params = { knowledgeBaseId: kbId, query: q };
          if (append && cursor) params.cursor = cursor;
          const data = await post('searchKnowledge', params);
          if (!alive.current || id !== searchSeq.current) return;
          const list = Array.isArray(data.items) ? data.items : [];
          setSearch((prev) => {
            const base = prev || { query: q, items: [], isEnd: true, nextCursor: '', loading: true, loadingMore: false, error: null };
            return {
              ...base,
              query: q,
              items: mergeUnique(append ? base.items : [], list, append),
              isEnd: data.isEnd !== false,
              nextCursor: typeof data.nextCursor === 'string' ? data.nextCursor : '',
              loading: false,
              loadingMore: false,
              error: null,
            };
          });
        } catch (err) {
          if (!alive.current || id !== searchSeq.current) return;
          setSearch((prev) => (prev ? { ...prev, loading: false, loadingMore: false, error: errorText(err, t) } : prev));
        }
      }, [t]);

      const openReader = useCallback(async (item) => {
        if (!item || item.id == null) return;
        const id = ++readerSeq.current;
        setBanner(null);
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

      const startSearch = useCallback((rawQuery) => {
        const q = String(rawQuery || '').trim();
        if (!selectedKb || !q) return;
        readerSeq.current += 1;
        setReader(null);
        setBanner(null);
        performSearch(selectedKb.id, q, false, '');
      }, [selectedKb, performSearch]);

      const openKb = useCallback((kb) => {
        if (!kb || kb.id == null) return;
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
        setSelectedKb(kb);
        setPath([{ id: kb.id, name: kb.name || kb.id || '' }]);
        setFolderId(null);
        loadItems(kb.id, null, false, '');
      }, [selectedKb, search, reader, loadItems]);

      const openFolder = useCallback((item) => {
        if (!selectedKb || !item || item.id == null) return;
        const rootCrumb = { id: selectedKb.id, name: selectedKb.name || selectedKb.id || '' };
        const basePath = path.length > 0 ? path : [rootCrumb];
        const nextPath = [...basePath, { id: item.id, name: item.title || item.id || '' }];
        readerSeq.current += 1;
        searchSeq.current += 1;
        setReader(null);
        setSearch(null);
        setTitleInput('');
        setBanner(null);
        setPath(nextPath);
        setFolderId(item.id);
        loadItems(selectedKb.id, item.id, false, '');
      }, [selectedKb, path, loadItems]);

      const goCrumb = useCallback((index) => {
        if (!selectedKb) return;
        const rootCrumb = { id: selectedKb.id, name: selectedKb.name || selectedKb.id || '' };
        const current = path.length > 0 ? path : [rootCrumb];
        const safeIndex = Math.max(0, Math.min(index, current.length - 1));
        let nextPath = current.slice(0, safeIndex + 1);
        if (nextPath.length === 0) nextPath = [rootCrumb];
        const targetFolder = safeIndex === 0 ? null : nextPath[safeIndex].id;
        readerSeq.current += 1;
        searchSeq.current += 1;
        setReader(null);
        setSearch(null);
        setTitleInput('');
        setBanner(null);
        setPath(nextPath);
        setFolderId(targetFolder || null);
        loadItems(selectedKb.id, targetFolder || null, false, '');
      }, [selectedKb, path, loadItems]);

      const resetBrowsing = useCallback((clearQuery) => {
        kbSeq.current += 1;
        itemSeq.current += 1;
        searchSeq.current += 1;
        readerSeq.current += 1;
        setSelectedKb(null);
        setPath([]);
        setFolderId(null);
        setItems([]);
        setItemsEnd(true);
        setItemsCursor('');
        setItemsLoading(false);
        setItemsMore(false);
        setItemsError(null);
        setSearch(null);
        setTitleInput('');
        setReader(null);
        if (clearQuery) {
          setKbInput('');
          setKbQuery('');
          setKbItems([]);
          setKbEnd(true);
          setKbCursor('');
          setKbLoading(false);
          setKbMore(false);
          setKbError(null);
        }
      }, []);

      const handleStatusChange = useCallback((next) => {
        if (!next) return;
        setStatus(next);
        setStatusError(null);
        setStatusLoading(false);
        setBanner(null);
        resetBrowsing(false);
        if (next.configured) {
          loadKbs(kbQuery, false, '');
        } else {
          kbSeq.current += 1;
          setKbItems([]);
          setKbEnd(true);
          setKbCursor('');
          setKbLoading(false);
          setKbMore(false);
          setKbError(null);
          setKbInput('');
          setKbQuery('');
        }
      }, [resetBrowsing, loadKbs, kbQuery]);

      const handleImported = useCallback((result) => {
        const kbId = result && result.kbId;
        const count = result && typeof result.count === 'number' ? result.count : 0;
        setImportOpen(false);
        showBanner('success', tr(t, count === 1 ? 'importSuccessOne' : 'importSuccess', { count }));
        if (selectedKb && String(kbId) === String(selectedKb.id)) {
          // Imported links land in the knowledge-base root, so show the root (even when importing
          // from a folder or a search result view) to make the new items visible.
          const rootCrumb = { id: selectedKb.id, name: selectedKb.name || selectedKb.id || '' };
          readerSeq.current += 1;
          searchSeq.current += 1;
          setReader(null);
          setSearch(null);
          setTitleInput('');
          setPath([rootCrumb]);
          setFolderId(null);
          loadItems(selectedKb.id, null, false, '');
        }
      }, [selectedKb, showBanner, t, loadItems]);

      const handleItemClick = useCallback((item) => {
        if (!item) return;
        if (item.type === 99) {
          openFolder(item);
          return;
        }
        if (item.type === 7 || item.type === 11 || item.type === 9) {
          openReader(item);
          return;
        }
        showBanner('info', t('unsupportedPreview'));
      }, [openFolder, openReader, showBanner, t]);

      const retryInitial = useCallback(async () => {
        const data = await loadStatus(false);
        if (!alive.current || !data) return;
        if (data.configured) await loadKbs(kbQuery, false, '');
      }, [loadStatus, loadKbs, kbQuery]);

      const refreshCurrent = useCallback(async () => {
        if (refreshing) return;
        setRefreshing(true);
        setBanner(null);
        try {
          const next = await loadStatus(true);
          if (!alive.current || !next) return;
          if (!next.configured) {
            resetBrowsing(true);
            return;
          }
          if (!selectedKb) {
            await loadKbs(kbQuery, false, '');
          } else if (reader) {
            await openReader(reader.item);
          } else if (search) {
            await performSearch(selectedKb.id, search.query, false, '');
          } else {
            await loadItems(selectedKb.id, folderId, false, '');
          }
        } finally {
          if (alive.current) setRefreshing(false);
        }
      }, [refreshing, loadStatus, selectedKb, reader, search, folderId, kbQuery, loadKbs, openReader, performSearch, loadItems, resetBrowsing]);

      useEffect(() => {
        alive.current = true;
        (async () => {
          const data = await loadStatus(false);
          if (!alive.current || !data) return;
          if (data.configured) await loadKbs('', false, '');
        })();
        return () => { alive.current = false; };
      }, [loadStatus, loadKbs]);

      const submitKbSearch = useCallback(() => {
        loadKbs(kbInput.trim(), false, '');
      }, [kbInput, loadKbs]);

      const clearKbSearch = useCallback(() => {
        setKbInput('');
        loadKbs('', false, '');
      }, [loadKbs]);

      const clearTitleSearch = useCallback(() => {
        if (search) {
          exitSearch();
        } else {
          setTitleInput('');
        }
      }, [search, exitSearch]);

      const openConfig = useCallback(() => setConfigOpen(true), []);
      const closeConfig = useCallback(() => setConfigOpen(false), []);
      const openImport = useCallback(() => {
        if (selectedKb) setImportOpen(true);
      }, [selectedKb]);
      const closeImport = useCallback(() => setImportOpen(false), []);

      const renderItemRow = (item, index, withSnippet) => {
        const type = item ? item.type : undefined;
        const title = (item && (item.title || item.id)) || t('untitled');
        const snippet = withSnippet && item && typeof item.snippet === 'string' ? item.snippet : '';
        const hasSnippet = snippet.trim() !== '';
        return h('button', {
          key: item && item.id != null ? String(item.id) : 'row-' + index,
          type: 'button',
          style: { ...styles.itemRow, alignItems: hasSnippet ? 'flex-start' : 'center' },
          onClick: () => handleItemClick(item),
        },
          h(Icon, { name: itemIconName(type), size: 18, style: { color: 'var(--dsw-alias-label-secondary)', flexShrink: 0, marginTop: hasSnippet ? 2 : 0 } }),
          h('span', { style: styles.itemText },
            h('span', { style: styles.itemTitle }, title),
            hasSnippet ? h('span', { style: styles.itemSnippet }, snippet) : null,
          ),
          h('span', { style: styles.itemBadge }, itemTypeLabel(type, t)),
          h(Icon, { name: 'chevron-right', size: 14, style: { color: 'var(--dsw-alias-label-tertiary)', flexShrink: 0 } }),
        );
      };

      const renderKbList = () => {
        if (kbLoading) return h('div', { style: styles.loadingBox, role: 'status' }, t('loading'));
        if (kbError && kbItems.length === 0) {
          return h(ErrorNotice, { text: kbError, onRetry: () => loadKbs(kbQuery, false, ''), t });
        }
        if (kbItems.length === 0) {
          return h('div', { style: styles.emptyBox }, kbQuery ? t('kbEmptySearch') : t('kbEmptyAll'));
        }
        const parts = [
          h('div', { key: 'kb-list', style: styles.kbList }, kbItems.map((item, index) => {
            const selected = !!(selectedKb && item && selectedKb.id === item.id);
            const name = (item && (item.name || item.id)) || '';
            const description = item && typeof item.description === 'string' ? item.description.trim() : '';
            const count = item && typeof item.contentCount === 'number' && isFinite(item.contentCount) ? item.contentCount : null;
            return h('button', {
              key: item && item.id != null ? String(item.id) : 'kb-' + index,
              type: 'button',
              style: { ...styles.kbItem, ...(selected ? styles.kbItemSelected : {}) },
              'aria-pressed': selected,
              onClick: () => openKb(item),
            },
              h('span', { style: styles.kbName, title: name }, name),
              description ? h('span', { style: styles.kbItemDesc }, description) : null,
              count !== null ? h('span', { style: styles.kbCount }, formatCount(t, count, 'contentCountOne', 'contentCount')) : null,
            );
          })),
        ];
        if (kbError) {
          parts.push(h('div', { key: 'kb-more-error', style: styles.appendError },
            h(ErrorNotice, { text: tr(t, 'loadMoreError', { error: kbError }), onRetry: () => loadKbs(kbQuery, true, kbCursor), t }),
          ));
        } else if (!kbEnd) {
          parts.push(h('button', {
            key: 'kb-more',
            type: 'button',
            style: btn(styles.loadMoreButton, kbMore),
            disabled: kbMore,
            onClick: () => loadKbs(kbQuery, true, kbCursor),
          }, kbMore ? t('loadingMore') : t('loadMore')));
        }
        return parts;
      };

      const renderKbColumn = () => h('aside', { style: styles.kbColumn, 'aria-label': t('kbColumnTitle') },
        h('div', { style: styles.kbCard },
          h('div', { style: styles.kbCardHeading }, t('kbColumnTitle')),
          h('div', { style: styles.kbSearchRow },
            h('input', {
              type: 'text',
              value: kbInput,
              placeholder: t('kbSearchPlaceholder'),
              'aria-label': t('kbSearchLabel'),
              enterKeyHint: 'search',
              style: styles.kbSearchInput,
              onChange: (event) => setKbInput(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  submitKbSearch();
                }
              },
            }),
            (kbInput !== '' || kbQuery !== '')
              ? h('button', {
                  type: 'button', style: styles.clearButton, 'aria-label': t('clearSearch'), title: t('clearSearch'), onClick: clearKbSearch,
                }, h(Icon, { name: 'close', size: 14 }))
              : null,
            h('button', {
              type: 'button',
              style: btn({ ...styles.secondaryButton, padding: '8px 11px' }, kbLoading),
              disabled: kbLoading,
              onClick: submitKbSearch,
            }, kbLoading ? t('searching') : t('search')),
          ),
          renderKbList(),
        ),
      );

      const renderDirectory = () => {
        const rootCrumb = { id: selectedKb.id, name: selectedKb.name || selectedKb.id || '' };
        const crumbs = path.length > 0 ? path : [rootCrumb];
        const parts = [
          h('nav', { key: 'breadcrumb', style: styles.breadcrumb, 'aria-label': t('breadcrumbLabel') },
            crumbs.map((crumb, index) => {
              const last = index === crumbs.length - 1;
              const label = (crumb && (crumb.name || crumb.id)) || '';
              return h(React.Fragment, { key: 'crumb-' + index },
                index > 0 ? h(Icon, { name: 'chevron-right', size: 13, style: { color: 'var(--dsw-alias-label-tertiary)', flexShrink: 0 } }) : null,
                last
                  ? h('span', { style: styles.crumbCurrent, 'aria-current': 'page' }, label)
                  : h('button', { type: 'button', style: styles.crumbButton, onClick: () => goCrumb(index) }, label),
              );
            }),
          ),
        ];
        if (itemsLoading) {
          parts.push(h('div', { key: 'items-loading', style: styles.loadingBox, role: 'status' }, t('loading')));
        } else if (itemsError && items.length === 0) {
          parts.push(h(ErrorNotice, { key: 'items-error', text: itemsError, onRetry: () => loadItems(selectedKb.id, folderId, false, ''), t }));
        } else if (items.length === 0) {
          parts.push(h('div', { key: 'items-empty', style: styles.emptyBox }, t('folderEmpty')));
        } else {
          parts.push(h('div', { key: 'items-list', style: styles.itemList }, items.map((item, index) => renderItemRow(item, index, false))));
          if (itemsError) {
            parts.push(h('div', { key: 'items-more-error', style: styles.appendError },
              h(ErrorNotice, { text: tr(t, 'loadMoreError', { error: itemsError }), onRetry: () => loadItems(selectedKb.id, folderId, true, itemsCursor), t }),
            ));
          } else if (!itemsEnd) {
            parts.push(h('button', {
              key: 'items-more',
              type: 'button',
              style: btn(styles.loadMoreButton, itemsMore),
              disabled: itemsMore,
              onClick: () => loadItems(selectedKb.id, folderId, true, itemsCursor),
            }, itemsMore ? t('loadingMore') : t('loadMore')));
          }
        }
        return parts;
      };

      const renderSearch = () => {
        const current = search;
        if (!current) return null;
        const parts = [
          h('div', { key: 'search-bar', style: styles.searchBar },
            h('span', { style: styles.searchResultLabel },
              h(Icon, { name: 'search', size: 14, style: { color: 'var(--dsw-alias-label-tertiary)' } }),
              tr(t, 'searchResultsFor', { query: current.query }),
            ),
            h('button', { type: 'button', style: styles.smallButton, onClick: exitSearch },
              h(Icon, { name: 'arrow-left', size: 13 }),
              t('backToDirectory'),
            ),
          ),
        ];
        if (current.loading) {
          parts.push(h('div', { key: 'search-loading', style: styles.loadingBox, role: 'status' }, t('searching')));
        } else if (current.error && current.items.length === 0) {
          parts.push(h(ErrorNotice, { key: 'search-error', text: current.error, onRetry: () => performSearch(selectedKb.id, current.query, false, ''), t }));
        } else if (current.items.length === 0) {
          parts.push(h('div', { key: 'search-empty', style: styles.emptyBox },
            h('div', { style: styles.emptyTitle }, t('searchEmpty')),
            h('div', null, t('searchEmptyHint')),
          ));
        } else {
          parts.push(h('div', { key: 'search-list', style: styles.itemList }, current.items.map((item, index) => renderItemRow(item, index, true))));
          if (current.error) {
            parts.push(h('div', { key: 'search-more-error', style: styles.appendError },
              h(ErrorNotice, { text: tr(t, 'loadMoreError', { error: current.error }), onRetry: () => performSearch(selectedKb.id, current.query, true, current.nextCursor), t }),
            ));
          } else if (current.isEnd === false) {
            const disabled = !!current.loadingMore;
            parts.push(h('button', {
              key: 'search-more',
              type: 'button',
              style: btn(styles.loadMoreButton, disabled),
              disabled,
              onClick: () => performSearch(selectedKb.id, current.query, true, current.nextCursor),
            }, current.loadingMore ? t('loadingMore') : t('loadMore')));
          }
        }
        return parts;
      };

      const renderContentColumn = () => {
        if (!selectedKb) {
          return h('div', { style: styles.contentCard },
            h('div', { style: styles.placeholder },
              h('div', { style: styles.placeholderIcon }, h(Icon, { name: 'ima', size: 26 })),
              h('h2', { style: styles.placeholderTitle }, t('selectKbPrompt')),
              h('p', { style: styles.placeholderHint }, t('selectKbHint')),
            ),
          );
        }
        const kb = selectedKb;
        const kbDescription = typeof kb.description === 'string' ? kb.description.trim() : '';
        const kbCount = typeof kb.contentCount === 'number' && isFinite(kb.contentCount) ? kb.contentCount : null;
        const searchLoading = !!(search && search.loading && search.items.length === 0);
        const searchDisabled = titleInput.trim() === '' || searchLoading;

        return h('div', { style: styles.contentCard },
          banner ? h(Banner, { kind: banner.kind, text: banner.text, onDismiss: clearBanner, t }) : null,
          h('div', { style: styles.kbHeader },
            h('div', { style: { minWidth: 0, flex: '1 1 240px' } },
              h('h2', { style: styles.kbTitle }, kb.name || kb.id || ''),
              kbDescription ? h('p', { style: styles.kbDescription }, kbDescription) : null,
              kbCount !== null ? h('div', { style: styles.kbMeta }, formatCount(t, kbCount, 'contentCountOne', 'contentCount')) : null,
            ),
          ),
          h('div', { style: styles.actionRow },
            h('div', { style: styles.titleSearchRow },
              h('input', {
                type: 'text',
                value: titleInput,
                placeholder: t('titleSearchPlaceholder'),
                'aria-label': t('titleSearchLabel'),
                enterKeyHint: 'search',
                style: { ...styles.input, flex: 1, minWidth: 0, width: 'auto' },
                onChange: (event) => setTitleInput(event.target.value),
                onKeyDown: (event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    startSearch(titleInput);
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
            h('button', {
              type: 'button',
              style: { ...styles.secondaryButton, padding: '9px 12px' },
              onClick: openImport,
            }, h(Icon, { name: 'link', size: 15 }), t('importButton')),
          ),
          h('div', { style: styles.searchHintRow },
            h(Icon, { name: 'info', size: 14, style: { color: 'var(--dsw-alias-label-tertiary)', marginTop: 2 } }),
            h('span', { style: { flex: 1, minWidth: 0 } }, t('searchHint')),
          ),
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
              : renderDirectory(),
        );
      };

      const configured = !!(status && status.configured);
      const pillText = configured
        ? t('statusConnected')
        : status ? t('statusNotConfigured') : statusError ? t('statusUnknown') : t('statusChecking');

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
          ? h(ConfigDialog, { ctx, t, onClose: closeConfig, onStatusChange: handleStatusChange })
          : null,
        importOpen && selectedKb
          ? h(ImportDialog, { kb: selectedKb, t, onClose: closeImport, onImported: handleImported })
          : null,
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
