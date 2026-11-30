/** Dicionário PT-BR — desempenho (leituras reais do sistema). */
export const perf = {
  'perf.title': 'Desempenho',
  'perf.whilePlaying': 'Desempenho enquanto joga',
  'perf.cpu': 'CPU',
  'perf.memory': 'Memória',
  'perf.temperature': 'Temperatura',
  'perf.load': 'Carga média',
  'perf.fps': 'FPS dentro do jogo',
  'perf.fps.measured': 'Medido',
  'perf.fps.value': '{current} FPS agora · média {average}',
  'perf.fps.none': 'Sem medição: o launcher lê o FPS do renderizador nos jogos que abre pelo Proton — noutro caso não há número.',
  'perf.fps.reading': 'Medido pelo renderizador do jogo (canal fps do Wine), lido a cada 2 s.',
  'perf.noSensors': 'sem sensores nesta máquina',
  'perf.unknown': '—',
  'perf.hint': 'As leituras vêm do sistema (/proc, /sys) — medidas reais, não estimativas.',
} as const;
