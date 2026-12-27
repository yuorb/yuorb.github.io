import { computed, h } from 'vue';
import { usePageLang } from 'vuepress/client';
import { createMarkdownIt, tokensToTree } from '../markdown/md-kernel.js';
import Term from '../components/Term.vue';
import Affix from '../components/Affix.vue';
import Root from '../components/Root.vue';
import Orig from '../components/Orig.vue';
import IthkuilWord from '../components/IthkuilWord.vue';
import Referential from '../components/Referential.vue';
import RevisionMark from '../components/RevisionMark.vue';
import GlossItem from '../components/GlossItem.vue';
import GlossBlock from '../components/GlossBlock.vue';

// 共享解析内核（breaks:false / 显式指令 / replaceParentheses 均已内置）
const md = createMarkdownIt({ mode: 'hydrate' });

// 支持任意文件名/子目录的字典（不再限制 NN.json），排除 _meta
const CHAPTER_DICTS = import.meta.glob(
  [
    '../i18n/en/**/*.json',
    '../i18n/zh/**/*.json',
    '../i18n/ja/**/*.json',
    '../i18n/fr/**/*.json',
    '../i18n/es/**/*.json',
    '../i18n/DNT/**/*.json',
  ],
  { eager: true }
);

/**
 * DNT（Do-Not-Translate）= 纯组件 / 空串 / 纯单字符，与语言无关。
 *   i18n/DNT/NN.json    → 公共底座
 *   i18n/DNT/<loc>.json → 某语言覆盖层（可选）
 * 合并顺序：DNT 底座 → 该语言主字典（主字典覆盖底座）。
 */
const dntBase = {};
const dntOverride = {};
const i18nDict = {};
const localeFiles = [];

for (const [rawPath, mod] of Object.entries(CHAPTER_DICTS)) {
  const filePath = rawPath.replace(/\\/g, '/');
  if (filePath.includes('/_meta/')) continue;
  const data = mod.default || mod;
  if (!data || typeof data !== 'object') continue;

  const dntMatch = /\/i18n\/DNT\/([^/]+)\.json$/.exec(filePath);
  if (dntMatch) {
    const name = dntMatch[1];
    if (name === 'NN' || /^\d{2}$/.test(name)) {
      Object.assign(dntBase, data);
    } else {
      if (!dntOverride[name]) dntOverride[name] = {};
      Object.assign(dntOverride[name], data);
    }
    continue;
  }

  const localeMatch = /\/i18n\/([^/]+)\/(.+)\.json$/.exec(filePath);
  if (!localeMatch || localeMatch[1] === 'DNT') continue;
  localeFiles.push({ locale: localeMatch[1], data });
}

for (const { locale, data } of localeFiles) {
  if (!i18nDict[locale]) i18nDict[locale] = { ...dntBase, ...(dntOverride[locale] || {}) };
  for (const [k, v] of Object.entries(data)) {
    if (typeof v === 'string') i18nDict[locale][k] = v;
  }
}

const COMPONENT_MAP = {
  Term,
  Affix,
  Root,
  Orig,
  IthkuilWord,
  Referential,
  RevisionMark,
  GlossItem,
  GlossBlock,
};

// 存量 15 章字典允许的行内 HTML 标签白名单（映射为安全 VNode）
const HTML_TAGS = new Set([
  'q', 'i', 'b', 'strong', 'em', 'del', 'ins', 'span', 'var',
  'code', 'br', 'wbr', 'abbr', 'sup', 'sub', 'small', 'mark', 's', 'u', 'a',
]);

const VOID_TAGS = new Set(['br', 'wbr', 'img', 'hr', 'input', 'meta', 'link', 'col', 'area', 'base', 'embed', 'source', 'track']);

