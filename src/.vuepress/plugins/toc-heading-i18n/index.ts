import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vuepress/core';
import { createMarkdownIt, tokensToPlainHeading } from '../../markdown/md-kernel.js';

interface DictMap { [id: string]: string }

const cache = new Map<string, DictMap>();
const headingMd = createMarkdownIt({ mode: 'hydrate' });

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
  return cache.get(key)!;
}

/** 把旧版/新版标题字典值规整为内核可解析的片段（<Term> → :term，剥离无关 HTML） */
function normalizeHeadingValue(raw: string): string {
  return String(raw ?? '')
    .replace(/<Term\s+code="([^"]+)"\s*\/>/g, ':term{code="$1"}')
    .replace(/<Term\s+code="([^"]+)"\s*>[\s\S]*?<\/Term>/g, ':term{code="$1"}')
    .replace(/<ins\b[^>]*>([\s\S]*?)<\/ins>/g, '$1')
    .replace(/<del\b[^>]*>[\s\S]*?<\/del>/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '');
}

/** 标题 Token → 纯文本（使用共享内核 tokensToPlainHeading，支持 :term/:del/:ins/代码/TranslatableInline） */
function plainHeading(tokens: any[], localeDict: DictMap, enDict: DictMap): string {
  const patched: any[] = [];
  for (const t of tokens) {
    if (t.type !== 'inline' || !Array.isArray(t.children)) {
      patched.push(t);
      continue;
    }
    const children: any[] = [];
    for (const c of t.children) {
      if (c.type === 'html_inline') {
        const m = /<TranslatableInline\s+id="([^"]+)"\s*\/>/.exec(c.content || '');
        if (m) {
          const raw = localeDict[m[1]] ?? enDict[m[1]] ?? '';
          const parsed = headingMd.parse(normalizeHeadingValue(raw), {});
          const plain = tokensToPlainHeading(parsed);
          if (plain) children.push({ type: 'text', content: plain });
          continue;
        }
        const tm = /<Term\s+code="([^"]+)"\s*\/>/.exec(c.content || '');
        if (tm) {
          children.push({ type: 'text', content: tm[1].toUpperCase() });
          continue;
        }
        // 其他 html_inline（如锚点/组件）忽略
        continue;
      }
      children.push(c);
    }
    patched.push({ type: 'inline', children });
  }
  return tokensToPlainHeading(patched);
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

        const filePath: string = String(envAny.filePathRelative || '').replace(/\\/g, '/');
        // 兼容任意文档路径（docs/ 或 tutorial/，不限 \d{2} 文件名）
        const m = /^(?:([a-z]{2})\/)?(?:docs|tutorial)\/(.+)\.md$/i.exec(filePath);
        if (!m) return html;

        const locale = m[1] || 'zh';
        const chapter = m[2];
        const localeDict = getDict(i18nDir, locale, chapter);
        const enDict = locale === 'en' ? localeDict : getDict(i18nDir, 'en', chapter);

        const slugToText = new Map<string, string>();

        for (let i = 0; i < tokens.length; i += 1) {
          const t = tokens[i];
          if (t.type !== 'heading_open') continue;
          const slug = (t.attrs || []).find(([k]: [string, string]) => k === 'id')?.[1];
          if (!slug) continue;
          const inline = tokens[i + 1];
          if (!inline || inline.type !== 'inline') continue;

          const finalText = plainHeading([inline], localeDict, enDict);
          if (finalText) slugToText.set(slug, finalText);
        }

        const fill = (list: any[]) => {
          for (const h of list) {
            const text = slugToText.get(h.slug);
            if (text) h.title = text;
            if (Array.isArray(h.children)) fill(h.children);
          }
        };
        fill(headers);

        return html;
      };
    },
  };
}
