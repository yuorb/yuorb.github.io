<template>
  <dl class="gloss">
    <dt><RichGloss :text="form" /></dt>
    <dd v-if="gloss">
      <RichGloss :text="gloss" />
    </dd>
    <dd v-if="gloss2">
      <RichGloss :text="gloss2" />
    </dd>
  </dl>
</template>

<script setup>
import { defineComponent, h } from 'vue';
import { createMarkdownIt, tokensToTree } from '../markdown/md-kernel.js';
import RevisionMark from './RevisionMark.vue';

const props = defineProps({
  form: { type: String, default: '' },
  gloss: { type: String, default: '' },
  gloss2: { type: String, default: '' },
});

const md = createMarkdownIt({ mode: 'hydrate' });

function renderNodes(nodes) {
  const out = [];
  for (const node of nodes || []) {
    const token = node.token || {};
    switch (node.type) {
      case 'text':
        out.push(token.content || '');
        break;
      case 'strong':
        out.push(h('strong', renderNodes(node.children)));
        break;
      case 'em':
        out.push(h('em', renderNodes(node.children)));
        break;
      case 's':
        out.push(h('s', renderNodes(node.children)));
        break;
      case 'code_inline':
        out.push(h('code', token.content || ''));
        break;
      case 'softbreak':
        out.push(' ');
        break;
      case 'hardbreak':
        out.push(h('br'));
        break;
      case 'link': {
        const href = token.attrGet ? token.attrGet('href') || '' : '';
        out.push(h('a', { href }, renderNodes(node.children)));
        break;
      }
      case 'directive': {
        const meta = token.meta || {};
        const attrs = meta.attrs || {};
        const children = renderNodes(node.children);
        if (meta.name === 'del' || meta.name === 'ins') {
          out.push(h(RevisionMark, { rev: attrs.rev || '', side: meta.name }, { default: () => children }));
        } else if (meta.name === 'span') {
          out.push(h('span', attrs.class ? { class: attrs.class } : undefined, children));
        } else if (meta.name === 'i') {
          out.push(h('i', children));
        } else if (meta.name === 'br') {
          out.push(h('br'));
        } else {
          out.push(...children);
        }
        break;
      }
      case 'html_inline':
        break;
      default:
        if (node.children && node.children.length) out.push(...renderNodes(node.children));
        else if (token.content) out.push(token.content);
    }
  }
  return out;
}

/** 使用共享内核 hydrate AST 渲染 gloss：支持 **bold**、:del/:ins 修订标记、下标与普通文本。 */
const RichGloss = defineComponent({
  name: 'RichGloss',
  props: { text: { type: String, default: '' } },
  setup(richProps) {
    return () => {
      const tree = tokensToTree(md.parse(richProps.text || '', {}));
      return renderNodes(tree.children);
    };
  },
});
</script>
