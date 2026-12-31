(() => {
  const I18N = {
    zh: {
      'brand.title': '工程蓝图产品页',
      'nav.value': '核心价值',
      'nav.arch': '运行机制',
      'nav.prompt': 'AI 接入',
      'hero.title': '让能力像独立细胞一样运行、隔离并持续进化',
      'hero.lead': '不靠冗长说明书祈祷模型不跑偏，也不向用户展示无关的内部测试计数。直接讲清用户为什么需要它、用上之后立刻省去什么麻烦。',
      'hero.ctaPrimary': '复制 AI 接入指令',
      'hero.ctaSecondary': '查看运行架构',
      'v1.t': '跨宿主一致执行',
      'v1.d': '同一套脚本、规则与门禁，换工具也不走样。',
      'v2.t': '极简入口按需读取',
      'v2.d': '常驻描述保持克制，重细节全部留在独立域内。',
      'v3.t': '零依赖离线秒开',
      'v3.d': '不拉外部字体或 CDN，克隆即可在任意环境打开。',
      'arch.title': '纯矢量架构蓝图与交互链路',
      'tab.execute': '01 隔离执行',
      'tab.grow': '02 规则沉淀',
      'tab.heal': '03 巡检自愈',
      'panel.execute': '所有代码、缓存与检查点隔离在细胞独立目录中，绝不污染用户业务工作区。',
      'panel.grow': '踩过的坑沉淀为经验文档与可回滚规则，变更通过验收门禁后自动生效。',
      'panel.heal': '周期心跳自动核验宿主入口与运行依赖，发现漂移后在受控范围内自愈。',
      'prompt.title': '一句话交给你的 AI Agent 启动',
      'prompt.body': '请阅读本项目 README 与设计规范，帮我在本地初始化并验收一个零外部依赖、支持浅深双色与中英双语的 A2 蓝图静态产品页。',
      'prompt.copy': '复制指令',
      'prompt.copied': '已复制',
      'footer.note': 'Zero-CDN · Pure Vector · Swiss Engineering Blueprint A2'
    },
    en: {
      'brand.title': 'Blueprint Product Page',
      'nav.value': 'Value',
      'nav.arch': 'Architecture',
      'nav.prompt': 'AI Prompt',
      'hero.title': 'Run, Isolate, and Evolve Skills Like Independent Cells',
      'hero.lead': 'Lead with tangible user outcomes rather than bloated prompt manuals or internal vanity counters. Show why it matters and what breaks without it.',
      'hero.ctaPrimary': 'Copy AI Prompt',
      'hero.ctaSecondary': 'Inspect Architecture',
      'v1.t': 'Zero-Drift Across Harnesses',
      'v1.d': 'Shared scripts, rules, and gates run identically across every AI client.',
      'v2.t': 'Thin Entry, On-Demand Depth',
      'v2.d': 'Keep the registered skill entry short while loading heavy guides only when invoked.',
      'v3.t': 'Zero-CDN Instant Load',
      'v3.d': 'No external fonts or CDNs—renders cleanly offline and on any GitHub Pages host.',
      'arch.title': 'Pure-Vector Blueprint & Operating Loop',
      'tab.execute': '01 Isolated Execution',
      'tab.grow': '02 Reversible Growth',
      'tab.heal': '03 Heartbeat Self-Heal',
      'panel.execute': 'Scripts, caches, and checkpoints live inside the skill cell, leaving user projects untouched.',
      'panel.grow': 'Lessons become versioned knowledge and reversible rules validated by automated checks.',
      'panel.heal': 'Scheduled heartbeats detect drift in host bindings or runtimes and recover cleanly.',
      'prompt.title': 'Launch With a Single AI-Native Prompt',
      'prompt.body': 'Read this repository README and blueprint specification, then scaffold and verify a zero-CDN bilingual light/dark A2 static product site locally.',
      'prompt.copy': 'Copy Prompt',
      'prompt.copied': 'Copied',
      'footer.note': 'Zero-CDN · Pure Vector · Swiss Engineering Blueprint A2'
    }
  };

  const params = new URLSearchParams(window.location.search);
  let lang = params.get('lang') === 'en' ? 'en' : 'zh';
  let theme = params.get('theme') === 'dark' ? 'dark' : 'light';
  let activeTab = 'execute';

  const root = document.documentElement;
  const langBtn = document.getElementById('lang-toggle');
  const themeBtn = document.getElementById('theme-toggle');
  const tabDesc = document.getElementById('tab-desc');
  const copyBtn = document.getElementById('copy-prompt');
  const promptEl = document.getElementById('prompt-text');

  function applyTheme(nextTheme) {
    theme = nextTheme === 'dark' ? 'dark' : 'light';
    root.setAttribute('data-theme', theme);
    if (themeBtn) themeBtn.textContent = theme === 'dark' ? 'LIGHT' : 'DARK';
  }

  function applyLang(nextLang) {
    lang = nextLang;
    root.lang = lang === 'zh' ? 'zh-CN' : 'en';
    const dict = I18N[lang];
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.textContent = dict[key];
    });
    if (tabDesc && dict[`panel.${activeTab}`]) {
      tabDesc.textContent = dict[`panel.${activeTab}`];
    }
    if (langBtn) langBtn.textContent = lang === 'zh' ? 'EN' : '中文';
  }

  if (langBtn) {
    langBtn.addEventListener('click', () => applyLang(lang === 'zh' ? 'en' : 'zh'));
  }

  if (themeBtn) {
    themeBtn.addEventListener('click', () => applyTheme(theme === 'dark' ? 'light' : 'dark'));
  }

  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.getAttribute('data-tab') || 'execute';
      document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === btn));
      const dict = I18N[lang];
      if (tabDesc && dict[`panel.${activeTab}`]) {
        tabDesc.textContent = dict[`panel.${activeTab}`];
      }
    });
  });

  if (copyBtn && promptEl) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(promptEl.textContent || '');
        copyBtn.textContent = I18N[lang]['prompt.copied'];
        setTimeout(() => { copyBtn.textContent = I18N[lang]['prompt.copy']; }, 1600);
      } catch {
        copyBtn.textContent = I18N[lang]['prompt.copied'];
      }
    });
  }
  applyTheme(theme);
  applyLang(lang);
})();
