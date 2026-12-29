/**
 * doc-links.js —— 选项 A：跨文档链接按宿主 locale 动态改写（构建期 + 水合期共用）
 *
 * 规则：
 *  - en/docs/<doc>.md → /en/docs/<doc>.html#anchor
 *  - docs/<doc>.md（zh 根 locale）→ /docs/<doc>.html#anchor
 *  - 其他 locale → /<locale>/docs/<doc>.html#anchor
 *  - 仅改写相对文档链接；纯锚点、外链、绝对路径、静态资源与未知文档保持原样。
 */
import { tokenizeHtmlTags, escapeHtmlAttr } from './html-tags.js';

export const DEFAULT_KNOWN_DOCS = new Set([
  ...Array.from({ length: 16 }, (_, i) => String(i).padStart(2, '0')),
  'pt', 'affixes', 'glossary', 'cheat', 'readme',
]);

export function normalizeLocaleShort(lang) {
  const short = String(lang || 'en').toLowerCase().replace(/-.*$/, '');
  return short || 'en';
}

export function resolveHostRoute(hostFile, options = {}) {
  const norm = String(hostFile ?? '').replace(/\\/g, '/').replace(/^\/+/, '');
  const docsDir = options.docsDir || 'docs';
  const m = new RegExp(`^(?:([a-z]{2})\\/)?${docsDir}\\/(.+)$`, 'i').exec(norm);
  if (!m) return null;
  const locale = (m[1] || '').toLowerCase();
  const prefix = locale && locale !== 'zh' ? `/${locale}/${docsDir}/` : `/${docsDir}/`;
  return { locale: locale || 'zh', prefix, docsDir };
}

