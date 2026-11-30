/** EN dictionary — performance (real system readings). */
export const perf = {
  'perf.title': 'Performance',
  'perf.whilePlaying': 'Performance while playing',
  'perf.cpu': 'CPU',
  'perf.memory': 'Memory',
  'perf.temperature': 'Temperature',
  'perf.load': 'Load average',
  'perf.fps': 'In-game FPS',
  'perf.fps.measured': 'Measured',
  'perf.fps.value': '{current} FPS now · average {average}',
  'perf.fps.none': 'No measurement: the launcher reads FPS from the renderer in games it opens via Proton — otherwise there is no number.',
  'perf.fps.reading': 'Measured by the game renderer (Wine fps channel), read every 2 s.',
  'perf.noSensors': 'no sensors on this machine',
  'perf.unknown': '—',
  'perf.hint': 'Readings come from the system (/proc, /sys) — real measurements, not estimates.',
} as const;
