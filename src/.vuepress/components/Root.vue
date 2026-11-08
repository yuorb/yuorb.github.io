<template>
  <Tooltip :label="tooltipText" abbreviation>
    <abbr class="root-abbr">{{ displayText }}</abbr>
  </Tooltip>
</template>

<script setup>
import { computed } from 'vue';
import { usePageLang } from 'vuepress/client';
import rootsData from '../i18n/data/roots.json';

const props = defineProps({
  id: { type: String, required: true }
});

const lang = usePageLang();

// 修复：统一转小写查表
const entry = computed(() => rootsData[props.id.toLowerCase()] || null);

const t = (obj) => {
  if (!obj) return '';
  const short = lang.value.split('-')[0];
  return obj[short] || obj[lang.value] || obj.en || '';
};

const displayText = computed(() => {
  return entry.value ? entry.value.root : `-${props.id.toUpperCase()}-`;
});

const tooltipText = computed(() => {
  return entry.value ? t(entry.value.label) : '';
});
</script>

<style scoped>
.root-abbr {
  cursor: help;
  font-family: var(--font-family-mono);
  font-weight: 600;
  color: var(--ic-text); /* 正文色 */
  border-bottom: 1px dashed var(--ic-text); /* 正文色虚线 */
  text-decoration: none;
}
.root-abbr:hover {
  background: color-mix(in srgb, var(--ic-text) 12%, transparent);
}
</style>