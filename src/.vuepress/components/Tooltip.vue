<template>
  <!--
    注意：不要用 <component :is="abbreviation ? 'abbr' : 'span'">。
    Vue 的动态组件会先做名称解析，'abbr' 会被解析成全局注册的 <Abbr> 组件，
    从而形成 Tooltip → Abbr → Tooltip 的无限递归（SSR 阶段栈溢出）。
  -->
  <abbr
    v-if="abbreviation"
    ref="rootRef"
    v-bind="rootAttrs"
    :aria-label="label || undefined"
    :data-print-label="printLabel && label ? printText : undefined"
    :class="rootClass"
    :style="rootStyle"
    @click="toggle"
    @keydown="onKeydown"
  >
    <slot></slot>
    <span v-if="hasLabel && !abbreviation" :id="descId" class="tooltip-a11y-label">{{ label }}</span>
  </abbr>
  <span
    v-else
    ref="rootRef"
    v-bind="rootAttrs"
    :data-print-label="printLabel && label ? printText : undefined"
    :class="rootClass"
    :style="rootStyle"
    @click="toggle"
    @keydown="onKeydown"
  >
    <slot></slot>
    <span v-if="hasLabel && !abbreviation" :id="descId" class="tooltip-a11y-label">{{ label }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted, onBeforeUnmount, useId } from 'vue';
import { usePageLang } from 'vuepress/client';
import labelsData from '../i18n/ui/labels.json';

const lang = usePageLang();
const tUi = (key: string): string => {
  const short = lang.value.split('-')[0];
  const d = (labelsData as Record<string, Record<string, string>>)[short]
    || (labelsData as Record<string, Record<string, string>>).en
    || {};
  return d[key] || (labelsData as any).en[key] || key;
};

const props = defineProps({
  label: { type: String, default: '' },
  active: { type: Boolean, default: true },
  sticky: { type: Boolean, default: false },
  multiline: { type: Boolean, default: false },
  underlined: { type: Boolean, default: false },
  abbreviation: { type: Boolean, default: false },
  printLabel: { type: Boolean, default: true },
  interactive: { type: Boolean, default: true }, // 是否允许键盘 Focus 触发
  position: {
    type: String,
    default: 'is-top',
    validator: (v) => ['is-top', 'is-bottom', 'is-left', 'is-right'].includes(v)
  },
  size: {
    type: String,
    default: 'is-medium',
    validator: (v) => ['is-small', 'is-medium', 'is-large'].includes(v)
  }
});

const rootRef = ref<HTMLElement | null>(null);
const isOpen = ref(false);
const descId = `${useId()}-tooltip`;

const hasLabel = computed(() => props.active && !!props.label);

const toggle = () => {
  if (!props.interactive || !hasLabel.value) return;
  isOpen.value = !isOpen.value;
};

const close = () => {
  isOpen.value = false;
};

const onKeydown = (e: KeyboardEvent) => {
  if (!props.interactive || !hasLabel.value) return;
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    toggle();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    close();
    // 失焦以确保 :focus-visible 不会让气泡在 Esc 后继续停留
    rootRef.value?.blur();
  }
};

const onPointerDown = (e: PointerEvent) => {
  if (!isOpen.value) return;
  const el = rootRef.value;
  if (el && !el.contains(e.target as Node)) close();
};

onMounted(() => {
  document.addEventListener('pointerdown', onPointerDown);
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerDown);
});

watch(() => props.active, (v) => {
  if (!v) isOpen.value = false;
});

const rootAttrs = computed(() => ({
  'data-label': props.label,
  tabindex: props.interactive ? '0' : undefined,
  role: props.interactive && hasLabel.value ? 'button' : undefined,
  'aria-expanded': hasLabel.value ? (isOpen.value ? 'true' : 'false') : undefined,
  'aria-controls': hasLabel.value && !props.abbreviation ? descId : undefined,
  'aria-describedby': hasLabel.value && !props.abbreviation ? descId : undefined,
}));

const rootClass = computed(() => [
  props.position,
  props.size,
  {
    'vue-custom-tooltip': props.active && props.label,
    'is-sticky': props.sticky,
    'is-open': isOpen.value,
    'has-multiline': props.multiline,
    'is-underlined': props.underlined,
    'is-abbreviation': props.abbreviation,
  },
]);

const rootStyle = computed(() => ({
  cursor: props.abbreviation ? 'help' : undefined,
  backgroundColor: 'transparent', // 强制透明，避免被全局样式干扰
}));

const printText = computed(() => tUi('printLabel').replace('{label}', props.label));
</script>

