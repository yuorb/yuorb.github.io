// scripts/find-missing-components.mjs
// 增强版：强制拦截已废弃组件

import fs from 'node:fs';
import path from 'node:path';

const COMPONENTS_DIR = 'src/.vuepress/components';
const SRC_DIR = 'src';

// 🚨 绝对废弃名单（只要看到就报错，不管本地有没有文件）
const DEPRECATED_TAGS = new Set([
  'GlossTable', 'GlossEntry', 'GlossGroup', 'GlossRow',
  'LexiconHeader', 'AffixTitle', 'Abbr', 'LangSwitch', 'OriginalSwitch'
]);

const ignoreList = new Set(['Translatable', 'Link', 'VuePress', 'PDFViewer']);

// 1. 获取本地实际存在的组件名
const localComponents = new Set();
if (fs.existsSync(COMPONENTS_DIR)) {
  const files = fs.readdirSync(COMPONENTS_DIR);
  for (const file of files) {
    if (file.endsWith('.vue')) {
      localComponents.add(file.replace('.vue', ''));
    }
  }
}

console.log(`✅ 本地共找到 ${localComponents.size} 个组件。\n`);

// 2. 递归遍历
function walk(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      walk(filePath, fileList);
    } else if (file.endsWith('.md')) {
      fileList.push(filePath);
    }
  }
  return fileList;
}

const mdFiles = walk(SRC_DIR);
console.log(`🔍 正在扫描 ${mdFiles.length} 个 Markdown 文件...\n`);

// 3. 正则匹配：大小写不敏感，防呆
const TAG_REGEX = /<([A-Za-z][A-Za-z0-9]*)\b/g;
const missingTags = {};

for (const file of mdFiles) {
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split('\n');

  lines.forEach((line, index) => {
    let match;
    TAG_REGEX.lastIndex = 0;

    while ((match = TAG_REGEX.exec(line)) !== null) {
      const tagName = match[1];

      // 过滤标准 HTML 标签
      if (['div', 'span', 'a', 'p', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'b', 'i', 'em', 'strong', 'code', 'pre', 'table', 'tr', 'td', 'th', 'br', 'hr', 'img', 'q', 'wbr', 'sup', 'sub'].includes(tagName.toLowerCase())) {
        continue;
      }

      // 过滤忽略名单
      if (ignoreList.has(tagName)) continue;

      // 核心逻辑：如果它命中废弃名单，或者本地根本没有这个 .vue 文件
      if (DEPRECATED_TAGS.has(tagName) || !localComponents.has(tagName)) {
        if (!missingTags[tagName]) missingTags[tagName] = [];
        missingTags[tagName].push(`${file}:${index + 1}`);
      }
    }
  });
}

// 4. 输出结果
const missingKeys = Object.keys(missingTags);

if (missingKeys.length === 0) {
  console.log('🎉 完美！没有发现任何缺失或废弃的组件标签。');
} else {
  console.log(`🚨 发现 ${missingKeys.length} 个违规组件标签：\n`);
  for (const tag of missingKeys) {
    console.log(`❌ <${tag}> (共命中 ${missingTags[tag].length} 次)`);
    const locations = missingTags[tag].slice(0, 5);
    locations.forEach(loc => console.log(`   - ${loc}`));
    if (missingTags[tag].length > 5) {
      console.log(`   - ... 还有 ${missingTags[tag].length - 5} 处`);
    }
    console.log('');
  }
}