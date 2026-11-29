import type { Messages } from './zh-CN';

export const en = {
  meta: {
    title: 'text-to-design · Connect AI directly to your design canvas',
    description:
      'text-to-design bridges AI assistants to jsDesign, Figma, and MasterGo via MCP: draw with auto-layout in Design Mode, or lock the canvas read-only in Code Mode for design-to-code handoff.',
    ogTitle: 'text-to-design · Connect AI directly to your design canvas',
    ogDescription:
      'Local MCP bridge for jsDesign, Figma, and MasterGo. Design Mode for creation; Code Mode for read-only handoff.',
  },

  copy: {
    button: 'Copy',
    done: 'Copied',
    aria: 'Copy to clipboard',
  },

  pet: {
    hint: 'Pet me · Click to copy MCP cmd · Double-click to draw',
    aria: 'Floating pen pet: click to copy MCP command, double-click to draw',
    petMe: 'Hover to pet me',
    copied: 'MCP command copied',
    copyFailed: 'Copy failed',
    drawing: 'Drawing…',
    done: 'Done!',
    phases: {
      idle: 'Idle',
      running: 'Draw',
      success: 'Done',
      error: 'Error',
    },
  },

  header: {
    nav: {
      demo: 'Demo',
      capabilities: 'Capabilities',
      platforms: 'Platforms',
      install: 'Install',
      faq: 'Troubleshooting',
    },
    navAria: 'Page navigation',
    langAria: 'Interface language',
    repo: 'GitHub',
    download: 'Get plugin',
    themeTitle: 'Theme: {mode} — click to switch',
    themeAria: 'Switch theme, currently {mode}',
    theme: { system: 'System', light: 'Light', dark: 'Dark' },
  },

  contacts: {
    labels: { qq: 'QQ group' },
    copyTitle: '{label} {value} · click to copy',
    copyAria: '{label} {value}, click to copy',
  },

  hero: {
    badge: 'MCP · jsDesign / Figma / MasterGo',
    title: 'Wire AI directly into your {brand}',
    titleBrand: 'design canvas',
    lead: 'Connect {assistants} directly to your canvas: auto-layout creation in Design Mode, read-only handoff in Code Mode.',
    ctaCopyAi: 'Copy AI install prompt',
    ctaCopied: 'Copied, paste to your AI',
    ctaDownload: 'Download plugin',
    scrollCue: 'Scroll for live demo',
    ctaDocs: 'Read docs',
    support: 'Supports',
    service: 'MCP daemon · one command',
    copyService: 'Copy MCP command',
    session: 'MCP session',
    demoGroup: 'Demo tasks',
    connected: 'Connected',
    canvas: 'Canvas',
    steps: ['Prompt', 'Tool call', 'On canvas'],
    footnote:
      'Powered by the live MCP tool surface · 12 compact or 60 full tools',
    replay: 'Replay',
    assistants: { list: ['Claude Code', 'opencode', 'Cursor'], sep: ', ' },
    demo: {
      card: {
        label: 'UI Card',
        prompt:
          'Draw a 360×216 release card with auto-layout: status pill, key metrics, and primary CTA.',
        toolLine: 'jsd_batch · 6 steps · Auto-Layout',
        badge: 'v2.4 Ready',
        title: 'Release Dashboard',
        subtitle: 'Auto-layout frame · reused tokens',
        metrics: [
          { k: 'Latency', v: '12ms' },
          { k: 'Uptime', v: '99.9%' },
        ],
        button: 'Publish now',
        layers: [
          { type: 'FRAME', name: 'ReleaseCard', dot: 'frame' },
          { type: 'TEXT', name: 'Headline', dot: 'text' },
          { type: 'FRAME', name: 'MetricsRow', dot: 'frame' },
          { type: 'COMPONENT', name: 'PrimaryButton', dot: 'component' },
        ],
      },
      chart: {
        label: 'SVG Chart',
        prompt:
          'Generate a lossless vector SVG chart for Jan–Jun growth and import it onto the canvas.',
        toolLine: 'jsd_create_svg · vector paths imported',
        axisTitle: 'Monthly growth',
        peak: '+38.4%',
        months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
        layers: [
          { type: 'FRAME', name: 'AnalyticsCard', dot: 'frame' },
          { type: 'VECTOR', name: 'AreaCurve.svg', dot: 'vector' },
          { type: 'VECTOR', name: 'BarsGroup', dot: 'vector' },
          { type: 'TEXT', name: 'PeakCallout', dot: 'text' },
        ],
      },
      code: {
        label: 'Code Handoff',
        prompt:
          'Switch to Code Mode and generate a clean component from the selected ReleaseCard reference.',
        toolLine: 'jsd_copy → jsd://node/12:4?mode=code',
        guardLabel: 'Canvas Read-Only',
        refUrl: 'jsd://node/12:4?v=1&mode=code&roles=frontend',
        codeLines: [
          '<Card class="flex flex-col gap-3 rounded-xl p-4">',
          '  <Badge tone="success">v2.4 Ready</Badge>',
          '  <Metrics latency="12ms" uptime="99.9%" />',
          '  <Button variant="primary">Publish now</Button>',
          '</Card>',
        ],
        layers: [
          { type: 'FRAME', name: 'ReleaseCard (locked)', dot: 'frame' },
          { type: 'COMPONENT', name: 'PrimaryButton', dot: 'component' },
        ],
      },
    },
    studio: {
      file: 'Workspace / Release-v2',
      layers: 'Layers',
      inspector: 'Inspector',
      aiCursor: 'AI · MCP',
    },
  },

  demoSection: {
    index: '01 / Live Demo',
    title: 'Watch AI work directly on canvas',
    lead: 'Describe what you need in plain language — MCP writes layers, vector charts, or switches to read-only Code Mode.',
    highlights: [
      {
        title: 'Design & Code Modes',
        body: 'Full canvas read/write in Design Mode; read-only guard in Code Mode with one-click jsd:// copy.',
      },
      {
        title: '12 Compact Tools · Batching',
        body: 'Lean default profile saves context while jsd_batch chains multi-step auto-layout and styling edits.',
      },
      {
        title: 'Native Multi-Platform',
        body: 'Dedicated builds for jsDesign, Figma, and MasterGo with live variable, property, and variant detection.',
      },
    ],
  },

  capabilities: {
    index: '02 / Capabilities',
    title: 'Engineered for real design workflows',
    lead: 'Not a toy drawing script — a production bridge combining layout-first creation, read-only code handoff, and lean context budgets.',
    modeCard: {
      eyebrow: 'Two-way workflow',
      title: 'Design Mode & Code Mode',
      body: 'Switch right inside the plugin panel: Design Mode grants full canvas read/write; Code Mode enables the read-only canvas guard and copies compact jsd:// node references for frontend/backend code generation.',
      designTab: 'Design Mode',
      codeTab: 'Code Mode',
      designStatus: 'Read/Write active · create, style & layout',
      codeStatus: 'Read-only guard active · all writes blocked',
      designAction: 'jsd_batch({ calls: [create_frame, set_layout] })',
      codeAction:
        'jsd://node/12%3A4?v=1&mode=code&roles=frontend&skill=design-to-code',
    },
    profileCard: {
      eyebrow: 'Lean context',
      title: '12 compact · 60 full tools',
      body: 'The default compact profile exposes 12 core tools, discovers schemas on demand via jsd_describe_tools, and chains edits in jsd_batch.',
      compactLabel: 'Default compact',
      fullLabel: 'Full compat',
    },
    layersCard: {
      eyebrow: 'Native creation',
      title: 'Auto-layout, icons & SVG',
      body: 'Auto-layout by default, design-system asset reuse, Iconify / Lucide icon search, lossless SVG charts, and HTML-to-design import.',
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
      eyebrow: 'Solid 2 panel',
      title: 'Floating pet & live logs',
      body: 'Minimize into a non-intrusive floating pet (click to copy selection), with live capability matrix, log drawer, camera lock, and light/dark themes.',
      tags: ['Floating pet', 'Live logs', 'Camera lock', 'EN / ZH'],
    },
    daemonCard: {
      eyebrow: 'Resident daemon',
      title: 'Shared local bridge across sessions',
      body: 'Multiple AI sessions share one background daemon via lightweight shims, with auto-upgrade replacement, CLI batch exec, and OS startup service.',
      nodes: ['AI Sessions', 'HTTP :47820', 'Daemon', 'WS :47812', 'Plugin'],
    },
  },

  platforms: {
    index: '03 / Platforms',
    title: 'Three platforms, one workflow',
    lead: 'Self-contained builds per design tool with live runtime capability detection. Pick your platform and import its manifest.',
    tablistAria: 'Design platforms',
    stepsTitle: '{name} import steps',
    manifestLabel: 'manifest path',
    copyManifest: 'Copy manifest path',
    mastergoNote:
      'MasterGo imports via plugin upload using the same manifest file.',
    beforeLabel: 'Before importing: get the plugin',
    beforeItems: [
      'Download text-to-design-ui from GitHub Releases and unzip (or run npm pack text-to-design-ui)',
      'The archive includes all three platform builds — select the manifest for your tool',
    ],
    goReleases: 'Open Releases',
    capabilitiesLabel: 'Platform capabilities',
    items: {
      jsdesign: {
        name: 'jsDesign',
        chips: [
          'Auto-layout',
          'Style enumeration',
          'Components',
          'SVG & icons',
          'Component facts',
        ],
        steps: [
          'Open jsDesign and click “Plugins” in the left rail',
          'Choose “Import” and select ~/text-to-design-plugin/dist/jsdesign/manifest.json',
          'Run the plugin until it shows “Connected”, then restart your AI session',
        ],
        extra:
          'Full core canvas surface: node read/write, auto-layout, style creation & sync enumeration, SVG/icon import, and multi-format export.',
      },
      figma: {
        name: 'Figma',
        chips: [
          'Variables R/W',
          'Component props',
          'In-place variants',
          'Local styles',
          'Cross-page read',
        ],
        steps: [
          'Menu Plugins → Development → Import plugin from manifest',
          'Select ~/text-to-design-plugin/dist/figma/manifest.json',
          'Run the plugin until it shows “Connected”, then restart your AI session',
        ],
        extra:
          'Full core surface plus variables & style bindings, component property definitions, and in-place variant sets via jsd_platform_op.',
      },
      mastergo: {
        name: 'MasterGo',
        chips: [
          'Variables R/W',
          'Set-level variants',
          'Component props',
          '8 style kinds',
          'In-place variants',
        ],
        steps: [
          'Open MasterGo and go to “Plugins” → “Developer mode”',
          'Click “Create / add plugin” and upload ~/text-to-design-plugin/dist/mastergo/manifest.json',
          'Run the plugin until it shows “Connected”, then restart your AI session',
        ],
        extra:
          'Full core surface plus variables R/W, component property management, and native set-level variant operations via jsd_platform_op.',
      },
    },
  },

  install: {
    index: '02 / Quick Start',
    title: 'Connect in two steps',
    lead: 'First let your AI register MCP and download the plugin locally; then import the local manifest in your design tool and restart the AI session.',
    stepLabel: 'step {n}',
    steps: [
      {
        title: '1. Send to AI: register MCP & download plugin locally',
        body: 'Paste the prompt below to your AI assistant to register the MCP server and unpack the plugin into ~/text-to-design-plugin (or download manually from GitHub Releases).',
      },
      {
        title: '2. Import the local plugin & connect canvas',
        body: 'Once downloaded, import the manifest.json for your design tool, run until it shows “Connected”, then restart your AI session and call jsd_ping.',
      },
      {
        title: 'Restart your AI session',
        body: 'Call jsd_ping to verify the bridge and inspect live platform capabilities.',
      },
    ],
    promptLabel: 'One-shot install prompt for your AI',
    copyPrompt: 'Copy install prompt',
    prompt: `Please install text-to-design and report progress step by step:

1. Register a stdio MCP server using your client's native config:
   Command: npx -y text-to-design-mcp@latest

2. Verify the background service starts:
   timeout 5 npx -y text-to-design-mcp@latest
   Expected output includes "shim" or "daemon".

3. Download and extract the design plugin into the home directory:
   cd ~ && npm pack text-to-design-ui
   mkdir -p text-to-design-plugin
   tar -xzf text-to-design-ui-*.tgz -C text-to-design-plugin --strip-components=1
   (Or download text-to-design-ui-v*.zip from GitHub Releases.)

4. Inform me of the remaining two manual steps:
   - Import the platform manifest in the design tool:
     * jsDesign: Plugins -> Import -> ~/text-to-design-plugin/dist/jsdesign/manifest.json
     * Figma: Plugins -> Development -> Import plugin from manifest -> ~/text-to-design-plugin/dist/figma/manifest.json
     * MasterGo: Plugins -> Developer mode -> Create/add plugin -> ~/text-to-design-plugin/dist/mastergo/manifest.json
     Run the plugin until the panel shows "Connected"
   - Restart the AI session and call jsd_ping to verify connectivity`,
    whereLabel: 'Or download plugin builds manually:',
  },

  footer: {
    blurb:
      'Local MCP bridge between AI assistants and design canvases. MIT licensed — server and plugin sources live in one repo.',
    resources: 'Resources',
    links: {
      releases: 'Plugin builds / Releases',
      repo: 'GitHub repository',
      tools: 'MCP tool catalog',
      readme: 'Documentation',
    },
    distribution: 'Distribution',
    distributionItems: [
      'text-to-design-mcp (daemon)',
      'text-to-design-ui (3-platform plugin)',
      'WS :47812 / HTTP :47820',
    ],
    contact: 'Contact us',
    copyContact: 'Copy {label}',
    contactNote:
      'Mention “text-to-design” when joining; file bugs and requests in GitHub Issues.',
    contactItems: {
      github: 'Like it? Drop a Star ⭐ on GitHub',
      feedback: 'Found a bug or idea? Open an Issue',
      xhs: 'Catch updates on Xiaohongshu',
      qqTip: 'QQ Group {qq} · click to copy & chat',
      qqCopied: 'QQ group {qq} copied—come say hi!',
      coffeeTip: 'Open-source is hard · buy a coffee ☕',
      coffeeQrLabel: 'WeChat Pay QR code',
    },
  },
} satisfies Messages;

export type { Messages } from './zh-CN';
