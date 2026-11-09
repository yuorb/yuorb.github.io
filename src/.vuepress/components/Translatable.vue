<script>
import { toRef, h } from 'vue';
import { useTranslatableRender } from '../composables/useTranslatableRender.js';

export default {
  name: 'Translatable',
  props: {
    id: { type: String, required: true },
  },
  setup(props) {
    const rendered = useTranslatableRender(toRef(props, 'id'));
    // 阶段 2：保持原行为，输出 <span> 数组（与现有 <p><translatable /></p> 兼容）
    // 阶段 3：改为 h('p', rendered.value)
    return () => (rendered.value === null ? null : h('p', rendered.value));
  },
};
</script>
