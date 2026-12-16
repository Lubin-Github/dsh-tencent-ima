import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8');

const fakeReact = {
  Fragment: Symbol('Fragment'),
  createElement(type, props, ...children) {
    return { type, props: props || {}, children: children.flat(Infinity) };
  },
  useMemo(factory) {
    return factory();
  },
  useState(initial) {
    return [typeof initial === 'function' ? initial() : initial, () => {}];
  },
  useRef(value) {
    return { current: value };
  },
  useEffect() {},
  useCallback(fn) {
    return fn;
  },
  useSyncExternalStore() {
    return {};
  },
};

function loadMarkdownApi() {
  const marker = "    return {\n      inject: ['slots', 'locale'],";
  assert.ok(source.includes(marker), 'client module export anchor must exist');
  const instrumented = source.replace(marker, `    return {
      _markdownTest: { MarkdownContent, mdParseBlocks, mdRenderBlocks, mdRenderInline, mdSafeUrl },
      inject: ['slots', 'locale'],`);
  let loaded = null;
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(definition) {
          loaded = definition;
        },
      },
    },
    URL,
  };
  vm.runInNewContext(instrumented, sandbox, { filename: 'client.js' });
  assert.ok(loaded && typeof loaded.factory === 'function');
  const plugin = loaded.factory((id) => {
    if (id === 'react') return fakeReact;
    throw new Error(`unexpected runtime import: ${id}`);
  });
  return plugin._markdownTest;
}

const api = loadMarkdownApi();
const t = (key) => key;

function render(text, onImageClick) {
  return api.MarkdownContent({ text, t, onImageClick });
}

function walk(node, visit) {
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  if (node && typeof node === 'object') {
    visit(node);
    walk(node.children, visit);
  }
}

function nodes(tree, predicate) {
  const result = [];
  walk(tree, (node) => {
    if (predicate(node)) result.push(node);
  });
  return result;
}

function textContent(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textContent).join('');
  if (node && typeof node === 'object') return textContent(node.children || []);
  return '';
}

test('Markdown renders headings, emphasis, lists, quotes, tables and code without Harness Client imports', () => {
  assert.doesNotMatch(source, /@deepseek-ai\/dsh-client-ui-primitives/);
  const sourceDocument = [
    '# 标题',
    '',
    '段落 **加粗** 和 *斜体* 与 ~~删除~~ 以及 `行内代码`。',
    '',
    '- 项目一',
    '  - 子项目',
    '- 项目二',
    '',
    '| 名称 | 值 |',
    '| :---: | ---: |',
    '| A | 1 |',
    '',
    '> 一段引用',
    '',
    '```js',
    "const x = '<script>alert(1)</script>';",
    '```',
  ].join('\n');
  const tree = render(sourceDocument);
  const heading = nodes(tree, (node) => node.type === 'h1')[0];
  assert.ok(heading);
  assert.equal(textContent(heading), '标题');
  assert.equal(textContent(nodes(tree, (node) => node.type === 'strong')[0]), '加粗');
  assert.equal(textContent(nodes(tree, (node) => node.type === 'em')[0]), '斜体');
  assert.equal(textContent(nodes(tree, (node) => node.type === 'del')[0]), '删除');
  assert.equal(textContent(nodes(tree, (node) => node.type === 'code')[0]), '行内代码');
  const lists = nodes(tree, (node) => node.type === 'ul');
  assert.equal(lists.length, 2);
  assert.equal(nodes(tree, (node) => node.type === 'li').length, 3);
  const table = nodes(tree, (node) => node.type === 'table')[0];
  assert.ok(table);
  const headers = nodes(table, (node) => node.type === 'th');
  assert.deepEqual(headers.map(textContent), ['名称', '值']);
  assert.equal(headers[0].props.style.textAlign, 'center');
  assert.equal(headers[1].props.style.textAlign, 'right');
  assert.deepEqual(nodes(table, (node) => node.type === 'td').map(textContent), ['A', '1']);
  assert.equal(textContent(nodes(tree, (node) => node.type === 'blockquote')[0]).trim(), '一段引用');
  const codeBlock = nodes(tree, (node) => node.type && node.type.name === 'MarkdownCodeBlock')[0];
  assert.ok(codeBlock);
  assert.equal(codeBlock.props.lang, 'js');
  assert.match(codeBlock.props.code, /<script>alert\(1\)<\/script>/);
  assert.equal(nodes(tree, (node) => node.type === 'script').length, 0);
});

test('Markdown links allow http(s), mailto and balanced paths, and drop unsafe schemes', () => {
  const safe = render('[文档](https://example.com/path_(x)) [邮件](mailto:test@example.com) https://example.com/bare.');
  const links = nodes(safe, (node) => node.type === 'a');
  assert.deepEqual(links.map((link) => link.props.href), [
    'https://example.com/path_(x)',
    'mailto:test@example.com',
    'https://example.com/bare',
  ]);
  for (const link of links) {
    assert.equal(link.props.target, '_blank');
    assert.equal(link.props.rel, 'noopener noreferrer');
  }
  const unsafe = render('[危险](javascript:alert(1)) [数据](data:text/html,x) [文件](file:///etc/passwd)');
  assert.equal(nodes(unsafe, (node) => node.type === 'a').length, 0);
  assert.match(textContent(unsafe), /危险/);
});

test('Markdown images render with a preview callback and only accept http(s) sources', () => {
  const previews = [];
  const tree = render('![示例图](https://example.com/pic.png)', (image) => previews.push(image));
  const image = nodes(tree, (node) => node.type === 'img')[0];
  assert.ok(image);
  assert.equal(image.props.src, 'https://example.com/pic.png');
  assert.equal(image.props.alt, '示例图');
  assert.equal(image.props.referrerPolicy, 'no-referrer');
  const trigger = nodes(tree, (node) => node.type === 'button')[0];
  assert.ok(trigger);
  trigger.props.onClick();
  assert.deepEqual(JSON.parse(JSON.stringify(previews)), [{ src: 'https://example.com/pic.png', alt: '示例图' }]);
  const blocked = render('![坏图](data:image/svg+xml,abc) ![本地](file:///tmp/x.png)');
  assert.equal(nodes(blocked, (node) => node.type === 'img').length, 0);
  assert.match(textContent(blocked), /坏图/);
});

test('raw HTML is shown as text and never becomes live elements or event attributes', () => {
  const tree = render('<img src=x onerror=alert(1)> <script>alert(1)</script> <div style="color:red">x</div>');
  assert.equal(nodes(tree, (node) => node.type === 'img' || node.type === 'script').length, 0);
  const text = textContent(tree);
  assert.match(text, /<img src=x onerror=alert\(1\)>/);
  assert.match(text, /<script>alert\(1\)<\/script>/);
  for (const node of nodes(tree, (value) => value && typeof value === 'object')) {
    assert.equal(Object.keys(node.props || {}).some((key) => /^on/i.test(key) && key !== 'onClick'), false);
  }
});

test('safe URL helper rejects control characters and unsupported protocols', () => {
  assert.equal(api.mdSafeUrl('javascript:alert(1)', false), '');
  assert.equal(api.mdSafeUrl('data:image/png;base64,abc', true), '');
  assert.equal(api.mdSafeUrl('file:///tmp/a.png', true), '');
  assert.equal(api.mdSafeUrl('https://example.com/a.png', true), 'https://example.com/a.png');
  assert.equal(api.mdSafeUrl('mailto:test@example.com', false), 'mailto:test@example.com');
  assert.equal(api.mdSafeUrl('https://example.com/a\nb', true), '');
});
