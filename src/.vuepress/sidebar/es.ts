import { sidebar } from "vuepress-theme-hope";

export const esSidebar = sidebar({
  "/es/docs": [
    {
      text: "Documentos de gramática",
      link: "",
      children: [
        // 西语正文尚未翻译：src/es/docs/ 目前只有 readme.md，故此处无可链接条目。
        // 译文补齐后按 en/zh 的写法追加 "00"–"15"、"pt"（2026-11-14 记录，见项目画像）。
      ],
    },
  ],
});