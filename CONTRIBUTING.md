# Contributing to Yuorb

Thank you for helping improve the New Ithkuil grammar documentation. This repository uses a **language-neutral core skeleton + locale shims** architecture (FM Shim / V3 full-coverage dehydration). GitHub's Markdown preview does not render VuePress `@include` directives, so a shim file may look nearly empty in preview—please read the architecture below before editing.

## Repository architecture

- **`src/_core/docs/{00..15,pt}.md`** — the single language-neutral content skeleton (dehydrated V3 English source). This is where the actual prose, tables, components, and `@include`-expanded content live. GitHub Preview shows content here.
- **`src/en/docs/{00..15,pt}.md`** — minimal English shims: frontmatter `title` plus one line `<!-- @include: ../../_core/docs/<name>.md -->`. GitHub Preview hides HTML comments, which is why these files appear to contain only frontmatter. **Do not edit body content in a shim**; edit `src/_core/docs/<name>.md` or the dictionaries instead.
- **`src/.vuepress/i18n/en/{00..15,pt}.json`** and **`src/.vuepress/i18n/en/_meta/*.headings.json`** — English translation dictionaries (`NN-0001` IDs) and TOC heading metadata. `src/.vuepress/i18n/data/revisions.json` (47 revision slugs) and `src/.vuepress/i18n/DNT/NN.json` (471 `dnt-*` runtime entries) are supporting runtime data.
- **`src/.vuepress/public/i/`** — the single source of the 24 grammar SVG assets, served at `/i/...`. Build-time path normalization and runtime dictionary rendering use this directory; do not create duplicate `src/en/docs/i/` or `src/_core/docs/i/` copies.
- **`src/docs/`** — the Chinese raw-prose edition. It is maintained independently from the English V3 skeleton; do not overwrite it with English-generation scripts.
- **`src/en/docs/readme.md`** — the live copyright/disclaimer page (`title: Grammar Docs`). Do not overwrite it with this repository's `README.md`.
- **`src/_core/docs/README.md`** — this internal note. `src/.vuepress/config.ts` excludes `!**/_core/**` from `pagePatterns`, so it does not create a route or appear in the built site.
- **`yuorb-i18n/` (sibling repository)** — Crowdin translation staging. Its English source will be switched to the new V3 17-file source (`00..15` + `pt`, 5,131 entries); DNT/revisions/`_meta` runtime data is not uploaded to Crowdin.

## Editing workflow

1. **English content**: edit `src/_core/docs/<NN>.md` (structure/prose) and/or `src/.vuepress/i18n/en/<NN>.json` (dictionary entry values). Keep `<TranslatableInline id="...">` / `<Translatable id="...">` IDs aligned with the dictionaries.
2. **English page routing/metadata**: edit only frontmatter in `src/en/docs/<NN>.md` shims when needed; do not move prose into shims.
3. **Images/SVGs**: place shared assets in `src/.vuepress/public/i/` and reference them as `/i/<file>.svg`; never duplicate them into `src/en/docs/i/` or `src/_core/docs/i/`.
4. **Chinese docs**: edit `src/docs/` directly only for Chinese raw-prose work; do not touch `src/docs/` as part of English V3 changes.
5. **Local verification**:
   ```bash
   pnpm install
   pnpm docs:dev      # local dev server on port 8080
   pnpm docs:build    # production build; expect 97 pages and no _core routes
   ```
   Do not commit `src/.vuepress/dist/` or `src/.vuepress/.temp/`.
6. **Tests/QA/gates** live in the sibling `NiGHT` workspace (not in this repository); do not add agent files, QA scripts, reports, or screenshots to this project repository.

## Preview tip

If you are reviewing `src/en/docs/04.md` on GitHub and see only `--- ... ---` and a hidden include, open `src/_core/docs/04.md` in the same tree to read the actual content. The shim is intentionally 4 lines.
