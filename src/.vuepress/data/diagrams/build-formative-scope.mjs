#!/usr/bin/env node
/**
 * 生成第二章「构形词词位管辖次序」SVG（零依赖）。
 *
 * 用法：
 *   pnpm run diagram:scope        # 写出 SVG
 *   pnpm run diagram:scope:check  # 只比对，不写盘；不一致则退出码 1
 *
 * 位置：刻意放在 src/.vuepress/data/diagrams/ 而不是 scripts/，
 *       因为本仓 .gitignore 第 7 行忽略 scripts/，生成器必须入库才能保证可重建。
 *
 * 输出：同目录 formative-scope.{en,zh,ja}.svg
 *
 * 纪律：
 * - 产物里 **不出现任何颜色字面量**，只用 class，配色由站点令牌 --dg-* 提供；
 * - 不用 <marker>/context-stroke（Safari 不支持），箭头直接画三角形 path；
 * - 坐标一律取整，避免半像素描边发虚。
 */
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { LAYOUT, BANDS, NODES, SPECIAL_EDGES, CAPTIONS } from './formative-scope.mjs';

const OUT_DIR = dirname(fileURLToPath(import.meta.url));
const LOCALES = ['en', 'zh', 'ja'];
const CHECK = process.argv.includes('--check');

const {
  fontSize,
  lineHeight,
  padY,
  pad,
  gap,
  bandGap,
  joinGap,
  bandLabelOffset,
  forkDrop,
  forkOffset,
  arrowLength,
  arrowWidth,
} = LAYOUT;

const r = (n) => Math.round(n);
const boxH = (lines) => lineHeight * lines.length + padY * 2;

/** 带标签字号与字距（与 index.scss 的 .dg-band 对齐，用于估算让位缺口） */
const BAND_FONT = 11;
const BAND_TRACK = 0.08;
const labelWidth = (s) => s.length * BAND_FONT * 0.62 + s.length * BAND_TRACK * BAND_FONT + 6;

const NODE_INDEX = new Map(NODES.map((n) => [n.id, n]));

/** role → 框宽与中线 x */
const ROLE = {
  spine: { w: LAYOUT.spineWidth, cx: LAYOUT.spineCX },
  left: { w: LAYOUT.laneWidth, cx: LAYOUT.laneLCX },
  right: { w: LAYOUT.laneWidth, cx: LAYOUT.laneRCX },
  wide: { w: LAYOUT.wideWidth, cx: LAYOUT.spineCX },
};

/**
 * 按 BANDS 自上而下堆叠。x 由 role 决定，y 逐带累加；
 * 泳道带（fork）两条泳道共享起始 y、各自独立堆叠，带底取二者的最大下沿。
 * 返回的坐标一律整数。
 */
function layout(locale) {
  const nodes = new Map();
  const bands = [];
  let y = LAYOUT.topY;

  const place = (id, role, top) => {
    const src = NODE_INDEX.get(id);
    if (!src) throw new Error(`未定义节点：${id}`);
    const lines = src.lines[locale] ?? src.lines.en;
    const { w, cx } = ROLE[role] ?? ROLE.spine;
    const n = { id, lines, w, cx, x: r(cx - w / 2), y: r(top), h: boxH(lines) };
    if (nodes.has(id)) throw new Error(`节点重复放置：${id}`);
    nodes.set(id, n);
    return n;
  };

  for (const band of BANDS) {
    // 泳道与最底一带要容纳分叉/汇合的竖直段，用 joinGap；其余用 bandGap（预留带标签行）
    if (y > LAYOUT.topY) y += band.lanes || band.key === 'bias' ? joinGap : bandGap;
    const top = r(y);

    if (band.lanes) {
      let bottom = top;
      for (const lane of band.lanes) {
        let laneY = top;
        for (const id of lane.nodes) {
          const n = place(id, lane.role, laneY);
          laneY = n.y + n.h + gap;
          bottom = Math.max(bottom, n.y + n.h);
        }
      }
      y = bottom;
      bands.push({ key: band.key, top, bottom, lanes: band.lanes, ruleY: null, ruleBottomY: null });
      continue;
    }

    const placed = [];
    for (const id of band.nodes) {
      if (placed.length) y += gap;
      const n = place(id, band.role, y);
      y = n.y + n.h;
      placed.push(n);
    }
    const bottom = r(y);
    // 带标签与节点文字同义（Context / Bias）⇒ 由数据声明省标签文字（三语一致），虚线照画
    const hideLabel = band.hideLabel === true;
    bands.push({
      key: band.key,
      top,
      bottom,
      label: band.label,
      ruleY: top - bandLabelOffset,
      ruleBottomY: band.ruleBottom ? bottom + bandLabelOffset : null,
      hideLabel,
    });
  }

  return { nodes, bands, height: r(y + LAYOUT.bottomPad) };
}

