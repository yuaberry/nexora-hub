/**
 * Janela principal do launcher.
 *
 * Espelha as regras do Nexora Cloud: renderer isolado (`contextIsolation`,
 * `nodeIntegration: false`, `sandbox: true`), sem navegação externa e sem
 * novas janelas. O renderer só fala com o esquema interno `nexora://`.
 */

import { BrowserWindow, ipcMain, shell } from 'electron';
import { join } from 'node:path';
import { packageRoot, type DesktopConfig } from './config.js';

/** Nome do produto (título da janela e do instalador). */
export const APP_TITLE = 'NEXORA HUB';

/** Tamanhos mínimos declarados — abaixo disto a interface deixa de funcionar. */
export const MIN_WINDOW = { width: 960, height: 640 } as const;

/** Cria a janela principal. */
export function createMainWindow(config: DesktopConfig): BrowserWindow {
  const window = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: MIN_WINDOW.width,
    minHeight: MIN_WINDOW.height,
    title: APP_TITLE,
    backgroundColor: '#07070b',
    show: false,
    webPreferences: {
      preload: join(packageRoot(), 'dist', 'preload', 'index.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
      devTools: process.env['NEXORA_DESKTOP_DEVTOOLS'] === '1',
    },
  });

  window.once('ready-to-show', () => {
    window.show();
  });

  // Navegação externa é bloqueada: a aplicação vive dentro do esquema
  // interno. Nenhuma página da Internet é carregada dentro do renderer.
  window.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(config.startUrl)) {
      event.preventDefault();
    }
  });

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  // Sem isto a janela fica em `about:blank` e o `ready-to-show` nunca compõe:
  // é o carregamento que faz a interface aparecer.
  void window.loadURL(config.startUrl);
  return window;
}

/**
 * Regista o canal do ecrã inteiro.
 *
 * O modo sofá é uma rota de ecrã inteiro: a estrutura do launcher (barra
 * lateral, pesquisa, cabeçalho) sai de cena. O renderer pede o alternar — a
 * janela é do processo principal, e a decisão de a mostrar sem moldura é
 * dele, não de quem desenha.
 */
export function registerWindowIpc(getWindow: () => BrowserWindow | null): void {
  ipcMain.handle('window:setFullScreen', (_event, value: unknown): { readonly ok: boolean; readonly fullScreen: boolean } => {
    if (typeof value !== 'boolean') {
      return { ok: false, fullScreen: false };
    }
    const window = getWindow();
    if (window === null || window.isDestroyed()) {
      return { ok: false, fullScreen: false };
    }
    window.setFullScreen(value);
    return { ok: true, fullScreen: window.isFullScreen() };
  });
}

/** Abre um URL no browser do sistema (usado só por pedidos explícitos). */
export function openExternal(url: string): Promise<void> {
  return shell.openExternal(url);
}