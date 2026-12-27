# sq-palma (Android Jetpack Compose · experimental)

Android Jetpack Compose 库模块，内置已签名的 `res/raw/sq_palma.riv` 与强类型 `PalmaState` / `PalmaMaterial` 枚举。

## 安装

推送到 GitHub 后可通过 JitPack 引入，或直接将 `packages/android/sq-palma` 作为 Gradle module 集成：

```kotlin
dependencies {
    implementation("com.github.sanqiushili:sq-palma:0.1.1")
}
```

## 使用

```kotlin
import com.sqpalma.PalmaHand
import com.sqpalma.PalmaMaterial
import com.sqpalma.PalmaState

PalmaHand(
    state = PalmaState.THINKING,
    material = PalmaMaterial.THERMAL,
    intensity = 0.78f,
    size = 72.dp
)
```

## 实验性说明

- 该模块已配置 `maven-publish` 与 Compose，当前环境未安装 Gradle / Android SDK，请在 Android Studio 中使用支持 **GPU Canvas + AnimaScript + Data Binding** 的最新 `app.rive:rive-android` 版本实测编译与真机渲染。

## License

MIT
