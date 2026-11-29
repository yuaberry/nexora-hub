
/**
 * IPC de saves — snapshots versionados, da pasta **certa**.
 *
 * A pasta de saves é detectada na primeira vez (a ordem está no núcleo,
 * `saveFolder.ts` escolhe a que existe) e pode ser escolhida à mão — a
 * escolha do utilizador nunca é substituída pela detecção. Arquivar a pasta
 * de instalação inteira em vez desta era o bug: 2,1 GB em vez dos megabytes
 * do progresso.
 */

import { app, dialog, ipcMain } from 'electron';
import type {
  SaveSnapshotView,
  SourceOperationResult,
} from '../shared/preload-api.js';
import { createSavesState, snapshotsRootFor, type SavesState } from './saves-state.js';
import { candidatesFor, detectSaveFolder, folderExists } from './save-folder.js';
import type { LocalLibrary } from './db.js';

/** Regista os canais de saves; devolve o estado partilhado. */
export function registerSavesIpc(library: LocalLibrary): SavesState {
  // As cópias vivem no `userData` (o mesmo sítio da base local): nada de
  // snapshots em pastas temporárias que o sistema pode limpar.
  const state = createSavesState(library, snapshotsRootFor(app.getPath('userData')));

  ipcMain.handle('saves:create', async (_event, gameKey: unknown, savePath: unknown, label: unknown): Promise<SourceOperationResult> => {
    if (typeof gameKey !== 'string' || typeof savePath !== 'string') {
      return { ok: false, code: 'invalid', message: 'Jogo ou pasta de saves em falta.' };
    }
    const result = await state.create(gameKey, typeof label === 'string' ? label : 'Snapshot', savePath);
    if (!result.ok) {
      return { ok: false, code: 'create-failed', message: result.reason };
    }
    return { ok: true, sourceId: result.record.id, message: `Snapshot #${result.record.revision} criado.` };
  });

  ipcMain.handle('saves:list', (_event, gameKey: unknown): readonly SaveSnapshotView[] => {
    if (typeof gameKey !== 'string') {
      return [];
    }
    return state.list(gameKey).map((record) => ({
      id: record.id,
      label: record.label,
      createdAt: record.createdAt,
      sizeBytes: record.sizeBytes,
      revision: record.revision,
      checksum: record.checksum,
    }));
  });

  ipcMain.handle('saves:restore', (_event, snapshotId: unknown, savePath: unknown): SourceOperationResult => {
    if (typeof snapshotId !== 'string' || typeof savePath !== 'string') {
      return { ok: false, code: 'invalid', message: 'Snapshot ou pasta em falta.' };
    }
    const result = state.restore(snapshotId, savePath);
    if (!result.ok) {
      return { ok: false, code: 'restore-failed', message: result.reason ?? 'Restauração falhou.' };
    }
    return { ok: true, message: 'Save restaurado.' };
  });

  ipcMain.handle('saves:remove', (_event, gameKey: unknown, snapshotId: unknown): boolean => {
    if (typeof gameKey !== 'string' || typeof snapshotId !== 'string') {
      return false;
    }
    return state.remove(gameKey, snapshotId);
  });

  /**
   * A pasta de saves do jogo: a configurada, ou a detectada.
   *
   * A detecção corre uma vez e fica gravada — a interface mostra sempre a
   * mesma pasta, e o utilizador pode mudar. Sem pasta nenhuma, a resposta
   * diz-o (e as candidatas que a interface pode mostrar).
   */
  ipcMain.handle('saves:folder', (_event, gameKey: unknown): {
    readonly ok: boolean;
    readonly savePath: string | null;
    readonly candidates: readonly string[];
  } => {
    if (typeof gameKey !== 'string') {
      return { ok: false, savePath: null, candidates: [] };
    }
    const jogo = library.byExternalKey(gameKey);
    if (jogo === null || jogo.installPath === null) {
      return { ok: false, savePath: null, candidates: [] };
    }
    const input = {
      title: jogo.title,
      installPath: jogo.installPath,
      steamAppId: jogo.steamAppId,
    };
    const actual = jogo.savePath;
    if (actual !== null && folderExists(actual)) {
      return { ok: true, savePath: actual, candidates: candidatesFor(input).map((c) => c.path) };
    }
    const detectada = detectSaveFolder(input);
    // A detecção fica gravada: da próxima vez não há de procurar outra vez.
    if (detectada !== null) {
      library.setSavePath(gameKey, detectada);
    }
    return {
      ok: true,
      savePath: detectada,
      candidates: candidatesFor(input).map((candidata) => candidata.path),
    };
  });

  /**
   * Abre o selector de pastas do sistema (o renderer nunca abre diálogos).
   *
   * O título e o botão estão em português porque quem escolhe é quem joga —
   * e a pasta tem de ser escolhida com os olhos, não adivinhada por uma
   * lista de nomes.
   */
  ipcMain.handle('saves:pickFolder', async (): Promise<{ readonly ok: boolean; readonly path?: string }> => {
    const result = await dialog.showOpenDialog({
      title: 'Escolher a pasta de saves do jogo',
      properties: ['openDirectory', 'createDirectory'],
    });
    const escolhida = result.canceled ? undefined : result.filePaths[0];
    return escolhida === undefined ? { ok: false } : { ok: true, path: escolhida };
  });

  /** Grava a pasta de saves escolhida pelo utilizador. */
  ipcMain.handle('saves:setFolder', (_event, gameKey: unknown, savePath: unknown): {
    readonly ok: boolean;
  } => {
    if (typeof gameKey !== 'string' || typeof savePath !== 'string' || savePath === '') {
      return { ok: false };
    }
    return { ok: library.setSavePath(gameKey, savePath) !== null };
  });

  return state;
}
