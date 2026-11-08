<template>
  <!-- 词根范式中的单个词干折叠组 -->
  <details class="stem">
    <summary>{{ stemLabel }}</summary>
    <div class="indent">
      <slot />
    </div>
  </details>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { usePageLang } from 'vuepress/client';
import labelsData from '../i18n/ui/labels.json';

const props = defineProps({
  n: { type: [String, Number], required: true },
});

const lang = usePageLang();

const stemLabel = computed(() => {
  const short = lang.value.split('-')[0];
  const d = (labelsData as Record<string, Record<string, string>>)[short]
    || (labelsData as Record<string, Record<string, string>>).en
    || {};
  return d[`stem${props.n}`] || String(props.n);
});
</script>

<style scoped>
.stem {
  margin: 0.35em 0;
  border: 1px solid var(--ic-border);
  border-radius: 0.35em;
  background: var(--ic-bg-card);
}

.stem > summary {
  padding: 0.3em 0.6em;
  cursor: pointer;
  font-weight: 700;
  color: var(--vp-c-accent);
  text-align: center;
}

.stem[open] > summary {
  border-bottom: 1px solid var(--ic-border);
}

.stem :deep(.indent) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: 0.45em;
  width: auto;
  margin: 0.4em 0.6em 0.5em;
}

@media (max-width: 720px) {
  .stem :deep(.indent) {
    grid-template-columns: 1fr;
  }
}
</style>
