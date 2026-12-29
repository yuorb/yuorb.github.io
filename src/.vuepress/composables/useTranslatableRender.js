import { computed, h } from 'vue';
import { usePageLang } from 'vuepress/client';
import { createMarkdownIt, tokensToTree } from '../markdown/md-kernel.js';
import { getTranslatableText, normalizeLangValue } from './i18nStore.js';
import { rewriteCrossDocHrefForLang } from '../utils/doc-links.js';
import { tokenizeHtmlNodes } from '../utils/html-tags.js';
import { isSafeHref } from '../utils/safe-href.js';
import { normalizePublicAssetUrl } from '../utils/public-asset.js';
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

function sanitizeHtmlProps(attrs) {
  const out = {};
  for (const [k, v] of Object.entries(attrs || {})) {
    if (/^(?:class|id|title|role|lang|dir|href|alt|datetime)$/i.test(k) || /^(?:data|aria)-/i.test(k)) {
      if (k.toLowerCase() === 'href' && !isSafeHref(v)) continue;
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

function renderNodes(nodes, langShort = 'en') {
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
      if (props.href) {
        const nextHref = rewriteCrossDocHrefForLang(props.href, langShort);
        if (nextHref) props.href = nextHref;
      }
      if (props['data-label-id']) {
        const labelValue = getTranslatableText(props['data-label-id'], langShort);
        if (labelValue != null) props['data-label'] = labelValue;
      }
      if (props['data-sub-id']) {
        const subValue = getTranslatableText(props['data-sub-id'], langShort);
        if (subValue != null) props['data-sub'] = subValue;
      }
      if (lower === 'img' && props['data-alt-id']) {
        const altValue = getTranslatableText(props['data-alt-id'], langShort);
        if (altValue != null) props.alt = altValue;
      }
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
    let last = 0;
    for (const node of tokenizeHtmlNodes(html)) {
      if (node.start > last) append(html.slice(last, node.start));
      if (node.type === 'tag') {
        const attrs = {};
        for (const attr of node.attrs || []) {
          if (/^(?:on|style$)/i.test(attr.name)) continue;
          attrs[attr.name] = attr.value == null ? '' : attr.value;
        }
        if (node.closing) closeTag(node.name);
        else openTag(node.name, attrs, node.selfClosing);
      }
      last = node.end;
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
      case 'orig': {
        const labelId = attrs['data-label-id'];
        const resolvedLabel = labelId ? (getTranslatableText(labelId, langShort) || '') : (attrs.label || '');
        return h(Orig, { label: resolvedLabel }, { default: () => children });
      }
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
        return h('strong', tokenAttrs(token), renderNodes(node.children, langShort));
      case 'em':
        return h('em', tokenAttrs(token), renderNodes(node.children, langShort));
      case 's':
        return h('s', tokenAttrs(token), renderNodes(node.children, langShort));
      case 'link': {
        const attrs = tokenAttrs(token);
        const rawHref = attrs.href || '';
        const rewrittenHref = rewriteCrossDocHrefForLang(rawHref, langShort);
        const props = { href: rewrittenHref || rawHref };
        if (attrs.title) props.title = attrs.title;
        return h('a', props, renderNodes(node.children, langShort));
      }
      case 'image': {
        const rawSrc = token.attrGet ? token.attrGet('src') || '' : '';
        const src = langShort === 'zh' ? rawSrc : normalizePublicAssetUrl(rawSrc);
        return h('img', {
          src,
          alt: token.content || '',
          title: token.attrGet ? token.attrGet('title') || undefined : undefined,
        });
      }
      case 'directive':
        return renderDirective(token, renderNodes(node.children, langShort));
      case 'directive_error':
        return token.content || '';
      default:
        if (node.children && node.children.length) {
          // inline / paragraph / heading / container 等统一扁平化到内联 VNode
          return renderNodes(node.children, langShort);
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
    const short = normalizeLangValue(lang.value);
    const text = getTranslatableText(idRef.value, short);
    if (text === null) {
      if (typeof console !== 'undefined') {
        console.warn(`[Translatable] 字典缺失 id="${idRef.value}" @ ${lang.value}`);
      }
      return null;
    }

    try {
      const tokens = md.parse(String(text), {});
      const tree = tokensToTree(tokens);
      const vnodes = renderNodes(tree.children, short);
      return vnodes.length ? vnodes : [''];
    } catch (e) {
      console.error('[Translatable] 渲染失败', idRef.value, text, e);
      return [h('span', String(text))];
    }
  });

  return rendered;
}
