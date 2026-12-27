/// Semantic AI / Agent state mapped 1:1 to `PalmaVM.state` (`AiState` enum).
enum PalmaState {
  idle('idle', 'Idle', '待命', 0.45),
  listening('listening', 'Listening', '聆听', 0.65),
  thinking('thinking', 'Thinking', '深度推理', 0.78),
  searching('searching', 'Searching', '联网检索', 0.72),
  tool('tool', 'Tool Calling', '调用工具', 0.82),
  streaming('streaming', 'Streaming', '流式输出', 0.85),
  approval('approval', 'Needs Approval', '等待确认', 0.60),
  done('done', 'Done', '任务完成', 0.90),
  error('error', 'Error', '报错 / 中断', 0.85),
  queued('queued', 'Queued', '排队中', 0.60);

  const PalmaState(this.rivKey, this.label, this.zhLabel, this.defaultIntensity);

  final String rivKey;
  final String label;
  final String zhLabel;
  final double defaultIntensity;
}

/// Curated WGSL material preset mapped 1:1 to `PalmaVM.material` (`MaterialPreset` enum).
enum PalmaMaterial {
  thermal('thermal', false, '#E7E8E2'),
  frosted('frosted', true, '#FF4524'),
  metal('metal', false, '#B8BDC4'),
  plasticine('plasticine', true, '#FFC83D'),
  candy('candy', true, '#FF4D94'),
  glitter('glitter', true, '#2AC9FF'),
  membrane('membrane', true, '#38B6FF'),
  quicksand('quicksand', false, '#FFD14D'),
  cathode('cathode', true, '#9BF24B'),
  titanium('titanium', false, '#A6ABB8'),
  clay('clay', true, '#EAEBE8'),
  aurora('aurora', true, '#5BA8FF'),
  sunset('sunset', false, '#FF8A24'),
  squish('squish', false, '#D67BC7'),
  toon('toon', true, '#A8EA3A');

  const PalmaMaterial(this.rivKey, this.supportsColor, this.defaultHex);

  final String rivKey;
  final bool supportsColor;
  final String defaultHex;
}
