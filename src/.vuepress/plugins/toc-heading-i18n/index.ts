import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vuepress/core';

interface DictMap { [id: string]: string }
interface TermDict { [code: string]: { en: string; zh: string; ja?: string } }

const cache = new Map<string, any>();

function readJson<T>(path: string, fallback: T): T {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, 'utf-8')) as T;
  } catch {
    return fallback;
  }
}

function getDict(i18nDir: string, locale: string, chapter: string): DictMap {
  const key = `${locale}/${chapter}`;
  if (!cache.has(key)) cache.set(key, readJson(resolve(i18nDir, locale, `${chapter}.json`), {}));
  return cache.get(key);
}

function getTerms(i18nDir: string): TermDict {
  const key = 'terms';
  if (!cache.has(key)) cache.set(key, readJson(resolve(i18nDir, 'data/terms.json'), {}));
  return cache.get(key);
}

export function tocHeadingI18nPlugin(): Plugin {
  return {
    name: 'toc-heading-i18n',
    extendsMarkdown(md, app) {
      const i18nDir = resolve(app.dir.source(), '.vuepress/i18n');
      const prevRender = md.renderer.render.bind(md.renderer);

      md.renderer.render = (tokens, options, env) => {
        const html = prevRender(tokens, options, env);
        const envAny = env as any;
        const headers = envAny.headers;
        if (!Array.isArray(headers) || headers.length === 0) return html;

        const filePath: string = envAny.filePathRelative || '';
        // 兼容 Windows 反斜杠
        const m = filePath.match(/^(?:([a-z]{2})[\/\\])?docs[\/\\](\d{2})\.md$/);
        if (!m) return html;

        const locale = m[1] || 'zh';
        const chapter = m[2];
        const localeDict = getDict(i18nDir, locale, chapter);
        const enDict = locale === 'en' ? localeDict : getDict(i18nDir, 'en', chapter);
        const terms = getTerms(i18nDir);

        const slugToText = new Map<string, string>();

        for (let i = 0; i < tokens.length; i += 1) {
          const t = tokens[i];
          if (t.type !== 'heading_open') continue;
          const slug = (t.attrs || []).find(([k]) => k === 'id')?.[1];
          if (!slug) continue;
          const inline = tokens[i + 1];
          if (!inline || inline.type !== 'inline') continue;

          let finalText = '';
          for (const child of inline.children || []) {
            if (child.type === 'text') {
              finalText += child.content;
            } else if (child.type === 'html_inline') {
              const htmlStr = child.content;
              const matchTrans = htmlStr.match(/<TranslatableInline\s+id="((?:[a-z0-9]{10}|\d{2}-\d{4}))"\s*\/>/);
              if (matchTrans) {
                const id = matchTrans[1];
                finalText += localeDict[id] || enDict[id] || '';
                continue;
              }
              const matchTerm = htmlStr.match(/<Term\s+code="([^"]+)"\s*\/>/);
              if (matchTerm) {
                finalText += matchTerm[1].toUpperCase();
                continue;
              }
            } else if (child.type === 'code_inline') {
              finalText += '`' + child.content + '`';
            }
          }
          // 清理尾部的 {#Sec3}
          finalText = finalText.replace(/\s*\{#[A-Za-z0-9_-]+\}\s*$/, '').trim();

          if (finalText) {
            slugToText.set(slug, finalText);
          }
        }

        const fill = (list: any[]) => {
          for (const h of list) {
            let text = slugToText.get(h.slug);
            if (text) {
              // 清理字典值中的组件标签（如 <Term code="csl" />），转为大写缩写
              text = text.replace(/<Term\s+code="([^"]+)"\s*\/>/g, (_m: string, code: string) => code.toUpperCase());
              // 去掉可能残留的其他 HTML 标签
              text = text.replace(/<[^>]+>/g, '');
              h.title = text;
            }
            if (Array.isArray(h.children)) fill(h.children);
          }
        };
        fill(headers);

        return html;
      };
    },
  };
}