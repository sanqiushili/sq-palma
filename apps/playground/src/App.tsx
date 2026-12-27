import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  PALMA_MATERIALS,
  PALMA_STATES,
  PalmaHand,
  webglBudget,
  type PalmaEngineMode,
  type PalmaMaterial,
  type PalmaState,
} from "sq-palma/react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Moon,
  Pause,
  Play,
  Sun,
} from "lucide-react";

const COURSE_URL = "https://rivecn.com/courses";
const GITHUB_URL = "https://github.com/sanqiushili/sq-palma";

const SWATCHES = [
  { hex: "#2AC9FF", name: "Glitter Cyan" },
  { hex: "#FF2BB8", name: "Glitter Pink" },
  { hex: "#22D468", name: "Glitter Mint" },
  { hex: "#FF4D94", name: "Candy Pink" },
  { hex: "#FF4524", name: "Persimmon Jelly" },
  { hex: "#FFC83D", name: "Sunny Clay" },
  { hex: "#9BF24B", name: "Cathode Lime" },
  { hex: "#A8EA3A", name: "Toon Acid" },
  { hex: "#5BA8FF", name: "Aurora Blue" },
  { hex: "#EAEBE8", name: "Clay Blank" },
];

interface HeroPillState {
  state: PalmaState;
  label: string;
  text: string;
  shimmer: boolean;
  autoPlay: boolean;
}

const HERO_PILL_STATES: HeroPillState[] = [
  { state: "listening", label: "Listening", text: "Agent listening...", shimmer: true, autoPlay: true },
  { state: "queued", label: "Queued", text: "Queued...", shimmer: true, autoPlay: true },
  { state: "thinking", label: "Thinking", text: "Thinking...", shimmer: true, autoPlay: true },
  { state: "searching", label: "Searching", text: "Searching...", shimmer: true, autoPlay: true },
  { state: "tool", label: "Working", text: "Working...", shimmer: true, autoPlay: true },
  { state: "streaming", label: "Writing", text: "Writing...", shimmer: true, autoPlay: true },
  { state: "approval", label: "Approval", text: "Needs approval...", shimmer: true, autoPlay: true },
  { state: "done", label: "Done", text: "Done", shimmer: false, autoPlay: true },
  { state: "error", label: "Error", text: "Something went wrong", shimmer: false, autoPlay: false },
];

const AUTO_SEQUENCE = HERO_PILL_STATES.filter((s) => s.autoPlay);

const COURSE_MODULES = [
  {
    step: "01",
    title: "状态机 & Data Binding",
    desc: "从零掌握 Rive 视图模型、枚举绑定与丝滑状态切换，直接对接 React / 原生端。",
    featured: true,
  },
  {
    step: "02",
    title: "AnimaScript (Wasm)",
    desc: "使用新一代脚本系统驱动单骨骼加载、四元数 Crossfade 融合与实时交互。",
    featured: false,
  },
  {
    step: "03",
    title: "WGSL 自定义着色器",
    desc: "亲手编写热成像、磨砂果冻、星闪、卡通描边等 15 套设计师级实时材质。",
    featured: false,
  },
];

