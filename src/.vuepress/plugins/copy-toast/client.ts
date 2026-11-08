import { defineClientConfig } from "vuepress/client";
import { convertText, type BCP47Lang } from "../../utils/opencc";
import { copyToClipboard } from "../../utils/clipboard";
import labelsData from "../../i18n/ui/labels.json";

function getLabelText(key: string): string {
  if (typeof window === "undefined") return key;

  const pathname = window.location.pathname;
  const prefixToLang: Record<string, string> = {
    "/en/": "en",
    "/ja/": "ja",
    "/fr/": "en", // fr 无独立字典，回退 en
    "/es/": "en", // es 无独立字典，回退 en
    "/": "zh",
  };
  const matchedPrefix = ["/en/", "/ja/", "/fr/", "/es/"].find((prefix) => pathname.startsWith(prefix)) || "/";
  const lang = prefixToLang[matchedPrefix] || "zh";
  const labels = labelsData as Record<string, Record<string, string>>;
  const langDict = labels[lang] || labels.en || {};
  return langDict[key] || key;
}

async function showToast(msg: string) {
  if (typeof window === "undefined") return;

  const savedLang = (localStorage.getItem("site_lang_bcp47") as BCP47Lang) || "zh-Hans";

  let finalMsg = msg;
  if (savedLang !== "zh-Hans") {
    try {
      finalMsg = await convertText(msg, savedLang);
    } catch {
      // 降级
    }
  }

  const oldToast = document.querySelector(".custom-copy-toast");
  if (oldToast) oldToast.remove();

  const toast = document.createElement("div");
  toast.className = "custom-copy-toast";
  toast.innerText = finalMsg;
  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.add("show");
  });

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 200);
  }, 2000);
}

export default defineClientConfig({
  enhance() {
    if (typeof window === "undefined") return;

    document.addEventListener("click", async (e) => {
      const target = (e.target as HTMLElement)?.closest("[data-copy]") as HTMLElement;
      if (!target) return;

      e.preventDefault();
      const textToCopy = target.dataset.copy;
      if (!textToCopy) return;

      const success = await copyToClipboard(textToCopy);
      if (success) {
        const toastMessage = target.dataset.copyToast || getLabelText("copied");
        showToast(toastMessage);
      }
    });
  },
});