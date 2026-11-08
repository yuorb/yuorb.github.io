<template>
  <article class="degree" :data-degree="n">
    <span class="degree__index" aria-hidden="true">{{ n }}</span>
    <div class="degree__body">
      <slot />
    </div>
  </article>
</template>

<script setup>
defineProps({
  n: { type: [Number, String], required: true }
});
</script>

<style scoped>
.degree { display: flex; gap: 0.5em; align-items: flex-start; box-sizing: border-box; padding: 0.42em 0.55em; border: 1px solid var(--ic-border); border-radius: 0.3em; background: color-mix(in srgb, var(--vp-c-accent) 4%, transparent); }
.degree[data-degree="0"] { grid-column: 1 / -1; background: color-mix(in srgb, var(--vp-c-accent) 8%, transparent); }
.degree__index { flex: 0 0 1.45em; width: 1.45em; height: 1.45em; border-radius: 50%; background: var(--vp-c-accent-soft, var(--ic-bg-card)); color: var(--vp-c-accent); font-family: var(--font-family-mono); font-size: 0.78em; font-weight: 700; line-height: 1.45em; text-align: center; }
.degree[data-degree="0"] .degree__index { background: var(--vp-c-accent); color: var(--vp-c-white, #fff); }
.degree__body { min-width: 0; flex: 1; line-height: 1.5; }
.degree__body :deep(p) { margin: 0; }
</style>