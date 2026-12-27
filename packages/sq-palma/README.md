# sq-palma

面向 AI / Agent 时代的跨平台 **3D 右手状态组件库** —— 100% 由 **Rive（GPU Canvas + AnimaScript + WGSL + Data Binding）** 驱动。  
单包多入口，内置已签名的原生 **`sq_palma.riv`（838 KB）** 与 WebGL2 `hand.hbin` 自动降级资产。

《**[Rive 零基础中文系列课](https://rivecn.com/courses)**》开源标杆实战工程。

## 安装

```bash
npm install sq-palma
# 或
pnpm add sq-palma
```

> `react`、`react-dom`、`vue`、`react-native`、`rive-react-native` 均为可选 `peerDependencies`，按你引入的子入口按需使用，不会多余安装其他框架。

## 子入口一览

### React / Next.js / Vercel AI SDK（`sq-palma/react`）

```tsx
import { PalmaHand, mapVercelAiState } from "sq-palma/react";

export function StatusPill() {
  return <PalmaHand state="thinking" material="thermal" size={72} followCursor />;
}
```

### Vue 3 / Nuxt 3（`sq-palma/vue`）

```vue
<script setup lang="ts">
import { PalmaHand } from "sq-palma/vue";
</script>

<template>
  <PalmaHand state="thinking" material="thermal" :size="72" />
</template>
```

### Vanilla HTML / Svelte / Astro / Solid（`sq-palma/element`）

```html
<script type="module">
  import "sq-palma/element";
</script>

<sq-palma-hand state="queued" material="thermal" size="72" follow-cursor></sq-palma-hand>
```

### 命令式 JS/TS（`sq-palma`）

```ts
import { mountPalmaHand } from "sq-palma";

const hand = mountPalmaHand(canvas, { state: "listening", material: "thermal", size: 96 });
hand.update({ state: "queued", material: "frosted", color: "#FF4524" });
hand.dispose();
```

### React Native（`sq-palma/react-native` · experimental）

```bash
npx sq-palma-assets ios/Resources --riv-only
npx sq-palma-assets android/app/src/main/res/raw --riv-only
```

```tsx
import { PalmaHand } from "sq-palma/react-native";

export function AgentBadge() {
  return <PalmaHand state="thinking" material="thermal" size={72} />;
}
```

> 其他原生端（iOS SwiftPM / Flutter / Android Compose）见仓库独立原生包：`packages/swift`、`packages/flutter`、`packages/android`。

## 导出静态资产 CLI

```bash
npx sq-palma-assets public                   # 导出全部资产（.riv + fallback .hbin + matcap 贴图）
npx sq-palma-assets ios/Resources --riv-only # 仅导出签名版 sq_palma.riv
```

## License

MIT
