import fs from 'fs';
import path from 'path';

// ==========================================
// 配置区
// ==========================================
// 词库根目录解析顺序（不再硬编码任何机器绝对路径）：
//   1) CLI 参数：--lexicon-root <path>
//   2) 站点仓的上级目录 + /lexicon-json（工作区约定布局）
// 约定执行位置：yuorb.github.io/（process.cwd() = 站点仓根）
const SITE_ROOT = process.cwd();
const WORKSPACE_ROOT = path.resolve(SITE_ROOT, '..');

const ARGV = process.argv.slice(2);
const ROOT_FLAG_INDEX = ARGV.indexOf('--lexicon-root');
const LEXICON_ROOT =
  ROOT_FLAG_INDEX >= 0 && ARGV[ROOT_FLAG_INDEX + 1]
    ? path.resolve(ARGV[ROOT_FLAG_INDEX + 1])
    : path.join(WORKSPACE_ROOT, 'lexicon-json');

const LEXICON_EN_DIR = path.join(LEXICON_ROOT, 'lexicon', 'en');
const LEXICON_ZH_DIR = path.join(LEXICON_ROOT, 'lexicon', 'zh');
const TARGET_DIR = path.join(SITE_ROOT, 'src', '.vuepress', 'i18n', 'data');
const MD_DIRS = [path.join(SITE_ROOT, 'src', 'en', 'docs'), path.join(SITE_ROOT, 'src', 'docs')];

// 🚨 干跑开关：设为 true 时，只输出变更报告，不写入文件
const DRY_RUN = process.argv.includes('--dry-run') || false;
const LOG_FILE = path.join(SITE_ROOT, 'sync-diff-report.log');

// 预检：词库目录缺失时给出可操作的报错，而不是静默产出空数据
if (!fs.existsSync(LEXICON_EN_DIR)) {
  console.error(`✗ 找不到词库目录：${LEXICON_EN_DIR}`);
  console.error('  请用 --lexicon-root <path> 指定 lexicon-json 的所在目录');
  console.error('  （该目录下应存在 lexicon/en/ 与 lexicon/zh/）。');
  process.exit(1);
}

// ==========================================
// 1. 扫描 MD 文档，获取需要的 ID 白名单
// ==========================================
const neededAffixes = new Set();
const neededRoots = new Set();

function scanMds(dir) {
  if (!fs.existsSync(dir)) return;
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      scanMds(filePath);
    } else if (file.endsWith('.md')) {
      const content = fs.readFileSync(filePath, 'utf-8');

      const affixRegex = /<AffixParadigm\s+id="([^"]+)"/g;
      let match;
      while ((match = affixRegex.exec(content)) !== null) {
        neededAffixes.add(match[1].toLowerCase());
      }

      const rootRegex = /<RootParadigm\s+id="([^"]+)"/g;
      while ((match = rootRegex.exec(content)) !== null) {
        neededRoots.add(match[1].toLowerCase());
      }
    }
  }
}

console.log(`🔍 正在扫描 Markdown 文件，提取所需 ID 白名单...`);
for (const dir of MD_DIRS) scanMds(dir);
console.log(`发现需要同步的 Affixes: ${neededAffixes.size} 个`);
console.log(`发现需要同步的 Roots: ${neededRoots.size} 个\n`);

// ==========================================
// 2. 工具函数
// ==========================================
function readJson(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

function writeJson(filePath, data) {
  if (DRY_RUN) return; // 干跑模式下跳过写入
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function getAllJsonFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat && stat.isDirectory()) {
      results = results.concat(getAllJsonFiles(filePath));
    } else if (file.endsWith('.json')) {
      results.push(filePath);
    }
  }
  return results;
}

