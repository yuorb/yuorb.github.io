import { defineClientConfig } from "vuepress/client";

type CaptionMeta = { title: string; sub?: string; type?: string };

function readCaptionMeta(table: HTMLTableElement): CaptionMeta | null {
  const captionEl = table.querySelector("caption");
  const host = table.closest<HTMLElement>("[data-caption]");
  // 骨架里已写好的 .table-caption（去水后的子元素结构）优先
  const authored = table.closest<HTMLElement>(".table-2")?.querySelector<HTMLElement>(".table-caption");
  const authoredTitle = authored?.querySelector(".table-caption__title")?.textContent?.trim() || "";
  const authoredSub = authored?.querySelector(".table-caption__sub")?.textContent?.trim() || "";

  const title = (authoredTitle || captionEl?.textContent?.trim() || host?.dataset.caption || "").trim();
  if (!title) return null;
  const sub = (authoredSub || captionEl?.dataset.sub || host?.dataset.captionSub || "").trim();
  const type = (captionEl?.dataset.type || host?.dataset.captionType || "").trim();
  return { title, sub: sub || undefined, type: type || undefined };
}

function buildCaption(meta: CaptionMeta): HTMLElement {
  const head = document.createElement("div");
  head.className = "table-caption";

  const text = document.createElement("span");
  text.className = "table-caption__text";

  const title = document.createElement("span");
  title.className = "table-caption__title";
  title.textContent = meta.title;
  text.appendChild(title);

  if (meta.sub) {
    const sub = document.createElement("span");
    sub.className = "table-caption__sub";
    sub.textContent = meta.sub;
    text.appendChild(sub);
  }
  head.appendChild(text);

  if (meta.type) {
    const type = document.createElement("span");
    type.className = "table-caption__type";
    type.textContent = meta.type;
    head.appendChild(type);
  }
  return head;
}

/**
 * 标记触到底行的单元格（含 rowspan 从上方跨至底行的单元格）。
 * 仅处理顶层 table-scroll > table，避免误伤嵌套表格。
 */
function markBottomCells(scope: ParentNode): void {
  scope.querySelectorAll<HTMLTableElement>(".table-scroll > table").forEach((table) => {
    const bottomSection: HTMLTableSectionElement | null =
      table.tFoot || (table.tBodies.length ? table.tBodies[table.tBodies.length - 1] : null);
    if (!bottomSection) return;
    const rows = Array.from(bottomSection.rows);
    if (rows.length === 0) return;
    const lastRowIndex = rows.length - 1;
    rows.forEach((row, rowIndex) => {
      Array.from(row.cells).forEach((cell) => {
        const span = Math.max(cell.rowSpan || 1, 1);
        const touchesBottom = rowIndex + span - 1 >= lastRowIndex;
        cell.classList.toggle("is-bottom-cell", touchesBottom);
      });
    });
  });
}

