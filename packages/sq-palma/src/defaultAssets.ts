// Direct string literals inside `new URL(..., import.meta.url)` are required so
// Vite 5/6, Webpack 5, Next.js 14/15, Rollup, and Parcel statically detect, bundle,
// and hash all binary & matcap assets with zero manual public/ copying.

export const DEFAULT_RIV_URL = new URL(
  "../assets/sq_palma.riv",
  import.meta.url
).href;

export const DEFAULT_HBIN_URL = new URL(
  "../assets/hand.hbin",
  import.meta.url
).href;

export const DEFAULT_CLAY_MATCAP_URL = new URL(
  "../assets/matcap_clay.png",
  import.meta.url
).href;

export const DEFAULT_METAL_MATCAP_URL = new URL(
  "../assets/matcap_metal.png",
  import.meta.url
).href;
