<template>
  <section v-if="data" class="root-paradigm" :id="props.id">
    <header class="root-paradigm__head">
      <code class="root-paradigm__form">{{ data.root }}</code>
      <span class="root-paradigm__label">{{ t(data.label) }}</span>
    </header>

    <!-- associated_affix：如 -Z- 关联 XX3，-VR- 关联 XX0 -->
    <div v-if="data.associated_affix" class="root-paradigm__affix">
      Associated Affix: <Term :code="data.associated_affix" />
    </div>

    <!-- see 形态：指向另一词根 -->
    <div v-if="data.see" class="root-paradigm__see">
      {{ tUi('seeAlso') }}
      <a :href="`#${data.see}`">{{ data.see.toUpperCase() }}</a>
    </div>

    <!-- 正常词干形态 -->
    <div v-else-if="stemList.length" class="root-paradigm__stems">
      <Stem v-for="stem in stemList" :key="stem.n" :n="stem.n">
        <template v-if="stem.specs">
          <Specification
            v-for="spec in specs"
            :key="spec"
            :abbr="spec"
          >
            {{ t(stem.specs[spec]) }}
          </Specification>
        </template>
        <template v-else>
          {{ t(stem.text) }}
        </template>
      </Stem>
    </div>

    <div v-if="data.notes" class="root-paradigm__notes" v-html="t(data.notes)"></div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { usePageLang } from 'vuepress/client';
import rootsData from '../i18n/data/roots.json';
import labelsData from '../i18n/ui/labels.json';

const props = defineProps({
  id: { type: String, required: true }
});

const lang = usePageLang();
const data = computed(() => rootsData[props.id] || null);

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

const specs = ['BSC', 'CTE', 'CSV', 'OBJ'];

const stemList = computed(() => {
  if (!data.value) return [];
  return ['s1', 's2', 's3']
    .map((k, i) => {
      const stem = data.value[k];
      if (!stem) return null;
      if (stem.BSC) return { n: String(i + 1), specs: stem };
      return { n: String(i + 1), text: stem.text };
    })
    .filter(Boolean);
});
</script>

<style scoped>
.root-paradigm { margin: 0.5em 0 1em; }
.root-paradigm__head { display: flex; gap: 0.5em; align-items: baseline; padding-bottom: 0.3em; border-bottom: 1px solid var(--ic-border); }
.root-paradigm__form { font-family: var(--font-family-mono); background: var(--ic-bg-card); padding: 0 0.3em; border-radius: 3px; }
.root-paradigm__label { font-weight: 600; }
.root-paradigm__affix { margin-top: 0.3em; color: var(--ic-text-subtle); font-size: 0.9em; }
.root-paradigm__see { margin-top: 0.5em; color: var(--ic-text-subtle); }
.root-paradigm__see a { color: var(--vp-c-accent); font-family: var(--font-family-mono); }
.root-paradigm__stems { margin-top: 0.45em; }
.root-paradigm__notes { margin-top: 0.75em; padding: 0.5em 0.75em; border-left: 3px solid var(--ic-border); color: var(--ic-text-subtle); font-size: 0.9em; }
</style>