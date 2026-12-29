import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vuepress';
import MarkdownIt from 'markdown-it';
import { rewriteAttrsInHtml, rewriteCrossDocHrefForLang } from '../../utils/doc-links.js';
import { tokenizeHtmlTags, escapeHtmlAttr } from '../../utils/html-tags.js';
import { normalizePublicAssetUrl } from '../../utils/public-asset.js';

function rewriteAssetUrlsInHtml(content: string): string {
  const tags = tokenizeHtmlTags(content);
  const edits: any[] = [];
  for (const tag of tags) {
    if (tag.closing) continue;
    if (tag.nameLower !== 'img' && tag.nameLower !== 'source') continue;
    for (const attr of tag.attrs) {
      if (attr.nameLower !== 'src' || attr.valueStart < 0) continue;
      const next = normalizePublicAssetUrl(attr.value);
      if (next !== attr.value) edits.push({ start: attr.valueStart, end: attr.valueEnd, text: next });
    }
  }
  if (!edits.length) return content;
  let out = content;
  for (const e of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  }
  return out;
}

const mdInline = new MarkdownIt({ html: true, breaks: false, linkify: false, typographer: false });
const defaultLinkOpen = mdInline.renderer.rules.link_open
  || ((tokens: any[], idx: number, options: any, env: any, self: any) => self.renderToken(tokens, idx, options));
mdInline.renderer.rules.link_open = (tokens: any[], idx: number, options: any, env: any, self: any) => {
  const token = tokens[idx];
  const href = token.attrGet ? token.attrGet('href') : null;
  const next = rewriteCrossDocHrefForLang(href, env && env.lang ? env.lang : 'en');
  if (next && token.attrSet) token.attrSet('href', next);
  return defaultLinkOpen(tokens, idx, options, env, self);
};

interface TermEntry { en?: string; zh?: string; ja?: string; fr?: string; es?: string; [k: string]: string | undefined }

function getTermLabel(terms: Record<string, TermEntry>, code: string, lang: string): string {
  const entry = terms[String(code || '').trim().toLowerCase()];
  if (!entry) return '';
  return entry[lang] || entry.en || '';
}

function replaceTermTags(value: string, terms: Record<string, TermEntry>, lang: string): string {
  const tags = tokenizeHtmlTags(value);
  const edits: any[] = [];
  for (const tag of tags) {
    if (tag.closing || tag.nameLower !== 'term') continue;
    const codeAttr = tag.attrs.find((a) => a.nameLower === 'code');
    const code = codeAttr && codeAttr.value != null ? codeAttr.value : '';
    if (!code) continue;
    const label = getTermLabel(terms, code, lang);
    const html = `<abbr class="term-abbr"${label ? ` title="${escapeHtmlAttr(label)}"` : ''}>${escapeHtmlAttr(code.toUpperCase())}</abbr>`;
    edits.push({ start: tag.start, end: tag.end, text: html });
  }
  if (!edits.length) return value;
  let out = value;
  for (const e of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  }
  return out;
}

function localizeInlineHtml(value: string, terms: Record<string, TermEntry>, lang: string, usePublicAssets = true): string {
  const safe = replaceTermTags(String(value ?? ''), terms, lang);
  try {
    const html = mdInline.renderInline(safe, { lang });
    return usePublicAssets ? rewriteAssetUrlsInHtml(html) : html;
  } catch {
    return escapeHtmlAttr(safe);
  }
}

function localizeSlideMarkdown(content: string, resolve: (id: string) => string | null, terms: Record<string, TermEntry>, lang: string, usePublicAssets = true): string {
  const tags = tokenizeHtmlTags(content);
  const edits: any[] = [];
  for (const tag of tags) {
    if (tag.closing) continue;
    if (tag.nameLower !== 'translatable' && tag.nameLower !== 'translatableinline') continue;
    const idAttr = tag.attrs.find((a) => a.nameLower === 'id');
    if (!idAttr || !idAttr.value) continue;
    const value = resolve(idAttr.value);
    const html = value != null ? localizeInlineHtml(value, terms, lang, usePublicAssets) : '';
    if (tag.selfClosing) {
      edits.push({ start: tag.start, end: tag.end, text: html });
    }
  }
  if (!edits.length) return content;
  let out = content;
  for (const e of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  }
  return out;
}

/**
 * doc-attrs —— 构建期属性水合：
 *  - `data-sub-id` → 补齐 `data-sub`（字典译文）
 *  - `data-alt-id` → 补齐/替换 `alt`
 *  - `data-label-id` → 补齐 `data-label`
 *  - 字典渲染占位 `![<TranslatableInline id="...">](...)` → 图片 alt 写入译文
 *
 * 解析路径全部走 markdown-it token / HTML tokenizer；字典按页面 locale 读取，回退 en。
 */
