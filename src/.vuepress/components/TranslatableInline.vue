<script>
import { toRef, h } from 'vue';
import { useTranslatableRender } from '../composables/useTranslatableRender.js';

export default {
  name: 'TranslatableInline',
  props: {
    id: { type: String, required: true },
  },
  setup(props) {
    const rendered = useTranslatableRender(toRef(props, 'id'));
    return () => (rendered.value === null ? null : h('span', rendered.value));
  },
};
</script>
