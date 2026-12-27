export type PalmaState =
  | "idle"
  | "listening"
  | "thinking"
  | "searching"
  | "tool"
  | "streaming"
  | "approval"
  | "done"
  | "error"
  | "queued";

export type PalmaMaterial =
  | "thermal"
  | "frosted"
  | "metal"
  | "plasticine"
  | "candy"
  | "glitter"
  | "membrane"
  | "quicksand"
  | "cathode"
  | "titanium"
  | "clay"
  | "aurora"
  | "sunset"
  | "squish"
  | "toon";

export type PalmaEngineMode = "rive" | "hbin-preview" | "frozen-snapshot";

export interface PalmaStateMeta {
  id: PalmaState;
  index: number;
  label: string;
  zhLabel: string;
  gesture: string;
  description: string;
  loop: boolean;
  defaultIntensity: number;
}

export interface PalmaMaterialMeta {
  id: PalmaMaterial;
  index: number;
  label: string;
  zhLabel: string;
  description: string;
  preferredCanvas: "dark" | "light";
  defaultColor: string;
  supportsColor: boolean;
}

export const PALMA_STATES: readonly PalmaStateMeta[] = [
  {
    id: "idle",
    index: 0,
    label: "Idle",
    zhLabel: "待命",
    gesture: "掌心朝上慢浮呼吸",
    description: "自然微张手心朝上，极慢上下浮动与指尖惯性开合，随时可唤醒",
    loop: true,
    defaultIntensity: 0.45,
  },
  {
    id: "listening",
    index: 1,
    label: "Listening",
    zhLabel: "聆听",
    gesture: "侧耳杯状轻托",
    description: "小指侧向前微倾呈 C 形轻托倾听，手指沉稳微动，伴随向掌心收拢的声波光圈",
    loop: true,
    defaultIntensity: 0.65,
  },
  {
    id: "thinking",
    index: 2,
    label: "Thinking",
    zhLabel: "深度推理",
    gesture: "四指依次轻敲",
    description: "小指到食指依次轻敲节拍，指尖热量脉冲升温",
    loop: true,
    defaultIntensity: 0.78,
  },
  {
    id: "searching",
    index: 3,
    label: "Searching",
    zhLabel: "联网检索",
    gesture: "拇食指翻页扫寻",
    description: "食指与拇指利落翻页拨动，腕部洋红光带逐段上扫",
    loop: true,
    defaultIntensity: 0.72,
  },
  {
    id: "tool",
    index: 4,
    label: "Tool Calling",
    zhLabel: "调用工具",
    gesture: "C形精准捏合微调",
    description: "拇指与食指形成标志性 C 型微调捏合，指尖热源聚焦",
    loop: true,
    defaultIntensity: 0.82,
  },
  {
    id: "streaming",
    index: 5,
    label: "Streaming",
    zhLabel: "流式输出",
    gesture: "侧向波浪展指",
    description: "掌心侧向五指错落伸展，从手腕到指尖传递顺滑 S 形水流波浪",
    loop: true,
    defaultIntensity: 0.85,
  },
  {
    id: "approval",
    index: 6,
    label: "Needs Approval",
    zhLabel: "等待确认",
    gesture: "立掌轻点示意",
    description: "五指舒展并拢、掌心向前微后仰，带柔和点停回弹等待确认",
    loop: true,
    defaultIntensity: 0.6,
  },
  {
    id: "done",
    index: 7,
    label: "Done",
    zhLabel: "任务完成",
    gesture: "利落打响指绽放",
    description: "干脆打响指后青金光晕扩散，随后自动柔和回落待命",
    loop: false,
    defaultIntensity: 0.9,
  },
  {
    id: "error",
    index: 8,
    label: "Error",
    zhLabel: "报错 / 中断",
    gesture: "短促左右微晃",
    description: "轻收微缩配合短促左右晃动，温和提示异常状态",
    loop: false,
    defaultIntensity: 0.85,
  },
  {
    id: "queued",
    index: 9,
    label: "Queued",
    zhLabel: "排队中",
    gesture: "指尖依次轻敲桌面",
    description: "指尖着地平视桌面，四指一波一波有节奏轻敲（噔噔噔噔），传达排队等待感",
    loop: true,
    defaultIntensity: 0.6,
  },
] as const;

