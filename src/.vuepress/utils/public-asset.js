/**
 * public-asset.js —— 单源 SVG 资产路径归一（public/i 唯一真源）
 *
 * 文档/字典中的 `./i/foo.svg` 及 include 可能产生 `.../_core/docs/i/foo.svg`
 * 统一映射为站点根绝对路径 `/i/foo.svg`（由 src/.vuepress/public/i/ 提供唯一源）。
 */
export function normalizePublicAssetUrl(url) {
  const s = String(url ?? '');
  if (s.startsWith('./i/')) return `/i/${s.slice(4)}`;
  const coreMatch = /(?:^|\/)_core\/docs\/i\/([^/?#]+)([?#].*)?$/.exec(s);
  if (coreMatch) return `/i/${coreMatch[1]}${coreMatch[2] || ''}`;
  return s;
}
