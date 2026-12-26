/**
 * md-kernel — 共享 Markdown 解析内核（v3 契约 D1 Spike）
 *
 * 约束：
 *  - 零 Node.js 内置依赖（不 import node:fs / node:path / node:process），浏览器端可复用；
 *  - 规则集中定义，实例按 mode 隔离（每次 createMarkdownIt 新建 MarkdownIt 实例并注册规则）；
 *  - 关闭 breaks（CommonMark 软换行语义）；
 *  - 显式指令解析：状态机 + 平衡栈，跳过反斜杠转义与反引号代码跨度；
 *  - 集成 replaceParentheses（跳过 :term / :iw / :del / 代码 / heading）。
 *
 * 对外 API：
 *   createMarkdownIt({ mode: 'vuepress' | 'hydrate' | 'dehydrate' }) -> MarkdownIt 实例
 *   tokensToTree(tokens)            -> 平衡节点树（供 useTranslatableRender 递归渲染 VNode）
 *   tokensToPlainHeading(tokens)    -> 标题纯文本（TOC 用）
 *   tokensToSegments(tokens)        -> 结构化可译 segments（dehydrate 输出契约）
 */

import MarkdownIt from 'markdown-it';

const NAME_START = /[a-z]/;
const NAME_CONT = /[a-z0-9-]/;

/** 扫描平衡括号/花括号，返回匹配闭合下标；未闭合返回 -1。跳过 \ 转义、反引号代码跨度（方括号）、引号内容（花括号）。 */
function scanBalanced(src, start, open, close, max, opts = {}) {
  const { skipBackticks = false, skipQuotes = false } = opts;
  let i = start;
  let depth = 0;
  let quote = null;

  while (i < max) {
    const ch = src[i];

    if (ch === '\\') {
      i += 2;
      continue;
    }

    if (quote) {
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }

    if (skipQuotes && (ch === '"' || ch === "'")) {
      quote = ch;
      i += 1;
      continue;
    }

    if (skipBackticks && ch === '`') {
      // 跳过行内代码跨度（等长反引号 run）
      let n = 0;
      while (i + n < max && src[i + n] === '`') n += 1;
      let j = i + n;
      let found = -1;
      while (j < max) {
        if (src[j] === '`') {
          let m = 0;
          while (j + m < max && src[j + m] === '`') m += 1;
          if (m === n) { found = j + m; break; }
          j += m;
        } else {
          j += 1;
        }
      }
      if (found !== -1) { i = found; continue; }
      i += n;
      continue;
    }

    if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return i;
    }
    i += 1;
  }

  return -1;
}

/** 解析 `{k="v" k2=...}` 属性串为普通对象（不可译标识）。 */
function parseAttrs(str) {
  const attrs = {};
  let i = 0;
  const n = str.length;

  while (i < n) {
    while (i < n && /\s/.test(str[i])) i += 1;
    if (i >= n) break;

    let key = '';
    while (i < n && /[A-Za-z0-9_:-]/.test(str[i])) { key += str[i]; i += 1; }
    if (!key) { i += 1; continue; }

    while (i < n && /\s/.test(str[i])) i += 1;

    if (str[i] === '=') {
      i += 1;
      while (i < n && /\s/.test(str[i])) i += 1;

      let val = '';
      if (str[i] === '"' || str[i] === "'") {
        const q = str[i];
        i += 1;
        while (i < n) {
          if (str[i] === '\\' && i + 1 < n) { val += str[i + 1]; i += 2; continue; }
          if (str[i] === q) { i += 1; break; }
          val += str[i];
          i += 1;
        }
      } else {
        while (i < n && !/\s/.test(str[i])) { val += str[i]; i += 1; }
      }
      attrs[key] = val;
    } else {
      attrs[key] = '';
    }
  }

  return attrs;
}

