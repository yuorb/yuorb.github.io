<template>
  <Tooltip :label="tooltipText" abbreviation>
    <abbr class="affix-abbr">{{ displayText }}</abbr>
  </Tooltip>
</template>

<script setup>
import { computed, watch } from 'vue';
import { usePageLang } from 'vuepress/client';
import affixesData from '../i18n/data/affixes.json';
import termsData from '../i18n/data/terms.json';

const props = defineProps({
  id: { type: String, required: true },
  degree: { type: [String, Number], default: null },
  type: { type: [String, Number], default: null },
  case: { type: String, default: null }
});

const lang = usePageLang();
const SUB = { '1': '₁', '2': '₂', '3': '₃' };

// 修复：统一转小写查表
const entry = computed(() => affixesData[props.id.toLowerCase()] || null);

const t = (obj) => {
  if (!obj) return '';
  const short = lang.value.split('-')[0];
  return obj[short] || obj[lang.value] || obj.en || '';
};

const normDegree = computed(() => {
  if (props.degree === null || props.degree === undefined || props.degree === '') return null;
  return String(props.degree);
});

const normType = computed(() => {
  if (props.type === null || props.type === undefined || props.type === '') return null;
  const s = String(props.type);
  return SUB[s] ? s : null;
});

const warned = new Set();
const warnOnce = (key, msg) => {
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(`[Affix] ${msg}`);
};

watch(
  () => [props.type, props.case, entry.value],
  ([type, caseCode, affixEntry]) => {
    if (!affixEntry) return;
    const hasType = type !== null && type !== undefined && type !== '';
    const hasCase = caseCode !== null && caseCode !== undefined && caseCode !== '';

    if (hasCase && affixEntry.cases && hasType) {
      warnOnce(`cs-type:${props.id}`, `id="${props.id}" 是 case-stacking 词缀，不支持 type 属性（收到 "${type}"），已忽略`);
    }
    if (hasType && !SUB[String(type)]) {
      warnOnce(`invalid-type:${props.id}:${type}`, `id="${props.id}" 的 type="${type}" 非法（仅支持 1/2/3），已按未指定处理`);
    }
  },
  { immediate: true }
);

const matchCase = (desc, code) => {
  if (!desc || !code) return false;
  const m = desc.match(/^\(([A-Za-z0-9]+)\)/);
  if (!m) return false;
  return m[1].toUpperCase() === code.toUpperCase();
};

const resolveCaseTerm = (desc) => {
  if (!desc) return '';
  const m = desc.match(/^\(([A-Za-z0-9]+)\)\s*(.*)$/);
  if (!m) return desc;
  const code = m[1].toLowerCase(); // 修复：转小写去查 termsData
  const term = termsData[code];
  return term ? t(term) : m[1].toUpperCase();
};

// ========== 渲染文本 ==========
const displayText = computed(() => {
  // 如果查不到数据，用 id 的转大写作为基础文本，但不直接返回！
  const baseName = entry.value ? entry.value.name.toUpperCase() : props.id.toUpperCase();

  if (props.case) {
    let text = `(${baseName}:${props.case.toUpperCase()})`;
    // 即使没数据，也把 type 后缀拼上
    if ((entry.value?.types || !entry.value) && normType.value) {
      text += SUB[normType.value];
    }
    return text;
  }

  let text = baseName;

  // 核心修复：无论有没有 entry.value，只要传了 degree，就拼上去！
  if (normDegree.value !== null) {
    text += `/${normDegree.value}`;
    if (normType.value) text += SUB[normType.value];
  } else if (normType.value) {
    text += SUB[normType.value];
  }

  return text;
});

const tooltipText = computed(() => {
  if (!entry.value) return '';
  const desc = t(entry.value.description);

  if (props.case) {
    let caseItem = null;
    if (entry.value.types) {
      const typeIdx = normType.value ? Number(normType.value) - 1 : 0;
      const typeList = entry.value.types[typeIdx] || [];
      caseItem = typeList.find(c => matchCase(c.description, props.case));
    } else if (entry.value.cases) {
      caseItem = entry.value.cases.find(c => matchCase(c.description, props.case));
    }
    if (!caseItem) return `${desc} (Case ${props.case} not found)`;
    return `${resolveCaseTerm(caseItem.description)} | Cs = ${caseItem.cs} & Vx = ${caseItem.vx.join(' / ')}`;
  }

  if (normDegree.value === null) return desc;

  const degData = entry.value.degrees?.[normDegree.value];
  if (!degData) return `${desc} (Degree ${normDegree.value} not found)`;

  if (degData.type1) {
    const effectiveType = normType.value || '1';
    const key = `type${effectiveType}`;
    return degData[key] ? t(degData[key]) : `${desc} (Type ${effectiveType} not found)`;
  }
  return t(degData);
});
</script>

<style scoped>
.affix-abbr {
  cursor: help;
  font-family: var(--font-family-mono);
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--warning-ink); /* 琥珀色字 */
  border-bottom: 1px dashed var(--warning-ink); /* 琥珀色虚线 */
  text-decoration: none;
}
.affix-abbr:hover {
  background: color-mix(in srgb, var(--warning-color) 25%, transparent);
}
</style>