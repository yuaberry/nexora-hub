/**
 * Ponto de entrada do processo principal.
 *
 * Ordem deliberada: o esquema interno é registado como privilegiado **antes**
 * de `app.ready` (a regra do Nexora Cloud), e só depois disso o protocolo é
 * ligado, a janela criada e o IPC registado. A base de dados local é fechada
 * antes de sair — a medida do tempo jogado não pode perder-se.
 */

import { app, dialog, protocol } from 'electron';
import { basename, dirname } from 'node:path';
import { LocalLibrary } from './db.js';
import { LocalGameRunner } from '@nexora/runner';
import { packageRoot, resolveConfig, hasRendererBuild } from './config.js';
import { registerNexoraProtocol } from './protocol.js';
import { createMainWindow, registerWindowIpc } from './window.js';
import { registerIpc } from './library-ipc.js';
import { registerDownloadsIpc } from './downloads-ipc.js';
import { registerSavesIpc } from './saves-ipc.js';
import { registerOfficialImportIpc } from './official-ipc.js';
import { registerFriendsIpc } from './friends-ipc.js';
import { registerInvitesIpc } from './invites-ipc.js';
import { registerTelemetryIpc } from './telemetry-ipc.js';
import { registerOptimizerIpc } from './optimizer-ipc.js';
import { registerChatIpc } from './chat-ipc.js';
import { registerBenchmarkIpc } from './benchmark-ipc.js';
import { registerModsIpc } from './mods-ipc.js';
import { registerModsInstallIpc } from './mods-install.js';
import { registerRecommendIpc } from './recommend-ipc.js';
import { registerOverlayIpc } from './overlay-ipc.js';
import { registerWidgetIpc } from './widget-ipc.js';
import { setWidgetSession } from './widget.js';
import { setCurrentGame, setOverlayDataDir } from './overlay.js';
import { registerDiagnosticsIpc } from './diagnostics-ipc.js';
import { registerControlsIpc } from './controls-ipc.js';
import {
  aplicarLayoutDoJogo,
  iniciarVigiaBateria,
  pararVigiaBateria,
  reporLayoutDoJogo,
} from './controls.js';
import { registerRemotePlayIpc } from './remote-play-ipc.js';
import { registerScreensIpc } from './screens-ipc.js';
import { registerTasksIpc } from './tasks-ipc.js';
import { registerCoversIpc } from './covers-ipc.js';
import { registerCatalogIpc } from './catalog-ipc.js';
import { registerSaveCloudIpc } from './save-cloud-ipc.js';
import { coverCacheDir } from './cover-cache.js';
import { registerFamilyIpc } from './family-ipc.js';
import { registerPluginsIpc } from './plugins-ipc.js';
import { SessionWatcher, type WatchTarget } from './session-watch.js';
import { SaveWatcher, watchedGames } from './save-watch.js';
import { registerWatchIpc } from './watch-ipc.js';
import { autoSaveLabel } from '@nexora/core';
import { ensureBuiltinPlugin, openPluginsStore, type PluginsStore } from './plugins-state.js';
import type { AppInfoView } from '../shared/preload-api.js';

/**
 * Nome da aplicação — **explícito**, antes de qualquer caminho ser usado.
 *
 * `app.getPath('userData')` deriva do **nome** da app, e o nome por omissão é
 * o do `package.json` (`@nexora/desktop`): sem esta linha o launcher
 * guardaria a base local em `~/.config/@nexora` — um directório com `@` e o
 * nome do pacote, não o nome do produto. Tem de acontecer antes do
 * `requestSingleInstanceLock` (que também usa o `userData`).
 */
app.setName('NEXORA HUB');

/**
 * Registo do esquema privilegiado — no topo do ficheiro, fora de qualquer
 * `whenReady`, porque o Electron exige que aconteça antes do ciclo de vida.
 */
try {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'nexora',
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        stream: true,
        corsEnabled: true,
      },
    },
  ]);
} catch {
  // Em testes (dependências reinjetadas) o `protocol` pode não suportar o
  // registo — o esquema continua a funcionar pelos caminhos servidos.
}

/** Janela principal (mantida para o `activate` do macOS). */
let mainWindow: import('electron').BrowserWindow | null = null;

