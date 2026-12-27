import type { CSSProperties } from "react";
import type { PalmaOptions } from "../types.js";

export type {
  PalmaState,
  PalmaMaterial,
  PalmaEngineMode,
  PalmaStateMeta,
  PalmaMaterialMeta,
  PalmaOptions,
  PalmaController,
} from "../types.js";

export interface PalmaHandProps extends PalmaOptions {
  /** Optional class name */
  className?: string;
  /** Optional inline styles */
  style?: CSSProperties;
}
