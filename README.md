# SQ-Palma

> 面向 AI / Agent 时代的跨平台 **3D 右手状态组件库** —— 100% 由 **Rive（GPU Canvas + AnimaScript + WGSL + Data Binding）** 驱动。  
> [GitHub](https://github.com/sanqiushili/sq-palma) · [npm (`sq-palma`)](https://www.npmjs.com/package/sq-palma) · 《**[Rive 零基础中文系列课](https://rivecn.com/courses)**》开源标杆实战工程。

---

## 核心亮点

- **个人 npm 账号可直接发布的单包多入口**：只需一条 `npm i sq-palma`，按框架按需引入 `sq-palma` / `sq-palma/element` / `sq-palma/react` / `sq-palma/vue` / `sq-palma/react-native`（全部框架依赖均为 `optional peerDependencies`）。
- **打破 AI 发光球审美疲劳**：10 大语义清晰的 AI Agent 状态手势（`idle` / `listening` / `thinking` / `searching` / `tool` / `streaming` / `approval` / `done` / `error` / `queued`）。
- **单骨骼 10 动作四元数 Crossfade**：唯一一只 4,328 顶点 / 8,652 三角面圆润雕塑右手（20 根标准骨骼），实时姿态融合无闪切。
- **15 套 WGSL 实时着色器一键换肤**：默认 **`thermal`**，另内置 `frosted`、`metal`、`plasticine`、`candy`、`glitter`、`membrane`、`quicksand`、`cathode`、`titanium`、`clay`、`aurora`、`sunset`、`squish`、`toon`。
- **原生签名 `.riv` 主引擎 + 7 端封装包**：默认内置 **`sq_palma.riv`（838 KB）** 与 WebGL2 `hand.hbin` 自动降级，并提供 **iOS SwiftPM / Flutter / Android Compose / React Native** 封装包（原生端当前标注 `experimental`）。

## 仓库包结构

| 平台 | 路径 / 包名 | 说明 |
| --- | --- | --- |
| Web / RN（npm 单包多入口） | [`sq-palma`](packages/sq-palma/README.md) | `sq-palma`、`sq-palma/element`、`sq-palma/react`、`sq-palma/vue`、`sq-palma/react-native` + `sq-palma-assets` CLI |
| iOS / macOS（SwiftPM） | [`Package.swift`](Package.swift) · [`packages/swift`](packages/swift/README.md) | `SQPalma` SwiftUI 包（内置 `sq_palma.riv`，`experimental`） |
| Flutter | [`packages/flutter`](packages/flutter/README.md) | `sq_palma` Widget 包（内置 `sq_palma.riv`，`experimental`） |
| Android（Compose / JitPack） | [`packages/android`](packages/android/README.md) | `com.sqpalma` Compose 模块（内置 `res/raw/sq_palma.riv`，`experimental`） |

## 快速开始

### 一条命令安装（Web & React Native）
```bash
npm install sq-palma
# 或
pnpm add sq-palma
```

```tsx
// React / Next.js / Vercel AI SDK
import { PalmaHand, mapVercelAiState } from "sq-palma/react";
```

```vue
<!-- Vue 3 / Nuxt 3 -->
<script setup lang="ts">
import { PalmaHand } from "sq-palma/vue";
</script>
```

```html
<!-- Vanilla HTML / Svelte / Astro / Solid -->
<script type="module">import "sq-palma/element";</script>
<sq-palma-hand state="queued" material="thermal" size="72"></sq-palma-hand>
```

```tsx
// React Native (experimental)
import { PalmaHand } from "sq-palma/react-native";
```

### 原生端封装包（experimental）
- **SwiftUI (SwiftPM)**：`import SQPalma` → `PalmaHandView(state: .thinking, material: .thermal, size: 72)`
- **Android (Compose)**：`import com.sqpalma.*` → `PalmaHand(state = PalmaState.THINKING, material = PalmaMaterial.THERMAL, size = 72.dp)`
- **Flutter**：`import 'package:sq_palma/sq_palma.dart';` → `PalmaHand(state: PalmaState.thinking, material: PalmaMaterial.thermal, size: 72)`

> 完整 7 端契约与直接使用 `.riv` 的示例见 [docs/PLATFORMS.md](docs/PLATFORMS.md)。

## 本地开发与构建

```bash
pnpm install
pnpm dev           # 启动 Playground 官网 (http://127.0.0.1:5173/)
pnpm build         # 依次构建 sq-palma -> playground
pnpm rive:verify   # 编译检查 RML + AnimaScript + WGSL
pnpm rive:test     # 运行 AnimaScript 单元测试
pnpm rive:publish  # 重新签发并自动同步 sq_palma.riv 至所有 5 个端目录
pnpm build:hand    # 修改 3D 手模或手势后重建 hand.hbin
```

---

想系统学习 Rive 状态机、Data Binding、以及最新 **GPU Canvas + AnimaScript + WGSL** 实战？  
👉 查看 **[《Rive 零基础中文系列课》](https://rivecn.com/courses)**

## License

MIT
