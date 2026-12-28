import type { PalmaMaterial, PalmaState } from "sq-palma/react";

export type Locale = "en" | "zh-CN" | "ja" | "ko" | "es" | "fr";

export interface LocaleMeta {
  code: Locale;
  shortLabel: string;
  nativeName: string;
  ogLocale: string;
}

export const SITE_BASE_URL = "https://sanqiushili.github.io/sq-palma/";
const STORAGE_KEY = "sq-palma-lang";

export const LOCALES: readonly LocaleMeta[] = [
  { code: "en", shortLabel: "EN", nativeName: "English", ogLocale: "en_US" },
  { code: "zh-CN", shortLabel: "中", nativeName: "简体中文", ogLocale: "zh_CN" },
  { code: "ja", shortLabel: "JA", nativeName: "日本語", ogLocale: "ja_JP" },
  { code: "ko", shortLabel: "KO", nativeName: "한국어", ogLocale: "ko_KR" },
  { code: "es", shortLabel: "ES", nativeName: "Español", ogLocale: "es_ES" },
  { code: "fr", shortLabel: "FR", nativeName: "Français", ogLocale: "fr_FR" },
] as const;

const LOCALE_SET = new Set<string>(LOCALES.map((l) => l.code));

export function normalizeLocale(raw: string | null | undefined): Locale | null {
  if (!raw) return null;
  if (LOCALE_SET.has(raw)) return raw as Locale;
  const lower = raw.toLowerCase();
  if (lower.startsWith("zh")) return "zh-CN";
  if (lower.startsWith("ja")) return "ja";
  if (lower.startsWith("ko")) return "ko";
  if (lower.startsWith("es")) return "es";
  if (lower.startsWith("fr")) return "fr";
  if (lower.startsWith("en")) return "en";
  return null;
}

export function detectInitialLocale(): Locale {
  if (typeof window === "undefined") return "en";
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = normalizeLocale(params.get("lang"));
    if (fromUrl) return fromUrl;
    const fromStorage = normalizeLocale(window.localStorage.getItem(STORAGE_KEY));
    if (fromStorage) return fromStorage;
    const fromNav = normalizeLocale(window.navigator.language);
    if (fromNav) return fromNav;
  } catch {
    // Ignore storage/URL errors in restricted contexts
  }
  return "en";
}

export function persistLocale(locale: Locale): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
    const url = new URL(window.location.href);
    url.searchParams.set("lang", locale);
    window.history.replaceState({}, "", url.toString());
  } catch {
    // Ignore history/storage errors in restricted contexts
  }
}

export interface LocalizedStateCopy {
  name: string;
  gesture: string;
  description: string;
  pillText: string;
}

export interface LocalizedMaterialCopy {
  name: string;
}

export interface LocaleMessages {
  seo: {
    title: string;
    description: string;
  };
  nav: {
    ariaLabel: string;
    demo: string;
    studio: string;
    integration: string;
    github: string;
    course: string;
    languageLabel: string;
  };
  hero: {
    titleLine1: string;
    titleLine2Before: string;
    titleAccent: string;
    titleLine2After: string;
    subBeforeRive: string;
    subLine1AfterRive: string;
    subLine2: string;
    copyInstallAria: string;
    togglePkgTitle: string;
    ctaStudio: string;
    pillStageAria: string;
    pauseLabel: string;
    playLabel: string;
    toLightAria: string;
    toDarkAria: string;
    toLightTitle: string;
    toDarkTitle: string;
    pillAdvanceTitle: string;
    pillTabsAria: string;
    courseLink: string;
  };
  studio: {
    ariaLabel: string;
    eyebrow: string;
    titleBefore: string;
    titleAccent: string;
    titleAfter: string;
    lede: string;
    stateRailAria: string;
    toLightBtn: string;
    toDarkBtn: string;
    toLightAria: string;
    toDarkAria: string;
    captionParallaxThermal: string;
    captionParallax: string;
    sizeStripLabel: string;
    materialHeading: string;
    colorLabel: string;
    fixedColorLabel: string;
    customColor: string;
    customColorTitle: string;
    customColorAria: string;
    intensityLabel: string;
    intensityAria: string;
    parallaxToggle: string;
    loopToggle: string;
  };
  code: {
    eyebrow: string;
    titleBefore: string;
    titleAccent: string;
    titleAfter: string;
    ledeBefore: string;
    ledeAfter: string;
    tabsAria: string;
    nativeTabsAria: string;
    tabReact: string;
    tabVercel: string;
    tabVue: string;
    tabWeb: string;
    tabNative: string;
    tabProps: string;
    downloadRiv: string;
    downloadRivTitle: string;
    copied: string;
    copyPrefix: string;
    tableHeaders: [string, string, string, string];
    defaultBundled: string;
    defaultRiv: string;
    propDescs: {
      state: string;
      material: string;
      color: string;
      intensity: string;
      size: string;
      followCursor: string;
      freezeWhenIdle: string;
      loopOneShot: string;
      rivSrc: string;
      hbinSrc: string;
    };
    statesNoteLabel: string;
    materialsNoteLabel: string;
    metrics: [
      { value: string; label: string },
      { value: string; label: string },
      { value: string; label: string },
      { value: string; label: string },
    ];
    comments: {
      reactLine1: string;
      reactLine2: string;
      vueLine1: string;
      webLine1: string;
      webLine2: string;
      swiftLine1: string;
      androidLine1: string;
      flutterLine1: string;
      rnLine1: string;
    };
  };
  course: {
    eyebrow: string;
    title: string;
    lede: string;
    cta: string;
    modules: [
      { step: string; title: string; desc: string },
      { step: string; title: string; desc: string },
      { step: string; title: string; desc: string },
    ];
  };
  footer: {
    builtWith: string;
    engineRive: string;
    engineHbin: string;
    demo: string;
    studio: string;
    docs: string;
    github: string;
    course: string;
  };
  states: Record<PalmaState, LocalizedStateCopy>;
  materials: Record<PalmaMaterial, LocalizedMaterialCopy>;
}

