import { getDirname, path } from "vuepress/utils";
import type { Plugin } from "vuepress";

const __dirname = getDirname(import.meta.url);

export const mermaidConfigPlugin = (): Plugin => ({
  name: "vuepress-plugin-mermaid-config",
  clientConfigFile: path.resolve(__dirname, "client.ts"),
});