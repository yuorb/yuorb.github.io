---
title: i18n Boundary Test
---

## Test: 标题内组件 {#test-h}

## <TranslatableInline id="test-title" /> {#test-title}

## Test: @tab 内组件

::: tabs
@tab Plain
plain text

@tab <TranslatableInline id="test-tab" />
tab content
:::

## Test: `<q>` 内组件

<p><q><TranslatableInline id="test-q" /></q></p>

## Test: `<dt>` / `<dd>` 内组件

<dl class="gloss">
  <dt><TranslatableInline id="test-dt" /></dt>
  <dd><TranslatableInline id="test-dd" /></dd>
</dl>

## Test: `<summary>` 内组件

<details>
  <summary class="t"><TranslatableInline id="test-summary" /></summary>
  <p>details body</p>
</details>

## Test: `<li>` 内组件

- <TranslatableInline id="test-li-inline" />

1. <TranslatableInline id="test-oli-inline" />

## Test: @tab 混排（纯文本 tab + 组件 tab 共存）

::: tabs
@tab PlainA
plain content A

@tab <TranslatableInline id="test-tab" />
tab content B

@tab PlainC
plain content C
:::

## Test: 标题内联组件 + 显式锚点共存

### <TranslatableInline id="test-title" /> and trailing {#test-title-mixed}

### prefix text <TranslatableInline id="test-title" /> suffix {#test-title-partial}

