import { defineClientConfig } from "vuepress/client";
import VariantSwitch from "./components/VariantSwitch.vue";

export default defineClientConfig({
  enhance({ app }) {
    app.component("VariantSwitch", VariantSwitch);
  },
});