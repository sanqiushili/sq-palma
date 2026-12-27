import React, { useEffect } from "react";
import Rive, {
  AutoBind,
  useRive,
  useViewModelInstanceBoolean,
  useViewModelInstanceColor,
  useViewModelInstanceEnum,
  useViewModelInstanceNumber,
} from "rive-react-native";
import { PALMA_STATES, STATE_TO_INDEX } from "../types.js";
import type { PalmaNativeHandProps } from "./types.js";

function hexToArgb(hex: string): number {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return 0xffe7e8e2;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return ((0xff << 24) | (r << 16) | (g << 8) | b) >>> 0;
}

/**
 * SQ-Palma `<PalmaHand />` for React Native (experimental).
 *
 * Uses `rive-react-native` with `PalmaVM` ViewModel Data Binding driving the
 * signed `sq_palma.riv` asset. Zero WebGL / DOM / `@rive-app/webgl2` imports.
 *
 * Export `sq_palma.riv` into your iOS Bundle & Android `res/raw` with:
 * `npx sq-palma-assets ios/Resources --riv-only`
 */
export const PalmaHand: React.FC<PalmaNativeHandProps> = ({
  state = "idle",
  material = "thermal",
  color = "#E7E8E2",
  intensity = 0.65,
  size = 96,
  loopOneShot = false,
  resourceName = "sq_palma",
  url,
  style,
  accessibilityLabel,
}) => {
  const { riveFile, viewModelInstance } = useRive({
    ...(url ? { url } : { resourceName }),
    artboardName: "Palma",
    stateMachineName: "State Machine 1",
    dataBind: AutoBind(true),
  });

  const { setValue: setState } = useViewModelInstanceEnum(
    "state",
    viewModelInstance
  );
  const { setValue: setMaterial } = useViewModelInstanceEnum(
    "material",
    viewModelInstance
  );
  const { setValue: setIntensity } = useViewModelInstanceNumber(
    "intensity",
    viewModelInstance
  );
  const { setValue: setCompact } = useViewModelInstanceBoolean(
    "compactMode",
    viewModelInstance
  );
  const { setValue: setLoopOneShot } = useViewModelInstanceBoolean(
    "loopOneShot",
    viewModelInstance
  );
  const { setValue: setPrimaryColor } = useViewModelInstanceColor(
    "primaryColor",
    viewModelInstance
  );

  useEffect(() => {
    setState(state);
    setMaterial(material);
    setIntensity(intensity);
    setCompact(size <= 48);
    setLoopOneShot(loopOneShot);
    setPrimaryColor(hexToArgb(color));
  }, [
    state,
    material,
    color,
    intensity,
    size,
    loopOneShot,
    setState,
    setMaterial,
    setIntensity,
    setCompact,
    setLoopOneShot,
    setPrimaryColor,
  ]);

  if (!riveFile) return null;

  const meta = PALMA_STATES[STATE_TO_INDEX[state]];
  return (
    <Rive
      {...(url ? { url } : { resourceName })}
      artboardName="Palma"
      stateMachineName="State Machine 1"
      autoplay
      accessibilityLabel={
        accessibilityLabel ?? `AI status: ${meta.label} (${meta.zhLabel})`
      }
      style={{ width: size, height: size, ...style }}
    />
  );
};

export { PalmaHand as SqPalma };
