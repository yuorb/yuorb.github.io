// scripts/extract-glossary.mjs
// 默认：只读 glossary.md（唯一术语定义源）
// --all：全仓扫描（补漏模式）

import fs from 'node:fs';
import path from 'node:path';

const SRC = 'src';
const TERMS_JSON = 'src/.vuepress/i18n/data/terms.json';
const AFFIXES_JSON = 'src/.vuepress/i18n/data/affixes.json';

// 单文件模式：优先 src/docs/glossary.md，回退到 en/docs
const GLOSSARY_CANDIDATES = [
  'src/docs/glossary.md',
  'src/en/docs/glossary.md',
  'src/ja/docs/glossary.md'
];

function walk(dir) {
  const files = [];
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    const s = fs.statSync(p);
    if (s.isDirectory()) files.push(...walk(p));
    else if (f.endsWith('.md')) files.push(p);
  }
  return files;
}

const mode = process.argv.includes('--all') ? 'all' : 'glossary';
let mdFiles;

if (mode === 'all') {
  mdFiles = walk(SRC);
  console.log(`[--all] 扫描 ${mdFiles.length} 个 .md 文件`);
} else {
  const found = GLOSSARY_CANDIDATES.find(f => fs.existsSync(f));
  if (!found) {
    console.error(`❌ 找不到 glossary.md。候选：\n  ${GLOSSARY_CANDIDATES.join('\n  ')}`);
    process.exit(1);
  }
  mdFiles = [found];
  console.log(`[默认] 只读 ${found}`);
}
console.log();

const terms = {};
const affixes = {};
const warnings = [];

for (const file of mdFiles) {
  const content = fs.readFileSync(file, 'utf8');

  // Term
  const termRe = /<Term\s+code="([^"]+)"\s*\/>[\s\S]{0,300}?<dd>([\s\S]*?)<\/dd>/g;
  let m;
  while ((m = termRe.exec(content)) !== null) {
    const rawCode = m[1].trim();
    const desc = m[2].trim().replace(/\s+/g, ' ').replace(/<[^>]+>/g, '');
    if (desc.length < 2 || desc.length > 300) {
      warnings.push(`${file}: Term "${rawCode}" 描述异常 (${desc.length}): ${desc.slice(0, 60)}`);
      continue;
    }
    const key = rawCode.toLowerCase();
    if (!terms[key]) terms[key] = { en: desc, zh: '' };
  }

  // Affix（code 或 id；剥离 "Affix: " 前缀）
  const affixRe = /<Affix\s+(?:code|id)="([^"]+)"\s*\/>[\s\S]{0,300}?<dd>(?:Affix:\s*)?([\s\S]*?)<\/dd>/g;
  while ((m = affixRe.exec(content)) !== null) {
    const rawCode = m[1].trim();
    const desc = m[2].trim().replace(/\s+/g, ' ').replace(/<[^>]+>/g, '');
    if (desc.length < 2 || desc.length > 300) {
      warnings.push(`${file}: Affix "${rawCode}" 描述异常 (${desc.length}): ${desc.slice(0, 60)}`);
      continue;
    }
    const key = rawCode.toLowerCase();
    if (!affixes[key]) {
      affixes[key] = {
        name: rawCode,
        description: { en: desc, zh: '' },
        form: '',
        degrees: {}
      };
    }
  }
}

console.log(`提取：${Object.keys(terms).length} Term，${Object.keys(affixes).length} Affix\n`);

// 合并
const existingTerms = fs.existsSync(TERMS_JSON) ? JSON.parse(fs.readFileSync(TERMS_JSON, 'utf8')) : {};
const existingAffixes = fs.existsSync(AFFIXES_JSON) ? JSON.parse(fs.readFileSync(AFFIXES_JSON, 'utf8')) : {};

const migratedTerms = {};
for (const [k, v] of Object.entries(existingTerms)) migratedTerms[k.toLowerCase()] = v;

let addedTerms = 0;
for (const [k, v] of Object.entries(terms)) {
  if (!migratedTerms[k]) { migratedTerms[k] = v; addedTerms++; }
}

let addedAffixes = 0;
for (const [k, v] of Object.entries(affixes)) {
  if (!existingAffixes[k]) { existingAffixes[k] = v; addedAffixes++; }
}

fs.writeFileSync(TERMS_JSON, JSON.stringify(migratedTerms, null, 2) + '\n');
fs.writeFileSync(AFFIXES_JSON, JSON.stringify(existingAffixes, null, 2) + '\n');

console.log(`terms.json:     新增 ${addedTerms} 条（总 ${Object.keys(migratedTerms).length}）`);
console.log(`affixes.json:   新增 ${addedAffixes} 条（总 ${Object.keys(existingAffixes).length}）`);

if (warnings.length) {
  console.log(`\n⚠️  ${warnings.length} 条警告：`);
  warnings.forEach(w => console.log('  ' + w));
}