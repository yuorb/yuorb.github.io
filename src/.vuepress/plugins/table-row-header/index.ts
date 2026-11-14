import type MarkdownIt from "markdown-it";
import type Token from "markdown-it/lib/token.mjs";
import type { Plugin } from "vuepress";

/**
 * 构建期把 Markdown 表格的第一列（tbody 内每行首格）渲染为 <th scope="row">。
 *
 * 为什么不在客户端做：
 *   `table-enhancer` 原实现用 `td.replaceWith(th)` 在 `router.afterEach` 里替换节点，
 *   会与 Vue 水合竞争，导致单元格内组件（Translatable）内容被清空（渲染成 <!---->）。
 *   改在 markdown-it token 层生成，SSR 与客户端结构一致，无水合风险。
 */
function applyRowHeaders(md: MarkdownIt): void {
  md.core.ruler.push("table-row-header", (state) => {
    const tokens: Token[] = state.tokens;

    for (let i = 0; i < tokens.length; i += 1) {
      if (tokens[i].type !== "tbody_open") continue;

      // 遍历 tbody 内的行
      for (let j = i + 1; j < tokens.length; j += 1) {
        const t = tokens[j];
        if (t.type === "tbody_close") break;
        if (t.type !== "tr_open") continue;

        // 该行第一个单元格：tr_open 之后紧邻的 td_open
        const open = tokens[j + 1];
        if (!open || open.type !== "td_open") continue;
        open.type = "th_open";
        open.tag = "th";
        open.attrSet("scope", "row");

        // 对应的闭合标签
        let depth = 0;
        for (let k = j + 1; k < tokens.length; k += 1) {
          const c = tokens[k];
          if (c.type === "th_open" || c.type === "td_open") depth += 1;
          else if (c.type === "th_close" || c.type === "td_close") {
            depth -= 1;
            if (depth === 0) {
              if (c.type === "td_close") {
                c.type = "th_close";
                c.tag = "th";
              }
              break;
            }
          }
        }
      }
    }
  });
}

export const tableRowHeaderPlugin = (): Plugin => ({
  name: "vuepress-plugin-table-row-header",
  extendsMarkdown(md) {
    applyRowHeaders(md as unknown as MarkdownIt);
  },
});
