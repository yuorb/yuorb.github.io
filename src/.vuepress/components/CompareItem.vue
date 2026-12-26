<template>
  <div class="compare-item">
    <div class="compare-item__side compare-item__side--left">
      <div v-if="leftLabel" class="compare-item__cat" data-no-convert>{{ leftLabel }}</div>
      <div v-if="leftForm" class="compare-item__form" data-no-convert>{{ leftForm }}</div>
      <div class="compare-item__text"><slot name="left" /></div>
      <div v-if="$slots.leftNote" class="compare-item__note"><slot name="leftNote" /></div>
    </div>
    <div class="compare-item__arrow" aria-hidden="true">{{ arrow }}</div>
    <div class="compare-item__side compare-item__side--right">
      <div v-if="rightLabel" class="compare-item__cat" data-no-convert>{{ rightLabel }}</div>
      <div v-if="rightForm" class="compare-item__form" data-no-convert>{{ rightForm }}</div>
      <div class="compare-item__text"><slot name="right" /></div>
      <div v-if="$slots.rightNote" class="compare-item__note"><slot name="rightNote" /></div>
    </div>
  </div>
</template>

<script setup>
defineOptions({ name: 'CompareItem' });

defineProps({
  leftForm: { type: String, default: '' },
  rightForm: { type: String, default: '' },
  leftLabel: { type: String, default: '' },
  rightLabel: { type: String, default: '' },
  arrow: { type: String, default: '→' },
});
</script>

<style>
.compare-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 2.5rem minmax(0, 1fr);
  gap: 0.55rem;
  align-items: stretch;
  height: 100%;
  min-width: 0;
  padding: 0.6rem 0.7rem;
  border: 1px solid var(--vp-c-border, #d8d8d8);
  border-radius: 8px;
  background: var(--vp-c-bg, #fff);
}
.compare-item__side {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}
.compare-item__side q {
  margin-inline-start: 0;
}
.compare-item__cat {
  display: none;
  font-family: var(--font-family-mono);
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--table-text-mute, #666);
  margin-bottom: 0.15rem;
}
.compare-item__form {
  font-weight: 700;
  font-family: var(--font-western-academic, inherit);
  color: var(--vp-c-text-1);
  font-size: 1.02em;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.compare-item__text {
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.compare-item__note {
  font-size: 0.86em;
  line-height: 1.45;
  color: var(--vp-c-text-2, #555);
  overflow-wrap: anywhere;
}
.compare-item__arrow {
  align-self: center;
  justify-self: center;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  font-weight: 700;
  color: var(--vp-c-accent);
  font-size: 1.1em;
  line-height: 1;
}
@media (max-width: 720px) {
  .compare-item {
    grid-template-columns: 1fr;
    row-gap: 0.55rem;
  }
  .compare-item__arrow {
    display: none;
  }
  .compare-item__cat {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }
  .compare-item__side--right {
    border-left: 3px solid var(--vp-c-accent);
    padding-left: 0.65rem;
  }
}
@media print {
  .compare-item {
    border: 1px solid #999;
    background: transparent;
    break-inside: avoid;
  }
}
</style>
