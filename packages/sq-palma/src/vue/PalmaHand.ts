import {
  computed,
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
  type PropType,
} from "vue";
import { mountPalmaHand } from "../mountPalmaHand.js";
import {
  PALMA_STATES,
  STATE_TO_INDEX,
  type PalmaController,
  type PalmaEngineMode,
  type PalmaMaterial,
  type PalmaState,
} from "../types.js";
import { webglBudget } from "../webglBudget.js";

let vueSeq = 0;

/**
 * SQ-Palma `<PalmaHand />` — 3D AI Thinking & Agent State Hand Component for Vue 3.
 *
 * Defaults to the signed native Rive GPU Canvas runtime (`sq_palma.riv` + `PalmaVM`)
 * with automatic fallback to the standalone WebGL2 HBIN renderer.
 */
export const PalmaHand = defineComponent({
  name: "PalmaHand",
  props: {
    state: { type: String as PropType<PalmaState>, default: "idle" },
    material: { type: String as PropType<PalmaMaterial>, default: "thermal" },
    color: { type: String, default: "#E7E8E2" },
    intensity: { type: Number, default: 0.65 },
    size: { type: Number, default: 96 },
    followCursor: { type: Boolean, default: true },
    freezeWhenIdle: { type: Boolean, default: true },
    loopOneShot: { type: Boolean, default: false },
    rivSrc: {
      type: [String, Object] as PropType<string | null | undefined>,
      default: undefined,
    },
    hbinSrc: { type: String, default: undefined },
    clayMatcapSrc: { type: String, default: undefined },
    metalMatcapSrc: { type: String, default: undefined },
    ariaLabel: { type: String, default: undefined },
  },
  emits: {
    engineChange: (_mode: PalmaEngineMode) => true,
  },
  setup(props, { emit }) {
    const instanceId = `sq-palma-vue-${++vueSeq}`;
    const containerRef = ref<HTMLDivElement | null>(null);
    const canvasRef = ref<HTMLCanvasElement | null>(null);
    let controller: PalmaController | null = null;
    let observer: IntersectionObserver | null = null;
    let idleTimer: number | null = null;

    const inView = ref(true);
    const hovered = ref(false);
    const frozenUrl = ref<string | null>(null);

    const stateMeta = computed(() => PALMA_STATES[STATE_TO_INDEX[props.state]]);
    const isMountedNeeded = computed(
      () => !frozenUrl.value || props.state !== "idle" || hovered.value
    );

    const clearIdleTimer = () => {
      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
        idleTimer = null;
      }
    };

    const emitEngine = (mode: PalmaEngineMode) => {
      emit("engineChange", mode);
    };

    const freezeSelf = () => {
      if (!props.freezeWhenIdle || !controller) return;
      const snap = controller.captureSnapshot();
      if (snap) {
        frozenUrl.value = snap;
        emitEngine("frozen-snapshot");
      }
    };

    const scheduleIdleFreeze = () => {
      clearIdleTimer();
      if (
        !props.freezeWhenIdle ||
        props.state !== "idle" ||
        hovered.value ||
        frozenUrl.value
      ) {
        return;
      }
      idleTimer = window.setTimeout(freezeSelf, 3200);
    };

    const disposeController = () => {
      webglBudget.release(instanceId);
      if (controller) {
        controller.dispose();
        controller = null;
      }
    };

    const mountController = () => {
      if (!isMountedNeeded.value || !canvasRef.value) return;
      disposeController();
      if (props.freezeWhenIdle) {
        webglBudget.acquire({
          id: instanceId,
          isActiveState: () => props.state !== "idle",
          freezeToSnapshot: freezeSelf,
          lastTouched: performance.now(),
        });
      }
      controller = mountPalmaHand(canvasRef.value, {
        state: props.state,
        material: props.material,
        color: props.color,
        intensity: props.intensity,
        size: props.size,
        followCursor: props.followCursor,
        freezeWhenIdle: props.freezeWhenIdle,
        loopOneShot: props.loopOneShot,
        rivSrc: props.rivSrc,
        hbinSrc: props.hbinSrc,
        clayMatcapSrc: props.clayMatcapSrc,
        metalMatcapSrc: props.metalMatcapSrc,
        onEngineChange: emitEngine,
      });
      controller.setActive(inView.value);
      scheduleIdleFreeze();
    };

    onMounted(() => {
      if (containerRef.value && typeof IntersectionObserver !== "undefined") {
        observer = new IntersectionObserver(
          (entries) => {
            inView.value = entries[0]?.isIntersecting ?? true;
          },
          { rootMargin: "120px" }
        );
        observer.observe(containerRef.value);
      }
      mountController();
    });

    onBeforeUnmount(() => {
      observer?.disconnect();
      observer = null;
      clearIdleTimer();
      disposeController();
    });

    watch([() => props.state, hovered], ([nextState, isHovered]) => {
      if (nextState !== "idle" || isHovered) {
        frozenUrl.value = null;
        webglBudget.touch(instanceId);
      }
      scheduleIdleFreeze();
    });

    watch(inView, (visible) => {
      controller?.setActive(visible && isMountedNeeded.value);
    });

    watch(
      [
        isMountedNeeded,
        canvasRef,
        () => props.rivSrc,
        () => props.hbinSrc,
        () => props.clayMatcapSrc,
        () => props.metalMatcapSrc,
      ],
      ([live, canvas]) => {
        if (live && canvas) {
          mountController();
        } else {
          clearIdleTimer();
          disposeController();
        }
      }
    );

    watch(
      [
        () => props.state,
        () => props.material,
        () => props.color,
        () => props.intensity,
        () => props.size,
        () => props.followCursor,
        () => props.loopOneShot,
      ],
      () => {
        controller?.update({
          state: props.state,
          material: props.material,
          color: props.color,
          intensity: props.intensity,
          size: props.size,
          followCursor: props.followCursor,
          loopOneShot: props.loopOneShot,
          onEngineChange: emitEngine,
        });
      }
    );

    const onPointerEnter = () => {
      hovered.value = true;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!props.followCursor || !containerRef.value) return;
      const rect = containerRef.value.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = 1 - ((e.clientY - rect.top) / rect.height) * 2;
      controller?.update({
        pointerX: Math.max(-1, Math.min(1, nx)),
        pointerY: Math.max(-1, Math.min(1, ny)),
      });
    };

    const onPointerLeave = () => {
      hovered.value = false;
      controller?.update({ pointerX: 0, pointerY: 0 });
    };

    return () =>
      h(
        "div",
        {
          ref: containerRef,
          role: "img",
          "aria-label":
            props.ariaLabel ??
            `AI status: ${stateMeta.value.label} (${stateMeta.value.zhLabel})`,
          onPointerenter: onPointerEnter,
          onPointermove: onPointerMove,
          onPointerleave: onPointerLeave,
          style: {
            position: "relative",
            width: `${props.size}px`,
            height: `${props.size}px`,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            userSelect: "none",
            touchAction: "none",
          },
        },
        frozenUrl.value && !isMountedNeeded.value
          ? [
              h("img", {
                src: frozenUrl.value,
                alt: stateMeta.value.label,
                width: props.size,
                height: props.size,
                draggable: false,
                style: {
                  width: "100%",
                  height: "100%",
                  display: "block",
                  objectFit: "contain",
                },
              }),
            ]
          : [
              h("canvas", {
                ref: canvasRef,
                style: {
                  width: "100%",
                  height: "100%",
                  display: "block",
                },
              }),
            ]
      );
  },
});

export { PalmaHand as SqPalma };
