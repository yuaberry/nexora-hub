/**
 * IPC do observador de sessões — o que o launcher vê a correr.
 *
 * O observador mede o jogo **seja quem arrancar** (o hub, o cliente da Steam,
 * um atalho). O renderer pergunta o que está a correr para o painel de sessão
 * e para a **presença** — quem joga pelo cliente da loja também está a jogar,
 * e os amigos têm de o ver.
 *
 * A mudança é empurrada pelo índice (`watch:changed`), não por uma pergunta
 * a cada segundo: uma lista que muda a cada dois segundos não precisa de ser
 * lida a cada dois segundos.
 */

import { ipcMain } from 'electron';
import type { SessionWatcher } from './session-watch.js';
import { FpsReader, fpsLogPath } from './fps-log.js';

/** Uma sessão detectada pelo observador. */
export interface WatchRunningView {
  readonly gameId: string;
  readonly title: string;
  readonly startedAt: string;
  readonly seconds: number;
}

/** O FPS medido de um jogo (a leitura do renderizador). */
export interface FpsView {
  /** FPS instantâneo do último fotograma medido. */
  readonly current: number;
  /** Média desde o arranque do jogo. */
  readonly average: number;
}

/**
 * Regista o canal de leitura do observador e o do FPS medido.
 *
 * O FPS é lido do registo que o launcher cria quando corre o jogo (o canal
 * `fps` do renderizador). Sem registo — jogo nativo, ou aberto por outro
 * lado — a leitura é `null`, e a interface diz "sem medição" em vez de
 * inventar um número. O `gameKey` é validado: o renderer manda a chave, e
 * a chave não pode ser um caminho para outro ficheiro qualquer.
 */
export function registerWatchIpc(watcher: SessionWatcher, dataDir: string): void {
  ipcMain.handle('watch:running', (): readonly WatchRunningView[] =>
    watcher.running().map((session) => ({
      gameId: session.gameId,
      title: session.title,
      startedAt: session.startedAt.toISOString(),
      seconds: session.seconds,
    })),
  );

  // Um leitor por jogo, vivo enquanto o processo principal durar: a posição
  // de leitura não se perde entre perguntas, e a última medição continua a
  // valer enquanto o renderizador apresentar fotogramas.
  const readers = new Map<string, FpsReader>();
  ipcMain.handle('fps:read', (_event, gameKey: unknown): FpsView | null => {
    if (typeof gameKey !== 'string' || gameKey === '' || gameKey.length > 512) {
      return null;
    }
    let reader = readers.get(gameKey);
    if (reader === undefined) {
      reader = new FpsReader(fpsLogPath(dataDir, gameKey));
      readers.set(gameKey, reader);
    }
    const reading = reader.read(Date.now());
    return reading === null ? null : { current: reading.current, average: reading.average };
  });
}