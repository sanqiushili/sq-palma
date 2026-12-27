import { mountPalmaHand } from "./mountPalmaHand.js";
import {
  MATERIAL_TO_INDEX,
  PALMA_STATES,
  STATE_TO_INDEX,
  type PalmaController,
  type PalmaEngineMode,
  type PalmaMaterial,
  type PalmaState,
} from "./types.js";
import { webglBudget } from "./webglBudget.js";

const OBSERVED_ATTRS = [
  "state",
  "material",
  "color",
  "intensity",
  "size",
  "follow-cursor",
  "freeze-when-idle",
  "loop-one-shot",
  "riv-src",
  "hbin-src",
  "clay-matcap-src",
  "metal-matcap-src",
  "aria-label",
] as const;

let elementSeq = 0;

function parseBoolAttr(val: string | null, defaultValue: boolean): boolean {
  if (val === null) return defaultValue;
  const lowered = val.toLowerCase();
  if (lowered === "false" || lowered === "0" || lowered === "no") return false;
  return true;
}

/**
 * Standard Custom Element `<sq-palma-hand>` usable in Vanilla HTML, Svelte,
 * Astro, Vue, Solid, Angular, or any framework supporting Web Components.
 */
export class PalmaHandElement extends HTMLElement {
  static get observedAttributes(): readonly string[] {
    return OBSERVED_ATTRS;
  }

  private readonly instanceId = `sq-palma-el-${++elementSeq}`;
  private readonly shadow: ShadowRoot;
  private readonly canvas: HTMLCanvasElement;
  private readonly img: HTMLImageElement;

  private controller: PalmaController | null = null;
  private observer: IntersectionObserver | null = null;
  private idleTimer: number | null = null;
  private inView = true;
  private hovered = false;
  private frozenUrl: string | null = null;
  private mountedAssetKey = "";
  private pointerX = 0;
  private pointerY = 0;

  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = `
      :host {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: var(--sq-palma-size, 96px);
        height: var(--sq-palma-size, 96px);
        user-select: none;
        touch-action: none;
      }
      canvas, img {
        width: 100%;
        height: 100%;
        display: block;
        object-fit: contain;
      }
      .hidden {
        display: none;
      }
    `;

    this.canvas = document.createElement("canvas");
    this.img = document.createElement("img");
    this.img.draggable = false;
    this.img.className = "hidden";

