<template>
  <section v-if="data" class="affix-paradigm">
    <header class="affix-paradigm__head">
      <code class="affix-paradigm__form">{{ data.form }}</code>
      <abbr class="affix-badge">
        {{ (data.name || props.id).toUpperCase() }}<sup v-if="data.associated_root" :title="tUi('hasAssociatedRoot')">*</sup>
      </abbr>
      <span class="affix-paradigm__label">{{ t(data.description) }}</span>
    </header>

    <div class="affix-paradigm__body">
      <Degree v-for="n in degreeKeys" :key="n" :n="n">
        <template v-if="data.degrees[n]?.type1">
          <div>{{ t(data.degrees[n].type1) }}</div>
          <div>{{ t(data.degrees[n].type2) }}</div>
        </template>
        <template v-else>{{ t(data.degrees[n]) }}</template>
      </Degree>
    </div>

    <div v-if="data.notes" class="affix-paradigm__notes" v-html="t(data.notes)"></div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { usePageLang } from 'vuepress/client';
import affixesData from '../i18n/data/affixes.json';
import labelsData from '../i18n/ui/labels.json';

const props = defineProps({
  id: { type: String, required: true }
});

const lang = usePageLang();
const data = computed(() => affixesData[props.id] || null);

// 兼容 BCP-47 长码（en-US → en，zh-CN → zh）
const t = (obj) => {
  if (!obj) return '';
  const short = lang.value.split('-')[0];
  return obj[short] || obj[lang.value] || obj.en || '';
};

const tUi = (key) => {
  const shortLang = lang.value.split('-')[0];
  const langDict = labelsData[shortLang] || labelsData.en || {};
  return langDict[key] || labelsData.en[key] || key;
};

// 只保留有实际内容的 degree（过滤 null / undefined）
const degreeKeys = computed(() => {
  if (!data.value?.degrees) return [];
  return Object.keys(data.value.degrees)
    .filter(k => data.value.degrees[k] != null)
    .sort((a, b) => Number(a) - Number(b));
});
</script>

<style scoped>
/* 词缀缩写胶囊 */
.affix-badge {
  background-color: var(--vp-c-accent-soft, #f5edfc);
  color: var(--vp-c-accent, #7f47dd);
  font-weight: 600;
  padding: 0.1em 0.4em;
  border-radius: 4px;
  border: none;
  text-decoration: none;
  line-height: 1.2;
}

.affix-badge sup {
  color: var(--vp-c-danger-1, #e74c3c);
  margin-left: 2px;
  font-size: 0.8em;
  cursor: help;
}

.affix-paradigm {
  margin: 0.5em 0 1em;
  padding: 0.55em 0.8em 0.65em;
  border: 1px solid var(--ic-border);
  border-left: 3px solid var(--vp-c-accent);
  border-radius: 0.4em;
  background: var(--ic-bg-card);
}

.affix-paradigm__head {
  display: flex;
  gap: 0.5em;
  align-items: baseline;
  padding-bottom: 0.35em;
  border-bottom: 1px solid var(--ic-border);
}

.affix-paradigm__form {
  font-family: var(--font-family-mono);
  background: var(--ic-bg-container);
  padding: 0 0.3em;
  border-radius: 3px;
}

.affix-paradigm__label {
  font-weight: 600;
}

.affix-paradigm__body {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.45em;
  margin-top: 0.5em;
}

@media (max-width: 900px) {
  .affix-paradigm__body {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .affix-paradigm__body {
    grid-template-columns: 1fr;
  }
}

.affix-paradigm__notes {
  margin-top: 0.75em;
  padding: 0.5em 0.75em;
  border-left: 3px solid var(--ic-border);
  color: var(--ic-text-subtle);
  font-size: 0.9em;
}
</style>