package com.sqpalma

/**
 * Semantic AI / Agent state mapped 1:1 to `PalmaVM.state` (`AiState` enum).
 */
enum class PalmaState(
    val rivKey: String,
    val label: String,
    val zhLabel: String,
    val defaultIntensity: Float
) {
    IDLE("idle", "Idle", "待命", 0.45f),
    LISTENING("listening", "Listening", "聆听", 0.65f),
    THINKING("thinking", "Thinking", "深度推理", 0.78f),
    SEARCHING("searching", "Searching", "联网检索", 0.72f),
    TOOL("tool", "Tool Calling", "调用工具", 0.82f),
    STREAMING("streaming", "Streaming", "流式输出", 0.85f),
    APPROVAL("approval", "Needs Approval", "等待确认", 0.60f),
    DONE("done", "Done", "任务完成", 0.90f),
    ERROR("error", "Error", "报错 / 中断", 0.85f),
    QUEUED("queued", "Queued", "排队中", 0.60f),
}

/**
 * Curated WGSL material preset mapped 1:1 to `PalmaVM.material` (`MaterialPreset` enum).
 */
enum class PalmaMaterial(
    val rivKey: String,
    val supportsColor: Boolean,
    val defaultHex: String
) {
    THERMAL("thermal", false, "#E7E8E2"),
    FROSTED("frosted", true, "#FF4524"),
    METAL("metal", false, "#B8BDC4"),
    PLASTICINE("plasticine", true, "#FFC83D"),
    CANDY("candy", true, "#FF4D94"),
    GLITTER("glitter", true, "#2AC9FF"),
    MEMBRANE("membrane", true, "#38B6FF"),
    QUICKSAND("quicksand", false, "#FFD14D"),
    CATHODE("cathode", true, "#9BF24B"),
    TITANIUM("titanium", false, "#A6ABB8"),
    CLAY("clay", true, "#EAEBE8"),
    AURORA("aurora", true, "#5BA8FF"),
    SUNSET("sunset", false, "#FF8A24"),
    SQUISH("squish", false, "#D67BC7"),
    TOON("toon", true, "#A8EA3A"),
}
