// 将全角括号渲染为 <small class="parnt">…</small>。
// 注意：必须在 inline token 解析后替换 children，不能预改 Markdown 源码——
// 预改会让标题等处的内联 HTML 被 VuePress 当作纯文本转义（标签暴露）。
// 走 token 流还有一个好处：代码块 / 代码片段不会被误替换。
const MarkdownItPlugin = (md) => {
    md.core.ruler.after('inline', 'replace_parentheses', (state) => {
        let inHeading = false;
        for (const token of state.tokens) {
            if (token.type === 'heading_open') {
                inHeading = true;
                continue;
            }
            if (token.type === 'heading_close') {
                inHeading = false;
                continue;
            }
            // 标题不做括号样式化：标题语义里不出现「（…）」这种补充说明
            if (inHeading) continue;
            if (token.type !== 'inline' || !token.children) continue;

            let changed = false;
            const children = [];
            for (const child of token.children) {
                if (child.type !== 'text'
                    || (!child.content.includes('（') && !child.content.includes('）'))) {
                    children.push(child);
                    continue;
                }

                changed = true;
                for (const part of child.content.split(/(（|）)/)) {
                    if (!part) continue;
                    if (part === '（' || part === '）') {
                        const html = new state.Token('html_inline', '', 0);
                        html.content = part === '（'
                            ? '<small class="parnt">'
                            : '</small>';
                        children.push(html);
                    } else {
                        const text = new state.Token('text', '', 0);
                        text.content = part;
                        children.push(text);
                    }
                }
            }

            if (changed) token.children = children;
        }
    });
}

export default (_options) => {
    return (_app) => {
        return {
            name: 'replace-parentheses',
            extendsMarkdown: (md) => {
                md.use(MarkdownItPlugin)
            },
        }
    }
}