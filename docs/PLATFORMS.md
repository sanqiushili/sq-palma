# SQ-Palma 跨平台接入指南（7 端全覆盖）

SQ-Palma 使用 **单一份签名原生 `sq_palma.riv`（838 KB）** 驱动全平台一致的 3D 右手、10 大 AI Agent 状态动画与 15 套 WGSL 实时材质。

## 跨端契约（`PalmaVM` ViewModel）

| 字段 | 值 |
| --- | --- |
| 文件名 | `sq_palma.riv` |
| Artboard | `Palma` |
| State Machine | `State Machine 1` |
| ViewModel | `PalmaVM`（默认实例 `Default`） |

### ViewModel 属性列表

| 属性名 | 类型 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- |
| `state` | `Enum (AiState)` | `idle` | `idle` · `listening` · `thinking` · `searching` · `tool` · `streaming` · `approval` · `done` · `error` · `queued` |
| `material` | `Enum (MaterialPreset)` | `thermal` | `thermal` · `frosted` · `metal` · `plasticine` · `candy` · `glitter` · `membrane` · `quicksand` · `cathode` · `titanium` · `clay` · `aurora` · `sunset` · `squish` · `toon` |
| `primaryColor` | `Color` | `#F4DDD6` | 可改色材质主色调（ARGB） |
| `intensity` | `Number` | `0.65` | 语义强度 / 动作节奏（`0` – `1`） |
| `pointerX` | `Number` | `0` | 鼠标 / 手指 3D 视差水平偏移（`-1` – `1`） |
| `pointerY` | `Number` | `0` | 鼠标 / 手指 3D 视差垂直偏移（`-1` – `1`） |
| `compactMode` | `Boolean` | `false` | 小尺寸（≤ 48px）镜头拉近优化 |
| `loopOneShot` | `Boolean` | `false` | 循环播放单次动作（`done` / `error`） |

---

## 1. Web — React / Next.js / Vercel AI SDK

```bash
npm i sq-palma
```

```tsx
import { PalmaHand, mapVercelAiState } from "sq-palma/react";

export function StatusBadge() {
  return <PalmaHand state="thinking" material="thermal" size={72} followCursor />;
}
```

---

## 2. Web — Vue 3 / Nuxt 3

```bash
npm i sq-palma
```

```vue
<script setup lang="ts">
import { ref } from "vue";
import { PalmaHand, type PalmaState } from "sq-palma/vue";

const state = ref<PalmaState>("thinking");
</script>

<template>
  <PalmaHand :state="state" material="thermal" :size="72" />
</template>
```

---

## 3. Web — Vanilla HTML / Svelte / Astro / Solid

```bash
npm i sq-palma
```

```html
<script type="module">
  import "sq-palma/element";
</script>

<sq-palma-hand
  state="queued"
  material="thermal"
  size="72"
  follow-cursor
></sq-palma-hand>
```

---

## 4. iOS / macOS — SwiftUI (`packages/swift` · SwiftPM · experimental)

仓库根目录已提供 `Package.swift`，内置签名 `sq_palma.riv` 与强类型 `PalmaState` / `PalmaMaterial` 枚举：

```swift
import SwiftUI
import SQPalma

struct StatusBadge: View {
    var body: some View {
        PalmaHandView(
            state: .thinking,
            material: .thermal,
            intensity: 0.78,
            size: 72
        )
    }
}
```

---

## 5. Android — Jetpack Compose (`packages/android` · experimental)

仓库 `packages/android/sq-palma` 已内置 `res/raw/sq_palma.riv` 与强类型枚举，已配置 JitPack `maven-publish`：

```kotlin
import androidx.compose.ui.unit.dp
import com.sqpalma.PalmaHand
import com.sqpalma.PalmaMaterial
import com.sqpalma.PalmaState

@Composable
fun StatusBadge() {
    PalmaHand(
        state = PalmaState.THINKING,
        material = PalmaMaterial.THERMAL,
        intensity = 0.78f,
        size = 72.dp
    )
}
```

---

## 6. Flutter (`packages/flutter` · experimental)

仓库 `packages/flutter` 已内置 `assets/sq_palma.riv` 与强类型枚举：

```dart
import 'package:sq_palma/sq_palma.dart';

const PalmaHand(
  state: PalmaState.thinking,
  material: PalmaMaterial.thermal,
  intensity: 0.78,
  size: 72,
);
```

---

## 7. React Native (`sq-palma/react-native` · experimental)

```bash
npm i sq-palma
npx sq-palma-assets ios/Resources --riv-only
npx sq-palma-assets android/app/src/main/res/raw --riv-only
```

```tsx
import { PalmaHand } from "sq-palma/react-native";

export function StatusBadge() {
  return (
    <PalmaHand
      state="thinking"
      material="thermal"
      intensity={0.78}
      size={72}
    />
  );
}
```

> **重要提示**：Web 端（Chrome / Safari / Firefox）已完成签名版 `sq_palma.riv` GPU Canvas 实机渲染验证；四个移动端封装包（SwiftPM / Android Compose / Flutter / React Native）当前标注为 `experimental`，真机编译前请确认目标 Rive 移动 SDK 版本已支持 GPU Canvas + AnimaScript + Data Binding。