function enhanceTables(): void {
  if (typeof document === "undefined") return;
  const content = document.querySelector("#markdown-content");
  if (!content) return;

  // 1) 给含合并单元格的表格打上标记
  content.querySelectorAll("table").forEach((table) => {
    const merged = Array.from(table.rows).some((row) =>
      Array.from(row.cells).some((cell) => cell.rowSpan > 1 || cell.colSpan > 1)
    );
    table.classList.toggle("is-cell-focus", merged);
  });

  // 1.5) 第一列 <th scope="row"> 已改由构建期插件 table-row-header 生成
  //      （此处不再替换 DOM：客户端 replaceWith 会与 Vue 水合竞争，导致单元格内容被清空）

  // 2) 为未包裹的表格套上 .table-scroll，并补充无障碍属性
  content.querySelectorAll("table").forEach((table) => {
    if (table.parentElement?.classList.contains("table-scroll")) return;

    const wrapper = document.createElement("div");
    wrapper.className = "table-scroll";
    wrapper.setAttribute("tabindex", "0");
    wrapper.setAttribute("role", "region");
    const meta = readCaptionMeta(table);
    const headers = Array.from(table.querySelectorAll("thead th"))
      .map((th) => th.textContent?.trim())
      .filter(Boolean);
    wrapper.setAttribute("aria-label", meta?.title || headers.join(" · ") || "Table");
    table.parentNode?.insertBefore(wrapper, table);
    wrapper.appendChild(table);

    const captionEl = table.querySelector("caption");
    if (captionEl && captionEl.dataset.extracted !== "1") {
      captionEl.dataset.extracted = "1";
      captionEl.classList.add("table-caption-src");
    }

    if (meta) {
      const previous = wrapper.previousElementSibling;
      const anchor = previous?.classList.contains("table-legend") ? previous : wrapper;
      if (!anchor.previousElementSibling?.classList.contains("table-caption")) {
        anchor.parentNode?.insertBefore(buildCaption(meta), anchor);
      }
    }
  });

  // 2.5) 标记触底单元格（含 rowspan 跨底行），供 CSS 去底边
  markBottomCells(content);

  // 3) tabs 组标题自动增强与 is-sheet 识别
  let captionSeq = 0;
  content.querySelectorAll<HTMLElement>(".vp-tabs").forEach((tabs) => {
    tabs.querySelectorAll<HTMLElement>(".vp-tab-nav").forEach((nav) => {
      if (nav.querySelector("mark")) nav.dataset.em = "1";
    });

    if (tabs.dataset.labelled === "1") return;

    let prev = tabs.previousElementSibling as HTMLElement | null;
    if (prev?.classList.contains("table-legend")) {
      prev = prev.previousElementSibling as HTMLElement | null;
    }
    if (!prev) return;

    let caption: HTMLElement | null = null;
    if (prev.classList.contains("tabs-caption")) {
      caption = prev;
    } else if (prev.classList.contains("t")) {
      prev.classList.remove("t");
      prev.classList.add("tabs-caption");
      caption = prev;
    }

    const sheetTables = Array.from(
      tabs.querySelectorAll<HTMLTableElement>(".vp-tab table")
    ).filter((table) => !table.tHead);

    if (sheetTables.length > 0 && sheetTables.length === tabs.querySelectorAll(".vp-tab").length) {
      tabs.classList.add("is-sheet");
      caption?.classList.add("is-sheet");
      sheetTables.forEach((table) => {
        const label = table.closest(".vp-tab")?.querySelector(".vp-tab-title")?.textContent?.trim();
        const region = table.closest<HTMLElement>(".table-scroll");
        if (region && label) region.setAttribute("aria-label", label);
      });
    }

    if (!caption) return;

    caption.dataset.labelled = "1";
    if (!caption.id) caption.id = `tabs-caption-${++captionSeq}`;
    caption.setAttribute("role", "heading");
    caption.setAttribute("aria-level", "3");

    if (!caption.querySelector(".tabs-caption__text")) {
      const title = (caption.dataset.caption || caption.textContent || "").trim();
      const sub = (caption.dataset.captionSub || "").trim();
      if (title) {
        caption.textContent = "";
        caption.dataset.caption = title;
        const text = document.createElement("span");
        text.className = "tabs-caption__text";
        const titleEl = document.createElement("span");
        titleEl.className = "tabs-caption__title";
        titleEl.textContent = title;
        text.appendChild(titleEl);
        if (sub) {
          const subEl = document.createElement("span");
          subEl.className = "tabs-caption__sub";
          subEl.textContent = sub;
          text.appendChild(subEl);
        }
        caption.appendChild(text);
      }
    }

    tabs.setAttribute("aria-labelledby", caption.id);
    tabs.classList.add("has-caption");
    tabs.dataset.labelled = "1";
  });
}

export default defineClientConfig({
  enhance({ router }) {
    if (typeof window === "undefined") return;

    // 注意：必须在 Vue 完成水合后再操作 DOM（包裹 .table-scroll 等），
    // 否则初始加载先改 DOM 会触发 "Hydration completed but contains mismatches"。
    // Vue 在 mount 完成（含 hydrate）后写入 container.__vue_app__；初始加载等待该标记，
    // 避免异步组件仍在加载时 table-enhancer 抢跑改写 DOM。
    // 最多轮询 300 次 × 10ms（3s）：异常场景下放弃增强，绝不无限轮询或抢跑改写 DOM。
    const MAX_HYDRATION_RETRIES = 300;
    const runAfterHydration = (attempt = 0): void => {
      const container = document.querySelector("#app") as (Element & { __vue_app__?: unknown }) | null;
      if (container && container.__vue_app__) {
        enhanceTables();
      } else if (attempt < MAX_HYDRATION_RETRIES) {
        setTimeout(() => runAfterHydration(attempt + 1), 10);
      }
    };
    router.afterEach(() => {
      setTimeout(() => runAfterHydration(), 0);
    });
    router.isReady().then(() => {
      setTimeout(() => runAfterHydration(), 0);
    });
  },
});