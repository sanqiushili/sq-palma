import { Rive, Fit, Alignment, Layout as RiveLayout } from "@rive-app/webgl2";
import {
  DEFAULT_CLAY_MATCAP_URL,
  DEFAULT_HBIN_URL,
  DEFAULT_METAL_MATCAP_URL,
  DEFAULT_RIV_URL,
} from "./defaultAssets.js";
import { mountHbinPreview, type PreviewController } from "./hbinPreviewRenderer.js";
import {
  MATERIAL_TO_INDEX,
  STATE_TO_INDEX,
  type PalmaController,
  type PalmaEngineMode,
  type PalmaMaterial,
  type PalmaOptions,
  type PalmaState,
} from "./types.js";

const rivProbeCache = new Map<string, Promise<boolean>>();

function checkRivAvailable(url: string): Promise<boolean> {
  if (
    url === DEFAULT_RIV_URL ||
    url.startsWith("data:") ||
    url.startsWith("blob:")
  ) {
    return Promise.resolve(true);
  }
  const cached = rivProbeCache.get(url);
  if (cached) return cached;
  const p = fetch(url, { method: "HEAD" })
    .then((res) => {
      const ct = res.headers.get("content-type") || "";
      return res.ok && !ct.includes("text/html");
    })
    .catch(() => false);
  rivProbeCache.set(url, p);
  return p;
}