/** 指令 inline 规则（状态机 + 平衡栈）。 */
function directiveRule(state, silent) {
  const src = state.src;
  const max = state.posMax;
  const start = state.pos;

  if (src.charCodeAt(start) !== 0x3a /* : */) return false;
  if (start + 1 >= max) return false;
  if (!NAME_START.test(src[start + 1])) return false;

  let i = start + 1;
  let name = '';
  while (i < max && NAME_CONT.test(src[i])) { name += src[i]; i += 1; }

  let content = null;
  let attrsRaw = null;
  let consumedEnd = -1;

  const nextCh = i < max ? src[i] : '';

  if (nextCh === '[') {
    const end = scanBalanced(src, i, '[', ']', max, { skipBackticks: true });
    if (end === -1) {
      if (silent) return false;
      const tok = state.push('directive_error', '', 0);
      tok.meta = { name, reason: 'unclosed-bracket' };
      tok.content = src.slice(start, i + 1);
      state.pos = i + 1; // 不吞后文：只消费到 `[`
      return true;
    }
    content = src.slice(i + 1, end);
    i = end + 1;
    consumedEnd = i;
  } else if (nextCh === '{') {
    // 纯属性式指令（如 :term{code="csl"}）
    consumedEnd = i;
  } else if (name === 'br') {
    // 裸 :br（后面不得紧跟字母数字）
    if (i < max && /[a-z0-9]/i.test(src[i])) return false;
    consumedEnd = i;
  } else {
    return false;
  }

  // 可选属性（内容之后，如 :del[...]{rev="r1"}）
  if (i < max && src[i] === '{') {
    const end = scanBalanced(src, i, '{', '}', max, { skipQuotes: true });
    if (end === -1) {
      if (silent) return false;
      const tok = state.push('directive_error', '', 0);
      tok.meta = { name, reason: 'unclosed-brace' };
      tok.content = src.slice(start, i + 1);
      state.pos = i + 1;
      return true;
    }
    attrsRaw = src.slice(i + 1, end);
    i = end + 1;
    consumedEnd = i;
  }

  if (consumedEnd < 0) return false;

  if (silent) { state.pos = consumedEnd; return true; }

  const tok = state.push('directive', '', 0);
  tok.meta = {
    name,
    attrs: attrsRaw ? parseAttrs(attrsRaw) : {},
    attrsRaw: attrsRaw || '',
    contentRaw: content,
    raw: src.slice(start, consumedEnd),
  };
  tok.content = src.slice(start, consumedEnd);

  if (content !== null && content.length > 0) {
    const children = [];
    state.md.inline.parse(content, state.md, state.env, children);
    tok.children = children;
  } else {
    tok.children = [];
  }

  state.pos = consumedEnd;
  return true;
}

/** replaceParentheses core rule（跳过 :term / :iw / :del / 代码 / heading）。 */
function replaceParenthesesRule(state) {
  const processChildren = (children) => {
    let changed = false;
    const out = [];
    for (const child of children) {
      if (child.type === 'text' && (child.content.includes('（') || child.content.includes('）'))) {
        changed = true;
        for (const part of child.content.split(/(（|）)/)) {
          if (!part) continue;
          if (part === '（' || part === '）') {
            const html = new state.Token('html_inline', '', 0);
            html.content = part === '（' ? '<small class="parnt">' : '</small>';
            out.push(html);
          } else {
            const text = new state.Token('text', '', 0);
            text.content = part;
            out.push(text);
          }
        }
      } else if (child.type === 'directive' && child.children && child.children.length) {
        const nm = child.meta && child.meta.name;
        if (nm === 'term' || nm === 'iw' || nm === 'del') { out.push(child); continue; }
        const res = processChildren(child.children);
        if (res.changed) { child.children = res.children; changed = true; }
        out.push(child);
      } else {
        out.push(child);
      }
    }
    return { changed, children: out };
  };

  let inHeading = false;
  for (const token of state.tokens) {
    if (token.type === 'heading_open') { inHeading = true; continue; }
    if (token.type === 'heading_close') { inHeading = false; continue; }
    if (inHeading) continue;
    if (token.type !== 'inline' || !token.children) continue;
    const res = processChildren(token.children);
    if (res.changed) token.children = res.children;
  }
}