    this.shadow.append(style, this.canvas, this.img);
  }

  // ---- JS properties synced to attributes ----
  get state(): PalmaState {
    const raw = this.getAttribute("state");
    return raw && raw in STATE_TO_INDEX ? (raw as PalmaState) : "idle";
  }
  set state(v: PalmaState) {
    this.setAttribute("state", v);
  }

  get material(): PalmaMaterial {
    const raw = this.getAttribute("material");
    return raw && raw in MATERIAL_TO_INDEX ? (raw as PalmaMaterial) : "thermal";
  }
  set material(v: PalmaMaterial) {
    this.setAttribute("material", v);
  }

  get color(): string {
    return this.getAttribute("color") ?? "#E7E8E2";
  }
  set color(v: string) {
    this.setAttribute("color", v);
  }

  get intensity(): number {
    const raw = this.getAttribute("intensity");
    const n = raw !== null ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : 0.65;
  }
  set intensity(v: number) {
    this.setAttribute("intensity", String(v));
  }

  get size(): number {
    const raw = this.getAttribute("size");
    const n = raw !== null ? Number(raw) : NaN;
    return Number.isFinite(n) && n > 0 ? n : 96;
  }
  set size(v: number) {
    this.setAttribute("size", String(v));
  }

  get followCursor(): boolean {
    return parseBoolAttr(this.getAttribute("follow-cursor"), true);
  }
  set followCursor(v: boolean) {
    this.setAttribute("follow-cursor", v ? "true" : "false");
  }

  get freezeWhenIdle(): boolean {
    return parseBoolAttr(this.getAttribute("freeze-when-idle"), true);
  }
  set freezeWhenIdle(v: boolean) {
    this.setAttribute("freeze-when-idle", v ? "true" : "false");
  }

  get loopOneShot(): boolean {
    return parseBoolAttr(this.getAttribute("loop-one-shot"), false);
  }
  set loopOneShot(v: boolean) {
    this.setAttribute("loop-one-shot", v ? "true" : "false");
  }

  get rivSrc(): string | null | undefined {
    if (!this.hasAttribute("riv-src")) return undefined;
    const raw = this.getAttribute("riv-src");
    return raw === "" || raw === "none" ? null : raw;
  }
  set rivSrc(v: string | null | undefined) {
    if (v === undefined) {
      this.removeAttribute("riv-src");
    } else {
      this.setAttribute("riv-src", v ?? "");
    }
  }

  get hbinSrc(): string | undefined {
    return this.getAttribute("hbin-src") ?? undefined;
  }
  set hbinSrc(v: string | undefined) {
    if (v === undefined) this.removeAttribute("hbin-src");
    else this.setAttribute("hbin-src", v);
  }

  connectedCallback(): void {
    if (!this.hasAttribute("role")) {
      this.setAttribute("role", "img");
    }
    this.updateHostGeometryAndLabel();

    this.addEventListener("pointerenter", this.handlePointerEnter);
    this.addEventListener("pointermove", this.handlePointerMove);
    this.addEventListener("pointerleave", this.handlePointerLeave);

    if (typeof IntersectionObserver !== "undefined") {
      this.observer = new IntersectionObserver(
        (entries) => {
          this.inView = entries[0]?.isIntersecting ?? true;
          this.reconcileRuntime();
        },
        { rootMargin: "120px" }
      );
      this.observer.observe(this);
    }

    this.reconcileRuntime();
  }

  disconnectedCallback(): void {
    this.removeEventListener("pointerenter", this.handlePointerEnter);
    this.removeEventListener("pointermove", this.handlePointerMove);
    this.removeEventListener("pointerleave", this.handlePointerLeave);
    this.observer?.disconnect();
    this.observer = null;
    this.clearIdleTimer();
    this.disposeController();
  }

  attributeChangedCallback(): void {
    this.updateHostGeometryAndLabel();
    if (!this.isConnected) return;
    if (this.state !== "idle") {
      this.unfreeze();
    }
    this.reconcileRuntime();
  }

  private getAssetKey(): string {
    return [
      this.rivSrc === undefined ? "__default_riv__" : String(this.rivSrc),
      this.hbinSrc ?? "__default_hbin__",
      this.getAttribute("clay-matcap-src") ?? "",
      this.getAttribute("metal-matcap-src") ?? "",
    ].join("|");
  }

  private updateHostGeometryAndLabel(): void {
    const px = this.size;
    this.style.setProperty("--sq-palma-size", `${px}px`);
    this.img.width = px;
    this.img.height = px;
    const meta = PALMA_STATES[STATE_TO_INDEX[this.state]];
    const customLabel = this.getAttribute("aria-label");
    this.img.alt = customLabel ?? meta.label;
    if (!customLabel) {
      this.setAttribute("aria-description", `AI status: ${meta.label} (${meta.zhLabel})`);
    }
  }

  private emitEngine(engine: PalmaEngineMode): void {
    this.dispatchEvent(
      new CustomEvent("enginechange", {
        detail: { engine },
        bubbles: true,
        composed: true,
      })
    );
  }

  private isMountedNeeded(): boolean {
    return !this.frozenUrl || this.state !== "idle" || this.hovered;
  }

  private clearIdleTimer(): void {
    if (this.idleTimer !== null) {
      window.clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private scheduleIdleFreeze(): void {
    this.clearIdleTimer();
    if (!this.freezeWhenIdle || !this.inView || this.state !== "idle" || this.hovered || this.frozenUrl) {
      return;
    }
    this.idleTimer = window.setTimeout(() => {
      this.freezeToSnapshot();
    }, 3200);
  }

  private freezeToSnapshot(): void {
    if (!this.freezeWhenIdle || !this.controller) return;
    const snap = this.controller.captureSnapshot();
    if (!snap) return;
    this.frozenUrl = snap;
    this.img.src = snap;
    this.img.className = "";
    this.canvas.className = "hidden";
    this.disposeController();
    this.emitEngine("frozen-snapshot");
  }

  private unfreeze(): void {
    if (this.frozenUrl) {
      this.frozenUrl = null;
      this.img.className = "hidden";
      this.canvas.className = "";
    }
    webglBudget.touch(this.instanceId);
  }

  private disposeController(): void {
    webglBudget.release(this.instanceId);
    if (this.controller) {
      this.controller.dispose();
      this.controller = null;
      this.mountedAssetKey = "";
    }
  }

  private reconcileRuntime(): void {
    if (!this.isMountedNeeded()) {
      this.clearIdleTimer();
      if (this.controller) {
        this.disposeController();
      }
      return;
    }

    const assetKey = this.getAssetKey();
    if (this.controller && this.mountedAssetKey !== assetKey) {
      this.disposeController();
    }

    if (!this.controller) {
      if (this.freezeWhenIdle) {
        webglBudget.acquire({
          id: this.instanceId,
          isActiveState: () => this.state !== "idle",
          freezeToSnapshot: () => this.freezeToSnapshot(),
          lastTouched: performance.now(),
        });
      }
      this.mountedAssetKey = assetKey;
      this.controller = mountPalmaHand(this.canvas, {
        state: this.state,
        material: this.material,
        color: this.color,
        intensity: this.intensity,
        size: this.size,
        followCursor: this.followCursor,
        freezeWhenIdle: this.freezeWhenIdle,
        loopOneShot: this.loopOneShot,
        rivSrc: this.rivSrc,
        hbinSrc: this.hbinSrc,
        clayMatcapSrc: this.getAttribute("clay-matcap-src") ?? undefined,
        metalMatcapSrc: this.getAttribute("metal-matcap-src") ?? undefined,
        onEngineChange: (mode) => this.emitEngine(mode),
      });
      this.controller.setActive(this.inView);
    } else {
      this.controller.setActive(this.inView);
      this.controller.update({
        state: this.state,
        material: this.material,
        color: this.color,
        intensity: this.intensity,
        size: this.size,
        followCursor: this.followCursor,
        loopOneShot: this.loopOneShot,
        pointerX: this.pointerX,
        pointerY: this.pointerY,
      });
    }

    this.scheduleIdleFreeze();
  }

  private readonly handlePointerEnter = (): void => {
    this.hovered = true;
    this.clearIdleTimer();
    this.unfreeze();
    this.reconcileRuntime();
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (!this.followCursor) return;
    const rect = this.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = 1 - ((e.clientY - rect.top) / rect.height) * 2;
    this.pointerX = Math.max(-1, Math.min(1, nx));
    this.pointerY = Math.max(-1, Math.min(1, ny));
    this.controller?.update({ pointerX: this.pointerX, pointerY: this.pointerY });
  };

  private readonly handlePointerLeave = (): void => {
    this.hovered = false;
    this.pointerX = 0;
    this.pointerY = 0;
    this.controller?.update({ pointerX: 0, pointerY: 0 });
    this.scheduleIdleFreeze();
  };
}

/**
 * Safely registers the `<sq-palma-hand>` Custom Element (idempotent).
 */
export function definePalmaHandElement(tagName = "sq-palma-hand"): void {
  if (typeof customElements === "undefined") return;
  if (!customElements.get(tagName)) {
    customElements.define(tagName, PalmaHandElement);
  }
}
