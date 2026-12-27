"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { mountPalmaHand } from "../mountPalmaHand.js";
import {
  PALMA_STATES,
  STATE_TO_INDEX,
  type PalmaController,
} from "../types.js";
import { webglBudget } from "../webglBudget.js";
import type { PalmaHandProps } from "./types.js";

/**
 * SQ-Palma `<PalmaHand />` — 3D AI Thinking & Agent State Hand Component for React.
 *
 * Primary runtime: signed native Rive GPU Canvas (`sq_palma.riv` + `PalmaVM`
 * ViewModel Data Binding driving AnimaScript Wasm + WGSL shaders), with seamless
 * fallback to the standalone WebGL2 HBIN renderer if GPU Canvas is unavailable.
 */
export const PalmaHand: React.FC<PalmaHandProps> = ({
  state = "idle",
  material = "thermal",
  color = "#E7E8E2",
  intensity = 0.65,
  size = 96,
  followCursor = true,
  freezeWhenIdle = true,
  loopOneShot = false,
  rivSrc,
  hbinSrc,
  clayMatcapSrc,
  metalMatcapSrc,
  className,
  style,
  ariaLabel,
  onEngineChange,
}) => {
  const instanceId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<PalmaController | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const [inView, setInView] = useState(true);
  const [frozenUrl, setFrozenUrl] = useState<string | null>(null);
  const [hovered, setHovered] = useState(false);

  const stateMeta = PALMA_STATES[STATE_TO_INDEX[state]];
  const isMountedNeeded = !frozenUrl || state !== "idle" || hovered;
  const isRenderActive = inView && isMountedNeeded;

  // Viewport visibility observer — pause/resume without tearing down Rive WebGL2 context
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        setInView(entries[0]?.isIntersecting ?? true);
      },
      { rootMargin: "160px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Pause/resume rendering loop cleanly when scrolling in/out of viewport
  useEffect(() => {
    controllerRef.current?.setActive(isRenderActive);
  }, [isRenderActive]);

  // Unfreeze immediately whenever state leaves idle or user interacts
  useEffect(() => {
    if (state !== "idle" || hovered) {
      setFrozenUrl(null);
      webglBudget.touch(instanceId);
    }
  }, [state, hovered, instanceId]);

  // Auto-freeze after settling into idle when freezeWhenIdle is enabled
  useEffect(() => {
    if (!freezeWhenIdle || state !== "idle" || hovered || frozenUrl) return;
    const timer = window.setTimeout(() => {
      const snap = controllerRef.current?.captureSnapshot() ?? null;
      if (snap) {
        setFrozenUrl(snap);
        onEngineChange?.("frozen-snapshot");
      }
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [freezeWhenIdle, state, hovered, frozenUrl, onEngineChange]);

  // Mount / dispose controller only when frozen state or asset URLs change
  useEffect(() => {
    if (!isMountedNeeded) {
      webglBudget.release(instanceId);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;

    const freezeSelf = () => {
      if (!freezeWhenIdle) return;
      const snap = controllerRef.current?.captureSnapshot() ?? null;
      if (snap) {
        setFrozenUrl(snap);
        onEngineChange?.("frozen-snapshot");
      }
    };

    if (freezeWhenIdle) {
      webglBudget.acquire({
        id: instanceId,
        isActiveState: () => stateRef.current !== "idle",
        freezeToSnapshot: freezeSelf,
        lastTouched: performance.now(),
      });
    }

    const ctrl = mountPalmaHand(canvas, {
      state,
      material,
      color,
      intensity,
      size,
      followCursor,
      freezeWhenIdle,
      loopOneShot,
      rivSrc,
      hbinSrc,
      clayMatcapSrc,
      metalMatcapSrc,
      onEngineChange,
    });
    ctrl.setActive(inView);
    controllerRef.current = ctrl;

    return () => {
      webglBudget.release(instanceId);
      ctrl.dispose();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMountedNeeded, rivSrc, hbinSrc, clayMatcapSrc, metalMatcapSrc, instanceId]);

  // Push live prop updates seamlessly without recreating WebGL context
  useEffect(() => {
    controllerRef.current?.update({
      state,
      material,
      color,
      intensity,
      size,
      followCursor,
      loopOneShot,
      onEngineChange,
    });
  }, [state, material, color, intensity, size, followCursor, loopOneShot, onEngineChange]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!followCursor) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = 1 - ((e.clientY - rect.top) / rect.height) * 2;
    controllerRef.current?.update({
      pointerX: Math.max(-1, Math.min(1, nx)),
      pointerY: Math.max(-1, Math.min(1, ny)),
    });
  };

  const handlePointerLeave = () => {
    setHovered(false);
    controllerRef.current?.update({ pointerX: 0, pointerY: 0 });
  };

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel ?? `AI status: ${stateMeta.label} (${stateMeta.zhLabel})`}
      className={className}
      onPointerEnter={() => setHovered(true)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        position: "relative",
        width: size,
        height: size,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        userSelect: "none",
        touchAction: "none",
        ...style,
      }}
    >
      {frozenUrl && !isMountedNeeded ? (
        <img
          src={frozenUrl}
          alt={stateMeta.label}
          width={size}
          height={size}
          draggable={false}
          style={{ width: "100%", height: "100%", display: "block", objectFit: "contain" }}
        />
      ) : (
        <canvas
          ref={canvasRef}
          style={{ width: "100%", height: "100%", display: "block" }}
        />
      )}
    </div>
  );
};

export { PalmaHand as SqPalma };