export function docAttrsPlugin(): Plugin {
  return {
    name: 'vuepress-plugin-doc-attrs',
    extendsMarkdown(md, app) {
      const srcDir = app.dir.source();
      const i18nDir = path.resolve(srcDir, '.vuepress/i18n');
      const cache = new Map<string, Record<string, string>>();
      let termsCache: Record<string, TermEntry> | null = null;
      const loadTerms = (): Record<string, TermEntry> => {
        if (termsCache) return termsCache;
        try {
          termsCache = JSON.parse(fs.readFileSync(path.resolve(i18nDir, 'data/terms.json'), 'utf8'));
        } catch {
          termsCache = {};
        }
        return termsCache!;
      };

      const readDict = (locale: string, chapter: string): Record<string, string> => {
        const key = `${locale}/${chapter}`;
        if (cache.has(key)) return cache.get(key)!;
        let data: Record<string, string> = {};
        const file = path.resolve(i18nDir, locale, `${chapter}.json`);
        try {
          if (fs.existsSync(file)) {
            data = JSON.parse(fs.readFileSync(file, 'utf8'));
          }
        } catch {
          data = {};
        }
        cache.set(key, data);
        return data;
      };

      const localeFor = (hostFile: string): string => {
        const m = /^(?:([a-z]{2})\/)?docs\/([^/]+)\.md$/i.exec(String(hostFile || '').replace(/\\/g, '/'));
        return (m && m[1] ? m[1] : 'zh').toLowerCase();
      };

      const resolverFor = (hostFile: string) => {
        const locale = localeFor(hostFile);
        return (id: string): string | null => {
          const chapter = String(id).split('-')[0];
          if (!chapter) return null;
          const primary = readDict(locale, chapter);
          if (Object.prototype.hasOwnProperty.call(primary, id)) return String(primary[id]);
          const fallback = readDict('en', chapter);
          if (Object.prototype.hasOwnProperty.call(fallback, id)) return String(fallback[id]);
          return null;
        };
      };

      md.core.ruler.push('doc_attrs_hydrate', (state: any) => {
        const env = state.env || {};
        let hostFile = env.filePathRelative || env.relativePath || '';
        if (!hostFile && env.filePath) {
          const abs = String(env.filePath).replace(/\\/g, '/');
          const m = /(?:^|\/)src\/(.+)$/.exec(abs);
          hostFile = m ? m[1] : abs;
        }
        if (!hostFile) return;
        const resolve = resolverFor(hostFile);
        const localeShort = localeFor(hostFile);
        // 仅非 zh 的 locale docs 使用 single-source public/i（zh 根文档/tutorial 保留各自 ./i 资源）
        const usePublicAssets = localeShort !== 'zh';

        const walk = (tokens: any[]) => {
          for (const t of tokens || []) {
            if (t.type === 'revealjs' && typeof t.content === 'string' && t.content.includes('<Translatable')) {
              // Reveal block 不进入 Vue 模板（encodeData 为纯 markdown 字符串，客户端由 reveal.js markdown 渲染）：
              // 在构建期按页面 locale 将脱水组件标签解析为静态 HTML，链接按宿主 locale 改写。
              t.content = localizeSlideMarkdown(t.content, resolve, loadTerms(), localeShort, usePublicAssets);
              continue;
            }
            if (t.type === 'directive' && t.meta && t.meta.name === 'orig') {
              const attrs = t.meta.attrs || {};
              const labelId = attrs['data-label-id'];
              if (labelId) {
                const value = resolve(labelId);
                if (value != null) attrs.label = value;
              }
            }
            if (t.type === 'html_block' || t.type === 'html_inline') {
              const raw = t.content || '';
              let next = rewriteAttrsInHtml(raw, hostFile, resolve);
              if (usePublicAssets) next = rewriteAssetUrlsInHtml(next);
              if (next !== raw) t.content = next;
              continue;
            }
            if (t.type === 'image') {
              if (usePublicAssets && typeof t.attrGet === 'function') {
                const rawSrc = t.attrGet('src');
                const nextSrc = normalizePublicAssetUrl(rawSrc);
                if (nextSrc !== rawSrc && typeof t.attrSet === 'function') t.attrSet('src', nextSrc);
              }
              if (t.content) {
                const placeholder = String(t.content).trim();
                if (placeholder.startsWith('<TranslatableInline')) {
                  const tags = tokenizeHtmlTags(placeholder);
                  const tag = tags.find((x) => !x.closing && x.nameLower === 'translatableinline');
                  const idAttr = tag && tag.attrs.find((a) => a.nameLower === 'id');
                  if (idAttr && idAttr.value) {
                    const value = resolve(idAttr.value);
                    if (value != null) {
                      t.content = value;
                      if (typeof t.attrSet === 'function') t.attrSet('alt', value);
                    }
                  }
                }
              }
            }
            if (Array.isArray(t.children)) walk(t.children);
          }
        };
        walk(state.tokens);
      });
    },
  };
}
