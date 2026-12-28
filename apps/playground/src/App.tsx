import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  PALMA_MATERIALS,
  PALMA_STATES,
  PalmaHand,
  webglBudget,
  type PalmaMaterial,
  type PalmaState,
} from "sq-palma/react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Globe,
  Moon,
  Pause,
  Play,
  Sun,
} from "lucide-react";
import {
  detectInitialLocale,
  LOCALES,
  MESSAGES,
  persistLocale,
  syncDocumentSeo,
  type Locale,
} from "./i18n";

const COURSE_URL = "https://rivecn.com/courses";
const GITHUB_URL = "https://github.com/sanqiushili/sq-palma";
const AUTHOR_URL = "https://sqsl.art";

const SWATCHES = [
  { hex: "#2AC9FF", name: "#2AC9FF" },
  { hex: "#FF2BB8", name: "#FF2BB8" },
  { hex: "#22D468", name: "#22D468" },
  { hex: "#FF4D94", name: "#FF4D94" },
  { hex: "#FF4524", name: "#FF4524" },
  { hex: "#FFC83D", name: "#FFC83D" },
  { hex: "#9BF24B", name: "#9BF24B" },
  { hex: "#A8EA3A", name: "#A8EA3A" },
  { hex: "#5BA8FF", name: "#5BA8FF" },
  { hex: "#EAEBE8", name: "#EAEBE8" },
];

interface HeroPillState {
  state: PalmaState;
  shimmer: boolean;
  autoPlay: boolean;
}

const HERO_PILL_STATES: HeroPillState[] = [
  { state: "listening", shimmer: true, autoPlay: true },
  { state: "queued", shimmer: true, autoPlay: true },
  { state: "thinking", shimmer: true, autoPlay: true },
  { state: "searching", shimmer: true, autoPlay: true },
  { state: "tool", shimmer: true, autoPlay: true },
  { state: "streaming", shimmer: true, autoPlay: true },
  { state: "approval", shimmer: true, autoPlay: true },
  { state: "done", shimmer: false, autoPlay: true },
  { state: "error", shimmer: false, autoPlay: false },
];

const AUTO_SEQUENCE = HERO_PILL_STATES.filter((s) => s.autoPlay);

