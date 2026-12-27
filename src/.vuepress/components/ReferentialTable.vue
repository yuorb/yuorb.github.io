<template>
  <figure class="referential-table">
    <div class="table-scroll" tabindex="0" role="region" :aria-label="ariaLabel">
      <table class="is-cell-focus">
        <thead>
          <tr>
            <th rowspan="2">ID</th>
            <th rowspan="2">{{ tUi('referentialLabel') }}</th>
            <th colspan="3">{{ tUi('referentialEffect') }}</th>
            <th rowspan="2">{{ tUi('referentialPronoun') }}</th>
          </tr>
          <tr>
            <th>UNK</th>
            <th>BEN</th>
            <th>DET</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, index) in orderedItems" :key="item.key">
            <td :class="{ 'is-bottom-cell': index === orderedItems.length - 1 }"><code>{{ item.key }}</code></td>
            <td :class="{ 'is-bottom-cell': index === orderedItems.length - 1 }">{{ t(item.label) }}</td>
            <td :class="{ 'is-bottom-cell': index === orderedItems.length - 1 }"><code>{{ item.effects.unk }}</code></td>
            <td :class="{ 'is-bottom-cell': index === orderedItems.length - 1 }"><code>{{ item.effects.ben }}</code></td>
            <td :class="{ 'is-bottom-cell': index === orderedItems.length - 1 }"><code>{{ item.effects.det }}</code></td>
            <td :class="{ 'is-bottom-cell': index === orderedItems.length - 1 }">{{ t(item.pronoun) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <figcaption v-if="hasNotes" class="referential-table__note">
      * {{ noteText }}
    </figcaption>
  </figure>
</template>

<script setup>
import { computed } from 'vue';
import { usePageLang } from 'vuepress/client';
import refData from '../i18n/data/referentials.json';
import labelsData from '../i18n/ui/labels.json';

const lang = usePageLang();

// 严格按顺序排列（注意 Mx / Obv / PVS 的大小写需与 referentials.json 的 key 完全一致）
const order = ['1m', '2m', '2p', 'ma', 'pa', 'mi', 'pi', 'Mx', 'Rdp', 'Obv', 'PVS'];

const orderedItems = computed(() => {
  return order.filter(k => refData[k]).map(k => ({ ...refData[k], key: k }));
});

// 提取备注信息（Obv 和 PVS 都有相同的 note，取第一个即可）
const hasNotes = computed(() => {
  return Object.values(refData).some(item => item.note);
});

const noteText = computed(() => {
  const noteItem = Object.values(refData).find(item => item.note);
  return noteItem ? t(noteItem.note) : '';
});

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

const ariaLabel = computed(() =>
  ['ID', tUi('referentialLabel'), tUi('referentialEffect'), tUi('referentialPronoun'), 'UNK', 'BEN', 'DET'].join(' · ')
);
</script>

<style scoped>
.referential-table {
  margin: 1.5em 0;
  overflow-x: auto;
}

.referential-table table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.95em;
}

/* 统一表格边框与内边距 */
.referential-table th,
.referential-table td {
  border: 1px solid var(--vp-c-divider);
  padding: 0.5em 0.6em;
  text-align: center;
}

/* 表头背景色 */
.referential-table th {
  background-color: var(--vp-c-bg-soft);
  font-weight: 600;
}

/* 强制 Effects 列不换行 (第 3, 4, 5 列) */
.referential-table td:nth-child(3),
.referential-table td:nth-child(4),
.referential-table td:nth-child(5) {
  white-space: nowrap;
}

/* Category 和 Equivalent 列靠左 */
.referential-table td:nth-child(2),
.referential-table td:last-child {
  text-align: left;
}

/* 脚注样式 */
.referential-table__note {
  margin-top: 0.5em;
  font-size: 0.85em;
  color: var(--vp-c-text-2);
  text-align: left;
}
</style>