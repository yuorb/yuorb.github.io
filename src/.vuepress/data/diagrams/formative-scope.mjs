/**
 * 构形词词位管辖次序图（第二章）：声明式几何 + 三语标签。
 *
 * 版式（口径 v2，2026-10-22 定稿，见 NiGHT/docs/proposals/2026-10-22-formative-scope-wireframe.md）：
 * - **竖排单脊柱**，箭头朝上：依赖者在下、核心在上，Root/Stem/Specification 是唯一核心；
 * - 组带自上而下 8 条：CORE(3) / CsVx(1) / (Opt.)(1) / Ca(4) / VxCs(1) / CnVn(1) / Context(1) ｜ Bias(1)，
 *   其中 Context 紧邻分叉层，带底另加一条虚线；
 * - Context 处**分叉**为左泳道 Nominal: Case、右泳道 Verbal: Mood → Validation → Illocution；
 * - Bias 是最底一带，**横跨两泳道**，两条汇合边在各自泳道中心 x 处笔直上行 ⇒ 17 节点 / 17 边、单根 DAG。
 *
 * 设计原则：
 * - 坐标全部为 **整数**；设计空间宽 520，生成器只算 y，x 由 role 决定；
 * - 边一律写成「依赖者 → 核心」，生成器在 `to` 端画箭头；
 * - 颜色不在此处出现：所有图形元素只带 class，颜色由站点令牌 `--dg-*` 提供；
 * - 枚举类标签按斜线拆行（Configuration / Affiliation、Aspect…Valence 各占一行），行尾不带斜线。
 */

/** 版式常量（生成器与数据共用，改这里即改全局） */
export const LAYOUT = {
  width: 520,
  topY: 32,
  bottomPad: 20,
  pad: 16,

  spineWidth: 232,
  spineCX: 260,
  laneWidth: 190,
  laneLCX: 126,
  laneRCX: 394,
  wideWidth: 300,

  fontSize: 14,
  lineHeight: 18,
  padY: 8,

  /** 带内节点竖向间距（恰为箭头长度） */
  gap: 28,
  /** 带与带之间（含带标签那一行） */
  bandGap: 40,
  /** 主链末端 → 泳道、泳道末端 → Bias */
  joinGap: 48,
  /** 带标签基线相对带顶的上移量 */
  bandLabelOffset: 18,
  /** 分叉水平段相对 Context 下沿的下移量（须大于 bandLabelOffset，否则压到带底虚线） */
  forkDrop: 32,
  /** 分叉两点相对 Context 中心 x 的偏移 */
  forkOffset: 60,

  arrowLength: 10,
  arrowWidth: 4,
};

/**
 * 组带（自上而下）。同一带内节点竖向堆叠。
 * role: 'spine' | 'left' | 'right' | 'wide'，决定框宽与中线 x。
 * lanes: 泳道带——两条泳道共享起始 y、各自独立堆叠；泳道不画整行虚线，只画侧标。
 */
export const BANDS = [
  { key: 'core', label: 'CORE', role: 'spine', nodes: ['root', 'func', 'ver'] },
  { key: 'csvx', label: 'CsVx', role: 'spine', nodes: ['slotV'] },
  { key: 'opt', label: '(Opt.)', role: 'spine', nodes: ['concat'] },
  { key: 'ca', label: 'Ca', role: 'spine', nodes: ['caFA', 'ext', 'persp', 'ess'] },
  { key: 'vxcs', label: 'VxCs', role: 'spine', nodes: ['slotVII'] },
  { key: 'cnvn', label: 'CnVn', role: 'spine', nodes: ['cnvn'] },
  // Context 紧邻分叉层：带底虚线把主链与两泳道分开；带标签与节点同名，省掉标签文字
  { key: 'ctx', label: 'Context', role: 'spine', nodes: ['ctx'], ruleBottom: true, hideLabel: true },
  {
    key: 'fork',
    lanes: [
      { label: { en: 'Nominal', zh: '名词性' }, role: 'left', nodes: ['case'] },
      { label: { en: 'Verbal', zh: '动词性' }, role: 'right', nodes: ['mood', 'val', 'ill'] },
    ],
  },
  { key: 'bias', label: 'Bias', role: 'wide', nodes: ['bias'], hideLabel: true },
];