/**
 * 边清单：主链与泳道内链由 BANDS 顺序自动生成（相邻即相连），外加 SPECIAL_EDGES。
 * 主链自上而下展开，边写成「下一个 → 上一个」，即依赖者指向核心。
 */
function edgeList() {
  const list = [];
  const spine = [];
  for (const band of BANDS) {
    // 泳道带与横跨泳道的收束带（wide：Bias）不属于主链，各自有专门的走线
    if (band.lanes || band.role === 'wide') continue;
    spine.push(...band.nodes);
  }
  for (let i = 1; i < spine.length; i++) list.push({ from: spine[i], to: spine[i - 1] });
  for (const band of BANDS) {
    if (!band.lanes) continue;
    for (const lane of band.lanes) {
      for (let i = 1; i < lane.nodes.length; i++) list.push({ from: lane.nodes[i], to: lane.nodes[i - 1] });
    }
  }
  list.push(...SPECIAL_EDGES);
  return list;
}

/**
 * 折点：普通边与汇合边都是纯竖直段；分叉边先竖直上行到 forkY，
 * 再横移到 Context 下沿 ±forkOffset 处上行（两支若共用脊柱会重线）。
 */
function routePoints(edge, nodes, forkY) {
  const dep = nodes.get(edge.from);
  const head = nodes.get(edge.to);
  if (!dep || !head) throw new Error(`未知节点：${edge.from} → ${edge.to}`);
  const headBottom = head.y + head.h;
  if (edge.fork) {
    const x = head.cx + (edge.fork === 'left' ? -forkOffset : forkOffset);
    return [[dep.cx, dep.y], [dep.cx, forkY], [x, forkY], [x, headBottom]];
  }
  const x = edge.join ? head.cx : dep.cx;
  return [[x, dep.y], [x, headBottom]];
}

/** 箭头三角形（尖端 tip，来自 prev 方向） */
function arrowPath(tip, prev) {
  const dx = tip[0] - prev[0];
  const dy = tip[1] - prev[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const bx = tip[0] - ux * arrowLength;
  const by = tip[1] - uy * arrowLength;
  const a = `${r(bx + px * arrowWidth)},${r(by + py * arrowWidth)}`;
  const b = `${r(bx - px * arrowWidth)},${r(by - py * arrowWidth)}`;
  return { d: `M${r(tip[0])},${r(tip[1])} L${a} L${b} Z`, base: [bx, by] };
}

/** 单条边：描边路径 + 箭头三角形；同时校验箭头尖端正好贴住核心下沿 */
function edgeMarkup(edge, nodes, forkY) {
  const pts = routePoints(edge, nodes, forkY).map(([x, y]) => [r(x), r(y)]);
  const tip = pts[pts.length - 1];
  const head = nodes.get(edge.to);
  if (tip[1] !== head.y + head.h) throw new Error(`箭头未落在核心下沿：${edge.from} → ${edge.to}`);
  const arrow = arrowPath(tip, pts[pts.length - 2]);
  const line = [...pts.slice(0, -1), arrow.base];
  return {
    path: `<path class="dg-edge" d="M${line.map(([x, y]) => `${r(x)},${r(y)}`).join(' L')}"/>`,
    arrow: `<path class="dg-arrow" d="${arrow.d}"/>`,
  };
}

/** 断言：框不越界、互不重叠；分叉水平段落在 Context 带底虚线与泳道顶之间 */
function assertLayout(nodes, bands, forkY) {
  const all = [...nodes.values()];
  for (const n of all) {
    if (n.x < 0 || n.x + n.w > LAYOUT.width) throw new Error(`节点越界：${n.id}`);
  }
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) {
        throw new Error(`节点框重叠：${a.id} × ${b.id}`);
      }
    }
  }
  const ctxBand = bands.find((b) => b.ruleBottomY !== null);
  const forkBand = bands.find((b) => b.lanes);
  if (ctxBand && forkBand && !(ctxBand.ruleBottomY < forkY && forkY < forkBand.top)) {
    throw new Error('分叉水平段压到带底虚线或越过泳道顶');
  }
}

