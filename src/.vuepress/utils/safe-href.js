/**
 * safe-href.js —— 行内 HTML/字典链接 href scheme 白名单（浏览器/Node 单测共用）
 *
 * 先剥离控制字符（含 \t \n \r 等 C0/DEL），防 `java\tscript:` 绕过；
 * 有 scheme 仅允许 http/https/mailto/tel；无 scheme 的相对/锚点/绝对路径放行。
 */
export function isSafeHref(value) {
  const s = String(value ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!s) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return /^(?:https?:|mailto:|tel:)/i.test(s);
  return true;
}
