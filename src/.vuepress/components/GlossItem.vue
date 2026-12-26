<template>
  <dl class="gloss">
    <dt>{{ form }}</dt>
    <dd v-if="gloss">
      <template v-for="(seg, idx) in segments" :key="idx">
        <strong v-if="seg.bold">{{ seg.text }}</strong>
        <template v-else>{{ seg.text }}</template>
      </template>
    </dd>
    <dd v-if="gloss2">
      <template v-for="(seg, idx) in segments2" :key="idx">
        <strong v-if="seg.bold">{{ seg.text }}</strong>
        <template v-else>{{ seg.text }}</template>
      </template>
    </dd>
  </dl>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  form: { type: String, default: '' },
  gloss: { type: String, default: '' },
  gloss2: { type: String, default: '' },
});

function splitGloss(str) {
  const out = [];
  const re = /\*\*([\s\S]+?)\*\*/g;
  let last = 0;
  let m;
  while ((m = re.exec(str))) {
    if (m.index > last) out.push({ text: str.slice(last, m.index), bold: false });
    out.push({ text: m[1], bold: true });
    last = m.index + m[0].length;
  }
  if (last < str.length) out.push({ text: str.slice(last), bold: false });
  return out;
}

/** 支持 gloss 里的 **强调** 片段（如 **UPX**），不解析任意 HTML。 */
const segments = computed(() => splitGloss(props.gloss || ''));
const segments2 = computed(() => splitGloss(props.gloss2 || ''));
</script>
