export const PRESETS = {
  handout: {
    id: 'handout',
    label: '课程讲义与复习资料',
    docNoun: '课程讲义与复习资料',
    defaultPureChineseIds: true,
    defaultColorTags: true,
    defaultOnePageUnits: true,
    defaultDedup: true,
    defaultCheckMath: true,
    defaultPngOnly: false,
    defaultBannedTerms: [
      'S级', 'A级', 'B级', 'C级', 'X级',
      'S 级', 'A 级', 'B 级', 'C 级', 'X 级',
      '撞库', '绝杀', '逆袭', '秒杀', '母题', '骨架', '套路', '硬核', '实锤', '雷区'
    ],
    numberingExamples: '模块01、例题01、方法01、计算01、概念01、简答01、填空01、选择01、判断01、图01'
  },
  paper: {
    id: 'paper',
    label: '学术论文与研究报告',
    docNoun: '学术论文与研究报告材料',
    defaultPureChineseIds: false,
    defaultColorTags: false,
    defaultOnePageUnits: false,
    defaultDedup: false,
    defaultCheckMath: true,
    defaultPngOnly: false,
    defaultBannedTerms: [],
    numberingExamples: '第1章 / 1.1 / 1.1.1、表1、图1、式(1)'
  },
  spec: {
    id: 'spec',
    label: '项目说明与技术方案',
    docNoun: '项目说明与技术方案材料',
    defaultPureChineseIds: false,
    defaultColorTags: true,
    defaultOnePageUnits: false,
    defaultDedup: false,
    defaultCheckMath: false,
    defaultPngOnly: false,
    defaultBannedTerms: [],
    numberingExamples: '第1节 / 1.1、表1、图1、里程碑01'
  },
  general: {
    id: 'general',
    label: '通用纯白正式文档',
    docNoun: '文档材料',
    defaultPureChineseIds: false,
    defaultColorTags: true,
    defaultOnePageUnits: false,
    defaultDedup: false,
    defaultCheckMath: true,
    defaultPngOnly: false,
    defaultBannedTerms: [],
    numberingExamples: '一、1.1、表1、图1'
  }
};

export function listPresets() {
  return Object.values(PRESETS).map(p => ({
    id: p.id,
    label: p.label,
    defaultPureChineseIds: p.defaultPureChineseIds,
    defaultColorTags: p.defaultColorTags,
    defaultOnePageUnits: p.defaultOnePageUnits
  }));
}

export function loadPreset(presetId = 'general') {
  const key = String(presetId || 'general').trim();
  const found = PRESETS[key];
  if (!found) {
    throw new Error(`Unknown preset "${key}". Valid presets: ${Object.keys(PRESETS).join(', ')}`);
  }
  return found;
}

