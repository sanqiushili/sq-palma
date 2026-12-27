import Foundation
import SwiftUI

/// Semantic AI / Agent state mapped 1:1 to `PalmaVM.state` (`AiState` enum).
public enum PalmaState: String, CaseIterable, Sendable {
    case idle
    case listening
    case thinking
    case searching
    case tool
    case streaming
    case approval
    case done
    case error
    case queued

    public var label: String {
        switch self {
        case .idle: return "Idle"
        case .listening: return "Listening"
        case .thinking: return "Thinking"
        case .searching: return "Searching"
        case .tool: return "Tool Calling"
        case .streaming: return "Streaming"
        case .approval: return "Needs Approval"
        case .done: return "Done"
        case .error: return "Error"
        case .queued: return "Queued"
        }
    }

    public var zhLabel: String {
        switch self {
        case .idle: return "待命"
        case .listening: return "聆听"
        case .thinking: return "深度推理"
        case .searching: return "联网检索"
        case .tool: return "调用工具"
        case .streaming: return "流式输出"
        case .approval: return "等待确认"
        case .done: return "任务完成"
        case .error: return "报错 / 中断"
        case .queued: return "排队中"
        }
    }

    public var defaultIntensity: Float {
        switch self {
        case .idle: return 0.45
        case .listening: return 0.65
        case .thinking: return 0.78
        case .searching: return 0.72
        case .tool: return 0.82
        case .streaming: return 0.85
        case .approval: return 0.60
        case .done: return 0.90
        case .error: return 0.85
        case .queued: return 0.60
        }
    }
}

/// Curated WGSL material preset mapped 1:1 to `PalmaVM.material` (`MaterialPreset` enum).
public enum PalmaMaterial: String, CaseIterable, Sendable {
    case thermal
    case frosted
    case metal
    case plasticine
    case candy
    case glitter
    case membrane
    case quicksand
    case cathode
    case titanium
    case clay
    case aurora
    case sunset
    case squish
    case toon

    public var supportsColor: Bool {
        switch self {
        case .thermal, .metal, .quicksand, .titanium, .sunset, .squish:
            return false
        default:
            return true
        }
    }

    public var defaultHex: String {
        switch self {
        case .thermal: return "#E7E8E2"
        case .frosted: return "#FF4524"
        case .metal: return "#B8BDC4"
        case .plasticine: return "#FFC83D"
        case .candy: return "#FF4D94"
        case .glitter: return "#2AC9FF"
        case .membrane: return "#38B6FF"
        case .quicksand: return "#FFD14D"
        case .cathode: return "#9BF24B"
        case .titanium: return "#A6ABB8"
        case .clay: return "#EAEBE8"
        case .aurora: return "#5BA8FF"
        case .sunset: return "#FF8A24"
        case .squish: return "#D67BC7"
        case .toon: return "#A8EA3A"
        }
    }
}

enum PalmaColorHex {
    static func toUIColor(_ hex: String) -> UIColor {
        let argb = toARGB(hex)
        let r = CGFloat((argb >> 16) & 0xFF) / 255.0
        let g = CGFloat((argb >> 8) & 0xFF) / 255.0
        let b = CGFloat(argb & 0xFF) / 255.0
        return UIColor(red: r, green: g, blue: b, alpha: 1.0)
    }

    static func toARGB(_ hex: String) -> UInt32 {
        var cleaned = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        if cleaned.hasPrefix("#") {
            cleaned.removeFirst()
        }
        if cleaned.count == 3 {
            cleaned = cleaned.map { "\($0)\($0)" }.joined()
        }
        guard cleaned.count == 6, let rgb = UInt32(cleaned, radix: 16) else {
            return 0xFFE7E8E2
        }
        return 0xFF000000 | rgb
    }
}
