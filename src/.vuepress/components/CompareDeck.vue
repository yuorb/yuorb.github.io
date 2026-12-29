<script>
import { defineComponent, h, ref, onMounted, onBeforeUnmount, cloneVNode } from 'vue';
import { usePageLang } from 'vuepress/client';
import { getTranslatableText } from '../composables/i18nStore.js';

function vnodeNodesToText(node, langValue) {
  if (node == null || node === false) return '';
  if (Array.isArray(node)) return node.map((n) => vnodeNodesToText(n, langValue)).join('');
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (typeof node === 'object') {
    const props = node.props || {};
    if (typeof props.id === 'string' && /^[a-z0-9]+-\d{4}$/i.test(props.id)) {
      const resolved = getTranslatableText(props.id, langValue);
      if (resolved != null) return String(resolved);
    }
    if (node.children != null) return vnodeNodesToText(node.children, langValue);
  }
  return '';
}

/**
 * CompareDeck —— 轻量纯展示对比卡组（03 章黄金样板）
 *
 * 边界：不读翻译字典、不解析翻译字符串、不用 v-html；
 * 自然语言由父级 template 的 slot 以 <TranslatableInline> VNode 传入。
 * 默认翻页卡片模式（defaultMode='cards'）；可切到单列平铺对照（每行严格 1fr 2.5rem 1fr 三列对齐）；
 * SSR 初始 current=0；键盘事件仅绑定在 deck 根元素。
 */
