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

import en from '../data/diagrams/formative-scope.en.svg?raw';
import zh from '../data/diagrams/formative-scope.zh.svg?raw';
import ja from '../data/diagrams/formative-scope.ja.svg?raw';
import { CAPTIONS } from '../data/diagrams/formative-scope.mjs';

const props = defineProps({
  // 显式传 locale，避免依赖页面语言 API 的版本差异
  locale: { type: String, default: 'en' },
});

const SVG = { en, zh, ja };

const markup = computed(() => SVG[props.locale] ?? SVG.en);
const caption = computed(() => CAPTIONS[props.locale] ?? CAPTIONS.en);
</script>