function hexToRgb255(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [231, 232, 226];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function hexToArgb(hex: string): number {
  const [r, g, b] = hexToRgb255(hex);
  return ((0xff << 24) | (r << 16) | (g << 8) | b) >>> 0;
}

function captureNonBlankCanvas(canvas: HTMLCanvasElement): string | null {
  try {
    const sample = document.createElement("canvas");
    sample.width = 16;
    sample.height = 16;
    const ctx = sample.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(canvas, 0, 0, 16, 16);
    const data = ctx.getImageData(0, 0, 16, 16).data;
    let hasVisiblePixel = false;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 8) {
        hasVisiblePixel = true;
        break;
      }
    }
    if (!hasVisiblePixel) return null;
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

function isValidState(s: unknown): s is PalmaState {
  return typeof s === "string" && s in STATE_TO_INDEX;
}

function isValidMaterial(m: unknown): m is PalmaMaterial {
  return typeof m === "string" && m in MATERIAL_TO_INDEX;
}

/**
 * Mounts SQ-Palma onto any HTMLCanvasElement (framework-agnostic).
 *
 * Defaults to the signed native Rive GPU Canvas runtime (`sq_palma.riv` +
 * `PalmaVM` ViewModel Data Binding driving AnimaScript Wasm + WGSL shaders),
 * and gracefully falls back to the standalone WebGL2 HBIN renderer if the
 * Rive runtime cannot initialize.
 */
export function mountPalmaHand(
  canvas: HTMLCanvasElement,
  initialOptions: PalmaOptions = {}
): PalmaController {
  let state: PalmaState = isValidState(initialOptions.state)
    ? initialOptions.state
    : "idle";
  let material: PalmaMaterial = isValidMaterial(initialOptions.material)
    ? initialOptions.material
    : "thermal";
  let color = initialOptions.color ?? "#E7E8E2";
  let intensity = initialOptions.intensity ?? 0.65;
  let size = initialOptions.size ?? 96;
  let followCursor = initialOptions.followCursor ?? true;
  let loopOneShot = initialOptions.loopOneShot ?? false;
  let pointerX = 0;
  let pointerY = 0;
  let onEngineChange = initialOptions.onEngineChange;

  const resolvedRivSrc =
    initialOptions.rivSrc === undefined ? DEFAULT_RIV_URL : initialOptions.rivSrc;
  const resolvedHbinSrc = initialOptions.hbinSrc ?? DEFAULT_HBIN_URL;
  const usesDefaultHbin = resolvedHbinSrc === DEFAULT_HBIN_URL;
  const resolvedClayUrl =
    initialOptions.clayMatcapSrc ??
    (usesDefaultHbin ? DEFAULT_CLAY_MATCAP_URL : undefined);
  const resolvedMetalUrl =
    initialOptions.metalMatcapSrc ??
    (usesDefaultHbin ? DEFAULT_METAL_MATCAP_URL : undefined);

  let disposed = false;
  let active = true;
  let rive: Rive | null = null;
  let preview: PreviewController | null = null;
  let activeEngine: PalmaEngineMode | null = null;

  const safeCleanupRive = (instance: Rive | null) => {
    if (!instance) return;
    try {
      instance.stopRendering();
    } catch {
      // Ignore Emscripten GL context errors during teardown
    }
    try {
      instance.cleanup();
    } catch {
      // Guard against @rive-app/webgl2 multi-context GL teardown race (Z === undefined in glDeleteTextures)
    }
  };

  const computePx = (cssSize: number): number => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    return Math.max(64, Math.min(1024, Math.round(cssSize * dpr)));
  };

  const applyCanvasSize = (cssSize: number) => {
    const px = computePx(cssSize);
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
      rive?.resizeDrawingSurfaceToCanvas();
    }
  };

  const sync = () => {
    if (disposed) return;
    const compact = size <= 48;
    const px = followCursor ? pointerX : 0;
    const py = followCursor ? pointerY : 0;

    const vmi = rive?.viewModelInstance;
    if (vmi) {
      const eState = vmi.enum("state");
      if (eState) eState.value = state;
      const eMat = vmi.enum("material");
      if (eMat) eMat.value = material;
      const nInt = vmi.number("intensity");
      if (nInt) nInt.value = intensity;
      const nPx = vmi.number("pointerX");
      if (nPx) nPx.value = px;
      const nPy = vmi.number("pointerY");
      if (nPy) nPy.value = py;
      const bCompact = vmi.boolean("compactMode");
      if (bCompact) bCompact.value = compact;
      const bLoop = vmi.boolean("loopOneShot");
      if (bLoop) bLoop.value = loopOneShot;
      const cPrimary = vmi.color("primaryColor");
      if (cPrimary) {
        const [r, g, b] = hexToRgb255(color);
        if (typeof cPrimary.rgb === "function") {
          cPrimary.rgb(r, g, b);
        } else {
          cPrimary.value = hexToArgb(color);
        }
      }
    }

    if (preview) {
      const [r, g, b] = hexToRgb255(color);
      preview.updateParams({
        stateIndex: STATE_TO_INDEX[state],
        materialIndex: MATERIAL_TO_INDEX[material],
        colorRgb: [r / 255, g / 255, b / 255],
        intensity,
        pointerX: px,
        pointerY: py,
        compact,
        loopOneShot,
      });
    }
  };

  const setEngine = (mode: PalmaEngineMode) => {
    if (activeEngine !== mode) {
      activeEngine = mode;
      onEngineChange?.(mode);
    }
  };

  const startFallback = async () => {
    if (disposed || !resolvedHbinSrc) return;
    try {
      const [r, g, b] = hexToRgb255(color);
      const ctrl = await mountHbinPreview(
        canvas,
        resolvedHbinSrc,
        {
          stateIndex: STATE_TO_INDEX[state],
          materialIndex: MATERIAL_TO_INDEX[material],
          colorRgb: [r / 255, g / 255, b / 255],
          intensity,
          pointerX: followCursor ? pointerX : 0,
          pointerY: followCursor ? pointerY : 0,
          compact: size <= 48,
          loopOneShot,
        },
        resolvedClayUrl || resolvedMetalUrl
          ? { clayMatcapUrl: resolvedClayUrl, metalMatcapUrl: resolvedMetalUrl }
          : undefined
      );
      if (disposed) {
        ctrl.dispose();
        return;
      }
      preview = ctrl;
      setEngine("hbin-preview");
    } catch (err) {
      console.warn("[SQ-Palma] Preview init warning:", err);
    }
  };

  const boot = async () => {
    applyCanvasSize(size);
    const shouldTryRiv = Boolean(resolvedRivSrc && resolvedRivSrc.length > 0);
    const hasSignedRiv = shouldTryRiv
      ? await checkRivAvailable(resolvedRivSrc!)
      : false;
    if (disposed) return;

    if (hasSignedRiv && resolvedRivSrc) {
      try {
        let fellBack = false;
        const instance = new Rive({
          src: resolvedRivSrc,
          canvas,
          artboard: "Palma",
          stateMachines: "State Machine 1",
          autoplay: true,
          autoBind: true,
          useOffscreenRenderer: false,
          enableGPUCanvas: true,
          layout: new RiveLayout({
            fit: Fit.Contain,
            alignment: Alignment.Center,
          }),
          onLoad: () => {
            if (disposed || fellBack) return;
            rive = instance;
            instance.resizeDrawingSurfaceToCanvas();
            sync();
            if (!active) {
              try {
                instance.pause();
                instance.stopRendering();
              } catch {
                // ignore
              }
            }
            setEngine("rive");
          },
          onLoadError: async () => {
            if (disposed || fellBack) return;
            fellBack = true;
            safeCleanupRive(instance);
            if (rive === instance) rive = null;
            await startFallback();
          },
        });
        rive = instance;
      } catch {
        safeCleanupRive(rive);
        rive = null;
        await startFallback();
      }
    } else {
      await startFallback();
    }
  };

  void boot();

  return {
    update(patch) {
      if (isValidState(patch.state)) state = patch.state;
      if (isValidMaterial(patch.material)) material = patch.material;
      if (typeof patch.color === "string") color = patch.color;
      if (typeof patch.intensity === "number") intensity = patch.intensity;
      if (typeof patch.size === "number") {
        size = patch.size;
        applyCanvasSize(size);
      }
      if (typeof patch.followCursor === "boolean") followCursor = patch.followCursor;
      if (typeof patch.loopOneShot === "boolean") loopOneShot = patch.loopOneShot;
      if (typeof patch.pointerX === "number") pointerX = patch.pointerX;
      if (typeof patch.pointerY === "number") pointerY = patch.pointerY;
      if (patch.onEngineChange !== undefined) onEngineChange = patch.onEngineChange;
      sync();
    },
    resize(nextSize) {
      size = nextSize;
      applyCanvasSize(size);
      sync();
    },
    setActive(nextActive) {
      active = nextActive;
      if (disposed || !rive) return;
      try {
        if (active) {
          rive.startRendering();
          rive.play();
        } else {
          rive.pause();
          rive.stopRendering();
        }
      } catch {
        // ignore if context was already lost/destroyed
      }
    },
    captureSnapshot() {
      if (preview) {
        return preview.captureSnapshot();
      }
      return captureNonBlankCanvas(canvas);
    },
    getEngine() {
      return activeEngine;
    },
    dispose() {
      disposed = true;
      safeCleanupRive(rive);
      rive = null;
      if (preview) {
        preview.dispose();
        preview = null;
      }
      activeEngine = null;
    },
  };
}
