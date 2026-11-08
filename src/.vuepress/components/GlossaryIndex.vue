<template>
  <div class="vp-tabs glossary-index">
    <div class="vp-tabs-nav" role="tablist">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        class="vp-tab-nav"
        :class="{ active: activeTab === tab.key }"
        @click="activeTab = tab.key"
      >{{ tab.label }}</button>
    </div>

    <div
      v-for="tab in tabs"
      :key="tab.key"
      class="vp-tab"
      :class="{ active: activeTab === tab.key }"
    >
      <dl v-for="entry in tab.entries" :key="entry.kind + ':' + entry.code">
        <dt>
          <Tooltip :label="entry.tooltip" abbreviation>
            <!-- 动态绑定 kind 类名 -->
            <abbr class="glossary-abbr" :class="'is-' + entry.kind">{{ entry.displayCode }}</abbr>
          </Tooltip>
        </dt>
        <dd><span v-if="entry.kind === 'affix'" class="glossary-prefix">{{ tUi('affixPrefix') }}</span>{{ entry.desc }}</dd>
      </dl>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { usePageLang } from 'vuepress/client';
import termsData from '../i18n/data/terms.json';
import affixesData from '../i18n/data/affixes.json';
import referentialsData from '../i18n/data/referentials.json';
import labelsData from '../i18n/ui/labels.json';
import Tooltip from './Tooltip.vue';

const lang = usePageLang();
const activeTab = ref('Num');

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

const TAB_ORDER = [
  'Num',
  ...'ABCDEFGHIKLMNOPQRSTU'.split(''),
  'V-W',
  'X',
  'Z'
];

function getGroupKey(code) {
  if (/^[0-9]/.test(code)) return 'Num';
  const c = code.charAt(0).toLowerCase();
  if (c === 'v' || c === 'w') return 'V-W';
  if (/[a-z]/.test(c)) return c.toUpperCase();
  return null;
}

const allEntries = computed(() => {
  const list = [];

  // 1. Terms
  for (const [code, data] of Object.entries(termsData)) {
    list.push({
      kind: 'term',
      code: code,
      displayCode: code.toUpperCase(),
      desc: t(data),
      tooltip: t(data)
    });
  }

  // 2. Affixes
  for (const [id, data] of Object.entries(affixesData)) {
    list.push({
      kind: 'affix',
      code: id,
      displayCode: (data.name || id).toUpperCase(),
      desc: t(data.description),
      tooltip: t(data.description)
    });
  }

  // 3. Referentials
  for (const [key, data] of Object.entries(referentialsData)) {
    const label = t(data.label);
    const pron = t(data.pronoun);
    const e = data.effects || {};
    let tooltip = `${label} | ${pron}\nUNK: ${e.unk} | BEN: ${e.ben} | DET: ${e.det}`;
    if (data.note) tooltip += `\n${t(data.note)}`;

    list.push({
      kind: 'referential',
      code: key,
      displayCode: key,
      desc: label,
      tooltip: tooltip
    });
  }

  return list.sort((a, b) => a.code.localeCompare(b.code));
});

const tabs = computed(() => {
  const groups = {};
  for (const e of allEntries.value) {
    const key = getGroupKey(e.code);
    if (!key) continue;
    if (!groups[key]) groups[key] = { key, label: key, entries: [] };
    groups[key].entries.push(e);
  }
  const ordered = TAB_ORDER.filter(k => groups[k]).map(k => groups[k]);
  const extra = Object.keys(groups)
    .filter(k => !TAB_ORDER.includes(k))
    .sort()
    .map(k => groups[k]);
  return [...ordered, ...extra];
});
</script>

<style scoped>
.glossary-index {
  margin-top: 1em;
}

.glossary-index dl {
  margin: 0 0 0.35em !important;
  padding: 0.25em 0 !important;
  background: transparent !important;
  border: none !important;
  border-bottom: 1px dashed var(--vp-c-divider) !important;
  border-radius: 0 !important;
  line-height: 1.5;
}

.glossary-index dl:last-child {
  border-bottom: none !important;
}

.glossary-index dt {
  display: inline-block;
  margin-right: 0.8em;
  min-width: 4em;
}

.glossary-index dd {
  display: inline;
  margin: 0;
  color: var(--vp-c-text-2);
}

/* =========================================
   词汇分类颜色设计（WCAG/APCA 通过）
   干掉黄底，只留纯文字 + 虚下划线
   ========================================= */
.glossary-index :deep(.glossary-abbr) {
  cursor: help;
  background: transparent !important; /* 干掉全局黄底 */
  border: none !important;
  border-bottom: 1px dashed !important; /* 只留虚下划线 */
  border-radius: 0 !important;
  padding: 0 !important;
  margin: 0 !important;
  box-shadow: none !important;
  text-decoration: none !important;
  font-family: var(--font-family-mono);
  font-weight: 600;
  transition: opacity 0.2s;
}

.glossary-index :deep(.glossary-abbr:hover) {
  opacity: 0.8; /* 悬停时微微变暗，提供反馈 */
}

/* 1. 术语 (Term) - 蓝色 */
.glossary-index :deep(.is-term) {
  color: var(--text-blue);
  border-bottom-color: var(--text-blue) !important;
}

/* 2. 词缀 (Affix) - 琥珀色 */
.glossary-index :deep(.is-affix) {
  color: var(--warning-ink);
  border-bottom-color: var(--warning-ink) !important;
}

/* 3. 指称词 (Referential) - 紫色 */
.glossary-index :deep(.is-referential) {
  color: var(--vp-c-accent);
  border-bottom-color: var(--vp-c-accent) !important;
}

/* Affix 前缀加粗 */
.glossary-prefix {
  font-weight: 600;
  color: var(--vp-c-text-1);
}

@media (max-width: 640px) {
  .glossary-index dt {
    display: block;
    margin-bottom: 0.15em;
  }
  .glossary-index dd {
    display: block;
  }
}
</style>