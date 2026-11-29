/**
 * Vigia de saves — o save do jogo a aparecer sozinho no launcher.
 *
 * O jogador grava dentro do jogo; o launcher não fica a olhar para o ecrã.
 * O que ele faz é comparar a pasta de saves a cada intervalo: se mudou, o
 * snapshot é criado sem que ninguém carregue num botão — e a interface
 * mostra-o com o rótulo automático.
 *
 * A regra é pura (no núcleo, `fingerprintOf`/`fingerprintChanged`); aqui
 * vive só a leitura do disco e a escrita do snapshot. A vigia funciona
 * sozinha, sem ser armada: `games()` diz o que vigiar (a biblioteca com as
 * suas pastas de saves) e a vigia corre até ser parada.
 */

import { readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import {
  MAX_SAVE_WATCH_DEPTH,
  MAX_SAVE_WATCH_FILES,
  SAVE_WATCH_INTERVAL_MS,
  fingerprintChanged,
  fingerprintOf,
  saveCandidates,
  type SaveFileEntry,
} from '@nexora/core';

/** Um jogo vigiado (a chave e a pasta onde guarda). */
export interface WatchedSaveGame {
  readonly gameKey: string;
  readonly title: string;
  readonly savePath: string;
}

/** O que a vigia precisa de quem guarda snapshots. */
export interface SaveSnapshotter {
  readonly create: (gameKey: string, label: string, savePath: string) => Promise<{
    readonly ok: boolean;
    readonly reason?: string;
  }>;
}

/** Dependências da vigia (injectadas para ser testável sem Electron). */
export interface SaveWatcherDeps {
  /** Os jogos a vigiar (a biblioteca com as suas pastas de saves). */
  readonly games: () => readonly WatchedSaveGame[];
  /** Quem arquiva (o estado de saves local). */
  readonly saves: SaveSnapshotter;
  /**
   * O rótulo do snapshot automático — um texto constante ou uma função (a
   * hora do save, por exemplo).
   */
  readonly autoLabel?: string | (() => string);
  /** Chamado quando um snapshot automático é criado (a interface refresca). */
  readonly onChange?: (gameKey: string) => void;
}

/** Lê os ficheiros da pasta de saves (com limites declarados). */
export function readSaveFiles(root: string): readonly SaveFileEntry[] {
  const found: SaveFileEntry[] = [];
  let visited = 0;

  const walk = (dir: string, depth: number): void => {
    if (depth > MAX_SAVE_WATCH_DEPTH || visited >= MAX_SAVE_WATCH_FILES) {
      return;
    }
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (visited >= MAX_SAVE_WATCH_FILES) {
        return;
      }
      visited += 1;
      const full = join(dir, entry.name);
      try {
        if (entry.isDirectory()) {
          walk(full, depth + 1);
          continue;
        }
        if (!entry.isFile()) {
          continue;
        }
        const stats = statSync(full);
        found.push({ path: full, size: stats.size, mtimeMs: stats.mtimeMs });
      } catch {
        // ficheiro que desapareceu a meio da leitura: não é save, é ruído
      }
    }
  };

  walk(root, 1);
  return found;
}

/** A linha de base de uma pasta vigiada. */
interface WatchState {
  baseline: readonly string[];
}

/** A vigia de saves (um jogo, uma pasta, uma linha de base). */
export class SaveWatcher {
  private readonly states = new Map<string, WatchState>();
  private timer: NodeJS.Timeout | null = null;
  private aCorrer = false;

  constructor(
    private readonly deps: SaveWatcherDeps,
    private readonly intervalMs: number = SAVE_WATCH_INTERVAL_MS,
  ) {}

  /** Começa a vigiar (chamar uma vez, no arranque). */
  start(): void {
    if (this.aCorrer) {
      return;
    }
    this.aCorrer = true;
    // A primeira passagem só estabelece as linhas de base: um save feito
    // antes de o launcher arrancar não é um save novo.
    this.verificar();
    this.timer = setInterval(() => {
      this.verificar();
    }, this.intervalMs);
  }

