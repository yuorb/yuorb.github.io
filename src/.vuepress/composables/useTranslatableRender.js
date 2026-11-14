import { computed, h } from 'vue';
import { usePageLang } from 'vuepress/client';
import MarkdownIt from 'markdown-it';
import Term from '../components/Term.vue';
import Affix from '../components/Affix.vue';
import Root from '../components/Root.vue';
import Orig from '../components/Orig.vue';
import IthkuilWord from '../components/IthkuilWord.vue';
import Referential from '../components/Referential.vue';

const md = new MarkdownIt({ html: true, breaks: true });

const CHAPTER_DICTS = import.meta.glob(
  [
    '../i18n/en/*.json',
    '../i18n/zh/*.json',
    '../i18n/ja/*.json',
    '../i18n/fr/*.json',
    '../i18n/es/*.json',
    '../i18n/DNT/*.json',
  ],
  { eager: true }
);

/**
 * DNT（Do-Not-Translate）= 纯组件 / 空串 / 纯单字符，与语言无关。
 *   i18n/DNT/NN.json    → 公共底座（当前唯一文件，全部条目）
 *   i18n/DNT/<loc>.json → 预留：某语言确实需要不同文案时的覆盖层（当前不存在）
 * 合并顺序：DNT 底座 → 该语言主字典（主字典覆盖底座）。
 */
const dntBase = {};
const dntOverride = {};

for (const [p, mod] of Object.entries(CHAPTER_DICTS)) {
  const m = p.match(/\/i18n\/DNT\/([^/]+)\.json$/);
  if (!m) continue;
  const name = m[1];
  const data = mod.default || mod;
  // NN.json（及按章拆分的 NN.json）进底座；其余（zh.json 等）是该语言的覆盖
  if (name === 'NN' || /^\d{2}$/.test(name)) {
    Object.assign(dntBase, data);
  } else {
    if (!dntOverride[name]) dntOverride[name] = {};
    Object.assign(dntOverride[name], data);
  }
}

const i18nDict = {};
for (const [p, mod] of Object.entries(CHAPTER_DICTS)) {
  const m = p.match(/\/i18n\/([^/]+)\/(\d{2})\.json$/); // 只匹配语言目录的 NN.json
  if (!m || m[1] === 'DNT') continue;
  const locale = m[1];
  if (!i18nDict[locale]) i18nDict[locale] = { ...dntBase, ...(dntOverride[locale] || {}) };
  Object.assign(i18nDict[locale], mod.default || mod); // 覆盖当前语言正文
}

const COMPONENT_MAP = { Term, Affix, Root, Orig, IthkuilWord, Referential };

function parseAttrs(raw) {
  const props = {};
  const re = /([A-Za-z0-9_-]+)="([^"]*)"/g;
  let m;
  while ((m = re.exec(raw))) props[m[1]] = m[2];
  return props;
}

export function useTranslatableRender(idRef) {
  const lang = usePageLang();

  /** 字典里可能写 code=，但组件只接受 id=（如 <Referential code="ma" />） */
  const normalizeAttrs = (name, attrs) =>
    name === 'Referential' && attrs.code && !attrs.id ? { ...attrs, id: attrs.code } : attrs;

  const rendered = computed(() => {
    const short = lang.value.split('-')[0];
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
      const comps = [];
      const processedText = text.replace(/<([A-Z][A-Za-z0-9_-]*)(\s[^>]*)?\/>/g, (match, name, attrsRaw) => {
        if (COMPONENT_MAP[name]) {
          comps.push({ name, attrs: normalizeAttrs(name, parseAttrs(attrsRaw || '')) });
          return `<!-- NIGHT_COMPONENT_${comps.length - 1} -->`;
        }
        return match;
      });

      const html = md.renderInline(processedText, {});
      const parts = html.split(/(<!-- NIGHT_COMPONENT_\d+ -->)/g);
      const out = [];
      for (const part of parts) {
        if (!part) continue;
        const match = part.match(/^<!-- NIGHT_COMPONENT_(\d+) -->$/);
        if (match) {
          const comp = comps[Number(match[1])];
          out.push(h(COMPONENT_MAP[comp.name], comp.attrs));
        } else {
          out.push(h('span', { innerHTML: part }));
        }
      }
      return out;
    } catch (e) {
      console.error('[Translatable] 渲染失败', idRef.value, text, e);
      return [h('span', text)];
    }
  });

  return rendered;
}
