<template>
  <div class="sub-grid" role="list">
    <span v-for="(item, idx) in parsedItems" :key="idx" class="sub-grid__item" role="listitem">
      <span class="sub-grid__from">{{ item.from }}</span>
      <span class="sub-grid__arrow" aria-hidden="true">→</span>
      <span class="sub-grid__to">{{ item.to }}</span>
    </span>
  </div>
</template>

<script setup>
import { computed } from 'vue';

defineOptions({ name: 'SubGrid' });

const props = defineProps({
  items: { type: Array, default: () => [] },
});

/** 纯展示：把 "from → to" 拆成两段，供响应式卡片网格排版；不读字典、不解析翻译字符串。 */
const parsedItems = computed(() => (props.items || []).map((raw) => {
  const str = String(raw ?? '');
  const idx = str.indexOf('→');
  if (idx === -1) return { from: str.trim(), to: '' };
  return { from: str.slice(0, idx).trim(), to: str.slice(idx + 1).trim() };
}));
</script>

<style>
.sub-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.35rem 0.5rem;
  margin: 0.45rem 0 0.2rem;
  padding: 0;
  font-family: var(--font-family-mono);
  font-size: 0.86em;
  line-height: 1.35;
}
.sub-grid__item {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35em;
  min-width: 0;
  padding: 0.22rem 0.4rem;
  border: 1px solid var(--vp-c-border, #d8d8d8);
  border-radius: 5px;
  background: var(--vp-c-bg, #fff);
  color: var(--vp-c-text-1);
  white-space: nowrap;
}
.sub-grid__from,
.sub-grid__to {
  white-space: nowrap;
}
.sub-grid__arrow {
  color: var(--vp-c-accent);
  font-weight: 700;
}
html.dark .sub-grid__item {
  border-color: var(--vp-c-border, #4a4a50);
  background: var(--vp-c-bg, #202024);
}
@media (max-width: 720px) {
  .sub-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 480px) {
  .sub-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    font-size: 0.82em;
  }
}
@media print {
  .sub-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .sub-grid__item {
    border: 1px solid #999;
    background: transparent;
  }
}
</style>
