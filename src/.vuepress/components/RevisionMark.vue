<template>
  <Tooltip
    :label="tooltipText"
    :underlined="true"
    :multiline="true"
    position="is-top"
    class="revision-mark-wrap"
  >
    <del
      v-if="side === 'del'"
      class="revision-mark has-reason"
      :data-rev="rev"
      data-no-convert
    ><slot /></del>
    <ins
      v-else
      class="revision-mark has-reason"
      :data-rev="rev"
      data-no-convert
    ><slot /></ins>
  </Tooltip>
</template>

<script setup>
import { computed } from 'vue';
import { usePageLang } from 'vuepress/client';
import Tooltip from './Tooltip.vue';
import revisionsData from '../i18n/data/revisions.json';
import rolesData from '../i18n/ui/roles.json';
import authorsData from '../i18n/authors.json';

const props = defineProps({
  rev: { type: String, default: '' },
  side: {
    type: String,
    default: 'ins',
    validator: (v) => ['del', 'ins'].includes(v),
  },
  role: { type: String, default: '' },
  label: { type: String, default: '' },
});

const lang = usePageLang();

const entry = computed(() => {
  const data = revisionsData || {};
  return props.rev && data[props.rev] ? data[props.rev] : {};
});

const roleKey = computed(() => props.role || entry.value.role || 'revisor');

const roleLabel = computed(() => {
  const short = (lang.value || 'en').split('-')[0];
  const roles = rolesData || {};
  const item = roles[roleKey.value] || roles.revisor || {};
  return item[short] || item[lang.value] || item.en || roleKey.value;
});

const authorName = computed(() => {
  const author = entry.value.author;
  if (!author) return '';
  const authors = authorsData || {};
  return authors[author]?.name || author;
});

const tooltipText = computed(() => {
  if (props.label) return props.label;
  const e = entry.value;
  const meta = [roleLabel.value];
  if (authorName.value) meta.push(authorName.value);
  if (e.date) meta.push(e.date);
  const lines = [meta.join(' · ')];
  if (e.note) lines.push(e.note);
  return lines.join('\n');
});
</script>

<style scoped>
.revision-mark-wrap {
  margin: 0;
}
.revision-mark {
  font-style: inherit;
}
</style>
