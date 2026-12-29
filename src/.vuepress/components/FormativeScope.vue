<template>
  <!-- 构形词词位管辖次序图：构建期生成的单色 SVG 内联，颜色全部来自 --dg-* 令牌 -->
  <figure class="dg-scope">
    <figcaption class="dg-scope__cap">
      <span class="dg-scope__title">{{ caption.title }}</span>
      <span class="dg-scope__note">{{ caption.note }}</span>
    </figcaption>
    <div class="dg-scope__frame" tabindex="0">
      <div class="dg-scope__svg" v-html="markup" />
    </div>
  </figure>
</template>

<script setup>
import { computed } from 'vue';
import { usePageLang } from 'vuepress/client';

import en from '../data/diagrams/formative-scope.en.svg?raw';
import zh from '../data/diagrams/formative-scope.zh.svg?raw';
import ja from '../data/diagrams/formative-scope.ja.svg?raw';
import { CAPTIONS } from '../data/diagrams/formative-scope.mjs';

const props = defineProps({
  // 语言中立默认：不传 locale 时自动读取当前页面语言；显式传入仍优先（兼容旧文档）。
  locale: { type: String, default: '' },
});

const SVG = { en, zh, ja };
const pageLang = usePageLang();

const resolvedLocale = computed(() => {
  const explicit = String(props.locale || '').trim().toLowerCase();
  if (explicit && SVG[explicit]) return explicit;
  const page = String(pageLang.value || 'en').toLowerCase().split('-')[0];
  if (SVG[page]) return page;
  return 'en';
});

const markup = computed(() => SVG[resolvedLocale.value] ?? SVG.en);
const caption = computed(() => CAPTIONS[resolvedLocale.value] ?? CAPTIONS.en);
</script>