<style scoped>
/* -------------------------------------------------------------------------- */
/* 🎯 主题变量与容器                                                            */
/* -------------------------------------------------------------------------- */
.vue-custom-tooltip {
  --tooltip-bg: var(--ic-bg-container, #ffffff);
  --tooltip-color: var(--ic-text, #2c3e50);
  --tooltip-border-color: var(--ic-border, #e2e8f0);
  --tooltip-radius: 8px;
  --tooltip-shadow: var(--ic-shadow, 0 4px 16px rgba(0, 0, 0, 0.12));

  position: relative;
  display: inline;
  line-height: normal;
  text-decoration-line: none !important;
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;

  /* 强制隔离外部背景色 */
  background: transparent !important;
  /* 触发器文字跟随上下文颜色，覆盖全局 .vue-custom-tooltip 的 color: white */
  color: inherit;
  cursor: help;
  touch-action: manipulation;
}

.vue-custom-tooltip.is-underlined {
  border-bottom: 1px dashed var(--vp-c-accent);
  padding-bottom: 0;
}

.tooltip-a11y-label {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* -------------------------------------------------------------------------- */
/* 🎯 气泡主体                                                                 */
/* -------------------------------------------------------------------------- */
.vue-custom-tooltip::after {
  position: absolute;
  content: attr(data-label);
  /* 隐藏时不生成盒子：避免 tooltip 伪元素在移动端撑出页面横向滚动 */
  display: none;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;

  color: var(--tooltip-color);
  background-color: var(--tooltip-bg);
  border: 1px solid var(--tooltip-border-color);
  border-radius: var(--tooltip-radius);
  box-shadow: var(--tooltip-shadow);

  /* 修复：限制最大宽度与自动换行，防越界 */
  width: max-content;
  max-width: min(320px, calc(100vw - 32px)) !important;
  box-sizing: border-box;
  word-break: break-word;
  white-space: normal; /* 防单行模式下超长词无法折行 */

  padding: 0.45rem 0.8rem;
  font-size: 0.8rem !important;
  font-weight: 500;
  line-height: 1.4;
  letter-spacing: normal !important;
  text-transform: none;
  z-index: 10000;

  transition:
    opacity 150ms ease,
    visibility 150ms ease,
    transform 150ms ease;
}

/* 暗色模式自适应 */
:deep(.dark) .vue-custom-tooltip,
html.dark .vue-custom-tooltip {
  --tooltip-border-color: rgba(255, 255, 255, 0.15);
  --tooltip-shadow: 0 6px 20px rgba(0, 0, 0, 0.55);
}

/* -------------------------------------------------------------------------- */
/* 🎯 Hover / Focus / Sticky / Click-open 触发显示                             */
/* -------------------------------------------------------------------------- */
.vue-custom-tooltip:not([data-label='']):hover::after,
.vue-custom-tooltip:not([data-label='']):focus-visible::after,
.vue-custom-tooltip:not([data-label='']).is-sticky::after,
.vue-custom-tooltip:not([data-label='']).is-open::after {
  display: block;
  opacity: 1;
  visibility: visible;
}

/* -------------------------------------------------------------------------- */
/* 🎯 四向定位与微距悬浮动画                                                  */
/* -------------------------------------------------------------------------- */
/* 1. 上 (is-top) */
.vue-custom-tooltip.is-top::after {
  bottom: calc(100% + 10px);
  left: 50%;
  transform: translateX(-50%) translateY(4px);
}
.vue-custom-tooltip.is-top:hover::after,
.vue-custom-tooltip.is-top:focus-visible::after,
.vue-custom-tooltip.is-top.is-sticky::after,
.vue-custom-tooltip.is-top.is-open::after {
  transform: translateX(-50%) translateY(0);
}

/* 2. 下 (is-bottom) */
.vue-custom-tooltip.is-bottom::after {
  top: calc(100% + 10px);
  left: 50%;
  transform: translateX(-50%) translateY(-4px);
}
.vue-custom-tooltip.is-bottom:hover::after,
.vue-custom-tooltip.is-bottom:focus-visible::after,
.vue-custom-tooltip.is-bottom.is-sticky::after,
.vue-custom-tooltip.is-bottom.is-open::after {
  transform: translateX(-50%) translateY(0);
}

/* 3. 左 (is-left) */
.vue-custom-tooltip.is-left::after {
  right: calc(100% + 6px);
  top: 50%;
  transform: translateY(-50%) translateX(4px);
}
.vue-custom-tooltip.is-left:hover::after,
.vue-custom-tooltip.is-left:focus-visible::after,
.vue-custom-tooltip.is-left.is-sticky::after,
.vue-custom-tooltip.is-left.is-open::after {
  transform: translateY(-50%) translateX(0);
}

/* 4. 右 (is-right) */
.vue-custom-tooltip.is-right::after {
  left: calc(100% + 6px);
  top: 50%;
  transform: translateY(-50%) translateX(-4px);
}
.vue-custom-tooltip.is-right:hover::after,
.vue-custom-tooltip.is-right:focus-visible::after,
.vue-custom-tooltip.is-right.is-sticky::after,
.vue-custom-tooltip.is-right.is-open::after {
  transform: translateY(-50%) translateX(0);
}

/* -------------------------------------------------------------------------- */
/* 🎯 多行文本与打印控制                                                       */
/* -------------------------------------------------------------------------- */
.vue-custom-tooltip.has-multiline::after {
  text-align: left;
  line-height: 1.45;
  white-space: pre-wrap;
}

.vue-custom-tooltip.has-multiline.is-small::after { width: 160px; }
.vue-custom-tooltip.has-multiline.is-medium::after { width: 240px; }
.vue-custom-tooltip.has-multiline.is-large::after {
  width: 320px;
  max-width: min(320px, calc(100vw - 32px)) !important;
}

/* 触屏设备：避免 hover 残留，改由点击切换 .is-open */
@media (pointer: coarse) {
  .vue-custom-tooltip:not([data-label='']):hover::after {
    display: none;
    opacity: 0;
    visibility: hidden;
  }
  .vue-custom-tooltip:not([data-label='']).is-open::after {
    opacity: 1;
    visibility: visible;
  }
}

/* 打印防残留修补 */
@media print {
  .vue-custom-tooltip::after {
    display: none !important;
  }

  /* 使用伪元素渲染打印文本，避免污染 TOC */
  [data-print-label]:not([data-print-label=''])::after {
    content: " " attr(data-print-label);
    font-size: 0.85em;
    color: var(--ic-text-subtle, #666666);
    font-family: var(--font-family-mono);
    font-feature-settings: "chws" 1, "halt" 1;
  }
}
</style>