const ATTR_ESCAPE = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function directiveRenderer(tokens, idx, options, env, self) {
  const tok = tokens[idx];
  const meta = tok.meta || {};
  const name = meta.name;
  const attrs = meta.attrs || {};
  const inner = self.renderInline(tok.children || [], options, env);

  switch (name) {
    case 'term':
      return attrs.code ? `<Term code="${ATTR_ESCAPE(attrs.code)}" />` : '<Term />';
    case 'orig':
      return `<Orig label="${ATTR_ESCAPE(attrs.label || '')}">${inner}</Orig>`;
    case 'q':
      return `<q>${inner}</q>`;
    case 'del':
      return `<RevisionMark rev="${ATTR_ESCAPE(attrs.rev || '')}"${attrs.role ? ` role="${ATTR_ESCAPE(attrs.role)}"` : ''} side="del">${inner}</RevisionMark>`;
    case 'ins':
      return `<RevisionMark rev="${ATTR_ESCAPE(attrs.rev || '')}"${attrs.role ? ` role="${ATTR_ESCAPE(attrs.role)}"` : ''} side="ins">${inner}</RevisionMark>`;
    case 'i':
      return `<i>${inner}</i>`;
    case 'span':
      return attrs.class ? `<span class="${ATTR_ESCAPE(attrs.class)}">${inner}</span>` : `<span>${inner}</span>`;
    case 'br':
      return '<br>';
    case 'iw':
      return `<IthkuilWord word="${ATTR_ESCAPE(attrs.word || attrs.code || '')}" />`;
    default:
      return meta.contentRaw != null
        ? `<span data-directive="${ATTR_ESCAPE(name)}">${inner}</span>`
        : `<span data-directive="${ATTR_ESCAPE(name)}"></span>`;
  }
}

function directiveErrorRenderer(tokens, idx) {
  return ATTR_ESCAPE(tokens[idx].content || '');
}

/**
 * 把内核规则安装到既有 MarkdownIt 实例（供 VuePress extendsMarkdown 复用）。
 * 不修改全局状态，仅注册规则/渲染器。
 */
export function installNightKernel(md, { mode = 'vuepress' } = {}) {
  if (!['vuepress', 'hydrate', 'dehydrate'].includes(mode)) {
    throw new Error(`[md-kernel] unknown mode: ${mode}`);
  }
  md.inline.ruler.after('escape', 'night_directive', directiveRule);
  md.core.ruler.after('inline', 'replace_parentheses', replaceParenthesesRule);
  md.renderer.rules.directive = directiveRenderer;
  md.renderer.rules.directive_error = directiveErrorRenderer;
  md.__nightMode = mode;
  return md;
}

/**
 * 创建按 mode 隔离的 MarkdownIt 实例。
 * @param {{mode?: 'vuepress'|'hydrate'|'dehydrate'}} opts
 */
export function createMarkdownIt({ mode = 'vuepress' } = {}) {
  if (!['vuepress', 'hydrate', 'dehydrate'].includes(mode)) {
    throw new Error(`[md-kernel] unknown mode: ${mode}`);
  }
  const md = new MarkdownIt({ html: true, breaks: false, linkify: false, typographer: false });
  return installNightKernel(md, { mode });
}

/* ---------------- tokensToTree ---------------- */

function buildNodeList(tokenList) {
  const root = { type: 'root', token: null, children: [] };
  const stack = [root];

  for (const t of tokenList) {
    if (t.nesting === 1) {
      const node = { type: String(t.type).replace(/_open$/, ''), token: t, children: [] };
      stack[stack.length - 1].children.push(node);
      stack.push(node);
    } else if (t.nesting === -1) {
      if (stack.length > 1) stack.pop();
    } else {
      const node = { type: t.type, token: t, children: [] };
      if (Array.isArray(t.children) && t.children.length) {
        node.children = buildNodeList(t.children).children;
      }
      stack[stack.length - 1].children.push(node);
    }
  }

  return root;
}

/** 扁平 Token 流 → 平衡节点树（供 useTranslatableRender 递归渲染 Vue VNode）。 */
export function tokensToTree(tokens) {
  return buildNodeList(tokens);
}

/* ---------------- tokensToPlainHeading ---------------- */

