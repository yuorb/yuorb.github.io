<script>
import { toRef, h } from 'vue';
import { useTranslatableRender } from '../composables/useTranslatableRender.js';

export default {
  name: 'Translatable',
  props: {
    id: { type: String, required: true },
  },
  setup(props) {
    // 查表逻辑（含 NN_DNT.json 的合并兜底）全部在 composable 内：
    // 主字典 NN.json + 隔离字典 NN_DNT.json 已按 locale 合并，此处无需感知 DNT。
    const rendered = useTranslatableRender(toRef(props, 'id'));
    // 阶段 2：保持原行为，输出 <span> 数组（与现有 <p><translatable /></p> 兼容）
    // 阶段 3：改为 h('p', rendered.value)
    return () => (rendered.value === null ? null : h('p', rendered.value));
  },
};
</script>
