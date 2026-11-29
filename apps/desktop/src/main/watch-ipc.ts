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

/** Uma sessão detectada pelo observador. */
export interface WatchRunningView {
  readonly gameId: string;
  readonly title: string;
  readonly startedAt: string;
  readonly seconds: number;
}

/** Regista o canal de leitura do observador. */
export function registerWatchIpc(watcher: SessionWatcher): void {
  ipcMain.handle('watch:running', (): readonly WatchRunningView[] =>
    watcher.running().map((session) => ({
      gameId: session.gameId,
      title: session.title,
      startedAt: session.startedAt.toISOString(),
      seconds: session.seconds,
    })),
  );
}