function walkPlain(children, parts) {
  for (const c of children) {
    if (c.type === 'text') { parts.push(c.content || ''); continue; }
    if (c.type === 'code_inline') { parts.push(c.content || ''); continue; }
    if (c.type === 'softbreak' || c.type === 'hardbreak') { parts.push(' '); continue; }
    if (c.type === 'html_inline') continue; // 忽略标签
    if (c.type === 'directive') {
      const meta = c.meta || {};
      const name = meta.name;
      if (name === 'del' || name === 'br') continue;
      if (name === 'term') {
        const code = meta.attrs && meta.attrs.code;
        if (code) parts.push(String(code).toUpperCase());
        continue;
      }
      walkPlain(c.children || [], parts);
      continue;
    }
    if (c.children && c.children.length) { walkPlain(c.children, parts); continue; }
    if (c.content) parts.push(c.content);
  }
}

/** 标题 Token → 纯文本（TOC：:term→CODE、:del 忽略、:ins[new]→new、code_inline 去反引号）。 */
export function tokensToPlainHeading(tokens) {
  const parts = [];
  for (const t of tokens) {
    if (t.type === 'inline') walkPlain(t.children || [], parts);
  }
  let out = parts.join('').replace(/\s*\{#[A-Za-z0-9_-]+\}\s*$/, '').replace(/\s+/g, ' ').trim();
  return out;
}

/* ---------------- tokensToSegments（dehydrate 输出契约） ---------------- */

function tokenAttrsOf(t) {
  const out = {};
  for (const [k, v] of t.attrs || []) out[k] = v;
  return out;
}

/** 扁平 inline Token 流 → segments（正确处理 open/close 嵌套包裹：strong/em/link 等）。 */
function childrenToSegments(children) {
  const root = { content: [] };
  const stack = [root];

  const pushItem = (item) => {
    const frame = stack[stack.length - 1];
    if (item.type === 'text' && !item.value) return;
    const last = frame.content[frame.content.length - 1];
    if (item.type === 'text' && last && last.type === 'text') { last.value += item.value; return; }
    frame.content.push(item);
  };
  const pushText = (v) => pushItem({ type: 'text', value: v });

  for (const c of children || []) {
    if (c.type === 'text') { pushText(c.content || ''); continue; }
    if (c.type === 'code_inline') { pushText('`' + (c.content || '') + '`'); continue; }
    if (c.type === 'softbreak') { pushText('\n'); continue; }
    if (c.type === 'hardbreak') { pushText('  \n'); continue; }
    if (c.type === 'html_inline') { pushText(c.content || ''); continue; }
    if (c.type === 'directive') {
      const meta = c.meta || {};
      const name = meta.name;
      const attrs = meta.attrs || {};
      if (name === 'term') { pushItem({ type: 'term', code: attrs.code || '' }); continue; }
      if (name === 'br') { pushItem({ type: 'br' }); continue; }
      if (name === 'orig') {
        pushItem({ type: 'orig', label: attrs.label || '', content: childrenToSegments(c.children || []) });
        continue;
      }
      pushItem({
        type: 'directive',
        name,
        attrs,
        dnt: name === 'del',
        content: childrenToSegments(c.children || []),
      });
      continue;
    }
    if (c.type === 'image') {
      pushItem({
        type: 'directive',
        name: 'image',
        attrs: tokenAttrsOf(c),
        content: [{ type: 'text', value: c.content || '' }],
      });
      continue;
    }
    if (c.nesting === 1) {
      const frame = {
        type: 'directive',
        name: String(c.type).replace(/_open$/, ''),
        attrs: tokenAttrsOf(c),
        content: [],
      };
      pushItem(frame);
      stack.push(frame);
      continue;
    }
    if (c.nesting === -1) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    // 其他带 children 的叶子 / 普通文本
    if (c.children && c.children.length) {
      pushItem({
        type: 'directive',
        name: String(c.type).replace(/_open$/, ''),
        attrs: tokenAttrsOf(c),
        content: childrenToSegments(c.children),
      });
      continue;
    }
    if (c.content) pushText(c.content);
  }

  return root.content;
}

/** Tokens → 结构化可译 segments（见契约 §5）。 */
export function tokensToSegments(tokens) {
  const out = [];
  for (const t of tokens || []) {
    if (t.type === 'inline') {
      out.push({ type: 'segment', segments: childrenToSegments(t.children || []) });
    } else if (t.type === 'directive') {
      const meta = t.meta || {};
      out.push({
        type: 'directive',
        name: meta.name,
        attrs: meta.attrs || {},
        content: childrenToSegments(t.children || []),
      });
    }
  }
  return out;
}