export const PALMA_MATERIALS: readonly PalmaMaterialMeta[] = [
  {
    id: "thermal",
    index: 0,
    label: "Thermal",
    zhLabel: "热成像",
    description: "SQ-Palma 标志性黑底红外伪彩色带 + 荧光 Fresnel 边缘光",
    preferredCanvas: "dark",
    defaultColor: "#E7E8E2",
    supportsColor: false,
  },
  {
    id: "frosted",
    index: 1,
    label: "Frosted",
    zhLabel: "磨砂果冻",
    description: "半透明磨砂软胶与奶油白渐变内透光，支持自由调色",
    preferredCanvas: "light",
    defaultColor: "#FF4524",
    supportsColor: true,
  },
  {
    id: "metal",
    index: 2,
    label: "Metal",
    zhLabel: "磨损金属",
    description: "做旧拉丝银铬金属，高对比棚拍反射与划痕肌理（固定原色）",
    preferredCanvas: "dark",
    defaultColor: "#B8BDC4",
    supportsColor: false,
  },
  {
    id: "plasticine",
    index: 3,
    label: "Plasticine",
    zhLabel: "手捏橡皮泥",
    description: "定格动画风手捏橡皮泥，柔和指压起伏与温润蜡感高光，支持调色",
    preferredCanvas: "light",
    defaultColor: "#FFC83D",
    supportsColor: true,
  },
  {
    id: "candy",
    index: 4,
    label: "Candy",
    zhLabel: "霓虹糖果",
    description: "高饱和空气喷绘霓虹糖果 + 鲜明菲涅尔边缘高光，支持调色",
    preferredCanvas: "dark",
    defaultColor: "#FF4D94",
    supportsColor: true,
  },
  {
    id: "glitter",
    index: 5,
    label: "Glitter",
    zhLabel: "糖霜星闪",
    description: "轻盈粉彩渐变叠加双层 3D 星闪颗粒与柔雾糖霜光晕，支持调色",
    preferredCanvas: "light",
    defaultColor: "#2AC9FF",
    supportsColor: true,
  },
  {
    id: "membrane",
    index: 6,
    label: "Membrane",
    zhLabel: "半透膜砂",
    description: "柔光通透磨砂薄膜与均匀背光散射，支持自由调色",
    preferredCanvas: "dark",
    defaultColor: "#38B6FF",
    supportsColor: true,
  },
  {
    id: "quicksand",
    index: 7,
    label: "Quicksand",
    zhLabel: "渐变流沙",
    description: "深邃午夜核心向电光紫与流金边缘光晕过渡（固定原色）",
    preferredCanvas: "dark",
    defaultColor: "#FFD14D",
    supportsColor: false,
  },
  {
    id: "cathode",
    index: 8,
    label: "Cathode",
    zhLabel: "电子管",
    description: "复古 CRT 荧光扫描线与柔和刷新光带，支持自由调色",
    preferredCanvas: "dark",
    defaultColor: "#9BF24B",
    supportsColor: true,
  },
  {
    id: "titanium",
    index: 9,
    label: "Titanium",
    zhLabel: "钛合金",
    description: "航空级拉丝暗银钛合金与液态柔光反射（固定原色）",
    preferredCanvas: "dark",
    defaultColor: "#A6ABB8",
    supportsColor: false,
  },
  {
    id: "clay",
    index: 10,
    label: "Clay Blank",
    zhLabel: "白模",
    description: "Cycles 烘焙雕塑级白模质感，细腻柔和光影过渡，支持调色",
    preferredCanvas: "dark",
    defaultColor: "#EAEBE8",
    supportsColor: true,
  },
  {
    id: "aurora",
    index: 11,
    label: "Aurora",
    zhLabel: "北极光",
    description: "极夜深黑核心与流动薄雾极光菲涅尔边缘，支持自由调色",
    preferredCanvas: "dark",
    defaultColor: "#5BA8FF",
    supportsColor: true,
  },
  {
    id: "sunset",
    index: 12,
    label: "Sunset",
    zhLabel: "日落霓虹",
    description: "炽热橘金至奶白日落渐变与白热霓虹描边（固定原色）",
    preferredCanvas: "dark",
    defaultColor: "#FF8A24",
    supportsColor: false,
  },
  {
    id: "squish",
    index: 13,
    label: "Squish",
    zhLabel: "透明捏捏",
    description: "烟熏紫梅透明胶体与悬浮暖黄星核（固定原色）",
    preferredCanvas: "dark",
    defaultColor: "#D67BC7",
    supportsColor: false,
  },
  {
    id: "toon",
    index: 14,
    label: "Toon",
    zhLabel: "卡通",
    description: "平涂波普赛璐璐着色搭配撞色漫画描边，支持自由调色",
    preferredCanvas: "dark",
    defaultColor: "#A8EA3A",
    supportsColor: true,
  },
] as const;