export default function App() {
  const [locale, setLocale] = useState<Locale>(() => detectInitialLocale());
  const [pkgMgr, setPkgMgr] = useState<"npm" | "pnpm">("npm");

  // Shared material & theme state across Hero Agent Window and 3D Studio
  const [material, setMaterial] = useState<PalmaMaterial>("sunset");
  const [color, setColor] = useState<string>("#FF8A24");
  const [stageTheme, setStageTheme] = useState<"dark" | "light">("light");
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

  const t = MESSAGES[locale];

  // Sync <html lang>, title, meta description, canonical, og:* & twitter:* on locale change
  useEffect(() => {
    syncDocumentSeo(locale);
  }, [locale]);

  const handleLocaleChange = (nextLocale: Locale) => {
    setLocale(nextLocale);
    persistLocale(nextLocale);
  };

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

  const currentStudioCopy = t.states[studioState];
  const currentMaterialCopy = t.materials[material];

  const installCmd =
    pkgMgr === "npm" ? "npm i sq-palma" : "pnpm add sq-palma";

  const handleMaterialPick = (nextMat: PalmaMaterial) => {
    setMaterial(nextMat);
    const meta = PALMA_MATERIALS.find((m) => m.id === nextMat);
    if (meta) {
      setStageTheme(nextMat === "sunset" ? "light" : meta.preferredCanvas);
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

${t.code.comments.reactLine1}
${t.code.comments.reactLine2}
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
    t.code.comments.reactLine1,
    t.code.comments.reactLine2,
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

  const vueSnippet = `<!-- ${t.code.comments.vueLine1} -->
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

  const webComponentSnippet = `<!-- ${t.code.comments.webLine1} -->
<script type="module">
  import "sq-palma/element";
</script>

<sq-palma-hand
  state="${studioState}"
  material="${material}"
  intensity="${intensity.toFixed(2)}"
  size="72"${followCursor ? "\n  follow-cursor" : ""}
></sq-palma-hand>

<!-- ${t.code.comments.webLine2} -->
<!-- $ npx sq-palma-assets ios/Resources --riv-only -->`;

  const nativeSnippets: Record<"swiftui" | "android" | "flutter" | "rn", string> = {
    swiftui: `${t.code.comments.swiftLine1}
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
    android: `${t.code.comments.androidLine1}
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
    flutter: `${t.code.comments.flutterLine1}
import 'package:sq_palma/sq_palma.dart';

const PalmaHand(
  state: PalmaState.${studioState},
  material: PalmaMaterial.${material},
  intensity: ${intensity.toFixed(2)},
  size: 72,
);`,
    rn: `${t.code.comments.rnLine1}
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

          <nav className="topbar-nav" aria-label={t.nav.ariaLabel}>
            <a className="nav-link" href="#demo">
              {t.nav.demo}
            </a>
            <a className="nav-link" href="#studio">
              {t.nav.studio}
            </a>
            <a className="nav-link nav-hide-sm" href="#code">
              {t.nav.integration}
            </a>
            <a
              className="nav-link nav-hide-sm"
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
            >
              <span>{t.nav.github}</span>
              <ArrowUpRight size={13} />
            </a>
            <a
              className="nav-link nav-hide-sm"
              href={COURSE_URL}
              target="_blank"
              rel="noreferrer"
            >
              <span>{t.nav.course}</span>
              <ArrowUpRight size={13} />
            </a>
            <label className="lang-select-wrap" title={t.nav.languageLabel}>
              <Globe size={13} aria-hidden="true" />
              <select
                className="lang-select"
                value={locale}
                aria-label={t.nav.languageLabel}
                onChange={(e) => handleLocaleChange(e.target.value as Locale)}
              >
                {LOCALES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.nativeName}
                  </option>
                ))}
              </select>
            </label>
          </nav>
        </div>
      </header>

      <main className="container">
        {/* Section 1: Hero + Live Floating AI Status Pill */}
        <section id="demo" className="hero">
          <h1 className="hero-title">
            {t.hero.titleLine1}
            <br />
            {t.hero.titleLine2Before}
            <em>{t.hero.titleAccent}</em>
            {t.hero.titleLine2After}
          </h1>

          <p className="hero-sub">
            {t.hero.subBeforeRive}
            <strong>Rive</strong>
            {t.hero.subLine1AfterRive}
            <br />
            {t.hero.subLine2}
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
                  title={t.hero.togglePkgTitle}
                >
                  {pkgMgr}
                </button>
                <span>
                  {pkgMgr === "npm" ? "i sq-palma" : "add sq-palma"}
                </span>
              </span>
              <button
                type="button"
                className="pill-copy-btn"
                onClick={() => copyText("install", installCmd)}
                aria-label={t.hero.copyInstallAria}
                title={t.hero.copyInstallAria}
              >
                {copiedId === "install" ? (
                  <Check size={13} />
                ) : (
                  <Copy size={13} />
                )}
              </button>
            </div>

            <a
              className="btn-primary"
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
            >
              {t.hero.ctaStudio}
            </a>
          </div>

          {/* Ultra-Minimal Floating AI Status Pill Stage */}
          <div className={`pill-stage ${stageTheme}`} aria-label={t.hero.pillStageAria}>
            <div className="pill-stage-tools">
              <button
                type="button"
                className="stage-icon-btn"
                onClick={() => setAutoPlay((p) => !p)}
                aria-label={autoPlay ? t.hero.pauseLabel : t.hero.playLabel}
                title={autoPlay ? t.hero.pauseLabel : t.hero.playLabel}
              >
                {autoPlay ? <Pause size={13} /> : <Play size={13} />}
              </button>
              <button
                type="button"
                className="stage-icon-btn"
                onClick={() => setStageTheme((tVal) => (tVal === "dark" ? "light" : "dark"))}
                aria-label={stageTheme === "dark" ? t.hero.toLightAria : t.hero.toDarkAria}
                title={stageTheme === "dark" ? t.hero.toLightTitle : t.hero.toDarkTitle}
              >
                {stageTheme === "dark" ? <Sun size={13} /> : <Moon size={13} />}
              </button>
            </div>

            <button
              type="button"
              className="ai-status-pill"
              onClick={handleHeroAdvance}
              title={t.hero.pillAdvanceTitle}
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
                  ariaLabel={t.states[heroState].name}
                />
              </span>
              <span
                className={`shimmer-text ${currentHeroPill.shimmer ? "is-shimmer" : "is-settled"}`}
              >
                {t.states[heroState].pillText}
              </span>
            </button>
          </div>

          <div className="pill-dots-nav" role="tablist" aria-label={t.hero.pillTabsAria}>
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
                  {t.states[item.state].name}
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
            <span>{t.hero.courseLink}</span>
            <ArrowUpRight size={13} />
          </a>
        </section>

        {/* Section 2: Hairline /figures-style 3D Studio */}
        <section id="studio" className="studio-section" aria-label={t.studio.ariaLabel}>
          <div className="section-head">
            <div className="eyebrow">{t.studio.eyebrow}</div>
            <h2 className="section-h2">
              {t.studio.titleBefore}
              <em>{t.studio.titleAccent}</em>
              {t.studio.titleAfter}
            </h2>
            <p className="section-lede">{t.studio.lede}</p>
          </div>

          <div className="studio-layout">
            {/* Left Vertical State Rail — Pure Localized Labels */}
            <aside className="state-rail" aria-label={t.studio.stateRailAria}>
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
                      <span className="rail-label">{t.states[s.id].name}</span>
                    </span>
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
                    <strong>{currentStudioCopy.name}</strong>
                    <span>·</span>
                    <span>{currentStudioCopy.gesture}</span>
                  </div>

                  <button
                    type="button"
                    className="stage-theme-btn"
                    onClick={() =>
                      setStageTheme((tVal) => (tVal === "dark" ? "light" : "dark"))
                    }
                    aria-label={
                      stageTheme === "dark" ? t.studio.toLightAria : t.studio.toDarkAria
                    }
                    title={
                      stageTheme === "dark" ? t.studio.toLightAria : t.studio.toDarkAria
                    }
                  >
                    {stageTheme === "dark" ? (
                      <Sun size={13} />
                    ) : (
                      <Moon size={13} />
                    )}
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
                    ariaLabel={currentStudioCopy.name}
                  />
                  <p className="stage-caption">
                    {followCursor
                      ? material === "thermal"
                        ? t.studio.captionParallaxThermal
                        : t.studio.captionParallax
                      : currentStudioCopy.description}
                  </p>
                </div>

                <div className="stage-footer">
                  <span className="stage-footer-label">{t.studio.sizeStripLabel}</span>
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
                          ariaLabel={currentStudioCopy.name}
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
                  <span className="ctrl-label">{t.studio.materialHeading}</span>
                  <span className="ctrl-meta">{currentMaterialCopy.name}</span>
                </div>

                <div className="material-grid">
                  {PALMA_MATERIALS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      title={t.materials[m.id].name}
                      className={`mat-btn ${material === m.id ? "active" : ""}`}
                      onClick={() => handleMaterialPick(m.id)}
                    >
                      <span className="mat-en">{t.materials[m.id].name}</span>
                    </button>
                  ))}
                </div>

                <div className="tuning-bar">
                  <div className="tuning-group tuning-colors">
                    <span className="tuning-label">
                      {t.studio.colorLabel}{" "}
                      <span className="tuning-meta">
                        {currentMaterialMeta.supportsColor
                          ? color
                          : t.studio.fixedColorLabel}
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
                          aria-label={sw.hex}
                          className={`swatch ${
                            color.toLowerCase() === sw.hex.toLowerCase()
                              ? "active"
                              : ""
                          }`}
                          style={{ background: sw.hex }}
                          onClick={() => setColor(sw.hex)}
                        />
                      ))}
                      <label className="color-picker-btn" title={t.studio.customColorTitle}>
                        <span
                          className="color-picker-dot"
                          style={{ background: color }}
                        />
                        <span>{t.studio.customColor}</span>
                        <input
                          type="color"
                          value={color}
                          aria-label={t.studio.customColorAria}
                          onChange={(e) => setColor(e.target.value.toUpperCase())}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="tuning-group tuning-slider">
                    <div className="tuning-slider-head">
                      <span className="tuning-label">{t.studio.intensityLabel}</span>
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
                      aria-label={t.studio.intensityAria}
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
                      <span>{t.studio.parallaxToggle}</span>
                    </button>
                    <button
                      type="button"
                      className={`toggle-chip ${loopOneShot ? "on" : ""}`}
                      onClick={() => setLoopOneShot((v) => !v)}
                    >
                      <span className="toggle-dot" aria-hidden="true" />
                      <span>{t.studio.loopToggle}</span>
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
            <div className="eyebrow">{t.code.eyebrow}</div>
            <h2 className="section-h2">
              {t.code.titleBefore}
              <em>{t.code.titleAccent}</em>
              {t.code.titleAfter}
            </h2>
            <p className="section-lede">
              {t.code.ledeBefore}
              <code>sq_palma.riv</code>
              {t.code.ledeAfter}
            </p>
          </div>

          <div className="code-card">
            <div className="code-card-head">
              <div className="code-tabs" role="tablist" aria-label={t.code.tabsAria}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={docTab === "react"}
                  className={`code-tab ${docTab === "react" ? "active" : ""}`}
                  onClick={() => setDocTab("react")}
                >
                  {t.code.tabReact}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={docTab === "vercel"}
                  className={`code-tab ${docTab === "vercel" ? "active" : ""}`}
                  onClick={() => setDocTab("vercel")}
                >
                  {t.code.tabVercel}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={docTab === "vue"}
                  className={`code-tab ${docTab === "vue" ? "active" : ""}`}
                  onClick={() => setDocTab("vue")}
                >
                  {t.code.tabVue}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={docTab === "web"}
                  className={`code-tab ${docTab === "web" ? "active" : ""}`}
                  onClick={() => setDocTab("web")}
                >
                  {t.code.tabWeb}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={docTab === "native"}
                  className={`code-tab ${docTab === "native" ? "active" : ""}`}
                  onClick={() => setDocTab("native")}
                >
                  {t.code.tabNative}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={docTab === "props"}
                  className={`code-tab ${docTab === "props" ? "active" : ""}`}
                  onClick={() => setDocTab("props")}
                >
                  {t.code.tabProps}
                </button>
              </div>

              <div className="code-head-actions">
                <a
                  className="btn-outline"
                  href={`${import.meta.env.BASE_URL}sq_palma.riv`}
                  download="sq_palma.riv"
                  title={t.code.downloadRivTitle}
                >
                  <Download size={13} />
                  <span>{t.code.downloadRiv}</span>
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
                    <span>
                      {copiedId === "snippet"
                        ? t.code.copied
                        : `${t.code.copyPrefix} ${activeDocFile}`}
                    </span>
                  </button>
                ) : null}
              </div>
            </div>

            {docTab === "native" ? (
              <div className="native-subtabs" role="tablist" aria-label={t.code.nativeTabsAria}>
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
                      <th>{t.code.tableHeaders[0]}</th>
                      <th>{t.code.tableHeaders[1]}</th>
                      <th>{t.code.tableHeaders[2]}</th>
                      <th>{t.code.tableHeaders[3]}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><code>state</code></td>
                      <td><code>PalmaState</code></td>
                      <td><code>&quot;idle&quot;</code></td>
                      <td>{t.code.propDescs.state}</td>
                    </tr>
                    <tr>
                      <td><code>material</code></td>
                      <td><code>PalmaMaterial</code></td>
                      <td><code>&quot;thermal&quot;</code></td>
                      <td>{t.code.propDescs.material}</td>
                    </tr>
                    <tr>
                      <td><code>color</code></td>
                      <td><code>string</code></td>
                      <td><code>&quot;#E7E8E2&quot;</code></td>
                      <td>{t.code.propDescs.color}</td>
                    </tr>
                    <tr>
                      <td><code>intensity</code></td>
                      <td><code>number</code></td>
                      <td><code>0.65</code></td>
                      <td>{t.code.propDescs.intensity}</td>
                    </tr>
                    <tr>
                      <td><code>size</code></td>
                      <td><code>number</code></td>
                      <td><code>96</code></td>
                      <td>{t.code.propDescs.size}</td>
                    </tr>
                    <tr>
                      <td><code>followCursor</code></td>
                      <td><code>boolean</code></td>
                      <td><code>true</code></td>
                      <td>{t.code.propDescs.followCursor}</td>
                    </tr>
                    <tr>
                      <td><code>freezeWhenIdle</code></td>
                      <td><code>boolean</code></td>
                      <td><code>true</code></td>
                      <td>{t.code.propDescs.freezeWhenIdle}</td>
                    </tr>
                    <tr>
                      <td><code>loopOneShot</code></td>
                      <td><code>boolean</code></td>
                      <td><code>false</code></td>
                      <td>{t.code.propDescs.loopOneShot}</td>
                    </tr>
                    <tr>
                      <td><code>rivSrc</code></td>
                      <td><code>string | null</code></td>
                      <td><code>{t.code.defaultRiv}</code></td>
                      <td>{t.code.propDescs.rivSrc}</td>
                    </tr>
                    <tr>
                      <td><code>hbinSrc</code></td>
                      <td><code>string</code></td>
                      <td><code>{t.code.defaultBundled}</code></td>
                      <td>{t.code.propDescs.hbinSrc}</td>
                    </tr>
                  </tbody>
                </table>
                <div className="api-notes">
                  <div>
                    <strong>{t.code.statesNoteLabel}</strong>
                    {PALMA_STATES.map((s) => s.id).join(" · ")}
                  </div>
                  <div>
                    <strong>{t.code.materialsNoteLabel}</strong>
                    {PALMA_MATERIALS.map((m) => m.id).join(" · ")}
                  </div>
                </div>
              </div>
            )}

            <div className="metrics-bar">
              {t.code.metrics.map((metric) => (
                <div className="metric-cell" key={metric.value}>
                  <div className="metric-val">{metric.value}</div>
                  <div className="metric-key">{metric.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 4: Quiet Editorial Course Section */}
        <section id="course" className="course-section">
          <div className="eyebrow">{t.course.eyebrow}</div>
          <h2 className="course-h2">{t.course.title}</h2>
          <p className="course-lede">{t.course.lede}</p>

          <div className="course-grid">
            {t.course.modules.map((mod, idx) => (
              <div
                key={mod.step}
                className={`course-card ${idx === 0 ? "featured" : ""}`}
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
              <span>{t.course.cta}</span>
              <ArrowUpRight size={15} />
            </a>
          </div>
        </section>
      </main>

      {/* Minimal Hairline Footer */}
      <footer className="footer">
        <div className="footer-inner">
          <div className="footer-left">
            <span>
              {t.footer.builtWith} · Present by{" "}
              <a
                className="footer-credit-link"
                href={AUTHOR_URL}
                target="_blank"
                rel="noreferrer"
              >
                三秋十李Sergio
              </a>
            </span>
          </div>

          <div className="footer-links">
            <a href="#demo">{t.footer.demo}</a>
            <a href="#studio">{t.footer.studio}</a>
            <a href="#code">{t.footer.docs}</a>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">
              {t.footer.github}
            </a>
            <a href={COURSE_URL} target="_blank" rel="noreferrer">
              {t.footer.course}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
