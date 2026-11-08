<template>
  <!-- 核心修复：当有多个词条时，传 multiline 以支持 \n 换行 -->
  <Tooltip :label="tooltipText" abbreviation :multiline="parts.length > 1">
    <abbr class="term-abbr">
      <!-- 如果有自定义插槽文本，优先显示插槽 -->
      <slot v-if="$slots.default"></slot>
      <!-- 否则自动拼接拆分后的文本 -->
      <template v-else>
        <template v-for="(part, i) in parts" :key="i">
          {{ part.text }}{{ part.sepAfter }}
        </template>
      </template>
    </abbr>
  </Tooltip>
</template>

<script setup>
import { computed } from 'vue';
import { usePageLang } from 'vuepress/client';
import termsData from '../i18n/data/terms.json';

const props = defineProps({
  code: { type: String, required: true }
});

const lang = usePageLang();
const t = (obj) => {
  if (!obj) return '';
  const short = lang.value.split('-')[0];
  return obj[short] || obj[lang.value] || obj.en || '';
};

const parts = computed(() => {
  const raw = props.code.trim();
  const lower = raw.toLowerCase();

  // 1. 整词优先（1:ben、slf:ben、-s-、u-、-f 等）
  if (termsData[lower]) {
    return [{ code: lower, text: raw.toUpperCase(), entry: termsData[lower], sepAfter: '' }];
  }

  // 2. 首尾带连字符 → 整词，不做拆分（防 -s- 被拆成 S）
  if (/^-/.test(raw) || /-$/.test(raw)) {
    return [{ code: lower, text: raw.toUpperCase(), entry: null, sepAfter: '' }];
  }

  // 3. 按 / - . 逗号 拆分，保留原分隔符
  // 增加了逗号拆分，以支持 "mss,dss" 的写法
  const pieces = raw.split(/([/\-\.\,])/);
  const result = [];

  for (const p of pieces) {
    if (p === '/' || p === '-' || p === '.' || p === ',') {
      // 核心修复：把分隔符拼接到前一个词上
      if (result.length > 0) {
        result[result.length - 1].sepAfter += p;
      }
    } else if (p) {
      const key = p.toLowerCase();
      result.push({
        code: key,
        text: p.toUpperCase(),
        entry: termsData[key] || null,
        sepAfter: '',
      });
    }
  }
  return result;
});

const tooltipText = computed(() => {
  const withEntry = parts.value.filter(p => p.entry);
  if (withEntry.length === 0) return '';
  if (withEntry.length === 1) return t(withEntry[0].entry);
  return withEntry
    .map(p => `${p.code.toUpperCase()}: ${t(p.entry)}`)
    .join('\n'); // Tooltip 的 multiline 属性会让 \n 生效
});
</script>

<style scoped>
.term-abbr {
  cursor: help;
  color: var(--text-blue);
  border-bottom: 1px dashed var(--text-blue);
  text-decoration: none;
}
.term-abbr:hover {
  background: color-mix(in srgb, var(--text-blue) 16%, transparent);
}
</style>