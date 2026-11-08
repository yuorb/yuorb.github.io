<template>
  <Tooltip :label="tooltipText" abbreviation>
    <abbr class="referential-abbr">{{ displayName }}</abbr>
  </Tooltip>
</template>

<script setup>
import { computed } from 'vue';
import { usePageLang } from 'vuepress/client';
import refData from '../i18n/data/referentials.json';

const props = defineProps({ id: { type: String, required: true } });
const lang = usePageLang();

const data = computed(() => refData[props.id] || refData[props.id.toLowerCase()] || null);

const t = (obj) => {
  if (!obj) return '';
  const short = lang.value.split('-')[0];
  return obj[short] || obj[lang.value] || obj.en || '';
};

const displayName = computed(() => props.id);

const tooltipText = computed(() => {
  if (!data.value) return '';
  const label = t(data.value.label);
  const pron = t(data.value.pronoun);
  const e = data.value.effects || {};
  // 语法缩写 UNK / BEN / DET 直接硬编码
  let txt = `${label} | ${pron}\nUNK: ${e.unk} | BEN: ${e.ben} | DET: ${e.det}`;
  if (data.value.note) txt += `\n${t(data.value.note)}`;
  return txt;
});
</script>

<style scoped>
.referential-abbr {
  cursor: help;
  font-family: var(--font-family-mono);
  font-weight: 600;
  color: var(--vp-c-accent); /* 主题紫字 */
  border-bottom: 1px dashed var(--vp-c-accent); /* 紫色虚线 */
  text-decoration: none;
}
.referential-abbr:hover {
  background: color-mix(in srgb, var(--vp-c-accent) 16%, transparent);
}
</style>