function parseTagAttrs(raw) {
  const props = {};
  const re = /([A-Za-z_:][-A-Za-z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(raw || ''))) {
    const name = m[1];
    // 禁止从字典值注入事件处理器 / 内联样式
    if (/^(?:on|style$)/i.test(name)) continue;
    props[name] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return props;
}

function parseHtmlTag(raw) {
  if (/^<!--/.test(raw)) return { type: 'comment' };
  const m = /^<\s*(\/?)\s*([A-Za-z][A-Za-z0-9-]*)/.exec(raw);
  if (!m) return null;
  const closing = m[1] === '/';
  const name = m[2];
  if (closing) return { type: 'close', name };
  if (/^<!/.test(raw)) return { type: 'comment' };
  const selfClosing = /\/\s*>$/.test(raw) || VOID_TAGS.has(name.toLowerCase());
  const attrsRaw = raw
    .replace(/^<\s*[A-Za-z][A-Za-z0-9-]*/, '')
    .replace(/\/?\s*>$/, '')
    .trim();
  return { type: selfClosing ? 'self' : 'open', name, attrs: parseTagAttrs(attrsRaw) };
}

function sanitizeHtmlProps(attrs) {
  const out = {};
  for (const [k, v] of Object.entries(attrs || {})) {
    if (/^(?:class|id|title|role|lang|dir|href|alt|datetime)$/i.test(k) || /^(?:data|aria)-/i.test(k)) {
      out[k] = v;
    }
  }
  return out;
}

function normalizeComponentAttrs(name, attrs) {
  if (name === 'Referential' && attrs && attrs.code && !attrs.id) {
    return { ...attrs, id: attrs.code };
  }
  return attrs || {};
}

function tokenAttrs(token) {
  const out = {};
  for (const [k, v] of token.attrs || []) out[k] = v;
  return out;
}

function renderNodes(nodes) {
  const rootFrame = { name: null, tag: null, component: null, props: null, children: [] };
  const stack = [rootFrame];

  const append = (v) => {
    if (v === null || v === undefined || v === false || v === '') return;
    if (Array.isArray(v)) {
      for (const item of v) append(item);
      return;
    }
    stack[stack.length - 1].children.push(v);
  };

  const closeFrame = () => {
    if (stack.length <= 1) return;
    const frame = stack.pop();
    let vnode;
    if (frame.component) {
      vnode = frame.children.length
        ? h(frame.component, frame.props, { default: () => frame.children })
        : h(frame.component, frame.props);
    } else if (frame.tag) {
      vnode = h(frame.tag, frame.props || undefined, frame.children);
    } else {
      vnode = frame.children;
    }
    append(vnode);
  };

  const openTag = (name, attrs, selfClosing) => {
    if (Object.prototype.hasOwnProperty.call(COMPONENT_MAP, name)) {
      const props = normalizeComponentAttrs(name, attrs || {});
      if (selfClosing) {
        append(h(COMPONENT_MAP[name], props));
        return;
      }
      stack.push({ name, component: COMPONENT_MAP[name], props, children: [] });
      return;
    }
    const lower = name.toLowerCase();
    if (HTML_TAGS.has(lower)) {
      const props = sanitizeHtmlProps(attrs || {});
      if (selfClosing) {
        append(h(lower, props));
        return;
      }
      stack.push({ name, tag: lower, props, children: [] });
      return;
    }
    // 未在白名单的 HTML 标签：不注入原始 HTML，保留子内容（透明容器）
    if (selfClosing) return;
    stack.push({ name, tag: null, children: [] });
  };

  const closeTag = (name) => {
    const target = name.toLowerCase();
    for (let i = stack.length - 1; i > 0; i -= 1) {
      if (stack[i].name && stack[i].name.toLowerCase() === target) {
        while (stack.length - 1 >= i) closeFrame();
        return;
      }
    }
  };

  const appendHtmlInline = (html) => {
    const tagRe = /<[^>]*>/g;
    let last = 0;
    let m;
    while ((m = tagRe.exec(html))) {
      if (m.index > last) append(html.slice(last, m.index));
      const raw = m[0];
      const parsed = parseHtmlTag(raw);
      if (parsed) {
        if (parsed.type === 'open') openTag(parsed.name, parsed.attrs, false);
        else if (parsed.type === 'self') openTag(parsed.name, parsed.attrs, true);
        else if (parsed.type === 'close') closeTag(parsed.name);
      }
      last = m.index + raw.length;
    }
    if (last < html.length) append(html.slice(last));
  };

  const renderDirective = (token, children) => {
    const meta = token.meta || {};
    const name = meta.name;
    const attrs = meta.attrs || {};
    switch (name) {
      case 'term':
        return h(Term, { code: attrs.code || '' });
      case 'br':
        return h('br');
      case 'orig':
        return h(Orig, { label: attrs.label || '' }, { default: () => children });
      case 'q':
        return h('q', children);
      case 'i':
        return h('i', children);
      case 'span':
        return h('span', attrs.class ? { class: attrs.class } : undefined, children);
      case 'del':
      case 'ins': {
        const props = { rev: attrs.rev || '', side: name };
        if (attrs.role) props.role = attrs.role;
        return h(RevisionMark, props, { default: () => children });
      }
      case 'iw':
        return h(IthkuilWord, { word: attrs.word || attrs.code || '' });
      default:
        return h('span', { 'data-directive': name }, children);
    }
  };

  const renderNode = (node) => {
    if (!node) return null;
    const token = node.token || {};
    switch (node.type) {
      case 'text':
        return token.content || '';
      case 'softbreak':
        return '\n';
      case 'hardbreak':
        return h('br');
      case 'code_inline':
        return h('code', token.content || '');
      case 'html_inline':
        return null; // 在 renderNodes 中成对处理
      case 'strong':
        return h('strong', tokenAttrs(token), renderNodes(node.children));
      case 'em':
        return h('em', tokenAttrs(token), renderNodes(node.children));
      case 's':
        return h('s', tokenAttrs(token), renderNodes(node.children));
      case 'link': {
        const attrs = tokenAttrs(token);
        const props = { href: attrs.href || '' };
        if (attrs.title) props.title = attrs.title;
        return h('a', props, renderNodes(node.children));
      }
      case 'image':
        return h('img', {
          src: token.attrGet ? token.attrGet('src') || '' : '',
          alt: token.content || '',
          title: token.attrGet ? token.attrGet('title') || undefined : undefined,
        });
      case 'directive':
        return renderDirective(token, renderNodes(node.children));
      case 'directive_error':
        return token.content || '';
      default:
        if (node.children && node.children.length) {
          // inline / paragraph / heading / container 等统一扁平化到内联 VNode
          return renderNodes(node.children);
        }
        if (token.content) return token.content;
        return null;
    }
  };

  for (const node of nodes || []) {
    if (node.type === 'html_inline') {
      appendHtmlInline((node.token && node.token.content) || '');
      continue;
    }
    append(renderNode(node));
  }

  while (stack.length > 1) closeFrame();
  return rootFrame.children;
}

export function useTranslatableRender(idRef) {
  const lang = usePageLang();

  const rendered = computed(() => {
    const short = String(lang.value || 'en').toLowerCase().replace(/-.*$/, '');
    let text = null;
    for (const l of [short, 'en']) {
      const dict = i18nDict[l];
      if (dict && Object.prototype.hasOwnProperty.call(dict, idRef.value)) {
        text = dict[idRef.value];
        break;
      }
    }
    if (text === null) {
      if (typeof console !== 'undefined') {
        console.warn(`[Translatable] 字典缺失 id="${idRef.value}" @ ${lang.value}`);
      }
      return null;
    }

    try {
      const tokens = md.parse(String(text), {});
      const tree = tokensToTree(tokens);
      const vnodes = renderNodes(tree.children);
      return vnodes.length ? vnodes : [''];
    } catch (e) {
      console.error('[Translatable] 渲染失败', idRef.value, text, e);
      return [h('span', String(text))];
    }
  });

  return rendered;
}
