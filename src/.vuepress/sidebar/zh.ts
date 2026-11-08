import { sidebar } from "vuepress-theme-hope";

export const zhSidebar = sidebar({
  "/docs": [
    {
      text: "语法文档",
      link: "",
      children: [
        "term",
        "cheat",
        {
          text: "正文",
          children: ["00", "01","02","03","04","05","06","07","08","09","10","11","12","13","14", "15", "pt"],
        },
      ],
    },
  ],
    "/tutorial": [
  {
      text: "同人教学",
      link: "",
      children: [
        "beginner","numerals","loanwords","idioms","old"
      ],
    },
  ],
});
