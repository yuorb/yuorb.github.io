/**
 * html-tags.js —— 轻量 HTML 状态机 tokenizer（构建期插件与客户端水合共用）
 *
 * 只做结构扫描：按状态机识别注释/声明/标签/属性及源码偏移，供属性水合、
 * 行内 HTML VNode 还原与链接改写使用；不使用正则作为标签边界结构判定。
 */

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta',
  'param', 'source', 'track', 'wbr',
]);

export function scanHtmlNodes(html) {
  const src = String(html ?? '');
  const nodes = [];
  let i = 0;
  while (i < src.length) {
    const lt = src.indexOf('<', i);
    if (lt === -1) break;
    if (src.startsWith('<!--', lt)) {
      const endIdx = src.indexOf('-->', lt + 4);
      const end = endIdx === -1 ? src.length : endIdx + 3;
      nodes.push({ type: 'comment', start: lt, end, raw: src.slice(lt, end) });
      i = end;
      continue;
    }
    if (src[lt + 1] === '!' || src[lt + 1] === '?') {
      const endIdx = src.indexOf('>', lt + 2);
      const end = endIdx === -1 ? src.length : endIdx + 1;
      nodes.push({ type: 'comment', start: lt, end, raw: src.slice(lt, end) });
      i = end;
      continue;
    }
    let j = lt + 1;
    let quote = null;
    while (j < src.length) {
      const ch = src[j];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        break;
      }
      j += 1;
    }
    if (j >= src.length) break;

    let k = lt + 1;
    while (k < j && /\s/.test(src[k])) k += 1;
    let closing = false;
    if (src[k] === '/') { closing = true; k += 1; }
    while (k < j && /\s/.test(src[k])) k += 1;
    const nameStart = k;
    while (k < j && /[A-Za-z0-9:_-]/.test(src[k])) k += 1;
    const name = src.slice(nameStart, k);
    if (!name) { i = j + 1; continue; }

    const raw = src.slice(lt, j + 1);
    const tag = {
      type: 'tag',
      start: lt,
      end: j + 1,
      raw,
      closing,
      name,
      nameStart,
      nameLower: name.toLowerCase(),
      selfClosing: /\/\s*>$/.test(raw) || VOID_TAGS.has(name.toLowerCase()),
      attrs: [],
    };
    if (!closing) {
      let p = k;
      while (p < j) {
        while (p < j && /\s/.test(src[p])) p += 1;
        if (p >= j) break;
        if (src[p] === '/' && p + 1 >= j) break;
        const attrStart = p;
        while (p < j && !/[\s=/>]/.test(src[p])) p += 1;
        if (p === attrStart) { p += 1; continue; }
        const attrName = src.slice(attrStart, p);
        while (p < j && /\s/.test(src[p])) p += 1;
        let value = null;
        let valueStart = -1;
        let valueEnd = -1;
        let quoteChar = '';
        if (src[p] === '=') {
          p += 1;
          while (p < j && /\s/.test(src[p])) p += 1;
          if (src[p] === '"' || src[p] === "'") {
            quoteChar = src[p];
            p += 1;
            valueStart = p;
            while (p < j && src[p] !== quoteChar) p += 1;
            valueEnd = p;
            value = src.slice(valueStart, valueEnd);
            if (p < j) p += 1;
          } else {
            valueStart = p;
            while (p < j && !/\s/.test(src[p])) p += 1;
            valueEnd = p;
            value = src.slice(valueStart, valueEnd);
          }
        }
        tag.attrs.push({
          name: attrName,
          nameLower: attrName.toLowerCase(),
          value,
          quote: quoteChar,
          start: attrStart,
          end: p,
          valueStart,
          valueEnd,
        });
      }
    }
    nodes.push(tag);
    i = j + 1;
  }
  return nodes;
}

export function tokenizeHtmlNodes(html) {
  return scanHtmlNodes(html);
}

export function tokenizeHtmlTags(html) {
  return scanHtmlNodes(html).filter((node) => node.type === 'tag');
}

export function escapeHtmlAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