/** Sessão de aplicação (o que precisa de ser fechado antes de sair). */
let library: LocalLibrary | null = null;
let runner: LocalGameRunner | null = null;

/** O registo dos plugins (criado no arranque; depois é do utilizador). */
let plugins: PluginsStore | null = null;

/** O observador de sessões: mede o jogo seja quem arrancar. */
let observador: SessionWatcher | null = null;

/** A vigia de saves: o jogo salvou, o hub arquiva — e a interface ouve. */
let vigilancia: SaveWatcher | null = null;

/** Informações do executável — a versão é a do package, nunca inventada. */
function appInfo(): AppInfoView {
  return {
    platform: process.platform,
    versions: {
      app: app.getVersion(),
      electron: process.versions['electron'] ?? '',
      chrome: process.versions['chrome'] ?? '',
      node: process.versions['node'] ?? '',
    },
    desktop: true,
  };
}

/** Arranque da aplicação. */
function bootstrap(): void {
  // A raiz é a do **pacote**, nunca o directório de onde se lançou: um
  // caminho de base de dados que depende do `cwd` quebra com um clique num
  // directório diferente — e a app morreria sem dizer porquê.
  const config = resolveConfig(process.env, app.isPackaged, packageRoot(), process.resourcesPath, app.getPath('userData'));

  registerNexoraProtocol(config);

  if (!hasRendererBuild(config.rendererRoot)) {
    // Uma janela branca sem explicação é o pior diagnóstico possível: o
    // arranque diz, em texto, o que falta.
    console.error(
      `[nexora-hub] build do renderer não encontrado em ${config.rendererRoot}. ` +
        'Execute `pnpm --filter @nexora/desktop build` antes de iniciar a aplicação.',
    );
  }

  library = new LocalLibrary(config.databasePath);
  runner = new LocalGameRunner();

  // Observador de sessões: o tempo jogado é real mesmo quando o jogo é
  // aberto pelo cliente da loja (ou por um atalho) — que é o caminho normal
  // nesta máquina. O observador só mede; não lança nada.
  const biblioteca = library;
  observador = new SessionWatcher(
    () =>
      (biblioteca?.list() ?? []).map((game) => ({
        gameId: game.externalKey,
        title: game.title,
        processMatch: game.executablePath === null ? '' : basename(game.executablePath),
      })) satisfies readonly WatchTarget[],
    {
      onStart: (target) => {
        const emCurso = { title: target.title, gameKey: target.gameId, startedAt: new Date().toISOString() };
        setCurrentGame(emCurso);
        setWidgetSession(emCurso);
        // O renderer fica a saber: o painel de sessão e a presença dos amigos
        // acompanham o jogo — mesmo quando foi o cliente da loja a abri-lo.
        mainWindow?.webContents.send('watch:changed', target.gameId);
        // O teclado do jogo: se o jogo tem um layout guardado, ele passa a
        // valer — e o que havia antes fica guardado para ser devolvido.
        aplicarLayoutDoJogo(biblioteca, target.gameId);
        // A bateria: quem joga na bateria merece saber o que tem.
        iniciarVigiaBateria(target.title);
      },
      onEnd: (target, seconds) => {
        mainWindow?.webContents.send('watch:changed', '');
        biblioteca?.addPlayedSeconds(target.gameId, seconds, new Date().toISOString());
        // O teclado volta ao que era: o layout do jogo acaba com o jogo.
        reporLayoutDoJogo();
        pararVigiaBateria();
      },
    },
  );
  // A vigia de saves: sempre que o jogo gravar, o snapshot aparece sozinho —
  // e o renderer é avisado pelo evento `saves:autoSaved` (a SavesCard
  // actualiza sem ninguém carregar em nada).
  vigilancia = new SaveWatcher(
    {
      games: () => watchedGames(biblioteca),
      saves: {
        create: (gameKey, label, savePath) => saves.create(gameKey, label, savePath),
      },
      autoLabel: () => autoSaveLabel(new Date()),
      onChange: (gameKey) => {
        mainWindow?.webContents.send('saves:autoSaved', gameKey);
      },
    },
  );
  vigilancia.start();
  observador.start();
  registerWatchIpc(observador, dirname(config.databasePath));
  // O overlay lê os mesmos registos de FPS que o cartão e a ponte.
  setOverlayDataDir(dirname(config.databasePath));

  // Plugins: o registo dos plugin ativos, no disco do utilizador. O plugin
  // de origem é instalado no primeiro arranque — e daí em diante o utilizador
  // é dono de o desactivar ou remover.
  plugins = openPluginsStore(app.getPath('userData'));
  ensureBuiltinPlugin(plugins, new Date().toISOString());
  registerPluginsIpc(plugins);

  registerIpc({ library, runner, appInfo: appInfo(), dataDir: dirname(config.databasePath) });

  // Fontes e downloads: registro + fila, criados a partir da biblioteca local.
  registerDownloadsIpc(library);

  // Saves: snapshots versionados, com o índice na base local.
  const saves = registerSavesIpc(library);

  // Família: grupo, convites e biblioteca partilhada (a API é a dona das
  // regras — o dono do limite de plano é o servidor).
  registerFamilyIpc();

  // Importação oficial: os manifestos das lojas que o utilizador tem
  // instaladas (a Steam primeiro; Epic e GOG dizem que falta verificar).
  registerOfficialImportIpc(library);

  // Amigos e presença: a API é a dona das regras; o launcher bate o coração
  // enquanto uma sessão de jogo dura.
  registerFriendsIpc();
  registerInvitesIpc();

  // Telemetria: leituras reais do sistema (CPU, memória, temperaturas).
  registerTelemetryIpc();

  // Otimizador: limpeza do que o sistema regenera, com ponto de restauro.
  registerOptimizerIpc();

  // Chat: conversas directas entre amigos (as regras são da API).
  registerChatIpc();

  // Benchmark: cargas reais em processos filhos, com o tempo medido.
  registerBenchmarkIpc();

  // Detector de modos: lê os .jar da pasta mods com as ferramentas do sistema.
  registerModsIpc();

  // Instalação de modos: o plano no domínio antes de copiar.
  registerModsInstallIpc();

  // Recomendações: algoritmo declarado sobre o catálogo, servido pela API.
  registerRecommendIpc();

  // Overlay: a janela por cima do jogo, com as medidas reais do sistema.
  registerOverlayIpc();

  // Diagnóstico: as leituras reais do sistema, num relatório com limiares.
  registerDiagnosticsIpc();
  registerControlsIpc(biblioteca);

  // Widget de sessão: o Hudson que flutua sobre o jogo.
  registerWidgetIpc(runner);

  // Remote Play: o Moonlight do sistema, encaminhado.
  registerRemotePlayIpc();

  // Capturas de ecrã: o clique guarda um momento na pasta do jogo.
  registerScreensIpc();

  // Tarefas: desafios por período, com pontos reais.
  registerTasksIpc();

  // Capas e sincronização: imagens da Steam e a personalização do utilizador.
  registerCoversIpc(library, coverCacheDir(config.databasePath), plugins);

  // Catálogo público da Steam: procurar pelo AppID ou pelo nome e guardar
  // metadados na biblioteca local (a instalação continua a ser da loja).
  registerCatalogIpc(library, coverCacheDir(config.databasePath), plugins);

  // Saves na nuvem: snapshots locais que sobem e descem com a conta.
  registerSaveCloudIpc(saves, library, config.apiBaseUrl);

  mainWindow = createMainWindow(config);
  // O modo sofá pede o ecrã inteiro: a janela é do processo principal.
  registerWindowIpc(() => mainWindow);
}

/** Ponto de entrada único — uma segunda instância só foca a primeira. */
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow !== null) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.focus();
    }
  });

  void app.whenReady().then(() => {
    try {
      bootstrap();
    } catch (cause) {
      // Uma falha de arranque **não pode ser silenciosa**: um launcher que
      // morre sem explicação deixa o utilizador a achar que o jogo é que
      // falhou. Mostra o motivo e sai com código != 0.
      const message = cause instanceof Error ? cause.message : String(cause);
      console.error(`[nexora-hub] falha no arranque: ${message}`);
      dialog.showErrorBox('NEXORA HUB — falha ao iniciar', message);
      app.exit(1);
    }
  });

  app.on('activate', () => {
    if (mainWindow === null) {
      bootstrap();
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('before-quit', () => {
    library?.close();
    library = null;
    runner = null;
  });
}