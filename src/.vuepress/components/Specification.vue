<template>
  <dl class="specification">
    <dt class="specification__head">
      <abbr v-if="abbr">{{ abbr }}</abbr>
      <code v-if="form" class="specification__form">{{ form }}</code>
    </dt>
    <dd class="specification__trans">
      <slot />
    </dd>
  </dl>
</template>

<script setup>
defineProps({
  abbr: { type: String, default: '' },
  form: { type: String, default: '' }
});
</script>

<style scoped>
.specification { display: block; box-sizing: border-box; margin: 0; padding: 0.42em 0.55em; border: 1px solid var(--ic-border); border-radius: 0.3em; background: color-mix(in srgb, var(--vp-c-accent) 3%, transparent); }
.specification__head { margin: 0 0 0.2em; font-size: 0.95em; }
.specification__form { font-family: var(--font-family-mono); margin-left: 0.3em; }
.specification__trans { margin: 0; font-size: 0.9em; color: var(--ic-text); }
.specification__trans :deep(p) { margin: 0; }
</style>