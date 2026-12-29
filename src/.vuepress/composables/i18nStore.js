/**
 * i18nStore.js —— 翻译字典加载与查询（浏览器端 + 水合组件共用）
 *
 * 支持任意文件名/子目录的字典（不再限制 NN.json），排除 _meta。
 * DNT：i18n/DNT/NN.json 为公共底座，i18n/DNT/<loc>.json 为语言覆盖层；主字典覆盖底座。
 */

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

export { i18nDict };

export function normalizeLangValue(langValue) {
  return String(langValue || 'en').toLowerCase().replace(/-.*$/, '');
}

export function getTranslatableText(id, langValue) {
  if (!id) return null;
  const short = normalizeLangValue(langValue);
  for (const l of [short, 'en']) {
    const dict = i18nDict[l];
    if (dict && Object.prototype.hasOwnProperty.call(dict, id)) {
      const val = dict[id];
      if (typeof val === 'string') return val;
    }
  }
  return null;
}