/**
 * 节点：lines 决定行数与框高（h = 18 × 行数 + 16）；ja 暂沿用 en。
 */
export const NODES = [
  { id: 'root', lines: { en: ['Root', 'Stem', 'Specification'], zh: ['词根', '词干', '详述'] } },
  { id: 'func', lines: { en: ['Function'], zh: ['功能'] } },
  { id: 'ver', lines: { en: ['Version'], zh: ['版本'] } },
  { id: 'slotV', lines: { en: ['Slot V Affixes'], zh: ['列位 V 词缀群'] } },
  { id: 'concat', lines: { en: ['CONCATENATED FORMATIVE'], zh: ['联构词'] } },
  { id: 'caFA', lines: { en: ['Configuration', 'Affiliation'], zh: ['构型', '系属'] } },
  { id: 'ext', lines: { en: ['Extension'], zh: ['限域'] } },
  { id: 'persp', lines: { en: ['Perspective'], zh: ['视界'] } },
  { id: 'ess', lines: { en: ['Essence'], zh: ['本质'] } },
  { id: 'slotVII', lines: { en: ['Slot VII Affixes'], zh: ['列位 VII 词缀群'] } },
  { id: 'cnvn', lines: { en: ['Aspect', 'Effect', 'Level', 'Phase', 'Valence'], zh: ['时体', '效果', '级别', '相位', '配价'] } },
  { id: 'ctx', lines: { en: ['Context'], zh: ['语境'] } },
  { id: 'case', lines: { en: ['Case'], zh: ['格'] } },
  { id: 'mood', lines: { en: ['Mood'], zh: ['语式'] } },
  { id: 'val', lines: { en: ['Validation'], zh: ['言据'] } },
  { id: 'ill', lines: { en: ['Illocution'], zh: ['语为'] } },
  { id: 'bias', lines: { en: ['Bias'], zh: ['观感'] } },
];

/**
 * 特殊边。主链与泳道内链由生成器按 BANDS 顺序自动生成（相邻即相连），
 * 这里只列两类特殊走线：
 * - fork：泳道起点 → Context，在 Context 下沿 ±forkOffset 处着陆（两支若共用脊柱会重线）；
 * - join：Bias → 泳道末端，在**核心的泳道中心 x** 处笔直上行（Bias 框横跨两泳道）。
 * 边数 = 主链 11 + 泳道内 2 + 此处 4 = 17。
 */
export const SPECIAL_EDGES = [
  { from: 'case', to: 'ctx', fork: 'left' },
  { from: 'mood', to: 'ctx', fork: 'right' },
  { from: 'bias', to: 'case', join: true },
  { from: 'bias', to: 'ill', join: true },
];

/** 图的标题与说明（三语） */
export const CAPTIONS = {
  en: {
    title: 'Scoping Hierarchy of Morphemes Within a Formative',
    note: 'Nodes are semantic categories, not Slots I–X: Slot IV (Vr) bundles Function / Specification / Context, and Slot VI (Ca) bundles Configuration / Affiliation / Extension / Perspective / Essence. Arrows point from the dependent to its head.',
  },
  zh: {
    title: '构形词中词位管辖次序',
    note: '节点为语义范畴，非 Slot I–X 槽位：Slot IV（Vr）打包功能 / 详述 / 语境，Slot VI（Ca）打包构型 / 系属 / 限域 / 视界 / 本质。箭头由依赖者指向核心。',
  },
  ja: {
    title: 'Scoping Hierarchy of Morphemes Within a Formative',
    note: 'Nodes are semantic categories, not Slots I–X: Slot IV (Vr) bundles Function / Specification / Context, and Slot VI (Ca) bundles Configuration / Affiliation / Extension / Perspective / Essence. Arrows point from the dependent to its head.',
  },
};

// 画布高度由生成器按 BANDS 堆叠结果算出，不再手写常量。
