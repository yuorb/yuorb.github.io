<template>
  <dl class="gloss">
    <dt><RichGloss :text="form" /></dt>
    <dd v-if="gloss">
      <RichGloss :text="gloss" />
    </dd>
    <dd v-if="resolvedSegments && resolvedSegments.length">
      <RichGloss v-for="(seg, idx) in resolvedSegments" :key="idx" :text="seg.text" />
    </dd>
    <dd v-if="gloss2">
      <RichGloss :text="gloss2" />
    </dd>
    <dd v-if="resolvedGloss2Segments && resolvedGloss2Segments.length">
      <RichGloss v-for="(seg, idx) in resolvedGloss2Segments" :key="idx" :text="seg.text" />
    </dd>
  </dl>
</template>

<script setup>
import { computed, defineComponent, h } from 'vue';
import { usePageLang } from 'vuepress/client';
import { createMarkdownIt, tokensToTree } from '../markdown/md-kernel.js';
import { getTranslatableText } from '../composables/i18nStore.js';
import { tokenizeHtmlTags } from '../utils/html-tags.js';
import RevisionMark from './RevisionMark.vue';

const props = defineProps({
  form: { type: String, default: '' },
  gloss: { type: String, default: '' },
  gloss2: { type: String, default: '' },
  glossSegments: { type: [Array, String], default: null },
  gloss2Segments: { type: [Array, String], default: null },
});

const pageLang = usePageLang();

function normalizeSegments(value) {
  if (value == null) return null;
  let arr = value;
  if (typeof value === 'string') {
    try { arr = JSON.parse(value); } catch { return null; }
  }
  return Array.isArray(arr) ? arr : null;
}

function resolveSegments(value) {
  const arr = normalizeSegments(value);
  if (!arr) return null;
  return arr
    .map((seg) => {
      if (seg && seg.type === 'translatable') {
        const raw = getTranslatableText(seg.id, pageLang.value);
        return { type: 'translatable', text: raw != null ? String(raw) : '' };
      }
      return { type: 'dnt', text: seg && seg.text != null ? String(seg.text) : '' };
    })
    .filter((seg) => seg.text !== '');
}

const resolvedSegments = computed(() => resolveSegments(props.glossSegments));
const resolvedGloss2Segments = computed(() => resolveSegments(props.gloss2Segments));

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
      case 'html_inline': {
        // 仅将安全空元素标签还原为 VNode；其余 HTML 标签文本化丢弃，绝不注入 innerHTML
        for (const tag of tokenizeHtmlTags(token.content || '')) {
          if (tag.closing) continue;
          if (tag.nameLower === 'wbr') out.push(h('wbr'));
          else if (tag.nameLower === 'br') out.push(h('br'));
        }
        break;
      }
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
