<template>
  <span
    class="ithkuil-word-container"
    data-no-convert
    :data-copy="copyContent"
    :data-copy-toast="tUi('clickToCopy')"
    @mouseenter="showTooltip"
    @mouseleave="hideTooltip"
    @click="toggleTooltip"
    :tabindex="interactive ? '0' : undefined"
    :role="interactive ? 'button' : undefined"
    :aria-label="word"
  >
    <!-- 正文中的文本 -->
    <span class="ithkuil-inline-text">
      <slot>{{ word }}</slot>
    </span>

    <!-- 打印时显示的简短注解（使用 data-print-label 属性，防止 TOC 抓取） -->
    <span class="on-print" v-if="glossInfo?.short && glossInfo.short !== word">({{ glossInfo.short }})</span>

    <!-- 纯展示 Tooltip 卡片 -->
    <Transition name="pop">
      <div v-if="isVisible && (glossInfo || ipaText)" class="ithkuil-tooltip-card" role="tooltip">
        <div class="card-header">
          <span class="word-title">{{ word }}</span>
          <span class="click-hint">💡 {{ tUi('clickToCopy') }}</span>
        </div>

        <!-- 新增：IPA 发音展示 -->
        <div class="gloss-section" v-if="ipaText">
          <div class="section-label">{{ tUi('ipa') }}</div>
          <div class="section-value ipa-font">/{{ ipaText }}/</div>
        </div>

        <!-- 原有的语法解析，如果 ipaOnly 为 true 则不展示 -->
        <template v-if="!ipaOnly && glossInfo">
          <div class="gloss-section">
            <div class="section-label">{{ tUi('shortGloss') }}</div>
            <div class="section-value code-font">{{ glossInfo.short }}</div>
          </div>

          <div class="gloss-section">
            <div class="section-label">{{ tUi('fullGloss') }}</div>
            <div class="section-value full-text">{{ glossInfo.full }}</div>
          </div>
        </template>

        <!-- 底部指向箭头 -->
        <div class="tooltip-arrow"></div>
      </div>
    </Transition>
  </span>
</template>

<script setup>
import { ref, watch, computed } from 'vue';
import { usePageLang } from 'vuepress/client';
import { parseWord } from '@zsnout/ithkuil/parse';
import { glossWord } from '@zsnout/ithkuil/gloss';
import labelsData from '../i18n/ui/labels.json';
import { getIPA } from '../utils/ipa'; // 引入刚刚创建的 TS 工具
import { onMounted, onUnmounted } from 'vue';

const showTooltip = () => {
  if (!props.interactive) return;
  isVisible.value = true;
};

const hideTooltip = () => {
  isVisible.value = false;
};

// 新增：触屏点击切换逻辑
const toggleTooltip = (e) => {
  if (!props.interactive) return;
  // 阻止冒泡，防止触发外部点击关闭
  e.stopPropagation();
  isVisible.value = !isVisible.value;
};

// 新增：点击页面其他区域时，关闭卡片
const closeOnOutsideClick = () => {
  if (isVisible.value) {
    isVisible.value = false;
  }
};

onMounted(() => {
  document.addEventListener('click', closeOnOutsideClick);
});

onUnmounted(() => {
  document.removeEventListener('click', closeOnOutsideClick);
});

const props = defineProps({
  word: { type: String, required: true },
  interactive: { type: Boolean, default: true },
  ipaOnly: { type: Boolean, default: false }, // 仅显示 IPA（适合音译词）
  showIPA: { type: Boolean, default: true }   // 在 tooltip 中显示 IPA
});

const lang = usePageLang();

// 统一 UI 文本读取
const tUi = (key) => {
  const shortLang = lang.value.split('-')[0];
  const langDict = labelsData[shortLang] || labelsData.en || {};
  return langDict[key] || labelsData.en[key] || key;
};

const isVisible = ref(false);
const glossInfo = ref(null);
const isParsed = ref(false);

// 匹配 Ithkuil 词元（包含基础字母、带变音符号的字母、撇号）
const TOKEN_REGEX = /[a-zA-ZÀ-ÿ\u0100-\u017F\u0323\u0300-\u036Fʼ]+/g;

/**
 * 安全解析封装。
 *
 * 背景：`@zsnout/ithkuil` 的 `parse/formative/ca.js`（0.1.122 版）在抛出异常**之前**
 * 会先执行 `console.error(new Error().stack)`；也就是说即使调用方 try/catch 住了异常，
 * 构建日志里仍会刷出成对的 `Error` + 调用栈（SSG 阶段一次 50 条）。
 *
 * 处理：只在这一次同步调用期间临时屏蔽库内部的 console.error，随后立即还原。
 * 我们自己的降级告警仍由外层 catch 输出，且不影响页面上其他真实的 console.error。
 */