function buildSvg(locale) {
  const { nodes, bands, height } = layout(locale);
  const cap = CAPTIONS[locale] ?? CAPTIONS.en;
  const forkBand = bands.find((b) => b.lanes);
  const ctxBand = bands.find((b) => b.ruleBottomY !== null);
  const forkY = r((ctxBand ? ctxBand.bottom : forkBand ? forkBand.top : 0) + forkDrop);

  assertLayout(nodes, bands, forkY);

  const edges = [];
  const arrows = [];
  for (const edge of edgeList()) {
    const m = edgeMarkup(edge, nodes, forkY);
    edges.push(m.path);
    arrows.push(m.arrow);
  }

  // 带虚线：每带画带顶一条，Context 另在带底一条。
  // 带标签处直接留缺口（不画底色 ⇒ 亮/暗主题都不用换色）。
  const rules = [];
  for (const band of bands) {
    if (band.ruleY === null) continue;
    const x1 = band.hideLabel ? pad : r(pad + labelWidth(band.label) + 4);
    for (const y of [band.ruleY, band.ruleBottomY]) {
      if (y === null) continue;
      rules.push(`<line class="dg-rule" x1="${x1}" y1="${y}" x2="${LAYOUT.width - pad}" y2="${y}"/>`);
    }
  }

  // 带标签：左对齐；泳道侧标左/右各一，基线略高于泳道首行
  const bandLabels = [];
  for (const band of bands) {
    if (band.ruleY === null || band.hideLabel) continue;
    bandLabels.push(
      `<text class="dg-band" x="${pad + 2}" y="${band.ruleY + 4}" text-anchor="start">${escapeXml(band.label)}</text>`,
    );
  }
  if (forkBand) {
    for (const lane of forkBand.lanes) {
      const isLeft = lane.role === 'left';
      const text = lane.label[locale] ?? lane.label.en;
      bandLabels.push(
        `<text class="dg-band" x="${isLeft ? pad + 2 : LAYOUT.width - pad - 2}" y="${forkBand.top - 8}" text-anchor="${isLeft ? 'start' : 'end'}">${escapeXml(text)}</text>`,
      );
    }
  }

  const boxes = [];
  for (const n of nodes.values()) {
    boxes.push(`<rect class="dg-box" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="6"/>`);
    const y0 = n.y + n.h / 2 - ((n.lines.length - 1) * lineHeight) / 2;
    const tspans = n.lines
      .map((t, i) => `<tspan x="${n.cx}" y="${r(y0 + i * lineHeight)}">${escapeXml(t)}</tspan>`)
      .join('');
    boxes.push(`<text class="dg-label" text-anchor="middle" dominant-baseline="middle">${tspans}</text>`);
  }

  return [
    `<svg class="dg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LAYOUT.width} ${height}" role="img" aria-labelledby="dg-title dg-desc" font-size="${fontSize}">`,
    `<title id="dg-title">${escapeXml(cap.title)}</title>`,
    `<desc id="dg-desc">${escapeXml(cap.note)}</desc>`,
    `<g class="dg-rules">${rules.join('')}</g>`,
    `<g class="dg-bands">${bandLabels.join('')}</g>`,
    `<g class="dg-edges">${edges.join('')}${arrows.join('')}</g>`,
    `<g class="dg-nodes">${boxes.join('')}</g>`,
    `</svg>`,
    '',
  ].join('\n');
}

function escapeXml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function assertClean(svg, locale) {
  if (/<script/i.test(svg)) throw new Error(`${locale}: 产物含 <script`);
  if (/\son[a-z]+\s*=/i.test(svg)) throw new Error(`${locale}: 产物含内联事件属性`);
  if (/#[0-9a-fA-F]{3,8}\b/.test(svg.replace(/id="[^"]*"/g, ''))) throw new Error(`${locale}: 产物含颜色字面量`);
  if (/rgba?\(/i.test(svg)) throw new Error(`${locale}: 产物含颜色字面量`);
}

mkdirSync(OUT_DIR, { recursive: true });
let failed = 0;

for (const locale of LOCALES) {
  const svg = buildSvg(locale);
  assertClean(svg, locale);
  const file = resolve(OUT_DIR, `formative-scope.${locale}.svg`);
  if (CHECK) {
    const old = existsSync(file) ? readFileSync(file, 'utf8') : '';
    if (old !== svg) {
      console.error(`✗ ${locale}: 产物与磁盘不一致（${file}）`);
      failed++;
    } else {
      console.log(`✓ ${locale}: ${svg.length} bytes`);
    }
  } else {
    writeFileSync(file, svg, 'utf8');
    console.log(`✓ ${locale}: 写入 ${file} (${svg.length} bytes)`);
  }
}

if (failed) process.exit(1);