export function buildGeminiPrompt({
  preset = 'general',
  title = '',
  pureChineseIds,
  colorTags,
  onePageUnits,
  dedup,
  stripHeadersAndMeta = true,
  extraInstructions = ''
} = {}) {
  const cfg = loadPreset(preset);
  const usePureCn = typeof pureChineseIds === 'boolean' ? pureChineseIds : cfg.defaultPureChineseIds;
  const useColors = typeof colorTags === 'boolean' ? colorTags : cfg.defaultColorTags;
  const useOnePage = typeof onePageUnits === 'boolean' ? onePageUnits : cfg.defaultOnePageUnits;
  const useDedup = typeof dedup === 'boolean' ? dedup : cfg.defaultDedup;

  const titlePrefix = title ? `《${title}》` : '';
  const dedupClause = useDedup ? '，去重合并重合条目' : '';

  const lines = [
    `请解压并整合我上传的${titlePrefix}${cfg.docNoun}压缩包，静默完成排版并直接回传定稿 .docx 和 .pdf（跳过包内的 00-GEMINI-TASK-BRIEF.md 等任务说明/元文件${dedupClause}，完整保留全部正文、表格、图表与公式）：`,
    '',
    '页面与字体：A4 竖版，全篇纯白无底纹（禁止任何彩色底块、灰底引用框或表格背景填充）；中文宋体（PDF 用思源宋体），西文与数字 Times New Roman；公式使用原生格式（DOCX 用 OMML，PDF 用 MathML），表格统一采用黑白三线表并合理分配列宽。'
  ];

  if (cfg.id === 'paper') {
    lines.push(
      '结构与首尾：按正式学术文档编排题目、摘要、关键词、正文层级、图表题注与参考文献；禁止添加无关使用说明框或过程批注；全篇去除花哨页眉，页脚居中保留页码（第 X 页 / 共 Y 页）。'
    );
  } else if (stripHeadersAndMeta) {
    lines.push(
      '精简首尾：首页仅保留主标题，删除副标题、元信息、定位/使用说明/勘误提示框，以及全篇页眉，仅保留页脚居中页码（第 X 页 / 共 Y 页）。'
    );
  }

  const numberingParts = [];
  if (usePureCn) {
    numberingParts.push(
      `将正文和表格中的所有英文/代码式编号（包括紧邻汉字的编号与路径）统一替换为“中文+数字”（如：${cfg.numberingExamples}等）`
    );
  } else if (cfg.id === 'paper') {
    numberingParts.push(
      `章节与图表采用统一学术编号（${cfg.numberingExamples}），保留规范的英文专业术语、模型名、DOI 与参考文献引文，不改写原始技术名词`
    );
  } else if (cfg.id === 'spec') {
    numberingParts.push(
      `章节与表格编号保持层级清晰（${cfg.numberingExamples}），保留必要的接口名、路径、命令与技术参数原文，不破坏等宽技术标识`
    );
  } else {
    numberingParts.push(`全篇层级与图表编号保持前后一致（${cfg.numberingExamples}）`);
  }

  if (useColors) {
    numberingParts.push(
      '凡带有颜色括号标注（如 (红)/(蓝)/(黑)）的标签，删除括号并直接将对应文字设为深红、深蓝或纯黑字体（不加底纹）'
    );
  } else {
    numberingParts.push('正文与表格统一采用纯黑墨色（除必要的超链接或图内配色外不加额外彩色底纹）');
  }
  lines.push(`编号与着色：${numberingParts.join('；')}。`);

  if (useOnePage) {
    lines.push(
      '分页与插图：大题/独立专题单元严格“一页一单元”，不得溢出至下一页；短小条目与子题逐条整体绑定，绝不跨页截断。插图按原始宽高比与单页密度调控尺寸，相邻同级总览图采用双图并排等高居中，兼顾美观与分页完整。'
    );
  } else if (cfg.id === 'paper') {
    lines.push(
      '分页与插图：禁止标题孤立在页底，图/表与其题注严格绑定在同一页，三线表不随意跨页撕裂（长表续页须重复表头）；插图按原始宽高比居中排版，字号与线条清晰可读。'
    );
  } else {
    lines.push(
      '分页与插图：禁止孤行标题与表格截断（长表续页自动重复表头），独立小节与图表题注整体绑定不跨页撕裂；插图保持原始宽高比居中排版，相邻同级对比图可双图等高并排。'
    );
  }

  if (extraInstructions && extraInstructions.trim()) {
    lines.push(`补充要求：${extraInstructions.trim()}`);
  }

  const checkItems = [];
  if (usePureCn) checkItems.push('无英文残留编号');
  if (useColors) checkItems.push('无颜色括号残留');
  checkItems.push('无跨页截断与断图');
  lines.push(`交付方式：完成后自行核验${checkItems.join('、')}，静默回传最终 .docx 和 .pdf，无需汇报过程。`);

  return lines.join('\n');
}

export function renderTaskBriefMarkdown({
  preset = 'general',
  title = '未命名文档',
  mdFiles = [],
  figureFiles = [],
  jsonFiles = [],
  pureChineseIds,
  colorTags,
  onePageUnits,
  dedup,
  stripHeadersAndMeta = true,
  extraInstructions = ''
} = {}) {
  const cfg = loadPreset(preset);
  const prompt = buildGeminiPrompt({
    preset: cfg.id,
    title,
    pureChineseIds,
    colorTags,
    onePageUnits,
    dedup,
    stripHeadersAndMeta,
    extraInstructions
  });
  const useColors = typeof colorTags === 'boolean' ? colorTags : cfg.defaultColorTags;

  const lines = [
    `# ${title} — Gemini 任务模式「一份两式（.docx + .pdf）」排版输入包`,
    '',
    `- 文体预设：\`${cfg.id}\`（${cfg.label}）`,
    `- 正文模块：**${mdFiles.length} 份**${mdFiles.length ? `（${mdFiles.map(f => `\`${f}\``).join('、')}）` : ''}`,
    `- 配图资源：**${figureFiles.length} 张**${jsonFiles.length ? ` · 结构化附表：**${jsonFiles.length} 份**` : ''}`,
    `- 版面契约：A4 竖版纯白无底纹、黑白三线表、原生公式（DOCX OMML / PDF MathML）${useColors ? '；`(红)/(蓝)/(黑)` 标签去括号直染深红/深蓝/纯黑字色' : ''}`,
    '',
    '## 一键复制给 Gemini 任务模式的「一份两式」排版提示词',
    '',
    '```text',
    prompt,
    '```',
    ''
  ];

  return { briefMarkdown: lines.join('\n'), prompt };
}