const safeParseWord = (token) => {
  const originalError = console.error;
  console.error = () => {};
  try {
    return parseWord(token);
  } finally {
    console.error = originalError;
  }
};

const parse = () => {
  if (isParsed.value) return;

  // 如果是 ipaOnly 模式，跳过复杂的语法解析
  if (props.ipaOnly) {
    isParsed.value = true;
    return;
  }

  try {
    let shorts = [];
    let fulls = [];
    let lastIndex = 0;
    let match;

    TOKEN_REGEX.lastIndex = 0;

    while ((match = TOKEN_REGEX.exec(props.word)) !== null) {
      // 1. 处理两个词中间的符号（空格、连字符等）
      if (match.index > lastIndex) {
        const sep = props.word.slice(lastIndex, match.index);
        // 核心修复：如果分隔符包含连字符，在 Gloss 中替换为长破折号 —
        const glossSep = sep.includes('-') ? sep.replace(/-/g, '—') : sep;
        shorts.push(glossSep);
        fulls.push(glossSep);
      }

      // 2. 处理当前词元
      const token = match[0];
      let parsed = null;
      try {
        parsed = safeParseWord(token);
      } catch (err) {
        // 防御：非构形词（如 PRL/RCP 等术语缩写）或库不支持的词形，
        // 解析失败即降级为原样文本，绝不让异常冒泡拖垮整页渲染。
        console.warn(
          `[IthkuilWord] parseWord 失败，已降级为纯文本：「${token}」`,
          err?.message ?? err,
        );
        parsed = null;
      }

      if (parsed) {
        const { short, full } = glossWord(parsed);
        shorts.push(short);
        fulls.push(full);
      } else {
        // 解析失败则原样输出
        shorts.push(token);
        fulls.push(token);
      }

      lastIndex = TOKEN_REGEX.lastIndex;
    }

    // 3. 处理结尾剩余的符号
    if (lastIndex < props.word.length) {
      const sep = props.word.slice(lastIndex);
      const glossSep = sep.includes('-') ? sep.replace(/-/g, '—') : sep;
      shorts.push(glossSep);
      fulls.push(glossSep);
    }

    glossInfo.value = { short: shorts.join(''), full: fulls.join('') };

  } catch (e) {
    glossInfo.value = { short: tUi('invalid'), full: tUi('unparseable') };
  } finally {
    isParsed.value = true;
  }
};

// 计算 IPA 转写
const ipaText = computed(() => {
  if (!props.showIPA && !props.ipaOnly) return "";
  try {
    return getIPA(props.word);
  } catch (err) {
    // 防御：IPA 工具对非 Ithkuil 词形可能抛错，降级为空串，不阻断渲染
    console.warn(
      `[IthkuilWord] IPA 转换失败，已降级为空：「${props.word}」`,
      err?.message ?? err,
    );
    return "";
  }
});

watch(
  () => [props.word, props.ipaOnly],
  () => {
    isParsed.value = false;
    parse();
  },
  { immediate: true }
);

// 动态计算要复制的内容
const copyContent = computed(() => {
  if (!props.word) return '';

  // 1. 基础词汇和 IPA
  let text = props.word;
  if (ipaText.value) {
    text += ` /${ipaText.value}/`;
  }

  // 2. 如果有语法解析且不是 ipaOnly 模式，追加 Gloss 信息
  if (!props.ipaOnly && glossInfo.value) {
    // 如果是解析失败的兜底提示，就不复制了
    if (glossInfo.value.short !== tUi('invalid')) {
      text += `\nShort Gloss: ${glossInfo.value.short}`;
      text += `\nFull Gloss: ${glossInfo.value.full}`;
    }
  }

  return text;
});
</script>

<style scoped>
/* ==========================================================================
   1. 根容器
   ========================================================================== */
.ithkuil-word-container {
  position: relative;
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  outline: none;
  vertical-align: middle;
  text-align: left;
  text-decoration: none;
}

.ithkuil-word-container:focus-visible .ithkuil-inline-text {
  outline: 2px solid var(--vp-c-accent);
  outline-offset: 2px;
  border-radius: 2px;
}

/* ==========================================================================
   2. 行内显示的文本
   ========================================================================== */
.ithkuil-inline-text {
  color: var(--vp-c-accent);
  font-family: var(--examfont), var(--font-family-mono);
  font-weight: inherit;
  font-style: italic;
  border-bottom: 1.5px dashed var(--vp-c-accent);
  padding-bottom: 1px;
  transition: opacity 0.2s;
  white-space: nowrap;
}

.ithkuil-word-container:hover .ithkuil-inline-text {
  opacity: 0.8;
}

