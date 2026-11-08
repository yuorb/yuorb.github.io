<template>
  <div class="vp-tabs custom-slot-tabs">
    <!-- 完全复刻原生：div 容器 + button 按钮 -->
    <div
      class="vp-tabs-nav"
      role="tablist"
      @wheel="handleWheel"
    >
      <button
        v-for="(slot, index) in slots"
        :key="slot"
        type="button"
        class="vp-tab-nav"
        :class="{ active: activeTab === slot }"
        role="tab"
        :aria-selected="activeTab === slot"
        :tabindex="activeTab === slot ? 0 : -1"
        @click="activeTab = slot"
        @keydown.left.prevent="prevTab(index)"
        @keydown.right.prevent="nextTab(index)"
      >
        <mark v-if="highlightTabs.includes(slot)">{{ slot }}</mark>
        <span v-else>{{ slot }}</span>
      </button>
    </div>

    <!-- 完全复刻原生：所有面板都在 DOM 里，靠 active 类切换显隐 -->
    <div
      v-for="slot in slots"
      :key="slot"
      class="vp-tab"
      :class="{ active: activeTab === slot }"
      role="tabpanel"
      :aria-expanded="activeTab === slot"
    >
      <div v-if="activeTab === slot && slotsData[slot]" class="slot-panel">
        <dl>
          <dt>{{ tUi('slotTerm') }}</dt>
          <dd v-html="slotsData[slot].term_raw"></dd>
        </dl>
        <dl>
          <dt>{{ tUi('slotCategory') }}</dt>
          <dd v-html="t(slotsData[slot].category)"></dd>
        </dl>
        <dl>
          <dt>{{ tUi('slotForm') }}</dt>
          <dd v-html="t(slotsData[slot].form)"></dd>
        </dl>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { usePageLang } from 'vuepress/client';
import slotsData from '../i18n/data/slots.json';
import labelsData from '../i18n/ui/labels.json';

const props = defineProps({
  active: { type: String, default: 'I' },
  highlight: { type: [Array, String], default: () => [] }
});

const lang = usePageLang();
const slots = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const activeTab = ref(props.active);

// 响应式：props.active 变化时同步内部状态
watch(
  () => props.active,
  (val) => { activeTab.value = val; }
);

// 接管鼠标滚轮，转为横向滑动
// 只在真正需要横向滚动时才阻止默认行为，避免劫持整页滚动
const handleWheel = (e) => {
  const el = e.currentTarget;
  if (el.scrollWidth <= el.clientWidth) return;   // 无溢出，不处理
  if (e.deltaY === 0) return;                     // 纯横向滚轮，不干预
  el.scrollLeft += e.deltaY;
  e.preventDefault();
};

// 键盘导航：左右箭头切换页签
const prevTab = (index) => {
  const next = (index - 1 + slots.length) % slots.length;
  activeTab.value = slots[next];
};

const nextTab = (index) => {
  const next = (index + 1) % slots.length;
  activeTab.value = slots[next];
};

const highlightTabs = computed(() => {
  if (Array.isArray(props.highlight)) return props.highlight;
  if (typeof props.highlight === 'string') {
    return props.highlight.replace(/[\[\]'"]/g, '').split(',').map(s => s.trim());
  }
  return [];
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
</script>

<style scoped>
/* 只强制不换行，不写任何隐藏滚动条的代码 */
.custom-slot-tabs .vp-tabs-nav {
  flex-wrap: nowrap !important;
}

.custom-slot-tabs .vp-tab-nav {
  flex-shrink: 0;
}

/* 内部排版 */
.slot-panel dl {
  display: flex;
  margin: 0;
  padding: 8px 0;
  border-bottom: 1px dashed var(--vp-c-divider);
}
.slot-panel dl:last-child {
  border-bottom: none;
}
.slot-panel dt {
  width: 100px;
  font-weight: bold;
  flex-shrink: 0;
  color: var(--vp-c-text-1);
}
.slot-panel dd {
  margin: 0;
  flex-grow: 1;
  color: var(--vp-c-text-2);
}
</style>