  /** Pára de vigiar. */
  stop(): void {
    this.aCorrer = false;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.states.clear();
  }

  /** Uma passagem por todos os jogos vigiados. */
  private verificar(): void {
    for (const jogo of this.deps.games()) {
      const actual = fingerprintOf(readSaveFiles(jogo.savePath));
      const anterior = this.states.get(jogo.gameKey);
      if (anterior === undefined) {
        // Primeira vez que se vê esta pasta: registar, não arquivar.
        this.states.set(jogo.gameKey, { baseline: actual });
        continue;
      }
      if (!fingerprintChanged(anterior.baseline, actual)) {
        continue;
      }
      // A linha de base passa a ser a actual **antes** de arquivar: se a
      // gravação falhar, a volta seguinte vê a mesma mudança e tenta outra
      // vez — um save não se perde por um disco cheio momentâneo.
      this.states.set(jogo.gameKey, { baseline: actual });
      const etiqueta = typeof this.deps.autoLabel === 'function' ? this.deps.autoLabel() : (this.deps.autoLabel ?? 'Save automático');
      void this.deps.saves.create(jogo.gameKey, etiqueta, jogo.savePath).then((resultado) => {
        if (resultado.ok) {
          this.deps.onChange?.(jogo.gameKey);
        }
      });
    }
  }
}

/**
 * Os jogos a vigiar, a partir da biblioteca local.
 *
 * Só entram os jogos com pasta de saves **resolvida** (a configurada pelo
 * utilizador ou a detectada). A detecção é lenta (lê candidatas no disco);
 * a pasta detectada fica gravada na base local, para a volta seguinte já
 * não haver de procurar.
 */
export function watchedGames(
  library: {
    list: () => readonly {
      readonly externalKey: string;
      readonly title: string;
      readonly installPath: string | null;
      readonly steamAppId: string | null;
      readonly savePath: string | null;
    }[];
    byExternalKey: (key: string) => {
      readonly externalKey: string;
      readonly title: string;
      readonly installPath: string | null;
      readonly steamAppId: string | null;
      readonly savePath: string | null;
    } | null;
    setSavePath: (key: string, savePath: string) => unknown;
  },
): readonly WatchedSaveGame[] {
  const vigiados: WatchedSaveGame[] = [];
  for (const jogo of library.list()) {
    if (jogo.savePath !== null) {
      vigiados.push({ gameKey: jogo.externalKey, title: jogo.title, savePath: jogo.savePath });
      continue;
    }
    if (jogo.installPath === null) {
      continue;
    }
    const detectada = detectOnce(
      jogo.externalKey,
      { title: jogo.title, installPath: jogo.installPath, steamAppId: jogo.steamAppId, home: homedir() },
      library,
    );
    if (detectada !== null) {
      vigiados.push({ gameKey: jogo.externalKey, title: jogo.title, savePath: detectada });
    }
  }
  return vigiados;
}

/** A cache de detecção (uma pasta detectada não se volta a procurar). */
const deteccoes = new Map<string, string>();

/** Detecta a pasta uma vez e grava-a na base (a próxima volta lê a coluna). */
function detectOnce(
  gameKey: string,
  input: { title: string; installPath: string; steamAppId: string | null; home: string },
  library: { setSavePath: (key: string, savePath: string) => unknown },
): string | null {
  const emCache = deteccoes.get(gameKey);
  if (emCache !== undefined) {
    return emCache;
  }
  for (const candidata of saveCandidates(input)) {
    try {
      if (statSync(candidata.path).isDirectory() && readdirSync(candidata.path).length > 0) {
        deteccoes.set(gameKey, candidata.path);
        library.setSavePath(gameKey, candidata.path);
        return candidata.path;
      }
    } catch {
      // candidata que não existe: segue para a próxima
    }
  }
  return null;
}