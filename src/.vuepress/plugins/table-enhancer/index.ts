import { getDirname, path } from "vuepress/utils";
import type { Plugin } from "vuepress";

const __dirname = getDirname(import.meta.url);

export const tableEnhancerPlugin = (): Plugin => ({
  name: "vuepress-plugin-table-enhancer",
  clientConfigFile: path.resolve(__dirname, "client.ts"),
});