export const STATE_TO_INDEX: Record<PalmaState, number> = {
  idle: 0,
  listening: 1,
  thinking: 2,
  searching: 3,
  tool: 4,
  streaming: 5,
  approval: 6,
  done: 7,
  error: 8,
  queued: 9,
};

export const MATERIAL_TO_INDEX: Record<PalmaMaterial, number> = {
  thermal: 0,
  frosted: 1,
  metal: 2,
  plasticine: 3,
  candy: 4,
  glitter: 5,
  membrane: 6,
  quicksand: 7,
  cathode: 8,
  titanium: 9,
  clay: 10,
  aurora: 11,
  sunset: 12,
  squish: 13,
  toon: 14,
};

export interface PalmaOptions {
  /** Current AI / Agent semantic state (default: "idle") */
  state?: PalmaState;
  /** Material preset (unified global default: "thermal") */
  material?: PalmaMaterial;
  /** Base / accent hex color used by all color-customizable materials (default: "#E7E8E2") */
  color?: string;
  /** Semantic energy / intensity 0..1 (e.g. token throughput or mic amplitude) */
  intensity?: number;
  /** Square rendered size in CSS pixels (default: 96) */
  size?: number;
  /** Enable subtle mouse 3D parallax & thermal cursor ripple (default: true) */
  followCursor?: boolean;
  /** Auto-freeze to static snapshot & release WebGL context when idle/offscreen (default: true) */
  freezeWhenIdle?: boolean;
  /** Keep one-shot states ("done" / "error") looping (useful in demos/playgrounds) */
  loopOneShot?: boolean;
  /**
   * URL to a signed Rive `.riv` file built with GPU Canvas.
   * Defaults to the bundled signed `sq_palma.riv`. Pass `null` or `""` to skip Rive and use HBIN fallback directly.
   */
  rivSrc?: string | null;
  /** Optional custom URL to fallback `hand.hbin` (defaults to bundled package asset) */
  hbinSrc?: string;
  /** Optional custom URL to fallback `matcap_clay.png` (defaults to bundled package asset) */
  clayMatcapSrc?: string;
  /** Optional custom URL to fallback `matcap_metal.png` (defaults to bundled package asset) */
  metalMatcapSrc?: string;
  /** Accessible label override */
  ariaLabel?: string;
  /** Callback when active runtime engine changes */
  onEngineChange?: (mode: PalmaEngineMode) => void;
}

export interface PalmaController {
  /** Update state/material/color/intensity/pointer smoothly without recreating WebGL context */
  update: (patch: Partial<PalmaOptions> & { pointerX?: number; pointerY?: number }) => void;
  /** Resize canvas drawing surface according to DPR */
  resize: (size: number) => void;
  /** Pause/resume rendering loop without tearing down the WebGL2 context (ideal for scroll visibility) */
  setActive: (active: boolean) => void;
  /** Capture a non-blank PNG data URL snapshot (returns null if blank or tainted) */
  captureSnapshot: () => string | null;
  /** Current active rendering engine */
  getEngine: () => PalmaEngineMode | null;
  /** Destroy active Rive / fallback renderer and release GPU resources */
  dispose: () => void;
}
