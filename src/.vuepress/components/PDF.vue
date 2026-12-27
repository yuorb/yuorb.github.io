<template>
  <PDFViewer v-if="resolvedSrc" :src="resolvedSrc" />
  <div v-else class="pdf-compat-error" role="alert">PDF 资源不可用</div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  url: {
    type: String,
    required: true,
  },
});

/**
 * 兼容旧版 <PDF url="../assets/xxx.pdf" />：
 * 统一规范化为站点根路径 /assets/xxx.pdf；拒绝目录穿越与非 assets 路径。
 */
function normalizePdfSrc(raw) {
  if (typeof raw !== 'string') return '';
  let p = raw.trim().replace(/\\/g, '/');
  if (!p) return '';
  p = p.replace(/^(?:\.\.?\/)+assets\//, '/assets/');
  if (p.startsWith('assets/')) p = `/${p}`;
  if (!p.startsWith('/assets/')) return '';
  const rest = p.slice('/assets/'.length);
  if (!rest) return '';
  const segments = rest.split('/');
  if (segments.some((seg) => !seg || seg === '.' || seg === '..')) return '';
  if (!/^[A-Za-z0-9._/-]+$/.test(rest)) return '';
  return `/assets/${rest}`;
}

const resolvedSrc = computed(() => normalizePdfSrc(props.url));
</script>
