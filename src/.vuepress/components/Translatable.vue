<template>
  <span v-html="rendered"></span>
</template>

<script setup>
import { computed } from 'vue';
import { usePageLang } from 'vuepress/client';

const props = defineProps({
  id: { type: String, required: true }
});

const lang = usePageLang();
const rendered = computed(() => {
  // 由构建期注入的字典查表逻辑填充
  // 具体实现见 2.6
  return `[missing: ${props.id}@${lang.value}]`;
});
</script>