export const MESSAGES: Record<Locale, LocaleMessages> = {
  en: {
    seo: {
      title: "SQ-Palma — 3D AI Gesture State Component Library · Built with Rive",
      description:
        "Cross-platform 3D hand state components for AI agents. Powered by Rive GPU Canvas, AnimaScript, and WGSL with 10 semantic states and 15 shader materials.",
    },
    nav: {
      ariaLabel: "Primary navigation",
      demo: "Demo",
      studio: "Studio",
      integration: "Integration",
      github: "GitHub",
      course: "Rive Course",
      languageLabel: "Select language",
    },
    hero: {
      titleLine1: "Give AI thinking",
      titleLine2Before: "tactile ",
      titleAccent: "gesture",
      titleLine2After: " and warmth",
      subBeforeRive: "A 100% ",
      subLine1AfterRive:
        " (GPU Canvas · AnimaScript · WGSL) 3D right-hand state library for AI agents.",
      subLine2: "One rig, 10 blended states, 15 shader materials.",
      copyInstallAria: "Copy install command",
      togglePkgTitle: "Switch npm / pnpm",
      ctaStudio: "Free & Open Source",
      pillStageAria: "AI status pill preview",
      pauseLabel: "Pause auto-cycle",
      playLabel: "Resume auto-cycle",
      toLightAria: "Switch to light stage",
      toDarkAria: "Switch to dark stage",
      toLightTitle: "Light stage",
      toDarkTitle: "Dark stage",
      pillAdvanceTitle: "Click to advance state",
      pillTabsAria: "Switch preview state",
      courseLink: "RiveCN Open-Source Flagship Project",
    },
    studio: {
      ariaLabel: "3D material and gesture studio",
      eyebrow: "Playground",
      titleBefore: "All 10 states & 15 ",
      titleAccent: "materials",
      titleAfter: "",
      lede: "Pick a gesture on the left and switch shaders below. Selected materials sync live with the hero pill above.",
      stateRailAria: "AI states",
      toLightBtn: "Light canvas",
      toDarkBtn: "Dark canvas",
      toLightAria: "Switch to light canvas",
      toDarkAria: "Switch to dark canvas",
      captionParallaxThermal: "Move pointer for 3D parallax and thermal ripple",
      captionParallax: "Move pointer for 3D parallax",
      sizeStripLabel: "Small-size silhouette check",
      materialHeading: "WGSL Shaders · 15 Presets",
      colorLabel: "Tint",
      fixedColorLabel: "Fixed",
      customColor: "Custom",
      customColorTitle: "Pick custom color",
      customColorAria: "Custom color",
      intensityLabel: "Intensity / Pace",
      intensityAria: "Intensity and pace",
      parallaxToggle: "3D Parallax",
      loopToggle: "Loop one-shot",
    },
    code: {
      eyebrow: "Cross-Platform Integration",
      titleBefore: "One ",
      titleAccent: ".riv",
      titleAfter: ", every platform",
      ledeBefore: "A single ",
      ledeAfter:
        " powers React, Vue, Web Components, and iOS, Android, Flutter, and React Native.",
      tabsAria: "Integration platform tabs",
      nativeTabsAria: "Native platform selector",
      tabReact: "React",
      tabVercel: "Vercel AI",
      tabVue: "Vue",
      tabWeb: "HTML · Svelte",
      tabNative: "iOS · Android · Flutter",
      tabProps: "API Reference",
      downloadRiv: "Download sq_palma.riv",
      downloadRivTitle: "Download signed cross-platform sq_palma.riv",
      copied: "Copied",
      copyPrefix: "Copy",
      tableHeaders: ["Prop", "Type", "Default", "Description"],
      defaultBundled: "Bundled",
      defaultRiv: "Signed .riv",
      propDescs: {
        state: "10 semantic AI / agent states",
        material: "15 real-time shader material presets",
        color: "Hex tint for color-customizable materials",
        intensity: "Semantic energy / motion pace (0–1)",
        size: "Square render size in pixels",
        followCursor: "Pointer 3D parallax and thermal ripple",
        freezeWhenIdle: "Freeze snapshot and free WebGL when idle/offscreen",
        loopOneShot: "Loop one-shot states (done / error)",
        rivSrc: "Native Rive GPU Canvas by default; pass null for HBIN fallback",
        hbinSrc: "Optional custom hand.hbin URL",
      },
      statesNoteLabel: "10 states: ",
      materialsNoteLabel: "15 materials: ",
      metrics: [
        { value: "838 KB", label: "sq_palma.riv full bundle" },
        { value: "8,652 tris", label: "20-bone smooth rig" },
        { value: "0 Three.js", label: "Pure Rive GPU Canvas" },
        { value: "7 platforms", label: "Web / Vue / Native / Flutter" },
      ],
      comments: {
        reactLine1:
          "// Single package, multiple entries: signed sq_palma.riv runs by default",
        reactLine2: "// Bundled HBIN fallback & matcaps — no manual public/ copy",
        vueLine1: "npm i sq-palma",
        webLine1:
          "npm i sq-palma — zero framework deps for HTML / Svelte / Astro / Solid",
        webLine2: "Export signed .riv for native or CDN:",
        swiftLine1:
          "// SwiftPM (experimental): sq_palma.riv is bundled automatically",
        androidLine1:
          "// Gradle / JitPack (experimental): bundles res/raw/sq_palma.riv",
        flutterLine1:
          "// pubspec.yaml -> packages/flutter (experimental): bundles sq_palma.riv",
        rnLine1:
          "// npm i sq-palma (experimental) + npx sq-palma-assets ios/Resources --riv-only",
      },
    },
    course: {
      eyebrow: "Rive Chinese Series Course",
      title: "Want to learn how to use Rive?",
      lede: "RiveCN is China's largest Rive community. Its beginner-friendly series — retweeted and liked by Rive's CEO — covers state machines, Data Binding, scripting, and AI collaboration from start to finish.",
      cta: "View Curriculum",
      modules: [
        {
          step: "01",
          title: "State Machines & Data Binding",
          desc: "Master Rive ViewModels, enum bindings, and fluid transitions across React and native apps.",
        },
        {
          step: "02",
          title: "Data Binding",
          desc: "Drive animations and real-time interactions with Rive's next-generation data system.",
        },
        {
          step: "03",
          title: "AI Collaboration",
          desc: "Build complete Rive assets with AI and fine-tune every detail visually in the editor.",
        },
      ],
    },
    footer: {
      builtWith: "SQ-Palma · Built with Rive",
      engineRive: "Signed Rive (.riv)",
      engineHbin: "Live HBIN Preview",
      demo: "Demo",
      studio: "Studio",
      docs: "Docs",
      github: "GitHub",
      course: "Rive Course",
    },
    states: {
      idle: {
        name: "Idle",
        gesture: "Relaxed floating palm",
        description: "Palm gently open facing up, drifting slowly with subtle fingertip inertia.",
        pillText: "Ready",
      },
      listening: {
        name: "Listening",
        gesture: "Cupped listening hand",
        description: "Tilted pinky-forward in a gentle cup with concentric rings drawing sound inward.",
        pillText: "Listening...",
      },
      thinking: {
        name: "Thinking",
        gesture: "Drumming four fingers",
        description: "Rhythmic cascade from pinky to index as fingertip warmth pulses upward.",
        pillText: "Thinking...",
      },
      searching: {
        name: "Searching",
        gesture: "Thumb-index page flip",
        description: "Crisp paging flick paired with an upward scanning magenta band.",
        pillText: "Searching...",
      },
      tool: {
        name: "Tool Calling",
        gesture: "Precision C-pinch",
        description: "Signature thumb-index pinch adjustment with focused fingertip heat.",
        pillText: "Working...",
      },
      streaming: {
        name: "Streaming",
        gesture: "Sideways wave flow",
        description: "Side-facing palm rolling a smooth S-wave from wrist to fingertips.",
        pillText: "Writing...",
      },
      approval: {
        name: "Approval",
        gesture: "Open stop signal",
        description: "Upright open palm with a soft hold bounce awaiting human confirmation.",
        pillText: "Needs approval...",
      },
      done: {
        name: "Done",
        gesture: "Crisp finger snap",
        description: "Clean snap followed by a teal-gold bloom before settling gently back to idle.",
        pillText: "Done",
      },
      error: {
        name: "Error",
        gesture: "Brief subtle shake",
        description: "Small recoil and gentle side-to-side shake to soften failure feedback.",
        pillText: "Something went wrong",
      },
      queued: {
        name: "Queued",
        gesture: "Rhythmic desk tap",
        description: "Eye-level fingertips planted flat, tapping in rhythmic waves while waiting.",
        pillText: "Queued...",
      },
    },
    materials: {
      thermal: { name: "Thermal" },
      frosted: { name: "Frosted" },
      metal: { name: "Metal" },
      plasticine: { name: "Plasticine" },
      candy: { name: "Candy" },
      glitter: { name: "Glitter" },
      membrane: { name: "Membrane" },
      quicksand: { name: "Quicksand" },
      cathode: { name: "Cathode" },
      titanium: { name: "Titanium" },
      clay: { name: "Clay Blank" },
      aurora: { name: "Aurora" },
      sunset: { name: "Sunset" },
      squish: { name: "Squish" },
      toon: { name: "Toon" },
    },
  },

  "zh-CN": {
    seo: {
      title: "SQ-Palma — 3D AI 手势状态组件库 · 基于 Rive 构建",
      description:
        "面向 AI 与智能体时代的跨平台 3D 右手状态组件库，完全基于 Rive GPU Canvas、AnimaScript 与 WGSL 构建，内置 10 种语义状态与 15 套实时材质。",
    },
    nav: {
      ariaLabel: "主导航",
      demo: "演示",
      studio: "游乐场",
      integration: "接入",
      github: "GitHub",
      course: "Rive 系列课",
      languageLabel: "选择语言",
    },
    hero: {
      titleLine1: "让 AI 的思考，",
      titleLine2Before: "拥有具象的",
      titleAccent: "手势",
      titleLine2After: "与温度",
      subBeforeRive: "100% 基于 ",
      subLine1AfterRive:
        "（GPU Canvas · AnimaScript · WGSL）的 3D 右手 AI 状态组件库。",
      subLine2: "单骨骼 10 大状态丝滑融合，15 套材质一键换肤。",
      copyInstallAria: "复制安装命令",
      togglePkgTitle: "切换 npm / pnpm",
      ctaStudio: "免费开源",
      pillStageAria: "AI 状态胶囊演示",
      pauseLabel: "暂停自动切换",
      playLabel: "继续自动切换",
      toLightAria: "切换到浅色背景",
      toDarkAria: "切换到深色背景",
      toLightTitle: "浅色背景",
      toDarkTitle: "深色背景",
      pillAdvanceTitle: "点击切换下一个状态",
      pillTabsAria: "切换展示状态",
      courseLink: "RiveCN 开源标杆项目",
    },
    studio: {
      ariaLabel: "3D 材质与姿态实验室",
      eyebrow: "游乐场",
      titleBefore: "全部 10 种状态与 15 套",
      titleAccent: "材质",
      titleAfter: "",
      lede: "左侧切换手势姿态，下方实时更换着色器皮肤；所选材质会同步应用于上方状态胶囊。",
      stateRailAria: "AI 状态列表",
      toLightBtn: "浅色画布",
      toDarkBtn: "纯黑画布",
      toLightAria: "切换到浅色画布",
      toDarkAria: "切换到纯黑画布",
      captionParallaxThermal: "移动鼠标体验 3D 视差与热成像涟漪",
      captionParallax: "移动鼠标体验 3D 视差",
      sizeStripLabel: "小尺寸剪影实测",
      materialHeading: "WGSL 材质 · 15 套预设",
      colorLabel: "调色",
      fixedColorLabel: "固定原色",
      customColor: "自定义",
      customColorTitle: "自定义任意颜色",
      customColorAria: "自定义颜色",
      intensityLabel: "强度 / 节奏",
      intensityAria: "强度与节奏",
      parallaxToggle: "3D 视差",
      loopToggle: "单次循环",
    },
    code: {
      eyebrow: "跨平台接入",
      titleBefore: "一份 ",
      titleAccent: ".riv",
      titleAfter: "，全端接入",
      ledeBefore: "同一份 ",
      ledeAfter: " 驱动 React、Vue、Web Component 与 iOS / Android / Flutter / React Native。",
      tabsAria: "接入平台切换",
      nativeTabsAria: "原生平台切换",
      tabReact: "React",
      tabVercel: "Vercel AI",
      tabVue: "Vue",
      tabWeb: "HTML · Svelte",
      tabNative: "iOS · Android · Flutter",
      tabProps: "API 速查",
      downloadRiv: "下载 sq_palma.riv",
      downloadRivTitle: "下载签名版跨平台 sq_palma.riv",
      copied: "已复制",
      copyPrefix: "复制",
      tableHeaders: ["参数", "类型", "默认值", "说明"],
      defaultBundled: "内置资源",
      defaultRiv: "签名 .riv",
      propDescs: {
        state: "10 种 AI / 智能体语义状态",
        material: "15 套实时材质预设",
        color: "可改色材质的十六进制主色调",
        intensity: "语义强度 / 动作节奏（0–1）",
        size: "正方形渲染尺寸（px）",
        followCursor: "鼠标 3D 视差与热成像涟漪",
        freezeWhenIdle: "空闲或离屏时冻结快照并释放 WebGL",
        loopOneShot: "循环演示单次动作（done / error）",
        rivSrc: "默认启用原生 Rive GPU Canvas；传 null 切换 HBIN",
        hbinSrc: "可选：自定义 hand.hbin 地址",
      },
      statesNoteLabel: "10 种状态：",
      materialsNoteLabel: "15 套材质：",
      metrics: [
        { value: "838 KB", label: "sq_palma.riv 全量包" },
        { value: "8,652 tris", label: "20 骨骼平滑拓扑" },
        { value: "0 Three.js", label: "纯 Rive GPU Canvas" },
        { value: "7 端覆盖", label: "Web / Vue / 原生 / Flutter" },
      ],
      comments: {
        reactLine1: "// 单包多入口：默认运行签名版 sq_palma.riv（Rive GPU Canvas）",
        reactLine2: "// 自动内置 fallback hand.hbin 与贴图，无需手动拷贝至 public/",
        vueLine1: "npm i sq-palma",
        webLine1: "npm i sq-palma — 零框架依赖，通吃 HTML / Svelte / Astro / Solid",
        webLine2: "导出原生端或 CDN 签名 .riv：",
        swiftLine1: "// SwiftPM（实验性）：添加仓库后内置 sq_palma.riv，无需手动拖文件",
        androidLine1: "// Gradle / JitPack（实验性）：内置 res/raw/sq_palma.riv",
        flutterLine1: "// pubspec.yaml 引入 packages/flutter（实验性）：内置 sq_palma.riv",
        rnLine1: "// npm i sq-palma（实验性）+ npx sq-palma-assets ios/Resources --riv-only",
      },
    },
    course: {
      eyebrow: "Rive 零基础中文系列课",
      title: "想学会怎么用 Rive？",
      lede: "RiveCN 是中国最大的 Rive 兴趣社区，旗下零基础系列课，Rive CEO 转发点赞，完整覆盖从零基础状态机到数据绑定、脚本、AI 协作的全流程课程。",
      cta: "查看课程大纲",
      modules: [
        {
          step: "01",
          title: "状态机与数据绑定",
          desc: "从零掌握 Rive 视图模型、枚举绑定与丝滑状态切换，直接对接 React 与原生端。",
        },
        {
          step: "02",
          title: "数据绑定",
          desc: "使用新一代数据系统驱动动画与实时交互。",
        },
        {
          step: "03",
          title: "AI 协作",
          desc: "使用 AI 搭建全套 Rive 资产，并支持手动在可视化编辑器中微调",
        },
      ],
    },
    footer: {
      builtWith: "SQ-Palma · 基于 Rive 构建",
      engineRive: "原生签名 Rive (.riv)",
      engineHbin: "实时 HBIN 预览",
      demo: "演示",
      studio: "游乐场",
      docs: "接入文档",
      github: "GitHub",
      course: "Rive 系列课",
    },
    states: {
      idle: {
        name: "待命",
        gesture: "掌心朝上慢浮呼吸",
        description: "自然微张手心朝上，极慢上下浮动与指尖惯性开合，随时可唤醒。",
        pillText: "就绪",
      },
      listening: {
        name: "聆听",
        gesture: "侧耳杯状轻托",
        description: "小指侧向前微倾呈 C 形轻托倾听，手指沉稳微动，伴随向掌心收拢的声波光圈。",
        pillText: "聆听中...",
      },
      thinking: {
        name: "深度推理",
        gesture: "四指依次轻敲",
        description: "小指到食指依次轻敲节拍，指尖热量脉冲升温。",
        pillText: "思考中...",
      },
      searching: {
        name: "联网检索",
        gesture: "拇食指翻页扫寻",
        description: "食指与拇指利落翻页拨动，腕部洋红光带逐段上扫。",
        pillText: "检索中...",
      },
      tool: {
        name: "调用工具",
        gesture: "C形精准捏合微调",
        description: "拇指与食指形成标志性 C 型微调捏合，指尖热源聚焦。",
        pillText: "执行中...",
      },
      streaming: {
        name: "流式输出",
        gesture: "侧向波浪展指",
        description: "掌心侧向五指错落伸展，从手腕到指尖传递顺滑 S 形水流波浪。",
        pillText: "输出中...",
      },
      approval: {
        name: "等待确认",
        gesture: "立掌轻点示意",
        description: "五指舒展并拢、掌心向前微后仰，带柔和点停回弹等待确认。",
        pillText: "等待确认...",
      },
      done: {
        name: "任务完成",
        gesture: "利落打响指绽放",
        description: "干脆打响指后青金光晕扩散，随后自动柔和回落待命。",
        pillText: "已完成",
      },
      error: {
        name: "报错中断",
        gesture: "短促左右微晃",
        description: "轻收微缩配合短促左右晃动，温和提示异常状态。",
        pillText: "出错了",
      },
      queued: {
        name: "排队中",
        gesture: "指尖依次轻敲桌面",
        description: "指尖着地平视桌面，四指一波一波有节奏轻敲，传达排队等待感。",
        pillText: "排队中...",
      },
    },
    materials: {
      thermal: { name: "热成像" },
      frosted: { name: "磨砂果冻" },
      metal: { name: "磨损金属" },
      plasticine: { name: "手捏橡皮泥" },
      candy: { name: "霓虹糖果" },
      glitter: { name: "糖霜星闪" },
      membrane: { name: "半透膜砂" },
      quicksand: { name: "渐变流沙" },
      cathode: { name: "电子管" },
      titanium: { name: "钛合金" },
      clay: { name: "白模" },
      aurora: { name: "北极光" },
      sunset: { name: "日落霓虹" },
      squish: { name: "透明捏捏" },
      toon: { name: "卡通" },
    },
  },

  ja: {
    seo: {
      title: "SQ-Palma — 3D AI ジェスチャー状態コンポーネント · Rive 製",
      description:
        "AI エージェント向けのクロスプラットフォーム 3D ハンド状態ライブラリ。Rive GPU Canvas・AnimaScript・WGSL で構築され、10 状態と 15 マテリアルを収録。",
    },
    nav: {
      ariaLabel: "メインナビゲーション",
      demo: "デモ",
      studio: "スタジオ",
      integration: "導入",
      github: "GitHub",
      course: "Rive 講座",
      languageLabel: "言語を選択",
    },
    hero: {
      titleLine1: "AI の思考に、",
      titleLine2Before: "触覚ある ",
      titleAccent: "しぐさ",
      titleLine2After: " と温度を",
      subBeforeRive: "100% ",
      subLine1AfterRive:
        "（GPU Canvas・AnimaScript・WGSL）製の 3D 右手 AI 状態ライブラリ。",
      subLine2: "単一リグで 10 状態を滑らかに補間し、15 種類のマテリアルを瞬時に切替。",
      copyInstallAria: "インストールコマンドをコピー",
      togglePkgTitle: "npm / pnpm を切替",
      ctaStudio: "無料・OSS",
      pillStageAria: "AI ステータスピル表示",
      pauseLabel: "自動切替を一時停止",
      playLabel: "自動切替を再開",
      toLightAria: "ライト背景に切替",
      toDarkAria: "ダーク背景に切替",
      toLightTitle: "ライト背景",
      toDarkTitle: "ダーク背景",
      pillAdvanceTitle: "クリックで次の状態へ",
      pillTabsAria: "表示状態を切替",
      courseLink: "RiveCN オープンソース代表プロジェクト",
    },
    studio: {
      ariaLabel: "3D マテリアル・ジェスチャースタジオ",
      eyebrow: "スタジオ",
      titleBefore: "全 10 状態と 15 の",
      titleAccent: "マテリアル",
      titleAfter: "",
      lede: "左でジェスチャーを、下でシェーダーを切り替えると、上のピルにも即時反映されます。",
      stateRailAria: "AI 状態一覧",
      toLightBtn: "ライト背景",
      toDarkBtn: "ダーク背景",
      toLightAria: "ライトキャンバスに切替",
      toDarkAria: "ダークキャンバスに切替",
      captionParallaxThermal: "ポインター移動で 3D 視差と熱波紋を体験",
      captionParallax: "ポインター移動で 3D 視差を体験",
      sizeStripLabel: "小サイズ視認チェック",
      materialHeading: "WGSL マテリアル・15 種",
      colorLabel: "カラー",
      fixedColorLabel: "固定色",
      customColor: "カスタム",
      customColorTitle: "任意の色を選択",
      customColorAria: "カスタムカラー",
      intensityLabel: "強度 / テンポ",
      intensityAria: "強度とテンポ",
      parallaxToggle: "3D 視差",
      loopToggle: "単発ループ",
    },
    code: {
      eyebrow: "クロスプラットフォーム導入",
      titleBefore: "1 つの ",
      titleAccent: ".riv",
      titleAfter: " を全環境へ",
      ledeBefore: "署名済み ",
      ledeAfter: " 1 ファイルで React・Vue・Web Component・iOS・Android・Flutter・React Native に対応。",
      tabsAria: "プラットフォーム切替",
      nativeTabsAria: "ネイティブ切替",
      tabReact: "React",
      tabVercel: "Vercel AI",
      tabVue: "Vue",
      tabWeb: "HTML · Svelte",
      tabNative: "iOS · Android · Flutter",
      tabProps: "API 一覧",
      downloadRiv: "sq_palma.riv を保存",
      downloadRivTitle: "署名済み sq_palma.riv をダウンロード",
      copied: "コピー済",
      copyPrefix: "コピー",
      tableHeaders: ["プロパティ", "型", "既定値", "説明"],
      defaultBundled: "同梱済み",
      defaultRiv: "署名済 .riv",
      propDescs: {
        state: "10 種の AI / エージェント状態",
        material: "15 種のリアルタイムマテリアル",
        color: "色変更可能なマテリアルの 16 進カラー",
        intensity: "エネルギー強度 / 動作テンポ（0–1）",
        size: "正方形サイズ（px）",
        followCursor: "3D 視差と熱波紋リアクション",
        freezeWhenIdle: "待機/画面外で静止画化して WebGL を解放",
        loopOneShot: "単発アクション（done / error）をループ",
        rivSrc: "既定は Rive GPU Canvas。null で HBIN へ切替",
        hbinSrc: "任意の hand.hbin URL",
      },
      statesNoteLabel: "10 状態：",
      materialsNoteLabel: "15 マテリアル：",
      metrics: [
        { value: "838 KB", label: "署名済 sq_palma.riv" },
        { value: "8,652 tris", label: "20 ボーン構成" },
        { value: "0 Three.js", label: "純 Rive GPU Canvas" },
        { value: "7 環境対応", label: "Web / Vue / ネイティブ" },
      ],
      comments: {
        reactLine1: "// 単一パッケージ多エントリ：既定で署名済 sq_palma.riv を実行",
        reactLine2: "// HBIN フォールバックとマットキャップを同梱済み",
        vueLine1: "npm i sq-palma",
        webLine1: "npm i sq-palma — HTML / Svelte / Astro / Solid 向けゼロ依存",
        webLine2: "ネイティブ・CDN 用に .riv を出力：",
        swiftLine1: "// SwiftPM（実験版）：sq_palma.riv を自動同梱",
        androidLine1: "// Gradle / JitPack（実験版）：res/raw/sq_palma.riv を同梱",
        flutterLine1: "// pubspec.yaml -> packages/flutter（実験版）：sq_palma.riv を同梱",
        rnLine1: "// npm i sq-palma（実験版）+ npx sq-palma-assets ios/Resources --riv-only",
      },
    },
    course: {
      eyebrow: "Rive 中国語シリーズ講座",
      title: "この 3D シェーダーとインタラクションをゼロから作るには？",
      lede: "RiveCN は中国最大の Rive コミュニティ。Rive CEO もシェア・いいねした初心者向けシリーズ講座で、ステートマシンからデータバインディング、スクリプト、AI 協業まで網羅しています。",
      cta: "カリキュラムを見る",
      modules: [
        {
          step: "01",
          title: "ステートマシン & データバインディング",
          desc: "ViewModel と列挙バインディングを習得し、React やネイティブと滑らかに連携。",
        },
        {
          step: "02",
          title: "AnimaScript (Wasm)",
          desc: "単一ボーンの読み込みとクォータニオン補間、リアルタイム操作を実装。",
        },
        {
          step: "03",
          title: "WGSL カスタムシェーダー",
          desc: "サーマル・フロストゼリー・ラメ・トゥーンなど 15 種の質感を手作り。",
        },
      ],
    },
    footer: {
      builtWith: "SQ-Palma · Rive 製",
      engineRive: "署名済 Rive (.riv)",
      engineHbin: "HBIN プレビュー",
      demo: "デモ",
      studio: "スタジオ",
      docs: "導入",
      github: "GitHub",
      course: "Rive 講座",
    },
    states: {
      idle: {
        name: "待機",
        gesture: "手のひら上向きフローティング",
        description: "力を抜いて手のひらを上へ向け、ゆっくり漂う待機ポーズ。",
        pillText: "待機中",
      },
      listening: {
        name: "リスニング",
        gesture: "手を添えて聞き取る",
        description: "小指側を前に傾け、音のリングが掌へ収束します。",
        pillText: "聞き取り中...",
      },
      thinking: {
        name: "推論中",
        gesture: "4 本の指を順にタップ",
        description: "小指から人差し指へリズムよくタップし、指先が温まります。",
        pillText: "思考中...",
      },
      searching: {
        name: "検索中",
        gesture: "ページめくりスワイプ",
        description: "親指と人差し指で軽快にめくり、スキャン帯が上昇します。",
        pillText: "検索中...",
      },
      tool: {
        name: "ツール実行",
        gesture: "精密な C ピンチ",
        description: "親指と人差し指のつまみ動作で調整中を表現します。",
        pillText: "実行中...",
      },
      streaming: {
        name: "出力中",
        gesture: "横向きウェーブ",
        description: "手首から指先へ滑らかな S 字の波を連続伝達します。",
        pillText: "生成中...",
      },
      approval: {
        name: "承認待ち",
        gesture: "掌を立てて停止合図",
        description: "開いた掌を前に立て、柔らかな弾みで確認を待ちます。",
        pillText: "確認待ち...",
      },
      done: {
        name: "完了",
        gesture: "軽快な指パッチン",
        description: "シャープなスナップの後に光が広がり、待機へ戻ります。",
        pillText: "完了",
      },
      error: {
        name: "エラー",
        gesture: "控えめな横揺れ",
        description: "軽く縮みながら短く揺れ、失敗時の違和感を和らげます。",
        pillText: "エラーが発生しました",
      },
      queued: {
        name: "順番待ち",
        gesture: "デスクをリズミカルに叩く",
        description: "指先を机に置き、波のようにトントンと叩いて待機感を表します。",
        pillText: "順番待ち...",
      },
    },
    materials: {
      thermal: { name: "サーマル" },
      frosted: { name: "フロスト" },
      metal: { name: "メタル" },
      plasticine: { name: "粘土" },
      candy: { name: "キャンディ" },
      glitter: { name: "グリッター" },
      membrane: { name: "メンブレン" },
      quicksand: { name: "流砂" },
      cathode: { name: "ブラウン管" },
      titanium: { name: "チタン" },
      clay: { name: "クレイ" },
      aurora: { name: "オーロラ" },
      sunset: { name: "サンセット" },
      squish: { name: "スクイッシュ" },
      toon: { name: "トゥーン" },
    },
  },

  ko: {
    seo: {
      title: "SQ-Palma — 3D AI 제스처 상태 컴포넌트 라이브러리 · Rive 기반",
      description:
        "AI 에이전트를 위한 크로스 플랫폼 3D 손 제스처 상태 컴포넌트. Rive GPU Canvas, AnimaScript, WGSL 기반으로 10가지 상태와 15가지 셰이더를 제공합니다.",
    },
    nav: {
      ariaLabel: "주요 탐색",
      demo: "데모",
      studio: "스튜디오",
      integration: "연동",
      github: "GitHub",
      course: "Rive 강의",
      languageLabel: "언어 선택",
    },
    hero: {
      titleLine1: "AI의 생각에",
      titleLine2Before: "생생한 ",
      titleAccent: "손짓",
      titleLine2After: "과 온기를",
      subBeforeRive: "100% ",
      subLine1AfterRive:
        "(GPU Canvas · AnimaScript · WGSL) 기반 3D 오른손 AI 상태 라이브러리.",
      subLine2: "단일 리그, 10가지 자연스러운 상태 전환, 15가지 셰이더.",
      copyInstallAria: "설치 명령 복사",
      togglePkgTitle: "npm / pnpm 전환",
      ctaStudio: "무료 오픈소스",
      pillStageAria: "AI 상태 알약 미리보기",
      pauseLabel: "자동 전환 일시정지",
      playLabel: "자동 전환 재개",
      toLightAria: "밝은 배경으로 전환",
      toDarkAria: "어두운 배경으로 전환",
      toLightTitle: "밝은 배경",
      toDarkTitle: "어두운 배경",
      pillAdvanceTitle: "클릭하여 다음 상태로 전환",
      pillTabsAria: "미리보기 상태 선택",
      courseLink: "RiveCN 오픈소스 대표 프로젝트",
    },
    studio: {
      ariaLabel: "3D 머티리얼 및 제스처 스튜디오",
      eyebrow: "스튜디오",
      titleBefore: "10가지 상태와 15가지 ",
      titleAccent: "머티리얼",
      titleAfter: "",
      lede: "왼쪽에서 손짓을 고르고 아래에서 셰이더를 바꾸면 상단 알약에도 즉시 반영됩니다.",
      stateRailAria: "AI 상태 목록",
      toLightBtn: "밝은 캔버스",
      toDarkBtn: "어두운 캔버스",
      toLightAria: "밝은 캔버스로 전환",
      toDarkAria: "어두운 캔버스로 전환",
      captionParallaxThermal: "마우스를 움직여 3D 시차와 열파문을 확인하세요",
      captionParallax: "마우스를 움직여 3D 시차를 확인하세요",
      sizeStripLabel: "소형 실루엣 확인",
      materialHeading: "WGSL 셰이더 · 15종 프리셋",
      colorLabel: "색상",
      fixedColorLabel: "고정색",
      customColor: "사용자 지정",
      customColorTitle: "원하는 색상 선택",
      customColorAria: "사용자 지정 색상",
      intensityLabel: "강도 / 리듬",
      intensityAria: "강도 및 리듬",
      parallaxToggle: "3D 시차",
      loopToggle: "단발 반복",
    },
    code: {
      eyebrow: "크로스 플랫폼 연동",
      titleBefore: "하나의 ",
      titleAccent: ".riv",
      titleAfter: "로 모든 플랫폼에",
      ledeBefore: "서명된 ",
      ledeAfter: " 파일 하나로 React, Vue, Web Component, iOS, Android, Flutter, React Native를 구동합니다.",
      tabsAria: "플랫폼 탭 전환",
      nativeTabsAria: "네이티브 플랫폼 선택",
      tabReact: "React",
      tabVercel: "Vercel AI",
      tabVue: "Vue",
      tabWeb: "HTML · Svelte",
      tabNative: "iOS · Android · Flutter",
      tabProps: "API 안내",
      downloadRiv: "sq_palma.riv 다운로드",
      downloadRivTitle: "서명된 sq_palma.riv 다운로드",
      copied: "복사됨",
      copyPrefix: "복사",
      tableHeaders: ["속성", "타입", "기본값", "설명"],
      defaultBundled: "기본 내장",
      defaultRiv: "서명 .riv",
      propDescs: {
        state: "10가지 AI / 에이전트 상태",
        material: "15가지 실시간 머티리얼 프리셋",
        color: "색상 변경 가능 재질의 16진 색상",
        intensity: "에너지 강도 / 동작 속도 (0–1)",
        size: "정사각형 렌더링 크기 (px)",
        followCursor: "마우스 3D 시차 및 열파 효과",
        freezeWhenIdle: "대기/화면 밖에서 스냅샷 고정 및 WebGL 해제",
        loopOneShot: "단발 동작(done / error) 반복 재생",
        rivSrc: "기본값 Rive GPU Canvas, null 전달 시 HBIN 사용",
        hbinSrc: "선택적 사용자 지정 hand.hbin URL",
      },
      statesNoteLabel: "10개 상태: ",
      materialsNoteLabel: "15개 재질: ",
      metrics: [
        { value: "838 KB", label: "서명된 sq_palma.riv" },
        { value: "8,652 tris", label: "20본 스무스 리그" },
        { value: "0 Three.js", label: "순수 Rive GPU Canvas" },
        { value: "7개 플랫폼", label: "Web / Vue / 네이티브" },
      ],
      comments: {
        reactLine1: "// 단일 패키지 멀티 엔트리: 서명된 sq_palma.riv 기본 실행",
        reactLine2: "// HBIN 폴백 및 매트캡 기본 내장",
        vueLine1: "npm i sq-palma",
        webLine1: "npm i sq-palma — HTML / Svelte / Astro / Solid 무의존성",
        webLine2: "네이티브·CDN용 .riv 내보내기:",
        swiftLine1: "// SwiftPM (실험적): sq_palma.riv 자동 포함",
        androidLine1: "// Gradle / JitPack (실험적): res/raw/sq_palma.riv 포함",
        flutterLine1: "// pubspec.yaml -> packages/flutter (실험적): sq_palma.riv 포함",
        rnLine1: "// npm i sq-palma (실험적) + npx sq-palma-assets ios/Resources --riv-only",
      },
    },
    course: {
      eyebrow: "Rive 중국어 시리즈 강의",
      title: "이 3D 셰이더와 인터랙션을 처음부터 만들어보고 싶나요?",
      lede: "RiveCN은 중국 최대 Rive 커뮤니티입니다. Rive CEO가 리트윗하고 좋아요를 누른 입문 시리즈 강의로, 상태 머신부터 데이터 바인딩, 스크립팅, AI 협업까지 모두 다룹니다.",
      cta: "커리큘럼 보기",
      modules: [
        {
          step: "01",
          title: "상태 머신 & 데이터 바인딩",
          desc: "ViewModel과 열거형 바인딩으로 React와 네이티브 앱을 매끄럽게 연결합니다.",
        },
        {
          step: "02",
          title: "AnimaScript (Wasm)",
          desc: "단일 본 리그 로딩, 쿼터니언 보간, 실시간 인터랙션을 구현합니다.",
        },
        {
          step: "03",
          title: "WGSL 커스텀 셰이더",
          desc: "열화상, 반투명 젤리, 글리터, 툰 등 15가지 실시간 재질을 직접 제작합니다.",
        },
      ],
    },
    footer: {
      builtWith: "SQ-Palma · Rive 기반",
      engineRive: "서명된 Rive (.riv)",
      engineHbin: "실시간 HBIN 미리보기",
      demo: "데모",
      studio: "스튜디오",
      docs: "문서",
      github: "GitHub",
      course: "Rive 강의",
    },
    states: {
      idle: {
        name: "대기",
        gesture: "편안히 띄운 손바닥",
        description: "손바닥을 위로 향하고 천천히 부유하며 언제든 깨어날 준비를 합니다.",
        pillText: "준비됨",
      },
      listening: {
        name: "듣는 중",
        gesture: "소리 담는 컵 손동작",
        description: "새끼손가락을 앞으로 기울이고 동심원이 손바닥 안으로 모입니다.",
        pillText: "듣는 중...",
      },
      thinking: {
        name: "추론 중",
        gesture: "네 손가락 순차 탭",
        description: "새끼손가락부터 검지까지 차례로 두드리며 열감이 올라갑니다.",
        pillText: "생각 중...",
      },
      searching: {
        name: "검색 중",
        gesture: "책장 넘기기 동작",
        description: "엄지와 검지로 빠르게 넘기며 스캔 띠가 위로 올라갑니다.",
        pillText: "검색 중...",
      },
      tool: {
        name: "도구 호출",
        gesture: "정밀 C-핀치",
        description: "엄지와 검지를 맞대어 미세 조정하는 작업을 표현합니다.",
        pillText: "작업 중...",
      },
      streaming: {
        name: "스트리밍",
        gesture: "측면 웨이브",
        description: "손목에서 손끝까지 부드러운 S자 물결이 이어집니다.",
        pillText: "작성 중...",
      },
      approval: {
        name: "승인 대기",
        gesture: "손바닥 멈춤 신호",
        description: "손바닥을 세워 부드러운 탄성으로 확인을 기다립니다.",
        pillText: "승인 대기 중...",
      },
      done: {
        name: "완료",
        gesture: "경쾌한 핑거 스냅",
        description: "시원한 스냅 후 빛이 퍼지며 자연스럽게 대기로 돌아갑니다.",
        pillText: "완료",
      },
      error: {
        name: "오류",
        gesture: "짧은 좌우 흔들림",
        description: "가볍게 움츠리며 좌우로 흔들어 오류 피드백을 부드럽게 전합니다.",
        pillText: "문제가 발생했습니다",
      },
      queued: {
        name: "대기열",
        gesture: "리듬감 있는 책상 탭",
        description: "손끝을 책상에 대고 파도처럼 톡톡 두드리며 순서를 기다립니다.",
        pillText: "대기 중...",
      },
    },
    materials: {
      thermal: { name: "열화상" },
      frosted: { name: "반투명 젤리" },
      metal: { name: "브러시 메탈" },
      plasticine: { name: "점토" },
      candy: { name: "네온 캔디" },
      glitter: { name: "글리터" },
      membrane: { name: "멤브레인" },
      quicksand: { name: "유사" },
      cathode: { name: "브라운관" },
      titanium: { name: "티타늄" },
      clay: { name: "화이트 클레이" },
      aurora: { name: "오로라" },
      sunset: { name: "선셋 네온" },
      squish: { name: "스퀴시" },
      toon: { name: "툰" },
    },
  },

  es: {
    seo: {
      title: "SQ-Palma — Librería 3D de gestos para IA · Hecha con Rive",
      description:
        "Componentes 3D multiplataforma de gestos de mano para agentes de IA. Impulsada por Rive GPU Canvas, AnimaScript y WGSL con 10 estados y 15 materiales.",
    },
    nav: {
      ariaLabel: "Navegación principal",
      demo: "Demo",
      studio: "Estudio",
      integration: "Integración",
      github: "GitHub",
      course: "Curso Rive",
      languageLabel: "Seleccionar idioma",
    },
    hero: {
      titleLine1: "Dale a la IA",
      titleLine2Before: "un ",
      titleAccent: "gesto",
      titleLine2After: " táctil y vivo",
      subBeforeRive: "Librería 3D de mano derecha para agentes de IA 100% con ",
      subLine1AfterRive:
        " (GPU Canvas · AnimaScript · WGSL).",
      subLine2: "Un solo rig, 10 estados fluidos y 15 shaders.",
      copyInstallAria: "Copiar comando de instalación",
      togglePkgTitle: "Cambiar npm / pnpm",
      ctaStudio: "Código abierto gratis",
      pillStageAria: "Vista previa de píldora de estado IA",
      pauseLabel: "Pausar rotación",
      playLabel: "Reanudar rotación",
      toLightAria: "Cambiar a fondo claro",
      toDarkAria: "Cambiar a fondo oscuro",
      toLightTitle: "Fondo claro",
      toDarkTitle: "Fondo oscuro",
      pillAdvanceTitle: "Haz clic para cambiar de estado",
      pillTabsAria: "Cambiar estado de vista previa",
      courseLink: "Proyecto insignia de código abierto de RiveCN",
    },
    studio: {
      ariaLabel: "Estudio 3D de materiales y gestos",
      eyebrow: "Estudio",
      titleBefore: "Los 10 estados y 15 ",
      titleAccent: "materiales",
      titleAfter: "",
      lede: "Elige un gesto a la izquierda y cambia de shader abajo; la píldora superior se sincroniza en vivo.",
      stateRailAria: "Estados de IA",
      toLightBtn: "Lienzo claro",
      toDarkBtn: "Lienzo oscuro",
      toLightAria: "Cambiar a lienzo claro",
      toDarkAria: "Cambiar a lienzo oscuro",
      captionParallaxThermal: "Mueve el cursor para paralaje 3D y ondas térmicas",
      captionParallax: "Mueve el cursor para paralaje 3D",
      sizeStripLabel: "Prueba de silueta pequeña",
      materialHeading: "Shaders WGSL · 15 estilos",
      colorLabel: "Color",
      fixedColorLabel: "Fijo",
      customColor: "Otro",
      customColorTitle: "Elegir color personalizado",
      customColorAria: "Color personalizado",
      intensityLabel: "Intensidad / Ritmo",
      intensityAria: "Intensidad y ritmo",
      parallaxToggle: "Paralaje 3D",
      loopToggle: "Repetir",
    },
    code: {
      eyebrow: "Integración multiplataforma",
      titleBefore: "Un ",
      titleAccent: ".riv",
      titleAfter: " para todo",
      ledeBefore: "Un único ",
      ledeAfter:
        " firmado impulsa React, Vue, Web Components, iOS, Android, Flutter y React Native.",
      tabsAria: "Pestañas de plataforma",
      nativeTabsAria: "Selector nativo",
      tabReact: "React",
      tabVercel: "Vercel AI",
      tabVue: "Vue",
      tabWeb: "HTML · Svelte",
      tabNative: "iOS · Android · Flutter",
      tabProps: "API",
      downloadRiv: "Descargar sq_palma.riv",
      downloadRivTitle: "Descargar sq_palma.riv firmado",
      copied: "Copiado",
      copyPrefix: "Copiar",
      tableHeaders: ["Prop", "Tipo", "Por defecto", "Descripción"],
      defaultBundled: "Incluido",
      defaultRiv: ".riv firmado",
      propDescs: {
        state: "10 estados semánticos para IA y agentes",
        material: "15 materiales en tiempo real",
        color: "Color hex para materiales personalizables",
        intensity: "Intensidad / ritmo de movimiento (0–1)",
        size: "Tamaño cuadrado en píxeles",
        followCursor: "Paralaje 3D y onda térmica",
        freezeWhenIdle: "Congela captura y libera WebGL en reposo",
        loopOneShot: "Repite animaciones únicas (done / error)",
        rivSrc: "Usa Rive GPU Canvas; pasa null para HBIN",
        hbinSrc: "URL opcional para hand.hbin",
      },
      statesNoteLabel: "10 estados: ",
      materialsNoteLabel: "15 materiales: ",
      metrics: [
        { value: "838 KB", label: "sq_palma.riv firmado" },
        { value: "8,652 tris", label: "Rig suave de 20 huesos" },
        { value: "0 Three.js", label: "Rive GPU Canvas puro" },
        { value: "7 plataformas", label: "Web / Vue / Nativo" },
      ],
      comments: {
        reactLine1: "// Paquete único: ejecuta sq_palma.riv firmado por defecto",
        reactLine2: "// Incluye respaldo HBIN y matcaps sin copiar a public/",
        vueLine1: "npm i sq-palma",
        webLine1: "npm i sq-palma — sin dependencias para HTML / Svelte / Astro",
        webLine2: "Exportar .riv para nativo o CDN:",
        swiftLine1: "// SwiftPM (experimental): incluye sq_palma.riv",
        androidLine1: "// Gradle / JitPack (experimental): incluye res/raw/sq_palma.riv",
        flutterLine1: "// pubspec.yaml -> packages/flutter (experimental): incluye sq_palma.riv",
        rnLine1: "// npm i sq-palma (experimental) + npx sq-palma-assets ios/Resources --riv-only",
      },
    },
    course: {
      eyebrow: "Curso de Rive en chino",
      title: "¿Quieres crear estos shaders 3D en Rive desde cero?",
      lede: "RiveCN es la comunidad Rive más grande de China. Su curso para principiantes — compartido y recomendado por el CEO de Rive — cubre máquinas de estado, Data Binding, scripts y colaboración con IA.",
      cta: "Ver temario",
      modules: [
        {
          step: "01",
          title: "Estados y Data Binding",
          desc: "Domina ViewModels y enlaces tipados para React y apps nativas.",
        },
        {
          step: "02",
          title: "AnimaScript (Wasm)",
          desc: "Carga un solo rig, mezcla poses con cuaterniones y añade interactividad.",
        },
        {
          step: "03",
          title: "Shaders WGSL propios",
          desc: "Crea los 15 materiales: térmico, gel esmerilado, brillo, toon y más.",
        },
      ],
    },
    footer: {
      builtWith: "SQ-Palma · Hecho con Rive",
      engineRive: "Rive firmado (.riv)",
      engineHbin: "Vista previa HBIN",
      demo: "Demo",
      studio: "Estudio",
      docs: "Docs",
      github: "GitHub",
      course: "Curso Rive",
    },
    states: {
      idle: {
        name: "Reposo",
        gesture: "Palma flotando hacia arriba",
        description: "Mano relajada hacia arriba con flotación lenta lista para responder.",
        pillText: "Listo",
      },
      listening: {
        name: "Escuchando",
        gesture: "Mano en copa receptiva",
        description: "Inclinada de lado mientras los anillos atraen el sonido a la palma.",
        pillText: "Escuchando...",
      },
      thinking: {
        name: "Pensando",
        gesture: "Tamborileo de dedos",
        description: "Secuencia del meñique al índice con pulso de calor en las yemas.",
        pillText: "Pensando...",
      },
      searching: {
        name: "Buscando",
        gesture: "Pasar páginas rápido",
        description: "Movimiento ágil entre índice y pulgar con barrido de escaneo.",
        pillText: "Buscando...",
      },
      tool: {
        name: "Herramienta",
        gesture: "Pinza de precisión",
        description: "Gesto C de ajuste fino con calor enfocado en las puntas.",
        pillText: "Trabajando...",
      },
      streaming: {
        name: "Escribiendo",
        gesture: "Ola lateral fluida",
        description: "Una onda en S recorre suavemente de la muñeca a los dedos.",
        pillText: "Escribiendo...",
      },
      approval: {
        name: "Aprobación",
        gesture: "Palma abierta de pausa",
        description: "Mano erguida con leve rebote esperando confirmación.",
        pillText: "Requiere aprobación...",
      },
      done: {
        name: "Listo",
        gesture: "Chasquido limpio",
        description: "Chasquido con destello turquesa-dorado antes de volver a reposo.",
        pillText: "Listo",
      },
      error: {
        name: "Error",
        gesture: "Sacudida breve y suave",
        description: "Leve retroceso y vibración lateral para suavizar el aviso.",
        pillText: "Algo salió mal",
      },
      queued: {
        name: "En cola",
        gesture: "Toque rítmico en mesa",
        description: "Puntas apoyadas golpeando en oleadas mientras espera turno.",
        pillText: "En cola...",
      },
    },
    materials: {
      thermal: { name: "Térmico" },
      frosted: { name: "Esmerilado" },
      metal: { name: "Metal" },
      plasticine: { name: "Plastilina" },
      candy: { name: "Caramelo" },
      glitter: { name: "Purpurina" },
      membrane: { name: "Membrana" },
      quicksand: { name: "Arena fluida" },
      cathode: { name: "Cátodo" },
      titanium: { name: "Titanio" },
      clay: { name: "Arcilla" },
      aurora: { name: "Aurora" },
      sunset: { name: "Atardecer" },
      squish: { name: "Gelatina" },
      toon: { name: "Toon" },
    },
  },

  fr: {
    seo: {
      title: "SQ-Palma — Bibliothèque 3D de gestes pour IA · Conçue avec Rive",
      description:
        "Composants 3D multiplateformes de gestes de main pour agents IA. Propulsée par Rive GPU Canvas, AnimaScript et WGSL avec 10 états et 15 matériaux.",
    },
    nav: {
      ariaLabel: "Navigation principale",
      demo: "Démo",
      studio: "Studio",
      integration: "Intégration",
      github: "GitHub",
      course: "Cours Rive",
      languageLabel: "Choisir la langue",
    },
    hero: {
      titleLine1: "Donnez à l’IA",
      titleLine2Before: "un ",
      titleAccent: "geste",
      titleLine2After: " vivant et chaleureux",
      subBeforeRive: "Bibliothèque 3D de main droite 100 % ",
      subLine1AfterRive:
        " (GPU Canvas · AnimaScript · WGSL) pour agents IA.",
      subLine2: "Un seul rig, 10 états fluides, 15 shaders.",
      copyInstallAria: "Copier la commande d’installation",
      togglePkgTitle: "Basculer npm / pnpm",
      ctaStudio: "Open source gratuit",
      pillStageAria: "Aperçu de la pilule d’état IA",
      pauseLabel: "Mettre en pause",
      playLabel: "Reprendre la rotation",
      toLightAria: "Passer en fond clair",
      toDarkAria: "Passer en fond sombre",
      toLightTitle: "Fond clair",
      toDarkTitle: "Fond sombre",
      pillAdvanceTitle: "Cliquer pour l’état suivant",
      pillTabsAria: "Choisir l’état affiché",
      courseLink: "Projet open source phare de RiveCN",
    },
    studio: {
      ariaLabel: "Studio 3D matériaux et gestes",
      eyebrow: "Studio",
      titleBefore: "Les 10 états et 15 ",
      titleAccent: "matériaux",
      titleAfter: "",
      lede: "Choisissez un geste à gauche et un shader ci-dessous ; la pilule du haut se synchronise en direct.",
      stateRailAria: "États IA",
      toLightBtn: "Fond clair",
      toDarkBtn: "Fond sombre",
      toLightAria: "Passer au fond clair",
      toDarkAria: "Passer au fond sombre",
      captionParallaxThermal: "Déplacez le curseur pour la parallaxe 3D et l’onde thermique",
      captionParallax: "Déplacez le curseur pour la parallaxe 3D",
      sizeStripLabel: "Vérification en petite taille",
      materialHeading: "Shaders WGSL · 15 styles",
      colorLabel: "Teinte",
      fixedColorLabel: "Fixe",
      customColor: "Perso",
      customColorTitle: "Choisir une couleur personnalisée",
      customColorAria: "Couleur personnalisée",
      intensityLabel: "Intensité / Rythme",
      intensityAria: "Intensité et rythme",
      parallaxToggle: "Parallaxe 3D",
      loopToggle: "Boucler",
    },
    code: {
      eyebrow: "Intégration multiplateforme",
      titleBefore: "Un ",
      titleAccent: ".riv",
      titleAfter: " pour toutes les plateformes",
      ledeBefore: "Un seul fichier signé ",
      ledeAfter:
        " pilote React, Vue, Web Components, iOS, Android, Flutter et React Native.",
      tabsAria: "Onglets de plateforme",
      nativeTabsAria: "Sélecteur natif",
      tabReact: "React",
      tabVercel: "Vercel AI",
      tabVue: "Vue",
      tabWeb: "HTML · Svelte",
      tabNative: "iOS · Android · Flutter",
      tabProps: "API",
      downloadRiv: "Télécharger sq_palma.riv",
      downloadRivTitle: "Télécharger sq_palma.riv signé",
      copied: "Copié",
      copyPrefix: "Copier",
      tableHeaders: ["Prop", "Type", "Défaut", "Description"],
      defaultBundled: "Inclus",
      defaultRiv: ".riv signé",
      propDescs: {
        state: "10 états sémantiques pour IA et agents",
        material: "15 matériaux shader en temps réel",
        color: "Couleur hex des matériaux personnalisables",
        intensity: "Intensité / rythme du mouvement (0–1)",
        size: "Taille carrée en pixels",
        followCursor: "Parallaxe 3D et onde thermique",
        freezeWhenIdle: "Fige l’image et libère WebGL au repos",
        loopOneShot: "Boucle les actions uniques (done / error)",
        rivSrc: "Rive GPU Canvas par défaut ; null pour HBIN",
        hbinSrc: "URL optionnelle de hand.hbin",
      },
      statesNoteLabel: "10 états : ",
      materialsNoteLabel: "15 matériaux : ",
      metrics: [
        { value: "838 KB", label: "sq_palma.riv signé" },
        { value: "8,652 tris", label: "Rig fluide à 20 os" },
        { value: "0 Three.js", label: "Rive GPU Canvas pur" },
        { value: "7 plateformes", label: "Web / Vue / Natif" },
      ],
      comments: {
        reactLine1: "// Paquet unique : exécute sq_palma.riv signé par défaut",
        reactLine2: "// Secours HBIN et matcaps intégrés sans copie manuelle",
        vueLine1: "npm i sq-palma",
        webLine1: "npm i sq-palma — zéro dépendance pour HTML / Svelte / Astro",
        webLine2: "Exporter le .riv pour natif ou CDN :",
        swiftLine1: "// SwiftPM (expérimental) : sq_palma.riv intégré",
        androidLine1: "// Gradle / JitPack (expérimental) : res/raw/sq_palma.riv intégré",
        flutterLine1: "// pubspec.yaml -> packages/flutter (expérimental) : sq_palma.riv intégré",
        rnLine1: "// npm i sq-palma (expérimental) + npx sq-palma-assets ios/Resources --riv-only",
      },
    },
    course: {
      eyebrow: "Cours Rive en chinois",
      title: "Envie de créer ces shaders 3D Rive de zéro ?",
      lede: "RiveCN est la plus grande communauté Rive en Chine. Sa série débutant — partagée et aimée par le PDG de Rive — couvre machines d’état, Data Binding, scripts et collaboration IA.",
      cta: "Voir le programme",
      modules: [
        {
          step: "01",
          title: "États et Data Binding",
          desc: "Maîtrisez les ViewModels et liaisons typées pour React et le natif.",
        },
        {
          step: "02",
          title: "AnimaScript (Wasm)",
          desc: "Chargez un rig unique, fondez les poses par quaternions et rendez-le interactif.",
        },
        {
          step: "03",
          title: "Shaders WGSL sur mesure",
          desc: "Codez les 15 textures : thermique, gelée dépolie, paillettes, toon, etc.",
        },
      ],
    },
    footer: {
      builtWith: "SQ-Palma · Conçu avec Rive",
      engineRive: "Rive signé (.riv)",
      engineHbin: "Aperçu HBIN",
      demo: "Démo",
      studio: "Studio",
      docs: "Docs",
      github: "GitHub",
      course: "Cours Rive",
    },
    states: {
      idle: {
        name: "Veille",
        gesture: "Paume flottante vers le haut",
        description: "Main détendue vers le haut flottant doucement, prête à répondre.",
        pillText: "Prêt",
      },
      listening: {
        name: "Écoute",
        gesture: "Main en coupe attentive",
        description: "Inclinée sur le côté avec des anneaux attirant le son vers la paume.",
        pillText: "Écoute...",
      },
      thinking: {
        name: "Réflexion",
        gesture: "Tapotement des quatre doigts",
        description: "Cascade rythmée de l’auriculaire à l’index avec chaleur croissante.",
        pillText: "Réflexion...",
      },
      searching: {
        name: "Recherche",
        gesture: "Feuilleter rapidement",
        description: "Mouvement vif entre index et pouce avec balayage magenta.",
        pillText: "Recherche...",
      },
      tool: {
        name: "Outil",
        gesture: "Pince de précision",
        description: "Geste C de réglage fin avec chaleur concentrée au bout des doigts.",
        pillText: "En cours...",
      },
      streaming: {
        name: "Flux",
        gesture: "Vague latérale fluide",
        description: "Une onde en S glisse du poignet jusqu’au bout des doigts.",
        pillText: "Rédaction...",
      },
      approval: {
        name: "Validation",
        gesture: "Paume ouverte levée",
        description: "Main dressée avec léger rebond en attente de confirmation.",
        pillText: "Validation requise...",
      },
      done: {
        name: "Terminé",
        gesture: "Claquement de doigts",
        description: "Claquement net suivi d’un halo turquoise-or avant retour au calme.",
        pillText: "Terminé",
      },
      error: {
        name: "Erreur",
        gesture: "Légère secousse latérale",
        description: "Bref recul et tremblement doux pour adoucir l’alerte.",
        pillText: "Une erreur est survenue",
      },
      queued: {
        name: "En file",
        gesture: "Tapotement rythmique",
        description: "Doigts posés sur le bureau tapotant par vagues en attendant son tour.",
        pillText: "En file...",
      },
    },
    materials: {
      thermal: { name: "Thermique" },
      frosted: { name: "Givré" },
      metal: { name: "Métal" },
      plasticine: { name: "Pâte" },
      candy: { name: "Bonbon" },
      glitter: { name: "Paillettes" },
      membrane: { name: "Membrane" },
      quicksand: { name: "Sable" },
      cathode: { name: "Cathode" },
      titanium: { name: "Titane" },
      clay: { name: "Argile" },
      aurora: { name: "Aurore" },
      sunset: { name: "Crépuscule" },
      squish: { name: "Gelée" },
      toon: { name: "Toon" },
    },
  },
};

function setMetaContent(selector: string, content: string): void {
  const el = document.querySelector<HTMLMetaElement>(selector);
  if (el) el.setAttribute("content", content);
}

export function syncDocumentSeo(locale: Locale): void {
  if (typeof document === "undefined") return;
  const meta = LOCALES.find((l) => l.code === locale) ?? LOCALES[0];
  const msg = MESSAGES[locale];
  const canonicalUrl =
    locale === "en" ? SITE_BASE_URL : `${SITE_BASE_URL}?lang=${locale}`;

  document.documentElement.lang = locale;
  document.title = msg.seo.title;

  setMetaContent('meta[name="description"]', msg.seo.description);
  setMetaContent('meta[property="og:title"]', msg.seo.title);
  setMetaContent('meta[property="og:description"]', msg.seo.description);
  setMetaContent('meta[property="og:url"]', canonicalUrl);
  setMetaContent('meta[property="og:locale"]', meta.ogLocale);
  setMetaContent('meta[name="twitter:title"]', msg.seo.title);
  setMetaContent('meta[name="twitter:description"]', msg.seo.description);

  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (canonical) canonical.setAttribute("href", canonicalUrl);
}
