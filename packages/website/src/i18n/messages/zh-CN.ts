export const zh = {
  meta: {
    title: 'text-to-design · 让 AI 直连设计画布，设计与代码双向贯通',
    description:
      'text-to-design 通过 MCP 将 AI 助手接进即时设计、Figma 与 MasterGo：设计模式自动布局画图、图标与 SVG 导入；代码模式锁定只读画布，一键复制引用生成代码。',
    ogTitle: 'text-to-design · 让 AI 直连设计画布',
    ogDescription:
      'MCP 直连即时设计 / Figma / MasterGo：设计模式画图，代码模式只读转码。',
  },

  copy: {
    button: '复制',
    done: '已复制',
    aria: '复制到剪贴板',
  },

  pet: {
    hint: '摸摸我 · 单击复制命令 · 双击画一笔',
    aria: '最小化笔宠物：单击复制 MCP 命令，双击演示画画',
    petMe: '悬停抚摸我',
    copied: '已复制 MCP 命令',
    copyFailed: '复制失败',
    drawing: '正在画画…',
    done: '画好了',
    phases: {
      idle: '待机',
      running: '画画',
      success: '完成',
      error: '报错',
    },
  },

  header: {
    nav: {
      demo: '演示',
      capabilities: '能力',
      platforms: '平台',
      install: '安装',
      faq: '排查',
    },
    navAria: '页面导航',
    langAria: '界面语言',
    repo: '源码仓库',
    download: '下载插件',
    themeTitle: '主题:{mode},点击切换',
    themeAria: '切换主题,当前{mode}',
    theme: { system: '跟随系统', light: '亮色', dark: '暗色' },
  },

  contacts: {
    labels: { qq: 'QQ群' },
    copyTitle: '{label} {value} · 点击复制',
    copyAria: '{label} {value},点击复制',
  },

  hero: {
    badge: 'MCP · 即时设计 / Figma / MasterGo',
    title: '让 AI 直连你的{brand}',
    titleBrand: '设计画布',
    lead: '将 {assistants} 等 AI 助手直连画布：设计模式自动布局画图，代码模式锁定只读一键转码。',
    ctaCopyAi: '复制 AI 安装指令',
    ctaCopied: '已复制，直接发给 AI 即可',
    ctaDownload: '下载插件包',
    scrollCue: '向下看实时演示',
    ctaDocs: '安装说明',
    support: '支持平台',
    service: 'MCP 后台服务 · 一条命令即用',
    copyService: '复制后台服务命令',
    session: 'MCP 会话',
    demoGroup: '演示任务',
    connected: '已连接',
    canvas: '画布预览',
    steps: ['描述', '工具调用', '写入画布'],
    footnote: '由真实 MCP 工具面驱动 · 支持精简 12 工具与完整 60 工具档位',
    replay: '重播',
    assistants: { list: ['豆包', 'DeepSeek', 'WorkBuddy', 'Trae'], sep: '、' },
    demo: {
      card: {
        label: '界面卡片',
        prompt:
          '画一张 360×216 的版本发布卡：自动布局，含状态标签、核心指标与发布按钮。',
        toolLine: 'jsd_batch · 6 步写入 · Auto-Layout',
        badge: 'v2.4 Ready',
        title: 'Release Dashboard',
        subtitle: '自动布局骨架 · 组件已复用',
        metrics: [
          { k: '响应', v: '12ms' },
          { k: '成功率', v: '99.9%' },
        ],
        button: '立即发布',
        layers: [
          { type: 'FRAME', name: 'ReleaseCard', dot: 'frame' },
          { type: 'TEXT', name: 'Headline', dot: 'text' },
          { type: 'FRAME', name: 'MetricsRow', dot: 'frame' },
          { type: 'COMPONENT', name: 'PrimaryButton', dot: 'component' },
        ],
      },
      chart: {
        label: '矢量图表',
        prompt: '将 1–6 月增长数据算成无损矢量 SVG 图表并导入画布，标注峰值。',
        toolLine: 'jsd_create_svg · 矢量路径已导入',
        axisTitle: '月度增长趋势',
        peak: '+38.4%',
        months: ['1月', '2月', '3月', '4月', '5月', '6月'],
        layers: [
          { type: 'FRAME', name: 'AnalyticsCard', dot: 'frame' },
          { type: 'VECTOR', name: 'AreaCurve.svg', dot: 'vector' },
          { type: 'VECTOR', name: 'BarsGroup', dot: 'vector' },
          { type: 'TEXT', name: 'PeakCallout', dot: 'text' },
        ],
      },
      code: {
        label: '代码交接',
        prompt:
          '切到代码模式，按选中的 ReleaseCard 引用生成 React / Solid 组件代码。',
        toolLine: 'jsd_copy → jsd://node/12:4?mode=code',
        guardLabel: '画布已锁只读',
        refUrl: 'jsd://node/12:4?v=1&mode=code&roles=frontend',
        codeLines: [
          '<Card class="flex flex-col gap-3 rounded-xl p-4">',
          '  <Badge tone="success">v2.4 Ready</Badge>',
          '  <Metrics latency="12ms" uptime="99.9%" />',
          '  <Button variant="primary">立即发布</Button>',
          '</Card>',
        ],
        layers: [
          { type: 'FRAME', name: 'ReleaseCard (只读)', dot: 'frame' },
          { type: 'COMPONENT', name: 'PrimaryButton', dot: 'component' },
        ],
      },
    },
    studio: {
      file: 'Workspace / Release-v2',
      layers: '图层',
      inspector: '属性',
      aiCursor: 'AI · MCP',
    },
  },

  demoSection: {
    index: '01 / 实时演示',
    title: '看 AI 在画布上直接动手',
    lead: '自然语言描述需求，经 MCP 工具面实时写入图层、矢量图表或切换只读代码模式。',
    highlights: [
      {
        title: '设计 / 代码双模式',
        body: '设计模式完整读写；代码模式自动锁定画布只读，一键复制 jsd:// 引用转码。',
      },
      {
        title: '精简 12 工具 · 批量编排',
        body: '默认 compact 档大幅省上下文，jsd_batch 串行执行多步自动布局与样式修改。',
      },
      {
        title: '三平台原生能力',
        body: '即时设计、Figma、MasterGo 分别构建，自动探测变量、组件属性与变体集能力。',
      },
    ],
  },

  capabilities: {
    index: '02 / 核心能力',
    title: '为真实设计工作流而造',
    lead: '不是玩具级画图脚本，而是一套面向生产环境的画布工程桥梁——兼顾设计创作、只读转码与低上下文开销。',
    modeCard: {
      eyebrow: '双向工作流',
      title: '设计模式与代码模式',
      body: '在插件面板一键切换：设计模式完整读写画布；代码模式自动开启画布只读守卫，屏蔽一切写操作，并生成紧凑的 jsd:// 节点引用供 AI 生成前后端代码。',
      designTab: '设计模式',
      codeTab: '代码模式',
      designStatus: '读写已开启 · 可创建/改样式/排版',
      codeStatus: '画布已锁只读 · 拦截所有写入请求',
      designAction: 'jsd_batch({ calls: [create_frame, set_layout] })',
      codeAction:
        'jsd://node/12%3A4?v=1&mode=code&roles=frontend&skill=design-to-code',
    },
    profileCard: {
      eyebrow: '低上下文开销',
      title: '精简 12 工具 · 兼容 60 工具',
      body: '默认 compact 档仅暴露 12 个核心工具，通过 jsd_describe_tools 按需查询参数并经 jsd_batch 串行编排，大幅节省模型上下文。',
      compactLabel: '默认精简档',
      fullLabel: '完整兼容档',
    },
    layersCard: {
      eyebrow: '原生创作与导入',
      title: '自动布局、图标与矢量图表',
      body: '默认自动布局骨架、组件与变量复用；内置 Iconify / Lucide 图标检索、无损 SVG 导入与 HTML 转设计稿。',
      layers: [
        { type: 'FRAME', name: 'HeroCard · Auto-Layout', dot: 'frame' },
        {
          type: 'COMPONENT',
          name: 'PrimaryButton / Default',
          dot: 'component',
        },
        { type: 'VECTOR', name: 'RevenueChart.svg', dot: 'vector' },
        { type: 'TEXT', name: 'Headline · 24px SemiBold', dot: 'text' },
      ],
    },
    panelCard: {
      eyebrow: 'Solid 2 插件面板',
      title: '悬浮宠物与实时日志',
      body: '支持收起为不挡画布的悬浮宠物（单击即可复制选中图层），内置能力矩阵、实时日志抽屉、相机锁与亮暗主题。',
      tags: ['悬浮宠物', '实时日志', '相机锁', '中英切换'],
    },
    daemonCard: {
      eyebrow: '常驻架构',
      title: '多会话共享本地守护进程',
      body: '所有 AI 客户端通过轻量 shim 复用同一常驻 daemon，支持升级自动替换、CLI 批跑（exec calls.json）与系统开机自启。',
      nodes: ['AI 会话', 'HTTP :47820', 'Daemon', 'WS :47812', '设计插件'],
    },
  },

  platforms: {
    index: '03 / 平台支持',
    title: '三个平台，同一套体验',
    lead: '按平台分别构建自包含产物，运行时自动探测平台能力与特有操作，按需导入对应 manifest 即可连接。',
    tablistAria: '设计软件平台',
    stepsTitle: '{name} 导入步骤',
    manifestLabel: 'manifest 路径',
    copyManifest: '复制 manifest 路径',
    mastergoNote: '莫高设计以「上传插件」形态接入，选中的是同一份 manifest。',
    beforeLabel: '导入前：获取插件包',
    beforeItems: [
      '从 GitHub Releases 下载 text-to-design-ui 压缩包并解压（或 npm pack text-to-design-ui）',
      '解压后目录内已含三平台产物，只需定位到当前平台那份 manifest',
    ],
    goReleases: '前往 Releases',
    capabilitiesLabel: '平台能力面',
    items: {
      jsdesign: {
        name: '即时设计',
        chips: [
          '自动布局',
          '本地样式枚举',
          '组件与实例',
          'SVG / 图标',
          '只读组件事实',
        ],
        steps: [
          '打开即时设计客户端，左侧栏点「插件」',
          '选择「导入」，指向本地 ~/text-to-design-plugin/dist/jsdesign/manifest.json',
          '回到画布运行插件，面板显示「已连接」后重启 AI 会话即可',
        ],
        extra:
          '完整覆盖核心画布读写、自动布局、样式创建与同步枚举、SVG/图标导入及多格式导出。',
      },
      figma: {
        name: 'Figma',
        chips: [
          '变量读写与绑定',
          '组件属性定义',
          '原位变体合并',
          '本地样式',
          '跨页文档读取',
        ],
        steps: [
          '菜单 Plugins → Development → Import plugin from manifest',
          '选择本地 ~/text-to-design-plugin/dist/figma/manifest.json',
          '运行插件，面板显示「已连接」后重启 AI 会话即可',
        ],
        extra:
          '除核心能力外，完整支持变量与样式绑定、组件属性定义与设值、原位变体合并（经 jsd_platform_op）。',
      },
      mastergo: {
        name: '莫高设计',
        chips: [
          '变量读写与绑定',
          '集合级变体管理',
          '组件属性管理',
          '8 类本地样式',
          '原位变体合并',
        ],
        steps: [
          '打开莫高设计客户端，进入「插件」→「开发者模式」',
          '点「创建 / 添加插件」，上传本地 ~/text-to-design-plugin/dist/mastergo/manifest.json',
          '运行插件，面板显示「已连接」后重启 AI 会话即可',
        ],
        extra:
          '除核心能力外，支持变量读写、组件属性管理以及集合级变体维度增删改（经 jsd_platform_op）。',
      },
    },
  },

  install: {
    index: '02 / 快速开始',
    title: '两步接入画布',
    lead: '第一步把安装指令发给 AI，自动注册 MCP 并把插件包下载到本地；第二步在设计软件中导入本地 manifest 并重启 AI 会话。',
    stepLabel: 'step {n}',
    steps: [
      {
        title: '1. 发给 AI：注册 MCP 并下载插件到本地',
        body: '复制下方提示词发给 AI 助手，它会自动注册服务并将插件包解压到 ~/text-to-design-plugin（也可从 GitHub Releases 手动下载解压）。',
      },
      {
        title: '2. 导入本地插件并连接画布',
        body: '下载完成后，按你使用的设计软件导入对应 manifest.json，运行显示「已连接」后重启 AI 会话调用 jsd_ping 即可。',
      },
      {
        title: '重启 AI 会话',
        body: '让 AI 调用 jsd_ping 探测当前平台能力，通了即可开始创作或转码。',
      },
    ],
    promptLabel: '复制给 AI 的一键安装提示词',
    copyPrompt: '复制完整安装提示词',
    prompt: `请帮我完整安装 text-to-design，并按步骤汇报进度：

1. 注册 MCP 服务：用你工具原生的方式注册一个 stdio MCP server，
   命令 npx -y text-to-design-mcp@latest。

2. 验证后台服务能启动：
   timeout 5 npx -y text-to-design-mcp@latest
   预期输出含 "shim" 或 "daemon"。

3. 下载并解压设计软件插件到用户目录：
   cd ~ && npm pack text-to-design-ui
   mkdir -p text-to-design-plugin
   tar -xzf text-to-design-ui-*.tgz -C text-to-design-plugin --strip-components=1
   （也可直接从 GitHub Releases 下载 text-to-design-ui-v*.zip 解压）

4. 告知我剩余两步手动操作：
   - 在设计软件中导入对应平台的 manifest：
     * 即时设计：插件 → 导入 → ~/text-to-design-plugin/dist/jsdesign/manifest.json
     * Figma：Plugins → Development → Import plugin from manifest → ~/text-to-design-plugin/dist/figma/manifest.json
     * MasterGo：插件 → 开发者模式 → 创建/添加插件 → ~/text-to-design-plugin/dist/mastergo/manifest.json
     运行插件，面板显示「已连接」即就绪
   - 重启 AI 会话，调用 jsd_ping 验证连通`,
    whereLabel: '或手动下载插件包：',
  },

  footer: {
    blurb:
      'AI 助手 × 设计画布的本地 MCP 桥梁。MIT 开源协议，服务端与三平台插件源码均公开在仓库中。',
    resources: '文档与资源',
    links: {
      releases: '插件下载 / Releases',
      repo: 'GitHub 仓库',
      tools: 'MCP 工具清单',
      readme: '完整使用文档',
    },
    distribution: '分发与端口',
    distributionItems: [
      'text-to-design-mcp（后台服务）',
      'text-to-design-ui（三平台插件）',
      'WS :47812 / HTTP :47820',
    ],
    contact: '联系我们',
    copyContact: '复制{label}',
    contactNote: '加群备注「text-to-design」，问题优先在仓库 Issue 留档。',
    contactItems: {
      github: '好用就给个 Star ⭐ 吧',
      feedback: '发现 Bug 或有脑洞？提个 Issue',
      xhs: '小红书蹲更新，顺便夸夸作者',
      qqTip: 'QQ 群 {qq} · 催更/吐槽点我复制',
      qqCopied: '已复制 QQ 群号 {qq}，速来催更！',
      coffeeTip: '开源不易，请作者喝杯咖啡 ☕',
      coffeeQrLabel: '微信赞赏二维码',
    },
  },
};

export type Messages = typeof zh;