function mergeDeep(target, source) {
  if (typeof target !== 'object' || target === null) return source;
  if (typeof source !== 'object' || source === null) return source;

  const result = { ...target };
  for (const key in source) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      result[key] = mergeDeep(target[key] || {}, source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

// ==========================================
// 3. 转换逻辑
// ==========================================
function transformAffix(rawEn, rawZh) {
  const key = rawEn.name.toLowerCase();
  const formStr = rawEn.cs ? `-${rawEn.cs}` : "";

  const result = {
    name: rawEn.name,
    description: { en: rawEn.description, zh: rawZh?.description || "" },
    form: formStr,
    degrees: {}
  };

  if (rawEn.associated_root) result.associated_root = true;
  if (rawEn.notes || rawZh?.notes) {
    result.notes = { en: rawEn.notes || "", zh: rawZh?.notes || "" };
  }

  if (Array.isArray(rawEn.degrees)) {
    rawEn.degrees.forEach((degEn, index) => {
      if (index === 0) return;
      const degZh = rawZh?.degrees?.[index];
      const keyStr = index.toString();

      if (Array.isArray(degEn)) {
        result.degrees[keyStr] = {
          type1: { en: degEn[0] || "", zh: Array.isArray(degZh) ? (degZh[0] || "") : "" },
          type2: { en: degEn[1] || "", zh: Array.isArray(degZh) ? (degZh[1] || "") : "" }
        };
      } else {
        result.degrees[keyStr] = {
          en: degEn || "",
          zh: typeof degZh === 'string' ? degZh : ""
        };
      }
    });
  }

  return { key, data: result };
}

function transformRoot(rawEn, rawZh) {
  const key = rawEn.root.toLowerCase();

  const result = {
    root: `-${rawEn.root}-`,
    label: { en: rawEn.refers || "", zh: rawZh?.refers || "" }
  };

  if (rawEn.notes || rawZh?.notes) {
    result.notes = { en: rawEn.notes || "", zh: rawZh?.notes || "" };
  }
  if (rawEn.see) result.see = rawEn.see;

  if (Array.isArray(rawEn.stems)) {
    rawEn.stems.forEach((stemEn, index) => {
      const stemZh = rawZh?.stems?.[index];
      const stemKey = `s${index + 1}`;

      if (typeof stemEn === 'string') {
        const spec = { en: stemEn, zh: typeof stemZh === 'string' ? stemZh : "" };
        result[stemKey] = { BSC: spec, CTE: spec, CSV: spec, OBJ: spec };
      } else {
        result[stemKey] = {
          BSC: { en: stemEn?.BSC || "", zh: stemZh?.BSC || "" },
          CTE: { en: stemEn?.CTE || "", zh: stemZh?.CTE || "" },
          CSV: { en: stemEn?.CSV || "", zh: stemZh?.CSV || "" },
          OBJ: { en: stemEn?.OBJ || "", zh: stemZh?.OBJ || "" }
        };
      }
    });
  }

  return { key, data: result };
}

// ==========================================
// 4. 执行精准同步
// ==========================================
function sync() {
  if (DRY_RUN) {
    console.log('⚠️ [DRY-RUN 模式] 正在模拟同步，不会修改任何实际文件。\n');
  } else {
    console.log('🚀 [落盘模式] 开始同步数据...\n');
  }

  const targetAffixesPath = path.join(TARGET_DIR, 'affixes.json');
  const targetRootsPath = path.join(TARGET_DIR, 'roots.json');

  const finalAffixes = readJson(targetAffixesPath) || {};
  const finalRoots = readJson(targetRootsPath) || {};

  const enFiles = getAllJsonFiles(LEXICON_EN_DIR);

  let updatedAffixCount = 0;
  let updatedRootCount = 0;
  let diffLog = '# Sync Diff Report\n\n';

  for (const fileEn of enFiles) {
    const rawEnList = readJson(fileEn);
    if (!Array.isArray(rawEnList)) continue;

    const relativePath = path.relative(LEXICON_EN_DIR, fileEn);
    const fileZh = path.join(LEXICON_ZH_DIR, relativePath);
    const rawZhList = readJson(fileZh) || [];

    const isAffix = relativePath.includes('affixes');
    const isRoot = relativePath.includes('roots');

    for (let i = 0; i < rawEnList.length; i++) {
      const rawEn = rawEnList[i];
      const rawZh = rawZhList.find(z =>
        (rawEn.name && z.name === rawEn.name) ||
        (rawEn.root && z.root === rawEn.root)
      );

      if (isAffix && rawEn.name) {
        const key = rawEn.name.toLowerCase();
        if (!neededAffixes.has(key)) continue;
        if (!relativePath.includes('standard')) continue;

        const newData = transformAffix(rawEn, rawZh).data;
        const oldData = finalAffixes[key] || {};
        const mergedData = mergeDeep(oldData, newData);

        // 检测变更
        const hasChange = JSON.stringify(oldData) !== JSON.stringify(mergedData);
        if (hasChange) {
          updatedAffixCount++;
          diffLog += `## [Affix] ${key}\n`;

          if (oldData.description?.en !== mergedData.description?.en) {
            diffLog += `- Description (EN): ${oldData.description?.en || '(空)'}\n`;
            diffLog += `+ Description (EN): ${mergedData.description?.en}\n`;
          }
          if (!oldData.notes && mergedData.notes) {
            diffLog += `+ Notes: ${mergedData.notes.en}\n`;
          }
          if (oldData.degrees && mergedData.degrees) {
             // 简单对比 degree 数量（如果需要更细的可以遍历）
             const oldDCount = Object.keys(oldData.degrees || {}).length;
             const newDCount = Object.keys(mergedData.degrees || {}).length;
             if (oldDCount !== newDCount) {
               diffLog += `+ Degrees count changed: ${oldDCount} -> ${newDCount}\n`;
             }
          }
          diffLog += '\n';

          if (!DRY_RUN) finalAffixes[key] = mergedData;
        }
      }

      if (isRoot && rawEn.root) {
        const key = rawEn.root.toLowerCase();
        if (!neededRoots.has(key)) continue;

        const newData = transformRoot(rawEn, rawZh).data;
        const oldData = finalRoots[key] || {};
        const mergedData = mergeDeep(oldData, newData);

        const hasChange = JSON.stringify(oldData) !== JSON.stringify(mergedData);
        if (hasChange) {
          updatedRootCount++;
          diffLog += `## [Root] ${key}\n`;
          if (oldData.label?.en !== mergedData.label?.en) {
            diffLog += `- Label (EN): ${oldData.label?.en || '(空)'}\n`;
            diffLog += `+ Label (EN): ${mergedData.label?.en}\n`;
          }
          if (!oldData.notes && mergedData.notes) {
            diffLog += `+ Notes: ${mergedData.notes.en}\n`;
          }
          diffLog += '\n';

          if (!DRY_RUN) finalRoots[key] = mergedData;
        }
      }
    }
  }

  // 输出日志
  fs.writeFileSync(LOG_FILE, diffLog, 'utf-8');

  if (!DRY_RUN) {
    writeJson(targetAffixesPath, finalAffixes);
    writeJson(targetRootsPath, finalRoots);
    console.log(`✅ 同步完成并落盘！`);
  } else {
    console.log(`👀 干跑完成！发现 ${updatedAffixCount} 个词缀、${updatedRootCount} 个词根有变更。`);
  }

  console.log(`📄 变更日志已写入: ${LOG_FILE}`);
}

sync();