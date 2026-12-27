# sq_palma (Flutter · experimental)

Flutter 封装包，内置已签名的 `sq_palma.riv` 与强类型 `PalmaState` / `PalmaMaterial` 枚举。

## 安装

```yaml
dependencies:
  sq_palma:
    git:
      url: https://github.com/sanqiushili/sq-palma.git
      path: packages/flutter
```

## 使用

```dart
import 'package:sq_palma/sq_palma.dart';

const PalmaHand(
  state: PalmaState.thinking,
  material: PalmaMaterial.thermal,
  intensity: 0.78,
  size: 72,
);
```

## 实验性说明

- 该包已通过架构对齐与资源打包，当前环境未安装 Flutter SDK，请在使用支持 **GPU Canvas + AnimaScript + Data Binding** 的 `rive` 0.14+ 版本下执行 `flutter analyze` 与真机渲染验证。

## License

MIT
