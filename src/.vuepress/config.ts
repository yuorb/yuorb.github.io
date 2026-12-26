import { viteBundler } from '@vuepress/bundler-vite'
import { defineUserConfig } from "vuepress"
import { getDirname, path } from 'vuepress/utils'
import { registerComponentsPlugin } from '@vuepress/plugin-register-components'
import { installNightKernel } from './markdown/md-kernel.js'
import { tableEnhancerPlugin } from './plugins/table-enhancer/index';
import { mermaidConfigPlugin } from './plugins/mermaid-config/index';
import { copyToastPlugin } from './plugins/copy-toast/index';
import { tocHeadingI18nPlugin } from './plugins/toc-heading-i18n/index';
import { tableRowHeaderPlugin } from './plugins/table-row-header/index';
import theme from "./theme";

const __dirname = getDirname(import.meta.url)

export default defineUserConfig({
  // 🎯 已在此處融入自訂選項，強制 Vite 使用 esbuild 壓縮 CSS，繞過 LightningCSS 的偽元素 Bug
  bundler: viteBundler({
    viteOptions: {
      build: {
        cssMinify: 'esbuild'
      },
      optimizeDeps: {
        // Mermaid 通过动态 import 加载，Vite 依赖扫描容易漏掉；
        // 漏掉时其内部 CJS 依赖（dayjs 等）会在 dev 下报缺少默认/命名导出。
        include: ['mermaid'],
      },
      plugins: [
        // Mermaid 组件在 dev 首次挂载时，动态图类型可能尚未注册完成，
        // 首次 render 会返回空的 <g></g>（build 产物正常）。
        // 仅 dev 下对空 SVG 最多重试 12 次（每次 500ms），覆盖首次依赖优化/冷启动。
        {
          name: 'mermaid-dev-empty-svg-retry',
          apply: 'serve',
          enforce: 'pre',
          transform(code: string, id: string) {
            if (!id.replace(/\\/g, '/').split('?')[0].endsWith('/@vuepress/plugin-markdown-chart/dist/client/components/Mermaid.js')) {
              return null
            }

            const marker = 'x.value=(await e.render(h,b.value)).svg'
            if (!code.includes(marker)) {
              this.warn('Mermaid dev retry patch skipped: component marker not found (plugin version changed?)')
              return null
            }

            return code.replace(
              marker,
              [
                'x.value=(await e.render(h,b.value)).svg;',
                'for(let __mermaidTry=0;__mermaidTry<12&&x.value.includes(`<g></g>`);__mermaidTry++){await new Promise(__mermaidResolve=>setTimeout(__mermaidResolve,500));x.value=(await e.render(h,b.value)).svg}',
              ].join(''),
            )
          },
        },
        // FontAwesome 7 的图标子模块是 CommonJS（仅导出 definition），
        // 而 plugin-icon 的离线模式按 ESM 命名导出生成 `faXxx.js` 深导入。
        // 这里把深导入改回包根入口，让 Vite 正常解析命名导出。
        {
          name: 'fontawesome-offline-esm',
          enforce: 'pre',
          transform(code: string, id: string) {
            if (!id.replace(/\\/g, '/').endsWith('/.vuepress/.temp/icon/fontawesome.js')) {
              return null
            }

            return code.replace(
              /from "([^"]*[/\\]@fortawesome[/\\](free-(?:solid|brands|regular)-svg-icons)[/\\]fa[A-Za-z0-9]+\.js)"/g,
              'from "@fortawesome/$2"',
            )
          },
        },
      ],
    }
  }),
  base: "/",
  // 🎯 临时排除历史存档 mirror（其内部损坏的 HTML/缺失资源导致构建失败，另案修复）
  pagePatterns: [
    "**/*.md",
    "!.vuepress",
    "!node_modules",
    "!**/mirror/**",
    "!**/_slides/**",
    "!**/_fragments/**",
  ],
  head: [
    ['link', { rel: 'icon', href: '/logo.png' }],

    // 1. 提前建立网络连接 (预解析 DNS 与 TLS 握手)
    ['link', { rel: 'preconnect', href: 'https://fonts.googleapis.com' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' }],
    ['link', { rel: 'preconnect', href: 'https://cdn.jsdelivr.net' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.lpsub.com' }],
    ['link', { rel: 'preconnect', href: 'https://yuorb.github.io' }],

    // 2. Google Fonts 11 款字体极速合并版 (带 display=swap 避免白屏)
    ['link', {
      rel: 'stylesheet',
      href: 'https://fonts.googleapis.com/css2?family=Andika:ital,wght@0,400;0,700;1,400;1,700&family=Arsenal:ital,wght@0,400;0,700;1,400;1,700&family=Dosis:wght@200..800&family=EB+Garamond:ital,wght@0,400..800;1,400..800&family=Fira+Sans:ital,wght@0,100..900;1,100..900&family=Inter+Tight:ital,wght@0,100..900;1,100..900&family=Noto+Sans+SC:wght@100..900&family=Noto+Sans:ital,wght@0,100..900;1,100..900&family=Noto+Serif:ital,wght@0,100..900;1,100..900&family=Texturina:ital,opsz,wght@0,12..72,100..900;1,12..72,100..900&family=Ysabeau:ital,wght@0,1..1000;1,1..1000&display=swap'
    }],

    // 3. 其他 CDN 与自定义字体 (与 HTML 解析并行下载)
    ['link', { rel: 'stylesheet', href: '//yuorb.github.io/assets/fonts/customfonts.css' }],
    ['link', { rel: 'stylesheet', href: 'https://cdn.jsdelivr.net/npm/lxgw-wenkai-tc-webfont@1.2.0/style.css' }],
    ['link', { rel: 'stylesheet', href: 'https://fonts.lpsub.com/css/sarasa-gothic-sc.css' }]
  ],
  locales: {
    "/": {
      lang: "zh-CN",
      title: "Yuorb",
      description: "悦耳部: New Ithkuil 语法 S·T·I（意指、翻译、解释）",
    },
    "/en/": {
      lang: "en-US",
      title: "Yuorb",
      description: "Yuorb: New Ithkuil Grammar S·T·I (Signification, Translation, Interpretation)",
    },
    "/fr/": {
      lang: "fr-Fr",
      title: "Yuorb",
      description: "Yuorb: La S·T·I (Signification, Traduction, ou Interprétation) de la Grammaire du Nouvel Ithkuil",
    },
    "/ja/": {
      lang: "ja-JP",
      title: "Yuorb",
      description: "ユオルブ：新イスクイル語文法 S・T・I (意味、翻訳、解釈)",
    },
    "/es/": {
      lang: "es-ES",
      title: "Yuorb",
      description: "Yuorb: La S·T·I (Significación, Traducción, Interpretación) de la Gramática del Nuevo Ithkuil",
    },
  },
  plugins: [
    {
      name: 'night-md-kernel',
      extendsMarkdown(md: any) {
        installNightKernel(md, { mode: 'vuepress' });
      },
    },
    tableEnhancerPlugin(),
    mermaidConfigPlugin(),
    copyToastPlugin(),
    tocHeadingI18nPlugin(),
    tableRowHeaderPlugin(),
    registerComponentsPlugin({
      componentsDir: path.resolve(__dirname, './components'),
    }),
  ],
  theme,
  // Enable it with pwa
  shouldPrefetch: false,
});
