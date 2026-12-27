import type { PalmaMaterial, PalmaState } from "../types.js";

export type {
  PalmaState,
  PalmaMaterial,
  PalmaStateMeta,
  PalmaMaterialMeta,
} from "../types.js";

export interface PalmaNativeHandProps {
  /** Current AI / Agent semantic state (default: "idle") */
  state?: PalmaState;
  /** Material preset (default: "thermal") */
  material?: PalmaMaterial;
  /** Base / accent hex color for customizable materials (default: "#E7E8E2") */
  color?: string;
  /** Semantic energy / intensity 0..1 (default: 0.65) */
  intensity?: number;
  /** Square rendered size in dp/pt (default: 96) */
  size?: number;
  /** Keep one-shot states ("done" / "error") looping */
  loopOneShot?: boolean;
  /** Bundled native resource name without extension (default: "sq_palma") */
  resourceName?: string;
  /** Optional remote URL to `sq_palma.riv` (overrides `resourceName` when provided) */
  url?: string;
  /** Optional style object merged onto the `<Rive />` view */
  style?: Record<string, unknown>;
  /** Accessibility label override */
  accessibilityLabel?: string;
}
