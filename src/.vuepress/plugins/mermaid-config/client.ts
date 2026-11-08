import { defineClientConfig } from "vuepress/client";
import { defineMermaidConfig } from "@vuepress/plugin-markdown-chart/client";

const readCSSColorToken = (name: string, fallback: string): string => {
  if (typeof document === "undefined") return fallback;

  const probe = document.createElement("span");
  probe.style.cssText = `position:absolute;width:0;height:0;pointer-events:none;color:var(${name})`;
  document.body.append(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();

  if (!resolved) return fallback;

  const wide = resolved.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
  if (!wide) return resolved;

  const [r, g, b] = [wide[1], wide[2], wide[3]].map((v) => Math.round(Number(v) * 255));
  return wide[4] === undefined ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${Number(wide[4])})`;
};

defineMermaidConfig({
  theme: "base",
  themeVariables: (isDarkMode) => {
    const text = readCSSColorToken("--vp-c-text", isDarkMode ? "#e5e5ea" : "#3c3c43");
    const nodeBg = readCSSColorToken("--table-bg", isDarkMode ? "#1b1b1f" : "#ffffff");
    const clusterBg = readCSSColorToken("--table-header", isDarkMode ? "#232028" : "#f5edfc");
    const border = readCSSColorToken("--table-divider", isDarkMode ? "#2e2e32" : "#e2e2e3");
    const edge = readCSSColorToken("--table-text-mute", isDarkMode ? "#c9c9d1" : "#4b4b52");

    return {
      dark: isDarkMode,
      fontFamily: getComputedStyle(document.body).fontFamily,
      primaryColor: nodeBg,
      primaryBorderColor: border,
      primaryTextColor: text,
      mainBkg: nodeBg,
      nodeBorder: border,
      nodeTextColor: text,
      secondaryColor: nodeBg,
      secondaryBorderColor: border,
      secondaryTextColor: text,
      secondBkg: nodeBg,
      tertiaryColor: clusterBg,
      tertiaryBorderColor: border,
      tertiaryTextColor: text,
      clusterBkg: clusterBg,
      clusterBorder: border,
      lineColor: edge,
      arrowheadColor: edge,
      textColor: text,
      titleColor: text,
      edgeLabelBackground: nodeBg,
      dropShadow: "none",
    };
  },
});

export default defineClientConfig({});