export default defineComponent({
  name: 'CompareDeck',
  props: {
    label: { type: String, default: '' },
    leftLabel: { type: String, default: '' },
    rightLabel: { type: String, default: '' },
    columns: { type: Number, default: 1 },
    defaultMode: { type: String, default: 'cards', validator: (v) => ['cards', 'flat'].includes(v) },
  },
  setup(props, { slots }) {
    const view = ref(props.defaultMode === 'flat' ? 'flat' : 'cards');
    const current = ref(0);
    const rootRef = ref(null);
    const lang = usePageLang();
    let itemCount = 0;

    const collectItems = () => {
      const out = [];
      const walk = (nodes) => {
        for (const v of nodes || []) {
          if (!v) continue;
          if (Array.isArray(v)) { walk(v); continue; }
          // 跳过文本/注释/Fragment（symbol 类型）与空白字符串；
          // 组件（含 registerComponentsPlugin 生成的异步组件包装对象）类型为 object/function
          if (typeof v !== 'object' || !v.type) continue;
          if (typeof v.type === 'symbol') {
            if (Array.isArray(v.children)) walk(v.children);
            continue;
          }
          out.push(v);
        }
      };
      walk(slots.default ? slots.default() : []);
      return out;
    };

    const setView = (next) => { view.value = next; };
    const goTo = (idx) => {
      if (itemCount <= 0) return;
      const n = itemCount;
      current.value = ((idx % n) + n) % n;
    };
    const go = (delta) => { goTo(current.value + delta); };

    const onKeydown = (e) => {
      if (view.value !== 'cards') return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'Home') { e.preventDefault(); goTo(0); }
      else if (e.key === 'End') { e.preventDefault(); goTo(itemCount - 1); }
    };

    onMounted(() => {
      if (rootRef.value) rootRef.value.addEventListener('keydown', onKeydown);
    });
    onBeforeUnmount(() => {
      if (rootRef.value) rootRef.value.removeEventListener('keydown', onKeydown);
    });

    return () => {
      const rawItems = collectItems();
      const n = rawItems.length;
      itemCount = n;
      const active = n > 0 ? Math.min(Math.max(current.value, 0), n - 1) : 0;
      if (current.value !== active) current.value = active;

      const labelSlot = slots.label ? slots.label() : null;
      const leftSlot = slots['left-label'] ? slots['left-label']() : null;
      const rightSlot = slots['right-label'] ? slots['right-label']() : null;
      const labelText = vnodeNodesToText(labelSlot, lang.value) || props.label || '';
      const leftLabelText = vnodeNodesToText(leftSlot, lang.value) || props.leftLabel || '';
      const rightLabelText = vnodeNodesToText(rightSlot, lang.value) || props.rightLabel || '';
      const titleText = labelText || [leftLabelText, rightLabelText].filter(Boolean).join(' ↔ ');
      const arrowSymbol = (titleText || '').includes('→') ? '→' : '↔';

      const gridItems = rawItems.map((vnode, idx) => h('div', {
        class: ['compare-deck__slot', { 'is-current': idx === active }],
        'data-compare-index': idx,
      }, [
        cloneVNode(vnode, { leftLabel: leftLabelText, rightLabel: rightLabelText }),
      ]));

      const headerChildren = [];
      if (titleText) {
        const labelContent = labelSlot && labelSlot.length ? labelSlot : titleText;
        headerChildren.push(h('span', { class: 'compare-deck__label' }, labelContent));
      }
      headerChildren.push(h('div', { class: 'compare-deck__toolbar', role: 'group', 'aria-label': 'View mode' }, [
        h('button', {
          type: 'button',
          class: ['compare-deck__mode', { 'is-active': view.value === 'flat' }],
          'aria-pressed': view.value === 'flat' ? 'true' : 'false',
          'aria-label': 'Flat comparison view',
          onClick: () => setView('flat'),
        }, 'Flat'),
        h('button', {
          type: 'button',
          class: ['compare-deck__mode', { 'is-active': view.value === 'cards' }],
          'aria-pressed': view.value === 'cards' ? 'true' : 'false',
          'aria-label': 'Card view',
          onClick: () => setView('cards'),
        }, 'Cards'),
      ]));

      let indicator = null;
      if (n > 12) {
        const pct = n > 0 ? ((active + 1) / n) * 100 : 0;
        indicator = h('div', {
          class: 'compare-deck__progress',
          role: 'progressbar',
          'aria-label': 'Item progress',
          'aria-valuemin': '1',
          'aria-valuemax': String(n),
          'aria-valuenow': String(active + 1),
        }, [
          h('span', { class: 'compare-deck__progress-fill', style: { width: `${pct.toFixed(2)}%` } }),
        ]);
      } else if (n > 0) {
        indicator = h('div', { class: 'compare-deck__dots', role: 'group', 'aria-label': 'Items' }, rawItems.map((_, idx) =>
          h('button', {
            key: idx,
            type: 'button',
            class: ['compare-deck__dot', { 'is-active': idx === active }],
            'aria-label': `Go to item ${idx + 1}`,
            'aria-current': idx === active ? 'true' : undefined,
            onClick: () => goTo(idx),
          }),
        ));
      }

      const nav = view.value === 'cards' && n > 0 ? h('div', { class: 'compare-deck__nav' }, [
        h('button', {
          type: 'button',
          class: 'compare-deck__arrow-btn',
          'aria-label': 'Previous item',
          onClick: () => go(-1),
        }, '‹'),
        h('span', {
          class: 'compare-deck__status',
          'aria-live': 'polite',
          'aria-atomic': 'true',
        }, `${active + 1} / ${n}`),
        h('button', {
          type: 'button',
          class: 'compare-deck__arrow-btn',
          'aria-label': 'Next item',
          onClick: () => go(1),
        }, '›'),
        indicator,
      ]) : null;

      const colHeads = (leftLabelText || rightLabelText || leftSlot || rightSlot) ? h('div', { class: 'compare-deck__col-heads' }, [
        h('span', { class: 'compare-deck__col-head compare-deck__col-head--left' },
          leftSlot && leftSlot.length ? leftSlot : leftLabelText),
        h('span', { class: 'compare-deck__col-head compare-deck__col-head--arrow', 'aria-hidden': 'true' }, arrowSymbol),
        h('span', { class: 'compare-deck__col-head compare-deck__col-head--right' },
          rightSlot && rightSlot.length ? rightSlot : rightLabelText),
      ]) : null;

      const regionLabel = [titleText, leftLabelText && rightLabelText ? `${leftLabelText} / ${rightLabelText}` : '']
        .filter(Boolean).join(' — ') || 'Comparison';

      return h('section', {
        ref: rootRef,
        class: ['compare-deck', { 'is-cards': view.value === 'cards' }],
        role: 'region',
        'aria-label': regionLabel,
        tabindex: 0,
      }, [
        h('header', { class: 'compare-deck__header' }, headerChildren),
        nav,
        colHeads,
        h('div', { class: 'compare-deck__grid' }, gridItems),
      ]);
    };
  },
});
</script>

