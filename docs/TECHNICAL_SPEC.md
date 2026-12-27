# SQ-Palma — AI 3D 手势状态组件库完整技术方案书

> **项目名称**：**SQ-Palma**（npm 包：`@sq-palma/react`，核心组件：`<PalmaHand />`）  
> **项目定位**：一套面向 AI / Agent 时代的**跨平台 3D 右手手势状态组件库**，核心渲染与交互 **100% 由 Rive（GPU Canvas + AnimaScript + WGSL + Data Binding）驱动**。  
> **课程联名**：《**Rive 零基础中文系列课**》官方开源标杆实战工程（课程主页：[https://rivecn.com/courses](https://rivecn.com/courses)）。  
> **双重使命**：  
> 1. **开源产品力**：打破“发光球 / 旋转点”的 AI 审美疲劳，用轻量（目标 ~100–160KB 压缩单文件 `.riv`）、丝滑骨骼融合、多皮肤百搭的 3D 右手手势组件，让开发者真正愿意 `npm install` / `npx shadcn add` 装进生产项目。  
> 2. **课程标杆力**：成为《Rive 零基础中文系列课》的招牌开源示范工程——完整展示前沿的 **Blender 轻量化 3D 绑骨 → Rive CLI / RML / AnimaScript (Wasm) / WGSL GPU Canvas → 全端 `.riv` 交付** 工业级管线。

---

## 1. 本地环境盘点与生产管线总览

### 1.1 已核查的本机环境
- **3D 建模与动画**：`Blender 4.5.1 LTS`（`/Applications/Blender.app`）—— 已就绪，支持无头命令行 Python 脚本批量建模、绑骨、K 帧、出图验收与二进制导出。
- **Rive 桌面端**：`Rive.app`、`Rive Early Access.app`、`Rive Animation Viewer.app` —— 已就绪。
- **前端工程环境**：`Node v23.11.0`、`pnpm 10.14.0`、`bun 1.3.5`、`Python 3.14.6` —— 已就绪。
- **Rive CLI**：`rive 1.15.0`（`/Users/liguiyu/.rive/bin/rive`）—— 已就绪，支持离线 `rive --verify`、`rive --screenshot`、`rive --publish`（导出 `.riv`）与 `rive push`（同步到 Rive 编辑器供课程教学拆解）。

### 1.2 端到端架构与数据流

```mermaid
flowchart LR
    B["Blender 4.5.1 LTS (Headless Python)"] -->|"导出通用源文件"| GLB["hand_master.glb (开源/Pro源文件)"]
    B -->|"导出零开销紧凑二进制"| HBIN["hand.hbin (~140-220KB)"]
    B -->|"自动化视觉QA"| QA["多角度渲染 + 36px纯黑剪影表"]

    HBIN --> RIVE["Rive CLI 工程 (rive.yaml + scene.rml)"]
    AS["AnimaScript (.as -> Wasm + SIMD)"] --> RIVE
    WGSL["统一着色器 (hand.wgsl: 5套材质)"] --> RIVE

    RIVE -->|"rive --publish"| RIV["sq-palma.riv (单文件跨端资产)"]

    RIV --> REACT["@sq-palma/react & shadcn Registry"]
    RIV --> NATIVE["iOS / Android / Flutter / RN (原生零改复用)"]
    REACT --> PLAY["Interactive Playground 官网 + 课程转化入口"]
```

### 1.3 为什么选“Blender Headless Python 脚本”主导建模？（对比 Blender MCP）
- **确定性与可复现性**：手掌比例、指尖圆润度、20 根骨骼位置、以及 9 套手势的关键帧曲线全部以代码形式沉淀在 `blender/` 目录中；想微调“食指再弯曲 8°”或“整体更软糯圆润”，只需改参数重跑一条命令（数秒内即可重新生成模型、动画、`.hbin` 与验收渲染图）。
- **视觉闭环自检**：脚本每次构建都会自动输出正面、3/4 侧面、以及 **36px / 48px 纯黑剪影对比表**，我们直接看图迭代直到造型和动作达到工业级审美，无需人工反复点菜单。
- **可选补充**：如果后续希望在 Blender 可视化视口中实时交互微调，也可随时启用官方 Blender MCP 插件辅助局部精修。

---

## 2. 视觉美学与 3D 资产技术规范

### 2.1 造型风格：软雕塑极简手（规避恐怖谷）
参考原帖 `@me____likex` 的高质感轮廓，同时兼顾生产级 AI UI 的百搭性：
- **几何气质**：柔和的软雕塑/软陶比例（Soft-Sculpted Pill Fingertips），消除写实指甲、皱纹与尖锐指节骨感，线条温润连贯。
- **腕部自然渐隐**：前臂/手腕向下适度延伸，并在顶点属性中烘焙平滑的 **`wristFade` 衰减权重（0→1）**，使底部在纯黑或浅色背景下自然融出，无生硬截断感。
- **默认观察镜头**：**正面偏 3/4 微侧（Yaw ≈ 18°、Pitch ≈ -6°）**，兼顾立体纵深感与五指缝隙分离度，彻底避免正侧面五指重叠成“一根棍”的剪影灾难。

### 2.2 拓扑、面数与骨骼规范（`HAND_RIG_V1`）
- **单模型复用原则**：全组件库只维护**唯一一只单骨骼手模**，通过切换骨骼关键帧轨道实现所有状态，从而天然支持任意两个状态间的**四元数 Slerp 丝滑融合（Crossfade）**。
- **面数预算**：闭合流形光滑拓扑，严格控制在 **2,800 – 4,200 三角面**（在指关节处保留 3 圈支撑环边，确保 90° 弯曲不塌陷、不穿模）。
- **每顶点最大骨骼数**：严格 ≤ 4 根（匹配 GPU 硬件线性混合蒙皮标准 `u8x4` 索引 + `unorm8x4` 权重）。
- **标准 20 根骨骼层级**：

| 骨骼分组 | 骨骼名称（层级顺序） | 数量 |
| :--- | :--- | :---: |
| 主体根系 | `root` → `wrist` → `palm` | 3 |
| 拇指 Thumb | `thumb_cmc` → `thumb_mcp` → `thumb_ip` | 3 |
| 食指 Index | `index_mcp` → `index_pip` → `index_dip` | 3 |
| 中指 Middle | `middle_mcp` → `middle_pip` → `middle_dip` | 3 |
| 无名指 Ring | `ring_mcp` → `ring_pip` → `ring_dip` | 3 |
| 小指 Pinky | `pinky_mcp` → `pinky_pip` → `pinky_dip` | 3 |
| 辅助锚点（可选） | `palm_center`（掌心热源/旋转枢轴）、`wrist_base`（底部渐隐锚点） | 2 |
| **合计** | **标准紧凑骨架** | **20** |

### 2.3 五套统一材质预设（兼顾“爆款传播”与“生产百搭”）
同一套网格与骨骼，在 WGSL Fragment Shader 中按 `material` 枚举实时切换，**零额外美术建模成本**：

| Material 枚举 | 视觉特征 | 适用场景 |
| :--- | :--- | :--- |
| **`thermal`**（全局统一默认） | 复刻原帖精髓：透明/纯黑底上的 6 段红外伪彩色热成像（靛蓝→钴蓝→冰青→嫩绿黄→琥珀金→珊瑚洋红）+ 锐利 Fresnel 边缘光 + 状态热源涟漪 | 官网首屏与组件默认统一体验，强记忆点；深色 Agent 工作台与语音交互主视觉 |
| **`clay`**（浅色百搭） | 柔和哑光黏土质感（包裹漫反射 Wrap Diffuse + 暖灰软阴影），温润克制 | 浅色/米白极简 SaaS、对话气泡旁、Cursor/Claude 风格界面 |
| **`ceramic`** | 磨砂釉面陶瓷，带细腻低对比 GGX 柔高光与清透微冷边缘提亮 | 现代科技产品、企业级 AI 助手、浅色高端仪表盘 |
| **`glass`** | 半透明磨砂玻璃，由 Fresnel 强度驱动透明通透度与淡彩边缘折射感 | 毛玻璃悬浮层、深色现代 Web 应用 |
| **`wireframe`** | 基于屏幕导数 `fwidth` 的极简等高线 / 技术蓝图轮廓风格 | 极客 CLI/IDE 插件、AI 调试控制台 |

---

## 3. AI Agent 状态词典与动作编排（9 大核心状态）

> [!IMPORTANT]
> **全球通用性约束**：全部动作避开跨文化敏感手势（无 OK、无反剪刀手、无勾手指、无单竖中/食指挑衅动作）。所有动作在导出阶段必须通过 **36px 纯黑剪影可辨识度验收**。

| 编号 | 状态名 (`state`) | 播放模式 | 核心手势动作与节拍设计 | 热成像 / 材质动态联动（受 `intensity` 调制） |
| :---: | :--- | :--- | :--- | :--- |
| `0` | **`idle`** 待命 | 循环 (2.8s) | 手掌自然微张，极轻微的失重悬浮与呼吸起伏 | 冷色调深蓝/暗青微光，缓慢低频流动 |
| `1` | **`listening`** 聆听 | 循环 (1.6s) | 手掌微倾微拢，五指随 `intensity`（音量/输入活跃度）柔和开合起伏 | 掌心向外扩散青绿同心热波，半径随 `intensity` 响应 |
| `2` | **`thinking`** 深度推理 | 循环 (1.8s) | 四指（小→无名→中→食）依次有节奏轻敲（Finger Drum），拇指微贴掌侧 | 热量由手腕向掌心与指尖聚集，色温从靛蓝升温至暖金 |
| `3` | **`searching`** 联网/查库 | 循环 (1.4s) | 拇指与食指利落循环翻页/拨动（Flip/Swipe），后三指微收拉出清晰剪影 | 腕部亮起环状洋红/青色光带，有节奏向指尖扫过 |
| `4` | **`tool`** 调用工具 | 循环 (1.5s) | 拇指、食指、中指精准三指捏合微调（Pinch & Tune），带细腻停顿与回弹 | 三指指尖出现高饱和琥珀/珊瑚热源焦点，微幅闪烁 |
| `5` | **`streaming`** 流式输出 | 循环 (1.6s) | 五指舒展呈流线波浪轻拂（Conductor Wave），输出流畅感极强 | 青绿→金黄→珊瑚色带丝滑高频流动，流速绑 Token 速率 |
| `6` | **`approval`** 等待确认 | 循环 (2.2s) | 掌心朝前温和轻停（Open Palm Hold），带轻微提示性呼吸前推 | 冷静青蓝基底 + 掌心与指腹暖黄聚焦提醒（Human-in-the-loop） |
| `7` | **`done`** 完成 | 单次 (1.2s) → 自动回 `idle` | 短促蓄力后利落**打响指（Finger Snap）** + 腕部轻扬舒展 | 响指瞬间掌心爆发一圈清透青金光环扩散，随后迅速冷却回落 |
| `8` | **`error`** 报错/卡住 | 单次/短循环 (1.5s) | 单手微摊（Gentle Shrug）并轻晃两下，表达友好提示而非冰冷报错 | 珊瑚红/洋红短促双脉冲警示，随后低饱和暗化冷却 |

### 动作过渡（Crossfade）矩阵规则
- **常规切换**：任意两个循环状态切换，默认 **`0.28s` 四元数 Slerp + Cubic-Out 融合**，骨骼轨迹完全连续、无瞬移。
- **高优打断**：任何状态切向 `approval` 或 `error`，缩短至 **`0.16s`** 快速响应。
- **单次状态回落**：`done` 播完后自动以 `0.35s` 柔和过渡回 `idle`（Playground 演示模式下支持勾选循环查看）。

---

## 4. Rive 核心引擎架构设计

### 4.1 为什么设计极简二进制格式 `hand.hbin`（同时保留 `.glb`）？
如果让 AnimaScript 在运行时解析完整 glTF/GLB（JSON 树、Base64、多 Accessor 步长、Draco 解压），既增加脚本复杂度又浪费首帧加载时间。  
我们采用 **双产物策略**：
1. **`hand_master.glb`**：标准 3D 资产（供 Blender 检视、开源存档、以及课程/Pro 包分发）。
2. **`hand.hbin`**：由 Blender 导出脚本直接生成的 **4 字节对齐、GPU 友好紧凑二进制 Blob**，内嵌在 `.riv` 中，AnimaScript 零解析开销直接上传 `GPUBuffer`！

#### `hand.hbin` 二进制结构（Version 1）
```text
[Header: 32 bytes]
  magic: u32 ("HBIN") | version: u16 (1) | flags: u16
  vertexCount: u32    | indexCount: u32
  boneCount: u16      | clipCount: u16
  sampleRateHz: u16   | reserved: u16
  offsets: [meshOffset, skeletonOffset, animOffset] (3 x u32)

[Vertex Buffer: vertexCount x 36 bytes]  <-- 布局与 WGSL VertexInput 1:1 严格对齐
  position:     vec3<f32> (12 B)
  normal:       vec3<f32> (12 B)
  joints:       u32       ( 4 B, packed 4 x uint8 bone indices)
  weights:      u32       ( 4 B, packed 4 x unorm8 bone weights)
  semanticMask: u32       ( 4 B, packed unorm8x4: [wristFade, tipHeat, palmHeat, fingerId/5])

[Index Buffer: indexCount x 2 bytes (u16, 4-byte padded)]

[Skeleton Section]
  parentIndex:      boneCount x i16 (4-byte padded)
  restTranslation:  boneCount x vec3<f32>
  restRotation:     boneCount x vec4<f32> (quaternion xyzw)
  inverseBindMat:   boneCount x mat4x4<f32>

[Animation Clips Section (clipCount = 9)]
  Per clip header: clipId(u8), loop(u8), frameCount(u16), durationSec(f32), dataOffset(u32)
  Per frame:
    rootTranslation: vec3<f32> (12 B)
    boneRotations:   boneCount x 4 x i16 (normalized int16 quaternions, 8 B/bone)
```
> **体积估算**：3,500 顶点 (~126KB) + 10,500 索引 (~21KB) + 20 骨骼 (~2KB) + 9 组动画×平均 45 帧 (~70KB) ≈ **~219 KB 原始体积**；打包进 `.riv` 压缩后预计落在 **100–160 KB** 区间！

### 4.2 Rive CLI 项目目录与 `rive.yaml`
```text
rive-project/
├── rive.yaml                 # scripting: wasm, wasmSimd: on
├── scene.rml                 # Artboard + AiHandVM (ViewModel) + StateMachine + ScriptNode
├── scripts/
│   ├── hand_node.as          # 主入口 (extends Node)，管理生命周期与 GPUCanvas 渲染
│   ├── hbin_loader.as        # 解析 context.blob("hand.hbin")
│   ├── skeleton_solver.as    # 动画采样、四元数 Slerp Crossfade、FK 矩阵求解 (SIMD)
│   └── spring_rig.as         # 阻尼弹簧（鼠标 3D 视差 + 呼吸漂浮 + 强度平滑）
├── shaders/
│   └── hand.wgsl             # GPU 硬件蒙皮 + 5 套统一材质着色器
└── assets/
    └── hand.hbin             # 由 Blender Python 管线自动产出
```

### 4.3 Rive ViewModel 数据契约（`AiHandVM`）
所有外部平台（Web / React / iOS / Android / Flutter / RN）均通过同一套 ViewModel 属性控制这只手：

| ViewModel 属性 | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `stateIndex` | `Number` (0–8) | `0` (`idle`) | 当前 AI 状态枚举索引，改变时自动触发骨骼 Crossfade |
| `materialIndex` | `Number` (0–4) | `0` (`thermal`) | `0:thermal`, `1:clay`, `2:ceramic`, `3:glass`, `4:wireframe` |
| `primaryColor` | `Color` | `#E7E8E2` | 浅色材质底色（`clay`/`ceramic`/`glass`/`wireframe`）或热成像色偏 |
| `intensity` | `Number` (0–1) | `0.5` | 思考热度 / Token 输出速率 / 聆听音量振幅 |
| `pointerX` / `pointerY` | `Number` (-1–1) | `0` / `0` | 鼠标相对坐标，驱动轻度 3D 视差（±16°）与热源涟漪中心 |
| `compactMode` | `Boolean` | `false` | 小尺寸模式（≤48px），自动略微放大剪影并增强 Fresnel 轮廓对比度 |
| `loopOneShot` | `Boolean` | `false` | 仅用于演示模式：允许 `done` / `error` 循环播放 |

### 4.4 WGSL 统一着色器管线（`hand.wgsl`）核心思路
- **Vertex Shader**：
  - 解包 `joints`（4×`u8`）与 `weights`（4×`unorm8`），从 Uniform Buffer 查表 20 块骨骼蒙皮矩阵 `skinMats[20]`，计算蒙皮后位置与法线。
  - 透传 `semanticMask`（`wristFade` 腕部渐隐、`tipHeat` 指尖热度权重、`palmHeat` 掌心热度权重）。
- **Fragment Shader**：
  - 统一计算 `N`（法线）、`V`（视线方向）、`fresnel = pow(1.0 - max(dot(N, V), 0.0), rimPower)`。
  - 按 `u.materialIndex` 分支着色：
    - **`thermal`**：构造热量标量 `heat = baseGradient + wave(worldPos, time, intensity) + tipHeat * stateHotspot + pointerRipple`，通过平滑 6 节点热成像调色板函数映射色彩，再叠加高对比荧光边缘光（`fresnel`），最终乘以 `smoothstep(0.0, 0.22, wristFade)` 实现原帖同款底部柔和溶黑/溶透明。
    - **`clay` / `ceramic` / `glass` / `wireframe`**：各自采用对应轻量级物理/风格化光照模型，共用同一套抗锯齿轮廓与腕部渐隐，确保切皮肤零闪烁。

---

## 5. 组件库架构、开发者 API 与 WebGL 安全策略

### 5.1 Monorepo 仓库结构（`HandComponent`）
```text
HandComponent/
├── docs/
│   └── TECHNICAL_SPEC.md          # 本文档
├── blender/
│   ├── build_hand.py              # 一键主入口：建模 → 绑骨 → 9套动画 → QA出图 → 导出
│   ├── rig_spec.py                # 20根骨骼比例与拓扑参数配置
│   ├── animations.py              # 9大AI手势关键帧程序化编排
│   ├── export_hbin.py             # hand.hbin 二进制打包器 & 体积报告
│   └── render_qa.py               # 自动渲染多角度预览 + 36px纯黑剪影表
├── rive-project/                  # Rive CLI 源码工程（产出 dist/ai-hand.riv）
├── packages/
│   ├── react/                     # @ai-hand/react (基于 @rive-app/react-webgl2)
│   └── registry/                  # shadcn CLI 注册表配置（支持 npx shadcn add）
└── apps/
    └── playground/                # 官网交互展厅（暗/亮双模式 + Agent 模拟流 + 课程入口）
```

### 5.2 React 组件 API 与 Vercel AI SDK 适配
对外暴露极简、零心智负担的 API，底层自动处理 `enableGPUCanvas: true` 与 ViewModel 绑定：

```tsx
import { PalmaHand, mapVercelAiState } from "@sq-palma/react";

// 1. 直接使用（默认右手 + thermal 热成像皮肤，与官网首屏完全一致）
<PalmaHand
  state="thinking"      // idle | listening | thinking | searching | tool | streaming | approval | done | error
  material="thermal"    // thermal (default) | clay | ceramic | glass | wireframe
  color="#E7E8E2"
  intensity={0.75}
  size={64}
  followCursor
  freezeWhenIdle        // 默认 true：静止后自动定格快照并释放 WebGL Context
/>

// 2. 配合 Vercel AI SDK 两行接入
const handState = mapVercelAiState({ status, toolInvocations });
<PalmaHand state={handState} material="clay" size={44} />
```

### 5.3 Rive GPU Canvas 多实例 WebGL 安全池（生产级防卡死）
> [!WARNING]
> **必须规避的平台约束**：Rive Web 端开启 `enableGPUCanvas: true` 时，`useOffscreenRenderer` 为 `false`，每个挂载的 `<AiHand />` 都会占用 1 个独立 WebGL Context（浏览器上限通常为 8–16 个）。

组件库在 `packages/react` 内置 **`WebGLContextBudget` 调度器**，彻底消除开发者顾虑：
1. **视口感知**：结合 `IntersectionObserver`，滚出屏幕的历史消息组件自动挂起并释放 WebGL 上下文。
2. **静止定格降级（`freezeWhenIdle`）**：当一条消息从 `streaming` → `done` 播完并落回静止态后，调用 `canvas.toDataURL()` 抓取高清透明静态帧替换为 `<img>`，立即销毁底层 Rive GPU 实例；一旦状态再度激活（或鼠标悬停唤醒）瞬间恢复实时渲染。
3. **LRU 并发上限**：全局默认限制同时活跃的 GPU Canvas 实例 ≤ 4 个，长对话列表哪怕有 100 条历史消息也始终丝滑零报错。

---

## 6. 开源分层与《Rive 零基础中文系列课》转化闭环

| 层级 | 包含内容 | 定位与目的 |
| :--- | :--- | :--- |
| **开源免费版（MIT + 免费 `.riv`）** | `@sq-palma/react` 封装组件 + shadcn 配方 + 基础版 `.riv`（含 5 个核心状态 `idle / thinking / searching / done / error` + `thermal` & `clay` 双材质） | GitHub / npm / X / 小红书传播引爆，让开发者直接装进项目形成口碑裂变 |
| **交互 Playground 官网** | 深黑默认首屏（Thermal 右手）+ 模拟真实 AI Agent 思考链路演示 + 一键切 9 状态 / 5 材质 / 32px–200px 尺寸测试 + 性能面板（展示体积 & 帧率） | 零安装体验，顶部与底部自然放置 **“100% Built with Rive · 查看《Rive 零基础中文系列课》→ `https://rivecn.com/courses`”** 导流卡片 |
| **Pro 商用包 / 课程学员专属** | 完整版全端 `.riv`（全部 9+ 状态、5 套材质）+ 完整 **Blender 4.5 建模绑骨工程** + 完整 **Rive CLI / AnimaScript / WGSL 源码** | 既可面向 AI 团队单独售卖，更可作为**报名《Rive 零基础中文系列课》的高价值实战结课项目与专属源码福利** |

---

## 7. 分阶段实施路线图（执行计划）

```mermaid
flowchart TD
    M1["Milestone 1: 工具链打通与最小烟雾闭环"] --> M2["Milestone 2: Blender 软雕塑手模 + 20骨骼 + 9大状态精修"]
    M2 --> M3["Milestone 3: Rive AnimaScript 引擎 + 5套 WGSL 材质精调"]
    M3 --> M4["Milestone 4: React 组件库 + WebGL 安全池 + Playground 官网"]
```

- **Milestone 1（最小闭环验证 — 风险前置，最先做！）**：
  1. 安装并验证 `rive` CLI；
  2. 用 Blender Python 生成一个极简占位绑骨网格导出 `hand.hbin`；
  3. 写通最小 `rive.yaml` + `scene.rml` + `hand_node.as` + `hand.wgsl`（先跑通硬件蒙皮 + 热成像基础着色器），确认 `rive build` 成功产出 `.riv` 并在浏览器 `@rive-app/webgl2` 正常渲染！
  > *先用 1 个极小闭环把 Rive GPU Canvas + AnimaScript + WGSL 的真实 API 细节 100% 实测踩平，避免后面返工。*
- **Milestone 2（3D 建模、绑骨、9 大手势精雕与视觉 QA）**：
  - 编写高质量 Blender 4.5 Python 软雕塑手模建模脚本（圆润比例、干净拓扑、柔和关节权重）与 9 套 AI 状态动画脚本；
  - 自动输出**多角度着色图 + 36px 纯黑剪影表**，逐项肉眼验收并微调至工业级水准，导出最终 `hand_master.glb` 与 `hand.hbin`。
- **Milestone 3（Rive 完整引擎与 5 套材质打磨）**：
  - 完善四元数 Slerp Crossfade、打断机制、鼠标 3D 视差弹簧、`intensity` 动态联动；
  - 精调 `thermal`（对标原帖质感）、`clay`、`ceramic`、`glass`、`wireframe` 五套 WGSL 着色器，输出正式版与免费精简版 `.riv`。
- **Milestone 4（组件库封装与 Playground 官网上线准备）**：
  - 完成 `@ai-hand/react`、`WebGLContextBudget`、Vercel AI SDK 适配器、shadcn registry JSON；
  - 打造极具质感的交互 Playground 官网（含模拟 AI 对话状态流 + 课程转化卡片 + 一键复制安装命令）。
