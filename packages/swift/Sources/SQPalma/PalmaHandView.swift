import SwiftUI
import RiveRuntime

/// SQ-Palma SwiftUI component (experimental).
///
/// Automatically loads the bundled signed `sq_palma.riv` from `Bundle.module`
/// and binds typed props to the `PalmaVM` ViewModel.
///
/// Note: requires a `RiveRuntime` build with GPU Canvas + Data Binding support
/// for rendering the embedded AnimaScript Wasm + WGSL shaders on device.
@available(iOS 15.0, macOS 13.0, *)
public struct PalmaHandView: View {
    public var state: PalmaState
    public var material: PalmaMaterial
    public var colorHex: String
    public var intensity: Float
    public var size: CGFloat
    public var loopOneShot: Bool

    @StateObject private var rvm: RiveViewModel

    public init(
        state: PalmaState = .idle,
        material: PalmaMaterial = .thermal,
        colorHex: String = "#E7E8E2",
        intensity: Float = 0.65,
        size: CGFloat = 96,
        loopOneShot: Bool = false
    ) {
        self.state = state
        self.material = material
        self.colorHex = colorHex
        self.intensity = intensity
        self.size = size
        self.loopOneShot = loopOneShot

        let model = RiveViewModel(
            fileName: "sq_palma",
            extension: "riv",
            in: .module,
            stateMachineName: "State Machine 1",
            autoPlay: true,
            artboardName: "Palma"
        )
        _rvm = StateObject(wrappedValue: model)
    }

    public var body: some View {
        rvm.view()
            .frame(width: size, height: size)
            .accessibilityLabel("AI status: \(state.label) (\(state.zhLabel))")
            .onAppear { syncViewModel() }
            .onChange(of: state) { _ in syncViewModel() }
            .onChange(of: material) { _ in syncViewModel() }
            .onChange(of: colorHex) { _ in syncViewModel() }
            .onChange(of: intensity) { _ in syncViewModel() }
            .onChange(of: size) { _ in syncViewModel() }
            .onChange(of: loopOneShot) { _ in syncViewModel() }
    }

    private func syncViewModel() {
        guard let file = rvm.riveModel?.riveFile,
              let vm = file.viewModelNamed("PalmaVM"),
              let vmi = vm.createDefaultInstance()
        else { return }

        vmi.enumProperty(fromPath: "state")?.value = state.rawValue
        vmi.enumProperty(fromPath: "material")?.value = material.rawValue
        vmi.numberProperty(fromPath: "intensity")?.value = intensity
        vmi.booleanProperty(fromPath: "compactMode")?.value = size <= 48
        vmi.booleanProperty(fromPath: "loopOneShot")?.value = loopOneShot
        vmi.colorProperty(fromPath: "primaryColor")?.value = PalmaColorHex.toUIColor(colorHex)

        rvm.riveModel?.stateMachine?.bind(viewModelInstance: vmi)
    }
}