<style>
.compare-deck {
  margin: 0.9rem 0 1.2rem;
  padding: 0.7rem;
  border: 1px solid var(--vp-c-border, #d8d8d8);
  border-radius: 10px;
  background: var(--vp-c-bg-soft, #f8f8f8);
  outline: none;
}
.compare-deck:focus-visible {
  outline: 2px solid var(--vp-c-accent);
  outline-offset: 2px;
}
.compare-deck__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 0.75rem;
  margin-bottom: 0.5rem;
}
.compare-deck__label {
  font-weight: 700;
  color: var(--vp-c-text-1);
  line-height: 1.35;
  min-width: 0;
}
.compare-deck__toolbar {
  display: inline-flex;
  gap: 0.25rem;
  flex-shrink: 0;
}
.compare-deck__mode {
  appearance: none;
  border: 1px solid var(--vp-c-border, #ccc);
  background: var(--vp-c-bg, #fff);
  color: var(--vp-c-text-2, #555);
  border-radius: 6px;
  padding: 0.2rem 0.55rem;
  font-size: 0.78rem;
  line-height: 1.4;
  cursor: pointer;
}
.compare-deck__mode.is-active {
  background: var(--vp-c-accent);
  border-color: var(--vp-c-accent);
  color: var(--vp-c-white, #fff);
}
.compare-deck__nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  margin-bottom: 0.55rem;
}
.compare-deck__arrow-btn {
  border: 1px solid var(--vp-c-border, #ccc);
  background: var(--vp-c-bg, #fff);
  color: var(--vp-c-text-1);
  border-radius: 6px;
  padding: 0.1rem 0.55rem;
  font-size: 1.05rem;
  line-height: 1.3;
  cursor: pointer;
}
.compare-deck__status {
  min-width: 4.5em;
  text-align: center;
  font-variant-numeric: tabular-nums;
  font-size: 0.85em;
  color: var(--vp-c-text-2, #555);
}
.compare-deck__dots {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  margin-left: 0.25rem;
}
.compare-deck__dot {
  width: 0.55rem;
  height: 0.55rem;
  padding: 0;
  border-radius: 50%;
  border: 1px solid var(--vp-c-border, #bbb);
  background: var(--vp-c-bg, #fff);
  cursor: pointer;
}
.compare-deck__dot.is-active {
  background: var(--vp-c-accent);
  border-color: var(--vp-c-accent);
}
.compare-deck__progress {
  flex: 1 1 120px;
  min-width: 80px;
  height: 4px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--vp-c-border, #ddd) 70%, transparent);
  overflow: hidden;
}
.compare-deck__progress-fill {
  display: block;
  height: 100%;
  background: var(--vp-c-accent);
  border-radius: inherit;
}
.compare-deck__col-heads {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 2.5rem minmax(0, 1fr);
  gap: 0.55rem;
  align-items: center;
  margin: 0.05rem 0 0.35rem;
  padding: 0 calc(0.7rem + 1px);
  font-family: var(--font-family-mono);
  font-size: 0.76em;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--table-text-mute, #666);
}
.compare-deck__col-head {
  min-width: 0;
  overflow-wrap: anywhere;
}
.compare-deck__col-head--arrow {
  text-align: center;
  color: var(--vp-c-accent);
  font-size: 1.05em;
}
.compare-deck__col-head--right {
  padding-left: 0.15rem;
}
.compare-deck__grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.55rem;
  align-items: start;
}
.compare-deck__slot {
  min-width: 0;
}
.compare-deck.is-cards .compare-deck__grid {
  grid-template-columns: 1fr;
}
.compare-deck.is-cards .compare-deck__slot {
  display: none;
}
.compare-deck.is-cards .compare-deck__slot.is-current {
  display: block;
}
@media (max-width: 720px) {
  .compare-deck {
    padding: 0.55rem;
  }
  .compare-deck__col-heads {
    display: none;
  }
  .compare-deck__grid {
    grid-template-columns: 1fr !important;
  }
}
@media (prefers-reduced-motion: reduce) {
  .compare-deck *,
  .compare-item * {
    transition: none !important;
    animation: none !important;
  }
}
@media print {
  .compare-deck {
    border: 1px solid #999;
    background: transparent;
    padding: 0;
  }
  .compare-deck__toolbar,
  .compare-deck__nav {
    display: none !important;
  }
  .compare-deck__col-heads {
    display: grid !important;
  }
  .compare-deck__grid {
    display: grid !important;
    grid-template-columns: 1fr !important;
  }
  .compare-deck.is-cards .compare-deck__slot {
    display: block !important;
  }
}
</style>
