import { getDirname, path } from "vuepress/utils";
import type { Plugin } from "vuepress";

const __dirname = getDirname(import.meta.url);

export const copyToastPlugin = (): Plugin => ({
  name: "vuepress-plugin-copy-toast",
  clientConfigFile: path.resolve(__dirname, "client.ts"),
});