export default function App() {
  const [pkgMgr, setPkgMgr] = useState<"npm" | "pnpm">("npm");

  // Shared material & theme state across Hero Agent Window and 3D Studio
  const [material, setMaterial] = useState<PalmaMaterial>("thermal");
  const [color, setColor] = useState<string>("#E7E8E2");
  const [stageTheme, setStageTheme] = useState<"dark" | "light">("dark");
  const [engineMode, setEngineMode] = useState<PalmaEngineMode>("hbin-preview");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Hero floating AI status pill state
  const [heroState, setHeroState] = useState<PalmaState>("thinking");
  const [autoPlay, setAutoPlay] = useState<boolean>(true);
  const autoTimerRef = useRef<number | null>(null);

  // Studio (#studio) independent inspection state
  const [studioState, setStudioState] = useState<PalmaState>("thinking");
  const [intensity, setIntensity] = useState<number>(0.75);
  const [followCursor, setFollowCursor] = useState<boolean>(true);
  const [loopOneShot, setLoopOneShot] = useState<boolean>(true);
  const [docTab, setDocTab] = useState<
    "react" | "vercel" | "vue" | "web" | "native" | "props"
  >("react");
  const [nativePlatform, setNativePlatform] = useState<
    "swiftui" | "android" | "flutter" | "rn"
  >("swiftui");

  // Raise WebGL budget so Hero pill + Studio hand + 3 size-strip hands never evict each other
  useEffect(() => {
    webglBudget.setLimit(6);
  }, []);

  // Calmly cycle Hero floating status pill every 2.6s
  useEffect(() => {
    if (!autoPlay) return;
    const currentIdx = AUTO_SEQUENCE.findIndex((s) => s.state === heroState);
    const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % AUTO_SEQUENCE.length : 0;

    autoTimerRef.current = window.setTimeout(() => {
      setHeroState(AUTO_SEQUENCE[nextIdx].state);
    }, 2600);

    return () => {
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
    };
  }, [autoPlay, heroState]);

  const currentHeroPill = useMemo(
    () => HERO_PILL_STATES.find((s) => s.state === heroState) ?? HERO_PILL_STATES[2],
    [heroState]
  );

  const currentStudioMeta = useMemo(
    () => PALMA_STATES.find((s) => s.id === studioState) ?? PALMA_STATES[0],
    [studioState]
  );

  const currentMaterialMeta = useMemo(
    () => PALMA_MATERIALS.find((m) => m.id === material) ?? PALMA_MATERIALS[0],
    [material]
  );

  const installCmd =
    pkgMgr === "npm" ? "npm i sq-palma" : "pnpm add sq-palma";

  const handleMaterialPick = (nextMat: PalmaMaterial) => {
    setMaterial(nextMat);
    const meta = PALMA_MATERIALS.find((m) => m.id === nextMat);
    if (meta) {
      setStageTheme(meta.preferredCanvas);
      setColor(meta.defaultColor);
    }
  };

  const handleHeroPick = (nextState: PalmaState) => {
    setAutoPlay(false);
    setHeroState(nextState);
  };

  const handleHeroAdvance = () => {
    const idx = HERO_PILL_STATES.findIndex((s) => s.state === heroState);
    const next = HERO_PILL_STATES[(idx + 1) % HERO_PILL_STATES.length];
    setAutoPlay(false);
    setHeroState(next.state);
  };

  const reactSnippet = useMemo(() => {
    const propsLines = [
      `      state="${studioState}"`,
      material !== "thermal" ? `      material="${material}"` : null,
      currentMaterialMeta.supportsColor && color !== "#E7E8E2"
        ? `      color="${color}"`
        : null,
      `      intensity={${intensity.toFixed(2)}}`,
      `      size={72}`,
      followCursor ? `      followCursor` : `      followCursor={false}`,
    ].filter(Boolean);

    return `import { PalmaHand } from "sq-palma/react";

// 单包多入口：默认运行签名版 sq_palma.riv（Rive GPU Canvas + AnimaScript + WGSL）
// 自动内置 fallback hand.hbin 与贴图，无需手动拷贝至 public/
export function StatusBadge() {
  return (
    <PalmaHand
${propsLines.join("\n")}
    />
  );
}`;
  }, [
    studioState,
    material,
    color,
    intensity,
    followCursor,
    currentMaterialMeta.supportsColor,
  ]);

  const vercelSnippet = `import { useChat } from "@ai-sdk/react";
import { PalmaHand, mapVercelAiState } from "sq-palma/react";

export function AgentStatusBar({
  isListening,
  isQueued,
  needsApproval,
}: {
  isListening?: boolean;
  isQueued?: boolean;
  needsApproval?: boolean;
}) {
  const { status, messages } = useChat();
  const last = messages[messages.length - 1];

  const handState = mapVercelAiState({
    status,
    toolInvocations: last?.toolInvocations,
    isListening,
    isQueued,
    needsApproval,
  });

  return <PalmaHand state={handState} size={48} />;
}`;

  const vueSnippet = `<!-- npm i sq-palma -->
<script setup lang="ts">
import { ref } from "vue";
import { PalmaHand, type PalmaState } from "sq-palma/vue";

const state = ref<PalmaState>("${studioState}");
</script>

<template>
  <PalmaHand
    :state="state"
    material="${material}"
    :intensity="${intensity.toFixed(2)}"
    :size="72"
    :follow-cursor="${followCursor}"
  />
</template>`;

  const webComponentSnippet = `<!-- npm i sq-palma — 零框架依赖，通吃 HTML / Svelte / Astro / Solid -->
<script type="module">
  import "sq-palma/element";
</script>

<sq-palma-hand
  state="${studioState}"
  material="${material}"
  intensity="${intensity.toFixed(2)}"
  size="72"${followCursor ? "\n  follow-cursor" : ""}
></sq-palma-hand>

<!-- 导出原生端或 CDN 签名 .riv： -->
<!-- $ npx sq-palma-assets ios/Resources --riv-only -->`;

  const nativeSnippets: Record<"swiftui" | "android" | "flutter" | "rn", string> = {
    swiftui: `// SwiftPM（experimental）：添加仓库后内置 sq_palma.riv，无需手动拖文件
import SwiftUI
import SQPalma

struct StatusBadge: View {
    var body: some View {
        PalmaHandView(
            state: .${studioState},
            material: .${material},
            intensity: ${intensity.toFixed(2)},
            size: 72
        )
    }
}`,
    android: `// Gradle / JitPack（experimental）：内置 res/raw/sq_palma.riv
import androidx.compose.ui.unit.dp
import com.sqpalma.PalmaHand
import com.sqpalma.PalmaMaterial
import com.sqpalma.PalmaState

@Composable
fun StatusBadge() {
    PalmaHand(
        state = PalmaState.${studioState.toUpperCase()},
        material = PalmaMaterial.${material.toUpperCase()},
        intensity = ${intensity.toFixed(2)}f,
        size = 72.dp
    )
}`,
    flutter: `// pubspec.yaml 引入 packages/flutter（experimental）：内置 assets/sq_palma.riv
import 'package:sq_palma/sq_palma.dart';

const PalmaHand(
  state: PalmaState.${studioState},
  material: PalmaMaterial.${material},
  intensity: ${intensity.toFixed(2)},
  size: 72,
);`,
    rn: `// npm i sq-palma（experimental）+ npx sq-palma-assets ios/Resources --riv-only
import { PalmaHand } from "sq-palma/react-native";

export function StatusBadge() {
  return (
    <PalmaHand
      state="${studioState}"
      material="${material}"
      intensity={${intensity.toFixed(2)}}
      size={72}
    />
  );
}`,
  };

  const activeDocSnippet =
    docTab === "react"
      ? reactSnippet
      : docTab === "vercel"
        ? vercelSnippet
        : docTab === "vue"
          ? vueSnippet
          : docTab === "web"
            ? webComponentSnippet
            : nativeSnippets[nativePlatform];

  const activeDocFile =
    docTab === "react"
      ? "PalmaBadge.tsx"
      : docTab === "vercel"
        ? "AgentChat.tsx"
        : docTab === "vue"
          ? "PalmaBadge.vue"
          : docTab === "web"
            ? "index.html"
            : docTab === "native"
              ? nativePlatform === "swiftui"
                ? "PalmaHandView.swift"
                : nativePlatform === "android"
                  ? "PalmaHand.kt"
                  : nativePlatform === "flutter"
                    ? "palma_hand.dart"
                    : "PalmaHand.tsx"
              : "PalmaVM / Props";

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(
      () => setCopiedId((prev) => (prev === id ? null : prev)),
      1600
    );
  };

  return (
    <div id="top">
      {/* Sticky Minimal Topbar */}
      <header className="topbar">
        <div className="topbar-inner">
          <a href="#top" className="brand">
            <span className="brand-name">SQ-Palma</span>
            <span className="brand-version">v0.1.1</span>
          </a>

          <nav className="topbar-nav" aria-label="主导航">
            <a className="nav-link" href="#demo">
              演示
            </a>
            <a className="nav-link" href="#studio">
              实验室
            </a>
            <a className="nav-link nav-hide-sm" href="#code">
              接入
            </a>
            <a
              className="nav-link nav-hide-sm"
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
            >
              <span>GitHub</span>
              <ArrowUpRight size={13} />
            </a>
            <a
              className="nav-link"
              href={COURSE_URL}
              target="_blank"
              rel="noreferrer"
            >
              <span>Rive 中文课</span>
              <ArrowUpRight size={13} />
            </a>
          </nav>
        </div>
      </header>

      <main className="container">
        {/* Section 1: Hero + Live Mini AI Agent Window */}
        <section id="demo" className="hero">
          <h1 className="hero-title">
            让 AI 的思考，
            <br />
            拥有具象的 <em>gesture</em> 与温度
          </h1>

          <p className="hero-sub">
            100% 基于 <strong>Rive</strong>（GPU Canvas · AnimaScript · WGSL）的
            3D 右手 AI 状态组件库。单骨骼 10 大 Agent 状态丝滑融合，15
            套材质一键换肤。
          </p>

          <div className="hero-actions">
            <div className="install-pill">
              <span className="install-prompt" aria-hidden="true">
                $
              </span>
              <span className="install-cmd">
                <button
                  type="button"
                  className="pkg-toggle"
                  onClick={() =>
                    setPkgMgr((m) => (m === "npm" ? "pnpm" : "npm"))
                  }
                  title="点击切换 npm / pnpm"
                >
                  {pkgMgr}
                </button>
                <span>
                  {pkgMgr === "npm"
                    ? "i sq-palma"
                    : "add sq-palma"}
                </span>
              </span>
              <button
                type="button"
                className="pill-copy-btn"
                onClick={() => copyText("install", installCmd)}
                aria-label="复制安装命令"
                title="复制安装命令"
              >
                {copiedId === "install" ? (
                  <Check size={13} />
                ) : (
                  <Copy size={13} />
                )}
              </button>
            </div>

            <a className="btn-primary" href="#studio">
              材质实验室
            </a>
          </div>

          {/* Ultra-Minimal Floating AI Status Pill Stage */}
          <div className={`pill-stage ${stageTheme}`} aria-label="AI 状态胶囊演示">
            <div className="pill-stage-tools">
              <button
                type="button"
                className="stage-icon-btn"
                onClick={() => setAutoPlay((p) => !p)}
                aria-label={autoPlay ? "暂停自动切换" : "继续自动切换"}
                title={autoPlay ? "暂停" : "自动轮播"}
              >
                {autoPlay ? <Pause size={13} /> : <Play size={13} />}
              </button>
              <button
                type="button"
                className="stage-icon-btn"
                onClick={() => setStageTheme((t) => (t === "dark" ? "light" : "dark"))}
                aria-label={stageTheme === "dark" ? "切换到浅色背景" : "切换到深色背景"}
                title={stageTheme === "dark" ? "浅色背景" : "深色背景"}
              >
                {stageTheme === "dark" ? <Sun size={13} /> : <Moon size={13} />}
              </button>
            </div>

            <button
              type="button"
              className="ai-status-pill"
              onClick={handleHeroAdvance}
              title="点击切换下一个状态"
            >
              <span className="ai-pill-hand">
                <PalmaHand
                  state={heroState}
                  material={material}
                  color={color}
                  intensity={heroState === "queued" ? 0.65 : 0.78}
                  size={56}
                  followCursor={false}
                  freezeWhenIdle={false}
                  loopOneShot={false}
                  onEngineChange={setEngineMode}
                />
              </span>
              <span
                className={`shimmer-text ${currentHeroPill.shimmer ? "is-shimmer" : "is-settled"}`}
              >
                {currentHeroPill.text}
              </span>
            </button>
          </div>

          <div className="pill-dots-nav" role="tablist" aria-label="切换展示状态">
            {HERO_PILL_STATES.map((item) => {
              const isActive = item.state === heroState;
              return (
                <button
                  key={item.state}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`pill-nav-btn ${isActive ? "active" : ""}`}
                  onClick={() => handleHeroPick(item.state)}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <a
            className="hero-meta-link"
            href={COURSE_URL}
            target="_blank"
            rel="noreferrer"
          >
            <span className="hero-meta-dot" aria-hidden="true" />
            <span>《Rive 零基础中文系列课》开源标杆项目</span>
            <ArrowUpRight size={13} />
          </a>
        </section>

        {/* Section 2: Hairline /figures-style 3D Studio */}
        <section id="studio" className="studio-section" aria-label="3D 材质与姿态实验室">
          <div className="section-head">
            <div className="eyebrow">Playground</div>
            <h2 className="section-h2">
              全部 10 种状态与 15 套 <em>materials</em>
            </h2>
            <p className="section-lede">
              左侧切换手势姿态，下方实时更换着色器皮肤；所选材质会同步应用于上方 AI
              工作窗口。
            </p>
          </div>

          <div className="studio-layout">
            {/* Left Vertical State Rail */}
            <aside className="state-rail" aria-label="AI 状态列表">
              {PALMA_STATES.map((s) => {
                const isActive = studioState === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={`rail-item ${isActive ? "active" : ""}`}
                    onClick={() => {
                      setStudioState(s.id);
                      setIntensity(s.defaultIntensity);
                    }}
                  >
                    <span className="rail-left">
                      <span className="rail-idx">0{s.index}</span>
                      <span className="rail-label">{s.label}</span>
                    </span>
                    <span className="rail-zh">{s.zhLabel}</span>
                  </button>
                );
              })}
            </aside>

            {/* Right Main Column: Wide Stage + Horizontal 5x3 Material Card */}
            <div className="studio-main">
              <div className={`stage-card ${stageTheme}`}>
                <div className="stage-dots" aria-hidden="true" />

                <div className="stage-topbar">
                  <div className="stage-status">
                    <span>0{currentStudioMeta.index}</span>
                    <span>/</span>
                    <strong>{currentStudioMeta.label.toUpperCase()}</strong>
                    <span>·</span>
                    <span>{currentStudioMeta.gesture}</span>
                  </div>

                  <button
                    type="button"
                    className="stage-theme-btn"
                    onClick={() =>
                      setStageTheme((t) => (t === "dark" ? "light" : "dark"))
                    }
                    aria-label={
                      stageTheme === "dark" ? "切换到浅色画布" : "切换到纯黑画布"
                    }
                  >
                    {stageTheme === "dark" ? (
                      <Sun size={13} />
                    ) : (
                      <Moon size={13} />
                    )}
                    <span>{stageTheme === "dark" ? "浅色画布" : "纯黑画布"}</span>
                  </button>
                </div>

                <div className="stage-center">
                  <PalmaHand
                    state={studioState}
                    material={material}
                    color={color}
                    intensity={intensity}
                    size={300}
                    followCursor={followCursor}
                    freezeWhenIdle={false}
                    loopOneShot={loopOneShot}
                  />
                  <p className="stage-caption">
                    {followCursor
                      ? material === "thermal"
                        ? "移动鼠标体验 3D 视差与热成像涟漪"
                        : "移动鼠标体验 3D 视差"
                      : currentStudioMeta.description}
                  </p>
                </div>

                <div className="stage-footer">
                  <span className="stage-footer-label">小尺寸剪影实测</span>
                  <div className="size-strip">
                    {[32, 48, 72].map((sz) => (
                      <div className="size-item" key={sz}>
                        <PalmaHand
                          state={studioState}
                          material={material}
                          color={color}
                          intensity={intensity}
                          size={sz}
                          followCursor={false}
                          freezeWhenIdle={false}
                          loopOneShot={loopOneShot}
                        />
                        <span>{sz}px</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Horizontal 5x3 Material & Tuning Card */}
              <div className="mat-panel">
                <div className="ctrl-head">
                  <span className="ctrl-label">WGSL 材质 · 15 Presets</span>
                  <span className="ctrl-meta">
                    {currentMaterialMeta.label} · {currentMaterialMeta.zhLabel}
                  </span>
                </div>

                <div className="material-grid">
                  {PALMA_MATERIALS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      title={m.description}
                      className={`mat-btn ${material === m.id ? "active" : ""}`}
                      onClick={() => handleMaterialPick(m.id)}
                    >
                      <span className="mat-en">{m.label}</span>
                      <span className="mat-zh">{m.zhLabel}</span>
                    </button>
                  ))}
                </div>

                <div className="tuning-bar">
                  <div className="tuning-group tuning-colors">
                    <span className="tuning-label">
                      调色{" "}
                      <span className="tuning-meta">
                        {currentMaterialMeta.supportsColor ? color : "固定原色"}
                      </span>
                    </span>
                    <div
                      className={`swatch-row ${
                        currentMaterialMeta.supportsColor ? "" : "disabled"
                      }`}
                    >
                      {SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.name}
                          aria-label={`选择颜色 ${sw.name}`}
                          className={`swatch ${
                            color.toLowerCase() === sw.hex.toLowerCase()
                              ? "active"
                              : ""
                          }`}
                          style={{ background: sw.hex }}
                          onClick={() => setColor(sw.hex)}
                        />
                      ))}
                      <label className="color-picker-btn" title="自定义任意颜色">
                        <span
                          className="color-picker-dot"
                          style={{ background: color }}
                        />
                        <span>自定义</span>
                        <input
                          type="color"
                          value={color}
                          aria-label="自定义颜色"
                          onChange={(e) => setColor(e.target.value.toUpperCase())}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="tuning-group tuning-slider">
                    <div className="tuning-slider-head">
                      <span className="tuning-label">强度 / 节奏</span>
                      <span className="tuning-meta">
                        {Math.round(intensity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      className="slider"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={intensity}
                      aria-label="强度与节奏"
                      onChange={(e) => setIntensity(parseFloat(e.target.value))}
                    />
                  </div>

                  <div className="tuning-group tuning-toggles">
                    <button
                      type="button"
                      className={`toggle-chip ${followCursor ? "on" : ""}`}
                      onClick={() => setFollowCursor((v) => !v)}
                    >
                      <span className="toggle-dot" aria-hidden="true" />
                      <span>3D 视差</span>
                    </button>
                    <button
                      type="button"
                      className={`toggle-chip ${loopOneShot ? "on" : ""}`}
                      onClick={() => setLoopOneShot((v) => !v)}
                    >
                      <span className="toggle-dot" aria-hidden="true" />
                      <span>单次循环</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Centered Cross-Platform Integration & Specs */}
        <section id="code" className="code-section">
          <div className="section-head centered">
            <div className="eyebrow">Cross-Platform Integration</div>
            <h2 className="section-h2">一份 <em>.riv</em>，全端接入</h2>
            <p className="section-lede">
              同一份签名版 <code>sq_palma.riv</code> 驱动 React、Vue、Web Component 与 iOS / Android / Flutter / React Native。
            </p>
          </div>

          <div className="code-card">
            <div className="code-card-head">
              <div className="code-tabs" role="tablist" aria-label="接入平台切换">
                <button
                  type="button"
                  role="tab"
                  aria-selected={docTab === "react"}
                  className={`code-tab ${docTab === "react" ? "active" : ""}`}
                  onClick={() => setDocTab("react")}
                >
                  React
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={docTab === "vercel"}
                  className={`code-tab ${docTab === "vercel" ? "active" : ""}`}
                  onClick={() => setDocTab("vercel")}
                >
                  Vercel AI
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={docTab === "vue"}
                  className={`code-tab ${docTab === "vue" ? "active" : ""}`}
                  onClick={() => setDocTab("vue")}
                >
                  Vue
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={docTab === "web"}
                  className={`code-tab ${docTab === "web" ? "active" : ""}`}
                  onClick={() => setDocTab("web")}
                >
                  HTML · Svelte
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={docTab === "native"}
                  className={`code-tab ${docTab === "native" ? "active" : ""}`}
                  onClick={() => setDocTab("native")}
                >
                  iOS · Android · Flutter
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={docTab === "props"}
                  className={`code-tab ${docTab === "props" ? "active" : ""}`}
                  onClick={() => setDocTab("props")}
                >
                  API 速查
                </button>
              </div>

              <div className="code-head-actions">
                <a
                  className="btn-outline"
                  href="/sq_palma.riv"
                  download="sq_palma.riv"
                  title="下载签名版跨平台 sq_palma.riv"
                >
                  <Download size={13} />
                  <span>下载 sq_palma.riv</span>
                </a>
                {docTab !== "props" ? (
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => copyText("snippet", activeDocSnippet)}
                  >
                    {copiedId === "snippet" ? (
                      <Check size={13} />
                    ) : (
                      <Copy size={13} />
                    )}
                    <span>{copiedId === "snippet" ? "已复制" : `复制 ${activeDocFile}`}</span>
                  </button>
                ) : null}
              </div>
            </div>

            {docTab === "native" ? (
              <div className="native-subtabs" role="tablist" aria-label="原生平台切换">
                {(
                  [
                    { id: "swiftui", label: "SwiftUI" },
                    { id: "android", label: "Android" },
                    { id: "flutter", label: "Flutter" },
                    { id: "rn", label: "React Native" },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={nativePlatform === p.id}
                    className={`subtab-pill ${nativePlatform === p.id ? "active" : ""}`}
                    onClick={() => setNativePlatform(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
                <span className="subtab-hint">Artboard: Palma · VM: PalmaVM</span>
              </div>
            ) : null}

            {docTab !== "props" ? (
              <pre className="code-box">{activeDocSnippet}</pre>
            ) : (
              <div className="api-table-wrap">
                <table className="api-table">
                  <thead>
                    <tr>
                      <th>Prop</th>
                      <th>类型</th>
                      <th>默认值</th>
                      <th>说明</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><code>state</code></td>
                      <td><code>PalmaState</code></td>
                      <td><code>&quot;idle&quot;</code></td>
                      <td>10 种 AI / Agent 语义状态</td>
                    </tr>
                    <tr>
                      <td><code>material</code></td>
                      <td><code>PalmaMaterial</code></td>
                      <td><code>&quot;thermal&quot;</code></td>
                      <td>15 套实时材质预设</td>
                    </tr>
                    <tr>
                      <td><code>color</code></td>
                      <td><code>string</code></td>
                      <td><code>&quot;#E7E8E2&quot;</code></td>
                      <td>可改色材质的 hex 主色调</td>
                    </tr>
                    <tr>
                      <td><code>intensity</code></td>
                      <td><code>number</code></td>
                      <td><code>0.65</code></td>
                      <td>语义强度 / 动作节奏（0–1）</td>
                    </tr>
                    <tr>
                      <td><code>size</code></td>
                      <td><code>number</code></td>
                      <td><code>96</code></td>
                      <td>正方形渲染尺寸（px）</td>
                    </tr>
                    <tr>
                      <td><code>followCursor</code></td>
                      <td><code>boolean</code></td>
                      <td><code>true</code></td>
                      <td>鼠标 3D 视差与热成像涟漪</td>
                    </tr>
                    <tr>
                      <td><code>freezeWhenIdle</code></td>
                      <td><code>boolean</code></td>
                      <td><code>true</code></td>
                      <td>空闲/离屏冻结快照并释放 WebGL</td>
                    </tr>
                    <tr>
                      <td><code>loopOneShot</code></td>
                      <td><code>boolean</code></td>
                      <td><code>false</code></td>
                      <td>循环演示单次动作（done / error）</td>
                    </tr>
                    <tr>
                      <td><code>rivSrc</code></td>
                      <td><code>string | null</code></td>
                      <td>内置签名 <code>.riv</code></td>
                      <td>默认启用原生 Rive GPU Canvas；传 <code>null</code> 切换 HBIN</td>
                    </tr>
                    <tr>
                      <td><code>hbinSrc</code></td>
                      <td><code>string</code></td>
                      <td>内置资源</td>
                      <td>可选：自定义 <code>hand.hbin</code> 地址</td>
                    </tr>
                  </tbody>
                </table>
                <div className="api-notes">
                  <div>
                    <strong>10 状态：</strong>
                    {PALMA_STATES.map((s) => s.id).join(" · ")}
                  </div>
                  <div>
                    <strong>15 材质：</strong>
                    {PALMA_MATERIALS.map((m) => m.id).join(" · ")}
                  </div>
                </div>
              </div>
            )}

            <div className="metrics-bar">
              <div className="metric-cell">
                <div className="metric-val">838 KB</div>
                <div className="metric-key">签名 sq_palma.riv 全量包</div>
              </div>
              <div className="metric-cell">
                <div className="metric-val">8,652 tris</div>
                <div className="metric-key">20 骨骼平滑拓扑</div>
              </div>
              <div className="metric-cell">
                <div className="metric-val">0 Three.js</div>
                <div className="metric-key">纯 Rive GPU Canvas</div>
              </div>
              <div className="metric-cell">
                <div className="metric-val">7 端全覆盖</div>
                <div className="metric-key">Web / Vue / 原生 / Flutter</div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Quiet Editorial Course Section */}
        <section id="course" className="course-section">
          <div className="eyebrow">Rive 零基础中文系列课</div>
          <h2 className="course-h2">想从零做出这套 Rive 3D 着色器与交互组件？</h2>
          <p className="course-lede">
            SQ-Palma 是系列课的开源实战工程，完整覆盖从零基础状态机到
            AnimaScript 与 WGSL 自定义着色器的全端落地链路。
          </p>

          <div className="course-grid">
            {COURSE_MODULES.map((mod) => (
              <div
                key={mod.step}
                className={`course-card ${mod.featured ? "featured" : ""}`}
              >
                <span className="course-step">{mod.step}</span>
                <div className="course-card-title">{mod.title}</div>
                <p className="course-card-desc">{mod.desc}</p>
              </div>
            ))}
          </div>

          <div className="course-cta-wrap">
            <a
              className="btn-primary"
              href={COURSE_URL}
              target="_blank"
              rel="noreferrer"
            >
              <span>查看课程大纲</span>
              <ArrowUpRight size={15} />
            </a>
          </div>
        </section>
      </main>

      {/* Minimal Hairline Footer */}
      <footer className="footer">
        <div className="footer-inner">
          <div className="footer-left">
            <span>SQ-Palma · Built with Rive</span>
            <span className="footer-sep" aria-hidden="true">
              /
            </span>
            <span className="footer-engine">
              {engineMode === "rive" ? "Signed Rive (.riv)" : "Live HBIN Preview"}
            </span>
          </div>

          <div className="footer-links">
            <a href="#demo">演示</a>
            <a href="#studio">实验室</a>
            <a href="#code">接入文档</a>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">
              GitHub
            </a>
            <a href={COURSE_URL} target="_blank" rel="noreferrer">
              Rive 中文系列课
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
