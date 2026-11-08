import { defineClientConfig } from "vuepress/client";

type CaptionMeta = { title: string; sub?: string; type?: string };

function readCaptionMeta(table: HTMLTableElement): CaptionMeta | null {
  const captionEl = table.querySelector("caption");
  const host = table.closest<HTMLElement>("[data-caption]");
  const title = (captionEl?.textContent?.trim() || host?.dataset.caption || "").trim();
  if (!title) return null;
  const sub = (captionEl?.dataset.sub || host?.dataset.captionSub || "").trim();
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

  // 1.5) 自动将无合并单元格的表格第一列 td 升级为 th (行表头)
  content.querySelectorAll("table").forEach((table) => {
    if (table.classList.contains("is-cell-focus")) return;

    table.querySelectorAll<HTMLTableRowElement>("tbody tr").forEach((tr) => {
      const firstCell = tr.cells[0];
      if (firstCell && firstCell.tagName === "TD") {
        const th = document.createElement("th");
        th.scope = "row";
        th.innerHTML = firstCell.innerHTML;

        Array.from(firstCell.attributes).forEach((attr) => {
          const a = attr as Attr;
          th.setAttribute(a.name, a.value);
        });
        firstCell.replaceWith(th);
      }
    });
  });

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

    router.afterEach(() => {
      setTimeout(enhanceTables, 0);
    });
    if (document.readyState === "loading") {
      window.addEventListener("DOMContentLoaded", () => enhanceTables(), { once: true });
    } else {
      setTimeout(enhanceTables, 0);
    }
  },
});