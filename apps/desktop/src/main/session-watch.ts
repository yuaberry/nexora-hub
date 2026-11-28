/**
 * Observador de sessões — o tempo jogado, seja quem arrancar o jogo.
 *
 * A razão deste módulo é uma prova real: nesta máquina o jogo abre pelo
 * **cliente da Steam** (que é o dono do Proton, da sobreposição e da licença),
 * e não pelo launcher. Se o launcher só medisse os jogos que ele próprio
 * arranca, o tempo da maioria das sessões perder-se-ia — e a promessa do
 * launcher é que a medida é real.
 *
 * Daí a regra: o observador lê a tabela de processos e, quando um jogo da
 * biblioteca aparece, abre uma sessão observada; quando desaparece, fecha-a e
 * o tempo é somado. Nada é lançado aqui — só medido.
 *
 * A sessão observada não é fechada pelo `stop`: o processo não é do launcher
 * (parar pára a **medição**, e a interface diz que o jogo continua a correr).
 */

import { readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';

/** Um jogo da biblioteca que o observador sabe reconhecer. */
export interface WatchTarget {
  /** A chave estável do jogo (a que o tempo jogado grava). */
  readonly gameId: string;
  /** O título (para o overlay e o widget). */
  readonly title: string;
  /** O texto que identifica o processo (o nome do executável). */
  readonly processMatch: string;
}

/** O que o observador faz quando uma sessão começa ou acaba. */
export interface WatchHandlers {
  readonly onStart: (target: WatchTarget) => void;
  readonly onEnd: (target: WatchTarget, seconds: number) => void;
}

/** O observador de sessões. */
export class SessionWatcher {
  private readonly emCurso = new Map<string, { startedAt: Date }>();
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly targets: () => readonly WatchTarget[],
    private readonly handlers: WatchHandlers,
    /** Intervalo entre leituras (ms). */
    private readonly intervalMs = 2_000,
  ) {}

  /** Começa a observar. */
  start(): void {
    if (this.timer !== null) {
      return;
    }
    this.timer = setInterval(() => {
      this.verificar();
    }, this.intervalMs);
    this.verificar();
  }

  /** Pára de observar (as sessões em curso ficam a ser medidas pelo observador de arranque). */
  stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /** As sessões que o observador está a medir (para a interface). */
  running(): readonly { gameId: string; title: string; startedAt: Date; seconds: number }[] {
    const agora = new Date();
    return [...this.emCurso.entries()].map(([gameId, record]) => ({
      gameId,
      title: this.targets().find((target) => target.gameId === gameId)?.title ?? gameId,
      startedAt: record.startedAt,
      seconds: Math.max(0, Math.round((agora.getTime() - record.startedAt.getTime()) / 1000)),
    }));
  }

  /** Uma passagem pela tabela de processos. */
  private verificar(): void {
    const alvos = this.targets();
    const presentes = new Set<string>();
    for (const alvo of alvos) {
      if (processTableHas(alvo.processMatch)) {
        presentes.add(alvo.gameId);
      }
    }
    // Começos.
    for (const alvo of alvos) {
      if (presentes.has(alvo.gameId) && !this.emCurso.has(alvo.gameId)) {
        this.emCurso.set(alvo.gameId, { startedAt: new Date() });
        this.handlers.onStart(alvo);
      }
    }
    // Fins.
    for (const [gameId, record] of [...this.emCurso.entries()]) {
      if (!presentes.has(gameId)) {
        this.emCurso.delete(gameId);
        const alvo = alvos.find((target) => target.gameId === gameId);
        const segundos = Math.max(0, Math.round((Date.now() - record.startedAt.getTime()) / 1000));
        this.handlers.onEnd(alvo ?? { gameId, title: gameId, processMatch: '' }, segundos);
      }
    }
  }
}

/**
 * `true` quando algum processo tem o texto na linha de comandos.
 *
 * A leitura é de `/proc/<pid>/cmdline` (Linux, do próprio utilizador) — a
 * mesma forma que o runner usa para medir a sessão.
 */
export function processTableHas(match: string): boolean {
  if (match === '') {
    return false;
  }
  let entries: readonly string[];
  try {
    entries = readdirSync('/proc');
  } catch {
    return false;
  }
  for (const entry of entries) {
    if (!/^\d+$/.test(entry)) {
      continue;
    }
    try {
      const cmdline = readFileSync(`/proc/${entry}/cmdline`, 'utf8');
      if (cmdline.includes(match)) {
        return true;
      }
    } catch {
      // processo que desapareceu a meio da leitura: continua a varredura
    }
  }
  return false;
}

/** O nome do executável como marca de processo (o que aparece no `cmdline`). */
export function processMatchFor(executablePath: string): string {
  return basename(executablePath);
}