/* ==========================================================================
   3. 悬浮提示卡片
   ========================================================================== */
.ithkuil-tooltip-card {
  position: absolute;
  bottom: calc(100% + 12px);
  left: 50%;
  transform: translateX(-50%);

  /* 宽度设置：放宽最大宽度限制，让它尽量保持单行 */
  width: max-content;
  min-width: 240px;
  max-width: min(500px, calc(100vw - 32px));
  box-sizing: border-box;

  /* 防止极限长词撑爆卡片 */
  word-break: break-word;
  overflow-wrap: anywhere;

  /* 高度限制：防止极长文本超出视口，但隐藏滚动条以保持美观 */
  max-height: 60vh;
  overflow-y: auto;
  scrollbar-width: none; /* Firefox */
  -ms-overflow-style: none; /* IE/Edge */

  background-color: var(--ic-bg-container);
  color: var(--ic-text);
  border: 1px solid var(--ic-border);
  border-radius: 8px;
  padding: 0.75rem 0.9rem;
  box-shadow: var(--ic-shadow);
  z-index: 10000;

  pointer-events: none !important;
  user-select: none;

  text-align: left;
  font-style: normal;
  font-weight: normal;
  text-decoration: none;
  white-space: normal;
}

/* WebKit 隐藏滚动条 */
.ithkuil-tooltip-card::-webkit-scrollbar {
  display: none;
}

/* 手机端适配：避免左右边缘溢出 */
@media (max-width: 640px) {
  .ithkuil-tooltip-card {
    max-width: calc(100vw - 24px);
  }
}

:deep(.dark) .ithkuil-tooltip-card,
html.dark .ithkuil-tooltip-card {
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.55);
  border-color: rgba(255, 255, 255, 0.15);
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
  padding-bottom: 0.35rem;
  border-bottom: 1px dashed var(--ic-border);
}

.word-title {
  font-family: var(--examfont), var(--font-family-mono);
  font-weight: bold;
  font-size: 0.95rem;
  color: var(--vp-c-accent);
  word-break: break-all;
  font-style: normal;
}

.click-hint,
.section-label {
  font-size: 0.675rem;
  color: var(--ic-text-subtle);
  white-space: nowrap;
  font-style: normal;
}

.section-label {
  font-size: 0.65rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 0.1rem;
}

.gloss-section {
  margin-top: 0.35rem;
}

/* 核心修复：长词正常断行，但调整行高使其更美观 */
.code-font {
  font-family: var(--font-family-mono);
  font-size: 0.8rem;
  color: var(--vp-c-accent);
  font-weight: 600;
  line-height: 1.5; /* 稍微放宽行高 */
  font-style: normal;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.full-text {
  font-size: 0.775rem;
  color: var(--ic-text);
  line-height: 1.5;
  font-style: normal;
  word-break: break-word;
  overflow-wrap: anywhere;
}

/* 4. IPA 专用字体 */
.ipa-font {
  font-family: var(--basefonts);
  font-size: 0.95rem;
  color: var(--ic-text-subtle);
  line-height: 1.4;
}

/* ==========================================================================
   4. 气泡箭头
   ========================================================================== */
.tooltip-arrow {
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  width: 0;
  height: 0;
  border-left: 6px solid transparent;
  border-right: 6px solid transparent;
  border-top: 6px solid var(--ic-border);
  pointer-events: none;
}

:deep(.dark) .tooltip-arrow,
html.dark .tooltip-arrow {
  border-top-color: rgba(255, 255, 255, 0.15);
}

.tooltip-arrow::after {
  content: '';
  position: absolute;
  top: -7px;
  left: -5px;
  width: 0;
  height: 0;
  border-left: 5px solid transparent;
  border-right: 5px solid transparent;
  border-top: 5px solid var(--ic-bg-container);
}

/* ==========================================================================
   5. 过渡动画
   ========================================================================== */
.pop-enter-active,
.pop-leave-active {
  transition: opacity 0.12s ease-out;
}

.pop-enter-from,
.pop-leave-to {
  opacity: 0;
}

/* ==========================================================================
   6. 打印样式适配
   ========================================================================== */
.on-print {
  display: none;
}

@media print {
  .ithkuil-tooltip-card,
  .click-hint {
    display: none !important;
  }

  .on-print {
    display: inline;
    font-family: var(--examfont), var(--font-family-mono);
    font-size: 0.85em;
    color: #444444;
    margin-left: 0.15em;
    font-feature-settings: "chws" 1, "halt" 1;
  }

  .ithkuil-inline-text {
    border-bottom: none !important;
    color: #000000 !important;
    font-style: normal !important;
  }
}
</style>