function splitSuffix(href) {
  const idxQ = href.search(/[?#]/);
  if (idxQ === -1) return { path: href, suffix: '' };
  return { path: href.slice(0, idxQ), suffix: href.slice(idxQ) };
}

export function rewriteCrossDocHref(href, hostFile, options = {}) {
  if (!href) return null;
  const raw = String(href).trim();
  if (!raw || raw.startsWith('#') || raw.startsWith('/') || /^[a-z][a-z0-9+.-]*:/i.test(raw)) return null;
  const host = resolveHostRoute(hostFile, options);
  if (!host) return null;
  const knownDocs = options.knownDocs || DEFAULT_KNOWN_DOCS;
  const { path: pathPart, suffix } = splitSuffix(raw);
  if (!pathPart) return null;
  let p = pathPart.replace(/\\/g, '/');
  const coreMatch = /(?:^|\/)_core\/docs\/([^/]+)$/.exec(p);
  if (coreMatch) p = coreMatch[1];
  const ext = /\.([a-z0-9]+)$/i.exec(p);
  if (ext && !['md', 'html'].includes(ext[1].toLowerCase())) return null;
  p = p.replace(/\.(?:md|html)$/i, '');
  p = p.replace(/^\.?\//, '');
  const base = p.split('/').filter(Boolean).pop();
  if (!base) return null;
  if (!/^(?:\d{2}|[a-z][a-z0-9-]*)$/i.test(base)) return null;
  const docKey = /^\d{2}$/.test(base) ? base : base.toLowerCase();
  if (!knownDocs.has(docKey)) return null;
  return `${host.prefix}${docKey}.html${suffix}`;
}

export function localeDocsPrefix(lang) {
  const short = normalizeLocaleShort(lang);
  if (short === 'zh') return '/docs/';
  return `/${short}/docs/`;
}

export function rewriteCrossDocHrefForLang(href, lang, options = {}) {
  const short = normalizeLocaleShort(lang);
  const hostFile = short === 'zh' ? 'docs/page.md' : `${short}/docs/page.md`;
  return rewriteCrossDocHref(href, hostFile, options);
}

function hostFileFromEnv(env) {
  if (!env) return '';
  if (env.filePathRelative) return String(env.filePathRelative);
  if (env.relativePath) return String(env.relativePath);
  if (env.hostFile) return String(env.hostFile);
  const abs = String(env.filePath || '').replace(/\\/g, '/');
  const m = /(?:^|\/)src\/(.+)$/.exec(abs);
  return m ? m[1] : abs;
}

function rewriteHtmlAnchors(content, hostFile, options) {
  const tags = tokenizeHtmlTags(content);
  const edits = [];
  for (const tag of tags) {
    if (tag.closing || tag.nameLower !== 'a') continue;
    const hrefAttr = tag.attrs.find((a) => a.nameLower === 'href');
    if (!hrefAttr || hrefAttr.value == null || hrefAttr.valueStart < 0) continue;
    const next = rewriteCrossDocHref(hrefAttr.value, hostFile, options);
    if (!next) continue;
    edits.push({ start: hrefAttr.valueStart, end: hrefAttr.valueEnd, text: next });
  }
  if (!edits.length) return content;
  let out = content;
  for (const e of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  }
  return out;
}

export function crossDocLinkPlugin(options = {}) {
  return function applyCrossDocLinkPlugin(md) {
    const rule = (state) => {
      const hostFile = hostFileFromEnv(state.env);
      if (!hostFile) return;
      const walk = (tokens) => {
        for (const t of tokens || []) {
          if (t.type === 'link_open') {
            const href = t.attrGet ? t.attrGet('href') : null;
            const next = rewriteCrossDocHref(href, hostFile, options);
            if (next && t.attrSet) t.attrSet('href', next);
          }
          if (t.type === 'html_block' || t.type === 'html_inline') {
            const raw = t.content || '';
            const next = rewriteHtmlAnchors(raw, hostFile, options);
            if (next !== raw) t.content = next;
          }
          if (Array.isArray(t.children)) walk(t.children);
        }
      };
      walk(state.tokens);
    };
    // 必须排在 inline 解析之后（core 规则末尾），include 已在 md_import 阶段展开
    md.core.ruler.push('cross_doc_link_rewrite', rule);
  };
}

export function rewriteAttrsInHtml(content, hostFile, resolver) {
  const tags = tokenizeHtmlTags(content);
  const edits = [];
  const add = (pos, text) => edits.push({ start: pos, end: pos, text, order: 1 });
  for (const tag of tags) {
    if (tag.closing) continue;
    const closeIdx = tag.raw.lastIndexOf('>');
    const beforeClose = tag.raw.slice(0, closeIdx).replace(/\s+$/, '');
    const insertBeforeClose = tag.start + beforeClose.length;
    for (const attr of tag.attrs) {
      if (attr.nameLower === 'data-alt-id' && attr.value) {
        const value = resolver(attr.value);
        if (value != null) {
          const existing = tag.attrs.find((a) => a.nameLower === 'alt');
          if (existing && existing.valueStart >= 0) {
            edits.push({ start: existing.valueStart, end: existing.valueEnd, text: escapeHtmlAttr(value) });
          } else {
            add(tag.nameStart + tag.name.length, ` alt="${escapeHtmlAttr(value)}"`);
          }
        }
      } else if (attr.nameLower === 'data-sub-id' && attr.value) {
        if (tag.attrs.some((a) => a.nameLower === 'data-sub')) continue;
        const value = resolver(attr.value);
        if (value != null) add(insertBeforeClose, ` data-sub="${escapeHtmlAttr(value)}"`);
      } else if (attr.nameLower === 'data-label-id' && attr.value) {
        if (tag.attrs.some((a) => a.nameLower === 'data-label')) continue;
        const value = resolver(attr.value);
        if (value != null) add(insertBeforeClose, ` data-label="${escapeHtmlAttr(value)}"`);
      }
    }
  }
  if (!edits.length) return content;
  let out = content;
  for (const e of edits.sort((a, b) => b.start - a.start || (b.order || 0) - (a.order || 0))) {
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  }
  return out;
}
