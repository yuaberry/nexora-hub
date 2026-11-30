import { ipcMain } from 'electron';
import {
  batteryPercent,
  layoutOf,
  setLayoutOf,
} from './controls.js';
import { listInputDevices } from './evdev.js';
import { currentLayout, listKeyboardLayouts } from './kbd-layout.js';
import { readBattery } from './battery.js';
import { defaultRemapConfig, mergeRemapConfig, type RemapConfig } from '@nexora/core';
import type { LocalLibrary } from './db.js';

/**
 * IPC dos controlos — layouts, bateria e o remap do comando.
 *
 * O renderer pede, o processo principal lê o sistema e a base local. Os
 * argumentos são validados (o renderer é entrada externa) e os motivos de
 * recusa vêm como código, não como texto solto.
 */

/** A chave da configuração do remap, na base local. */
const REMAP_KEY = 'remap-config';

/** Vista do remap para o renderer (com o estado do sistema). */
export interface RemapView {
  /** A configuração guardada (ou a de origem). */
  readonly config: RemapConfig;
  /** `true` quando há um comando de jogo ligado. */
  readonly gamepadConnected: boolean;
  /** O caminho do comando encontrado, ou `null`. */
  readonly gamepadPath: string | null;
  /**
   * O que impede o remap de funcionar, em código (`no-permission`,
   * `no-uinput`, `no-gamepad`), ou `null` quando está tudo a postos.
   */
  readonly blockedBy: string | null;
}

/** Regista os canais dos controlos. */
export function registerControlsIpc(library: LocalLibrary): void {
  // Os layouts que esta máquina tem (lidos do sistema).
  ipcMain.handle('controls:layouts', (): { readonly ok: boolean; readonly layouts: readonly { code: string; description: string }[]; readonly current: string | null } => ({
    ok: true,
    layouts: listKeyboardLayouts().map((layout) => ({ code: layout.code, description: layout.description })),
    current: currentLayout(),
  }));

  // O layout guardado de um jogo.
  ipcMain.handle('controls:layout', (_event, gameKey: unknown): { readonly ok: boolean; readonly layout: string | null; readonly message?: string } => {
    if (typeof gameKey !== 'string' || gameKey === '') {
      return { ok: false, layout: null, message: 'Jogo inválido.' };
    }
    return { ok: true, layout: layoutOf(library, gameKey) };
  });

  // Guarda o layout de um jogo (`null` apaga a configuração).
  ipcMain.handle(
    'controls:setLayout',
    (_event, gameKey: unknown, layout: unknown): { readonly ok: boolean; readonly message?: string } => {
      if (typeof gameKey !== 'string' || gameKey === '') {
        return { ok: false, message: 'Jogo inválido.' };
      }
      if (layout !== null && typeof layout !== 'string') {
        return { ok: false, message: 'Layout inválido.' };
      }
      setLayoutOf(library, gameKey, layout);
      return { ok: true };
    },
  );

  // A bateria (a leitura do sistema).
  ipcMain.handle('controls:battery', (): { readonly ok: boolean; readonly percent: number | null; readonly charging: boolean; readonly available: boolean } => {
    const estado = readBattery();
    return {
      ok: true,
      percent: estado?.percent ?? null,
      charging: estado?.charging ?? false,
      available: estado !== null,
    };
  });

  // O remap: a configuração e o que o sistema permite.
  ipcMain.handle('controls:remap', (_event, gameKey: unknown): { readonly ok: boolean; remap?: RemapView; message?: string } => {
    if (typeof gameKey !== 'string' || gameKey === '') {
      return { ok: false, message: 'Jogo inválido.' };
    }
    const stored = library.getSetting(gameKey, REMAP_KEY);
    const config = stored === null ? defaultRemapConfig() : mergeRemapConfig(JSON.parse(stored) as Partial<RemapConfig>);
    const devices = listInputDevices();
    const gamepad = devices.find((device) => device.looksLikeGamepad) ?? null;
    const blockedBy = gamepad === null ? 'no-gamepad' : null;
    return {
      ok: true,
      remap: {
        config,
        gamepadConnected: gamepad !== null,
        gamepadPath: gamepad?.path ?? null,
        blockedBy,
      },
    };
  });

  // Guarda a configuração do remap de um jogo.
  ipcMain.handle(
    'controls:setRemap',
    (_event, gameKey: unknown, config: unknown): { readonly ok: boolean; readonly message?: string } => {
      if (typeof gameKey !== 'string' || gameKey === '') {
        return { ok: false, message: 'Jogo inválido.' };
      }
      if (typeof config !== 'object' || config === null) {
        return { ok: false, message: 'Configuração inválida.' };
      }
      const merged = mergeRemapConfig(config as Partial<RemapConfig>);
      library.setSetting(gameKey, REMAP_KEY, JSON.stringify(merged));
      return { ok: true };
    },
  );
}

/** A percentagem da bateria (reexportada para a vigia da sessão). */
export { batteryPercent };