# SQPalma (SwiftPM · experimental)

iOS / macOS SwiftUI 封装包，内置已签名的 `sq_palma.riv`（`Bundle.module`）与强类型 `PalmaState` / `PalmaMaterial` 枚举。

## 安装

在 Xcode 中选择 **File → Add Package Dependencies…**，输入本仓库 Git 地址并选择 `SQPalma`；或在 `Package.swift` 中添加依赖：

```swift
.package(url: "https://github.com/sanqiushili/sq-palma.git", from: "0.1.0")
```

## 使用

```swift
import SwiftUI
import SQPalma

struct StatusRow: View {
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

## 实验性说明

- 该包已通过架构对齐与资源打包，真机编译渲染需要支持 **GPU Canvas + AnimaScript + Data Binding** 的最新 `RiveRuntime` 版本（请在 Xcode 真机/模拟器中实测确认）。
- 如果目标 `RiveRuntime` 版本尚未开放 `macOS` 的 `UIColor`，请在 `PalmaTypes.swift` 中使用对应平台的颜色类型桥接（例如 `#if canImport(UIKit) ... #elseif canImport(AppKit) ... #endif`）。

## License

MIT
