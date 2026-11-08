<template>
  <!-- 译文 + 英文原文：正文显示译文，hover 给出原文；原文与正文相同时自动退化为纯文本 -->
  <Tooltip :label="label" :underlined="!!label" class="ic-orig">
    <slot />
  </Tooltip>
</template>

<script setup>
defineProps({
  label: { type: String, default: '' },
});
</script>

<style scoped>
.ic-orig {
  font-family: inherit;
}
</style>
