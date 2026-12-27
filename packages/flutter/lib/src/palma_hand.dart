import 'package:flutter/widgets.dart';
import 'package:rive/rive.dart' as rive;

import 'types.dart';

/// SQ-Palma Flutter widget (experimental).
///
/// Automatically loads the bundled signed `sq_palma.riv` from
/// `packages/sq_palma/assets/sq_palma.riv` and binds typed props to `PalmaVM`.
///
/// Note: requires a Flutter `rive` SDK build supporting GPU Canvas + Data Binding.
class PalmaHand extends StatefulWidget {
  const PalmaHand({
    super.key,
    this.state = PalmaState.idle,
    this.material = PalmaMaterial.thermal,
    this.color = const Color(0xFFE7E8E2),
    this.intensity = 0.65,
    this.size = 96,
    this.loopOneShot = false,
  });

  final PalmaState state;
  final PalmaMaterial material;
  final Color color;
  final double intensity;
  final double size;
  final bool loopOneShot;

  @override
  State<PalmaHand> createState() => _PalmaHandState();
}

class _PalmaHandState extends State<PalmaHand> {
  late final rive.FileLoader _loader = rive.FileLoader.fromAsset(
    'packages/sq_palma/assets/sq_palma.riv',
    riveFactory: rive.Factory.rive,
  );
  rive.ViewModelInstance? _vmi;

  void _sync() {
    final vmi = _vmi;
    if (vmi == null) return;
    vmi.enumerator('state')?.value = widget.state.rivKey;
    vmi.enumerator('material')?.value = widget.material.rivKey;
    vmi.number('intensity')?.value = widget.intensity;
    vmi.boolean('compactMode')?.value = widget.size <= 48;
    vmi.boolean('loopOneShot')?.value = widget.loopOneShot;
    vmi.color('primaryColor')?.value = widget.color;
  }

  @override
  void didUpdateWidget(covariant PalmaHand oldWidget) {
    super.didUpdateWidget(oldWidget);
    _sync();
  }

  @override
  void dispose() {
    _loader.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: 'AI status: ${widget.state.label} (${widget.state.zhLabel})',
      child: SizedBox(
        width: widget.size,
        height: widget.size,
        child: rive.RiveWidgetBuilder(
          fileLoader: _loader,
          artboardSelector: rive.ArtboardSelector.byName('Palma'),
          stateMachineSelector:
              rive.StateMachineSelector.byName('State Machine 1'),
          dataBind: rive.DataBind.auto(),
          builder: (context, state) => switch (state) {
            rive.RiveLoading() => const SizedBox.shrink(),
            rive.RiveFailed() => const SizedBox.shrink(),
            rive.RiveLoaded() => (() {
                _vmi = state.controller.dataBind;
                _sync();
                return rive.RiveWidget(controller: state.controller);
              })(),
          },
        ),
      ),
    );
  }
}
