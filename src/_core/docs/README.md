# Core Docs (Language-Neutral Skeleton)

This directory holds the language-neutral V3 core skeleton for the English grammar documentation.

- Files here (`00.md`–`15.md`, `pt.md`) are the actual content source after V3 full-coverage dehydration.
- Locale pages such as `src/en/docs/04.md` are intentionally minimal 4-line shims with frontmatter plus `@include: ../../_core/docs/04.md`; GitHub Preview hides the HTML-comment include, so read the corresponding file in this directory instead.
- Core files must stay language-neutral: no frontmatter, no hardcoded `locale="..."`, and no prose duplicated from a locale directory.
- Shared images/SVGs live in `src/.vuepress/public/i/` (single source, served at `/i/...`). Do not duplicate assets into `src/_core/docs/i/` or `src/en/docs/i/`.
- `src/.vuepress/config.ts` excludes `!**/_core/**` from `pagePatterns`, so this README and all core files are not emitted as site routes. It is an internal contributor note only, not part of the built site.
- To propose content changes, edit the relevant `NN.md` file here and/or `src/.vuepress/i18n/en/NN.json`, then follow [CONTRIBUTING.md](../../../CONTRIBUTING.md) for local build verification.
