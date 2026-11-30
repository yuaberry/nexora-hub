/**
 * IPC da biblioteca, do runner e do disco.
 *
 * A fronteira de confiança: o renderer nunca toca em ficheiros nem processos.
 * Cada argumento é validado aqui — o que vem do renderer é tratado como
 * entrada externa, não como código de confiança — e cada erro devolve um
 * código de tradução, nunca um texto solto.
 */

import { existsSync, readdirSync, readFileSync, type Dirent } from 'node:fs';
import { accessSync, constants } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync } from 'node:fs';
import { processTableHas } from './session-watch.js';
import { hasVulkan13 } from './proton.js';
import { fpsDebugChannel, fpsLogPath } from './fps-log.js';
import { app, globalShortcut, ipcMain } from 'electron';
import { LocalGameRunner, resolveLaunchPlan, type LaunchContext } from '@nexora/runner';
import { DEFAULT_API_BASE_URL } from './config.js';
import { ensureWinePrefix } from './wine-prefix.js';
import { startSessionPresence } from './friends-ipc.js';
import { registerOverlayShortcut, setCurrentGame, unregisterOverlayShortcut } from './overlay.js';
import { setWidgetSession } from './widget.js';
import { findGameMode } from './optimizer.js';
import { installDesktopShortcut } from './shortcuts.js';
import { openExternal } from './window.js';
import { findSteamClient, runningClientInjection, steamClientEnv, steamRunUrl } from './steam-client.js';
import { chooseProton, fallbackAppId, gameExecutablePath, markPrefixReady, prepareProtonPrefix, protonGameEnv } from './proton.js';
import type {
  AppInfoView,
  DesktopGameView,
  DetectedFolderView,
  DiskUsageView,
  ImportResultView,
  LaunchResultView,
  SessionSummaryView,
} from '../shared/preload-api.js';
import { LocalLibrary } from './db.js';
import { detectCommonFolders, importFolder, pickAndImport } from './import-service.js';
import { isKnownToolFolder } from './scan-filter.js';
import { directorySize, volumeSpace } from './storage.js';

/**
 * Chamada autenticada à API, com o token da sessão do renderer.
 *
 * O processo principal **nunca** guarda credenciais: recebe o token do
 * renderer, reencaminha com o cabeçalho e esquece-o. Sem token, o pedido é
 * recusado — a lista de desejos exige conta.
 */
async function apiCall(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  token: unknown,
): Promise<{ ok: boolean; items?: unknown; total?: number; message?: string }> {
  if (typeof token !== 'string' || token === '') {
    return { ok: false, message: 'Sessão obrigatória.' };
  }
  try {
    const response = await fetch(`${DEFAULT_API_BASE_URL}${path}`, {
      method,
      headers: { accept: 'application/json', authorization: `Bearer ${token}` },
    });
    const text = await response.text();
    const payload = (text === '' ? {} : JSON.parse(text)) as {
      items?: unknown;
      total?: number;
      error?: { message?: string };
    };
    if (!response.ok) {
      return { ok: false, message: payload.error?.message ?? 'Pedido recusado.' };
    }
    return { ok: true, items: payload.items, total: payload.total };
  } catch {
    return { ok: false, message: 'A API está inacessível.' };
  }
}

/**
 * Fecha o arranque de uma sessão aberta fora do launcher (cliente oficial ou
 * Proton): mede a sessão, põe o jogo em curso no overlay e no widget, e grava
 * o tempo quando o processo real sai. A sessão observada não é fechada pelo
 * `stop` — o processo não é do launcher.
 */
function terminarSessaoOficial(
  observada: Extract<Awaited<ReturnType<LocalGameRunner['observe']>>, { ok: true }>,
  game: { readonly title: string; readonly externalKey: string },
  launchToken: unknown,
  runner: LocalGameRunner,
  library: LocalLibrary,
  /** Quem abriu o jogo: o cliente da loja ou o launcher (pelo Proton). */
  via: 'runner' | 'steam',
): LaunchResultView & { ok: true } {
  const sessionEnd = runner.wait(observada.session.sessionId);
  const emCurso = { title: game.title, gameKey: game.externalKey, startedAt: observada.session.startedAt };
  setCurrentGame(emCurso);
  setWidgetSession(emCurso);
  if (typeof launchToken === 'string' && launchToken !== '') {
    startSessionPresence(launchToken, game.externalKey, sessionEnd ?? Promise.resolve(null));
  }
  void (sessionEnd ?? Promise.resolve(null)).then((summary) => {
    setCurrentGame(null);
    setWidgetSession(null);
    if (summary !== null && !summary.crashed) {
      library.addPlayedSeconds(game.externalKey, summary.durationSeconds, summary.endedAt ?? new Date().toISOString());
    }
  });
  return { ok: true, sessionId: observada.session.sessionId, gameId: observada.session.gameId, startedAt: observada.session.startedAt, via };
}

/**
 * A raiz da instalação do cliente (para o Proton saber onde está a loja).
 *
 * A raiz é a pasta que contém `steamapps` — e não a mãe do cliente: o
 * `steam.sh` vive *dentro* dela. A prova real apanhou este erro com um
 * `dirname` a mais: o Proton não encontrava o cliente, o Steamworks não
 * inicializava e o jogo saía com *Steam not initialized. Quitting game.*
 */
function steamClientRoot(): string {
  const cliente = findSteamClient() ?? join(homedir(), '.local', 'share', 'Steam', 'steam.sh');
  let pasta = dirname(cliente);
  for (let nivel = 0; nivel < 3; nivel += 1) {
    if (existsSync(join(pasta, 'steamapps'))) {
      return pasta;
    }
    const pai = dirname(pasta);
    if (pai === pasta) {
      break;
    }
    pasta = pai;
  }
  return dirname(cliente);
}

/**
 * `true` quando um processo com o nome dado aparece na tabela dentro do prazo.
 *
 * A leitura é de `/proc/<pid>/cmdline` (Linux, do próprio utilizador) — a
 * mesma forma que o runner usa para medir a sessão.
 */
async function esperarProcesso(nome: string, esperaMs: number): Promise<boolean> {
  const fim = Date.now() + esperaMs;
  while (Date.now() < fim) {
    try {
      for (const entry of readdirSync('/proc')) {
        if (!/^\d+$/.test(entry)) {
          continue;
        }
        const cmdline = readFileSync(`/proc/${entry}/cmdline`, 'utf8');
        if (cmdline.includes(nome)) {
          return true;
        }
      }
    } catch {
      // tabela ilegível: tenta outra vez
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

/**
 * Garante que o cliente oficial está a correr (limpo).
 *
 * Se não estiver, arranca-se com o ambiente limpo — sem os injectores de
 * terceiros. A promessa não precisa de ser esperada: quem abre a janela é o
 * cliente, e a sessão é medida pelo observador de processos.
 */
function garantirCliente(clientPath: string): void {
  if (runningClientInjection() !== null) {
    return;
  }
  spawn(clientPath, [], {
    detached: true,
    stdio: 'ignore',
    env: steamClientEnv(clientPath),
  }).unref();
}

/**
 * Pede ao cliente oficial que abra o jogo.
 *
 * A sessão é medida pelo observador quando o processo real aparece — aqui
 * só se encaminha o pedido, porque o jogo (e o Steamworks) são do cliente.
 */
function observarJogoPeloCliente(game: { readonly steamAppId: string | null }): void {
  if (game.steamAppId === null) {
    return;
  }
  const cliente = findSteamClient();
  if (cliente === null || cliente === '') {
    return;
  }
  spawn(cliente, [steamRunUrl(game.steamAppId)], {
    detached: true,
    stdio: 'ignore',
    env: steamClientEnv(cliente),
  }).unref();
}


/** Quanto tempo o cliente tem para abrir o jogo antes do fallback. */
const CLIENTE_ESPERA_MS = 75_000;

/**
 * Se o cliente não abriu o jogo a tempo, o launcher corre-o pelo Proton.
 *
 * A regra é conservadora: só entra quando o processo **não existe** no fim
 * da espera. Se o jogo abrir entretanto, o observador já mede a sessão — e o
 * caminho oficial (o cliente, com o online) continua a ser o preferido.
 */
async function fallbackSeNaoAbrir(
  game: {
    readonly externalKey: string;
    readonly installPath: string | null;
    readonly executablePath: string | null;
    readonly steamAppId: string | null;
  },
  dataDir: string,
): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, CLIENTE_ESPERA_MS));
  const executavel =
    game.executablePath !== null && game.installPath !== null
      ? gameExecutablePath(game.installPath, game.executablePath)
      : null;
  if (executavel === null || processTableHas(basename(executavel))) {
    return;
  }
  const escolha =
    game.steamAppId !== null
      ? chooseProton(game.steamAppId)
      : game.installPath !== null
        ? chooseProton(fallbackAppId(game.installPath))
        : { ok: false as const, reason: 'no-proton' as const };
  if (!escolha.ok) {
    return;
  }
  prepareProtonPrefix(escolha.prefix);
  // O FPS medido: o renderizador do jogo diz o que o ecrã mostrou. O canal
  // de depuração é acrescentado ao ambiente (nunca estragando o que já lá
  // está) e a saída vai para um ficheiro do launcher — nunca para o da loja.
  const ambienteJogo = protonGameEnv();
  const fpsJogo = fpsLogPath(dataDir, game.externalKey);
  mkdirSync(dirname(fpsJogo), { recursive: true });
  const fdJogo = openSync(fpsJogo, 'w');
  spawn(join(escolha.tool.dir, 'proton'), ['run', executavel], {
    detached: true,
    stdio: ['ignore', fdJogo, fdJogo],
    cwd: game.installPath ?? undefined,
    env: {
      ...ambienteJogo,
      WINEDEBUG: fpsDebugChannel(ambienteJogo['WINEDEBUG']),
      STEAM_COMPAT_DATA_PATH: escolha.prefix,
      STEAM_COMPAT_CLIENT_INSTALL_PATH: steamClientRoot(),
      ...(game.steamAppId === null ? {} : { SteamAppId: game.steamAppId, STEAM_COMPAT_APP_ID: game.steamAppId }),
    },
  }).unref();
  // O descritor é do processo principal, não do jogo: o filho ficou com a
  // sua cópia e este pode fechar-se.
  closeSync(fdJogo);
}

/** Limites de validação dos argumentos do renderer. */
const MAX_ID_LENGTH = 512;

function isNonEmptyString(value: unknown, maxLength = MAX_ID_LENGTH): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLength;
}

/** Converte um registo da base local na vista do renderer. */
function toView(record: {
  readonly id: number;
  readonly externalKey: string;
  readonly title: string;
  readonly cover: string | null;
  readonly installPath: string | null;
  readonly executablePath: string | null;
  readonly steamAppId?: string | null;
  readonly tags: readonly string[];
  readonly favorite: boolean;
  readonly lastPlayedAt: string | null;
  readonly totalSeconds: number;
}): DesktopGameView {
  return {
    id: String(record.id),
    externalKey: record.externalKey,
    title: record.title,
    cover: record.cover,
    installPath: record.installPath,
    executablePath: record.executablePath,
    // Appid da Steam, quando o jogo veio de um manifesto da loja: é o que
    // permite o handoff para o cliente oficial.
    steamAppId: record.steamAppId ?? null,
    // Entrada de catálogo: há metadado mas não há disco. A interface mostra
    // o link da loja em vez de um botão que não arranca nada.
    installed: record.executablePath !== null,
    tags: record.tags,
    favorite: record.favorite,
    lastPlayedAt: record.lastPlayedAt,
    totalSeconds: record.totalSeconds,
  };
}

/** Dependências do IPC (injectadas para serem testáveis). */
export interface IpcDependencies {
  readonly library: LocalLibrary;
  readonly runner: LocalGameRunner;
  readonly appInfo: AppInfoView;
  /** A pasta de dados do launcher (onde os registos de FPS vivem). */
  readonly dataDir: string;
}

/** Regista todos os canais do IPC. */
export function registerIpc(dependencies: IpcDependencies): void {
  const { library, runner, appInfo, dataDir } = dependencies;

  ipcMain.handle('app:info', () => appInfo);

  ipcMain.handle('library:list', () => library.list().map(toView));

  ipcMain.handle('library:importFolder', async (): Promise<ImportResultView> =>
    pickAndImport(library),
  );

  ipcMain.handle('library:detectFolders', (): readonly DetectedFolderView[] =>
    detectCommonFolders(),
  );

  ipcMain.handle('library:toggleFavorite', (_event, id: unknown) => {
    if (!isNonEmptyString(id)) {
      return null;
    }
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return null;
    }
    const record = library.setFavorite(numericId, !(library.findById(numericId)?.favorite ?? false));
    return record === null ? null : toView(record);
  });

  ipcMain.handle('library:remove', (_event, id: unknown) => {
    if (!isNonEmptyString(id)) {
      return false;
    }
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return false;
    }
    return library.remove(numericId);
  });


  // ---- Colecções ------------------------------------------------------

  ipcMain.handle('collections:create', (_event, name: unknown) => {
    if (!isNonEmptyString(name, 64)) {
      return null;
    }
    return library.createCollection(name);
  });

  ipcMain.handle('collections:list', () => library.listCollections());

  ipcMain.handle('collections:add', (_event, collectionId: unknown, gameKey: unknown) => {
    if (typeof collectionId !== 'number' || !Number.isInteger(collectionId) || !isNonEmptyString(gameKey)) {
      return false;
    }
    return library.addToCollection(collectionId, gameKey);
  });

  ipcMain.handle('collections:remove', (_event, collectionId: unknown, gameKey: unknown) => {
    if (typeof collectionId !== 'number' || !Number.isInteger(collectionId) || !isNonEmptyString(gameKey)) {
      return false;
    }
    return library.removeFromCollection(collectionId, gameKey);
  });

  ipcMain.handle('collections:delete', (_event, collectionId: unknown) => {
    if (typeof collectionId !== 'number' || !Number.isInteger(collectionId)) {
      return false;
    }
    return library.deleteCollection(collectionId);
  });

  ipcMain.handle('collections:games', (_event, collectionId: unknown) => {
    if (typeof collectionId !== 'number' || !Number.isInteger(collectionId)) {
      return [];
    }
    return library.collectionGames(collectionId);
  });

  // ---- Scan de disco --------------------------------------------------

  // Procura jogos nas pastas comuns e importa o que encontrar. A detecção é a
  // mesma da importação manual — e uma pasta sem executável plausível é
  // recusada com motivo, não adivinhada.
  ipcMain.handle('library:scan', async (): Promise<{ readonly imported: readonly string[]; readonly scanned: number }> => {
    const folders = detectCommonFolders();
    const imported: string[] = [];
    // As pastas comuns são **contentores**: o scan importa os filhos (cada
    // pasta de jogo), não o contentor — senão aparecia "/Games" como um
    // jogo. Uma pasta sem executável plausível é recusada com motivo.
    for (const folder of folders) {
      let entries: Dirent[];
      try {
        entries = readdirSync(folder.path, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const entry of entries) {
        if (!entry.isDirectory()) {
          continue;
        }
        // Ferramentas do sistema (Proton, runtimes) não entram: a lista é
        // declarada em scan-filter.ts, com o motivo escrito.
        if (isKnownToolFolder(entry.name)) {
          continue;
        }
        const result = importFolder(library, join(folder.path, entry.name));
        imported.push(...result.imported);
      }
    }
    return { imported, scanned: folders.length };
  });


  // ---- Loja (directório público + lista de desejos) --------------------

  // O directório é público: a rota da API não exige sessão. A lista de
  // desejos vai nas credenciais da sessão do renderer (o token vive no
  // sessionStorage do renderer, nunca no processo principal).
  ipcMain.handle('store:catalog', async (_event, query: unknown, platform: unknown, hideAdult: unknown) => {
    const params = new URLSearchParams();
    if (typeof query === 'string' && query.trim() !== '') {
      params.set('q', query);
    }
    if (typeof platform === 'string' && platform !== '') {
      params.set('platform', platform);
    }
    if (hideAdult === false) {
      params.set('hideAdult', 'false');
    }
    const url = `${DEFAULT_API_BASE_URL}/api/v1/store${params.size > 0 ? `?${params}` : ''}`;
    try {
      const response = await fetch(url, { headers: { accept: 'application/json' } });
      if (!response.ok) {
        return { ok: false, message: 'Não foi possível carregar o directório.' };
      }
      const body = (await response.json()) as { items: unknown[]; total: number };
      return { ok: true, items: body.items, total: body.total };
    } catch {
      return { ok: false, message: 'A API está inacessível.' };
    }
  });

  ipcMain.handle('storage:usage', (): DiskUsageView => {
    const games = library.list();
    // Entradas de catálogo não ocupam disco: não contam para o volume.
    const gamesBytes = games.reduce(
      (total, game) => total + (game.installPath === null ? 0 : directorySize(game.installPath, 5_000, 3)),
      0,
    );
    const root = games.find((game) => game.installPath !== null)?.installPath ?? process.cwd();
    const volume = volumeSpace(root);
    return {
      totalBytes: volume.totalBytes,
      freeBytes: volume.freeBytes,
      gamesBytes,
    };
  });

  ipcMain.handle('runner:launch', async (_event, id: unknown, launchToken: unknown): Promise<LaunchResultView> => {
    if (!isNonEmptyString(id)) {
      return { ok: false, reasonKey: 'not-found' };
    }
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return { ok: false, reasonKey: 'not-found' };
    }
    const game = library.findById(numericId);
    if (game === null) {
      return { ok: false, reasonKey: 'not-found' };
    }
    // Entrada de catálogo: há metadado, não há disco. O arranque é recusado
    // com o motivo — e a interface mostra o link da loja (o jogo tem de ser
    // instalado pela loja oficial, não pelo launcher).
    if (game.executablePath === null || game.installPath === null) {
      return { ok: false, reasonKey: 'not-installed' };
    }

    // Caminho oficial: um jogo que veio de uma loja com cliente abre pelo
    // **cliente oficial** — dono do Proton (com os shaders já compilados), da
    // sobreposição, da licença e do online. Lançado fora dele o jogo morre com
    // `Steamworks failed to initialize (NoSteamClient)`: o Steamworks precisa
    // do tubo do cliente. Mas o cliente só é o preferido quando consegue
    // abrir: sem Vulkan 1.3 o DXVK morre (*d3d11: failed to create factory*) e
    // pedir ao cliente nesse estado só suja a sessão — a prova real apanhou
    // os dois casos. Sem 1.3, o launcher corre o jogo pela camada que a
    // máquina aguenta (wined3d), no prefixo que é só dele.
    const clienteOficial = findSteamClient();
    const clienteAlterado =
      game.steamAppId !== null && clienteOficial !== null && runningClientInjection() !== null;
    if (game.steamAppId !== null && clienteOficial !== null && !clienteAlterado && hasVulkan13()) {
      // Sem cliente a correr, arranca-se limpo (sem os injectores de
      // terceiros): é ele que vai abrir o jogo.
      void garantirCliente(clienteOficial);
      // A sessão é medida pelo observador assim que o jogo aparecer.
      void observarJogoPeloCliente(game);
      // E se o cliente não abrir o jogo (driver, prefixo, actualização), o
      // launcher corre-o pela camada que lhe corresponde — quem carregou em
      // Jogar joga, não fica à espera de uma janela que não vem.
      void fallbackSeNaoAbrir(game, dataDir);
      return {
        ok: true,
        sessionId: `cliente-${game.externalKey}`,
        gameId: game.externalKey,
        startedAt: new Date().toISOString(),
        via: 'steam',
      };
    }
    // Sem cliente (ou com o cliente alterado, ou sem Vulkan 1.3), o caminho é
    // o do launcher: a camada que o jogo conhece, num prefixo que é só dele —
    // um jogo da loja escolhe o Proton pela pasta da loja, um jogo do
    // utilizador pela pasta de instalação. A interface diz que o online
    // oficial precisa de um cliente limpo.
    const escolha =
      game.installPath !== null
        ? chooseProton(game.steamAppId ?? fallbackAppId(game.installPath))
        : { ok: false as const, reason: 'no-proton' as const };
    if (escolha.ok) {
      {
        const executavel = gameExecutablePath(game.installPath, game.executablePath);
        if (executavel !== null) {
          const observada = await runner.observe({
            gameId: game.externalKey,
            // O processo real aparece com o caminho do executável do jogo.
            processMatch: basename(executavel),
          });
          if (!observada.ok) {
            return { ok: false, reasonKey: observada.reasonKey };
          }
          // Um prefixo que ficou a meio da construção é reconstruído: o jogo
          // morreria com *No displays available* e um `Error while copying`.
          prepareProtonPrefix(escolha.prefix);
          // O FPS medido: o renderizador do jogo diz o que o ecrã mostrou.
          // O canal de depuração é acrescentado ao ambiente (nunca estragando
          // o que já lá está) e a saída vai para um ficheiro do launcher —
          // nunca para o da loja, e nunca para o ecrã do utilizador.
          const ambiente = protonGameEnv();
          const fpsPath = fpsLogPath(dataDir, game.externalKey);
          mkdirSync(dirname(fpsPath), { recursive: true });
          const fpsFd = openSync(fpsPath, 'w');
          spawn(join(escolha.tool.dir, 'proton'), ['run', executavel], {
            detached: true,
            // O canal de depuração do Wine escreve no **stdout** do jogo:
            // as duas saídas vizinhas vão para o ficheiro do launcher.
            stdio: ['ignore', fpsFd, fpsFd],
            cwd: game.installPath,
            env: {
              ...ambiente,
              WINEDEBUG: fpsDebugChannel(ambiente['WINEDEBUG']),
              // O prefixo escolhido (o do jogo quando a ferramenta que o criou
              // é a que corre; um novo, ao lado, quando não é).
              STEAM_COMPAT_DATA_PATH: escolha.prefix,
              STEAM_COMPAT_CLIENT_INSTALL_PATH: steamClientRoot(),
              // O AppID: a loja e a sobreposição sabem a que jogo pertence.
              ...(game.steamAppId === null
                ? {}
                : { SteamAppId: game.steamAppId, STEAM_COMPAT_APP_ID: game.steamAppId }),
            },
          }).unref();
          // O descritor é do processo principal, não do jogo: o filho ficou
          // com a sua cópia e este pode fechar-se.
          closeSync(fpsFd);
          // Quando o jogo aparece, o prefixo fica confirmado para a próxima
          // vez (um prefixo interrompido nunca volta a ser usado).
          void esperarProcesso(basename(executavel), 4_000).then((apareceu) => {
            if (apareceu) {
              markPrefixReady(escolha.prefix);
            }
          });
          return terminarSessaoOficial(observada, game, launchToken, runner, library, 'runner');
        }
      }
    }

    // O plano de arranque decide a camada (nativo ou Wine/Proton) — e sem
    // Wine no sistema, a recusa é explícita, não um processo que morre.
    const plan = resolveLaunchPlan(
      { gameId: game.externalKey, executablePath: game.executablePath },
      launchContext(),
    );
    if (!plan.ok) {
      return { ok: false, reasonKey: plan.reasonKey };
    }

    // O prefixo Wine tem de existir antes do spawn: o Wine faz `chdir` para
    // ele e morre com código 1 se a pasta não estiver lá. Sem isto, o jogo
    // "arrancava" e morria em milissegundos, sem erro visível.
    const prefix = plan.env['WINEPREFIX'];
    if (typeof prefix === 'string') {
      ensureWinePrefix(prefix);
    }

    const outcome = await runner.launch({
      gameId: game.externalKey,
      // O executável real (a verificação de existência e a identidade da
      // sessão usam-no); o `command` é a camada por cima, quando existe.
      executablePath: game.executablePath,
      command: plan.command,
      args: plan.args,
      env: plan.env,
      cwd: game.installPath,
      // A marca do jogo na tabela de processos. Com Wine, o processo
      // arrancado sai e o jogo corre noutro grupo (o `wineserver`): sem a
      // marca, a sessão — e o tempo jogado — acabaria a meio.
      processMatch: basename(game.executablePath),
    });
    if (!outcome.ok) {
      return { ok: false, reasonKey: outcome.reasonKey };
    }

    // Presença: com conta, os amigos vêem o jogo a correr — e vêem-no
    // acabar quando a sessão acaba. O token vive só dentro da sessão.
    // O atalho do overlay (Shift+Tab) só existe enquanto há jogo a correr:
    // registá-lo sem jogo seria tomar um atalho do sistema sem motivo.
    if (!globalShortcut.isRegistered('Shift+Tab')) {
      registerOverlayShortcut();
    }
    setCurrentGame({ title: game.title, gameKey: game.externalKey, startedAt: outcome.session.startedAt });
    setWidgetSession({ title: game.title, startedAt: outcome.session.startedAt });

    const sessionEnd = runner.wait(outcome.session.sessionId);
    if (typeof launchToken === 'string' && launchToken !== '') {
      startSessionPresence(launchToken, game.externalKey, sessionEnd ?? Promise.resolve(null));
    }

    // O tempo jogado é gravado quando a sessão termina — incluindo o código
    // de saída, para que um crash não seja confundido com uma sessão normal.
    void (sessionEnd ?? Promise.resolve(null)).then((summary) => {
      // O jogo acabou: o overlay perde o jogo em curso e o atalho sai.
      setCurrentGame(null);
      setWidgetSession(null);
      unregisterOverlayShortcut();
      if (summary !== null && !summary.crashed) {
        library.addPlayedSeconds(game.externalKey, summary.durationSeconds, summary.endedAt ?? new Date().toISOString());
      }
    });

    return {
      ok: true,
      sessionId: outcome.session.sessionId,
      gameId: outcome.session.gameId,
      startedAt: outcome.session.startedAt,
      via: 'runner',
      // O cliente da loja está alterado por outra ferramenta: o jogo corre, mas
      // o online oficial precisa de um cliente limpo — a interface avisa.
      ...(clienteAlterado ? { note: 'steam-altered' as const } : {}),
    };
  });

  // Abrir um URL no browser do sistema (usado pelas ligações de compra da
  // loja: a compra acontece na loja oficial, fora do launcher).
  ipcMain.handle('shell:openExternal', async (_event, url: unknown) => {
    if (typeof url !== 'string') {
      return { ok: false };
    }
    // Só passam dois esquemas: `http(s)` (as lojas oficiais) e `steam://`
    // (o protocolo que o cliente da Steam registou no sistema — o handoff
    // para o launcher oficial). Nada mais: um `file://` ou um esquema
    // desconhecido nunca é aberto pelo processo principal.
    const allowed =
      url.startsWith('https://') || url.startsWith('http://') || url.startsWith('steam://rungameid/');
    if (!allowed) {
      return { ok: false };
    }
    await openExternal(url);
    return { ok: true };
  });

  // Lista de desejos: exige conta (o token vem da sessão do renderer).
  ipcMain.handle('wishlist:list', async (_event, token: unknown) => apiCall('GET', '/api/v1/wishlist', token));

  ipcMain.handle('wishlist:add', async (_event, gameId: unknown, token: unknown) => {
    if (typeof gameId !== 'string' || gameId === '') {
      return { ok: false, message: 'Jogo em falta.' };
    }
    return apiCall('POST', `/api/v1/wishlist/${encodeURIComponent(gameId)}`, token);
  });

  ipcMain.handle('wishlist:remove', async (_event, gameId: unknown, token: unknown) => {
    if (typeof gameId !== 'string' || gameId === '') {
      return { ok: false, message: 'Jogo em falta.' };
    }
    return apiCall('DELETE', `/api/v1/wishlist/${encodeURIComponent(gameId)}`, token);
  });

  // Atalho de desktop: só Linux (noutros sistemas, recusa com motivo).
  ipcMain.handle('shortcuts:create', (_event, id: unknown) => {
    if (!isNonEmptyString(id)) {
      return { ok: false, reasonKey: 'not-found' };
    }
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return { ok: false, reasonKey: 'not-found' };
    }
    const game = library.findById(numericId);
    if (game === null) {
      return { ok: false, reasonKey: 'not-found' };
    }
    if (process.platform !== 'linux') {
      return { ok: false, reasonKey: 'unsupported-platform' };
    }
    if (game.executablePath === null || game.installPath === null) {
      return { ok: false, reasonKey: 'not-installed' };
    }
    const result = installDesktopShortcut(
      { name: game.title, exec: game.executablePath, icon: game.cover ?? undefined },
      join(app.getPath('home'), '.local', 'share', 'applications'),
    );
    return result.ok ? { ok: true, path: result.path } : { ok: false, reasonKey: 'write-failed' };
  });

  ipcMain.handle('runner:running', (): readonly SessionSummaryView[] =>
    runner.running().map((session) => ({
      sessionId: session.sessionId,
      gameId: session.gameId,
      startedAt: session.startedAt,
      durationSeconds: session.durationSeconds,
      crashed: session.crashed,
      origin: session.origin,
    })),
  );

  ipcMain.handle('runner:stop', (_event, sessionId: unknown) => {
    if (!isNonEmptyString(sessionId, 128)) {
      return null;
    }
    const summary = runner.stop(sessionId);
    return summary === null ? null : {
      sessionId: summary.sessionId,
      gameId: summary.gameId,
      startedAt: summary.startedAt,
      durationSeconds: summary.durationSeconds,
      crashed: summary.crashed,
    };
  });
}

/** `true` quando um caminho existe (diagnóstico de arranque). */
export function executableExists(path: string): boolean {
  return existsSync(path);
}

/**
 * Contexto de arranque do sistema.
 *
 * O Wine é procurado no `PATH` (sem instalar nada, sem privilégios): se
 * existir, jogos Windows correm no Linux com prefixo **por jogo**, dentro do
 * `userData`. Se não existir, o plano recusa com motivo honesto.
 */
export function launchContext(): LaunchContext {
  return {
    platform: process.platform,
    winePath: findInPath('wine') ?? findInPath('wine64'),
    winePrefixRoot: join(app.getPath('userData'), 'wine-prefixes'),
    // O GameMode é o tweak de desempenho que se pode aplicar sem privilégios:
    // detectado, não presumido. Sem ele, o plano de arranque não muda.
    gameModePath: findGameMode(),
  };
}

/** Procura um executável no `PATH` (ou `null`). */
function findInPath(name: string): string | null {
  const paths = (process.env['PATH'] ?? '').split(':').filter((entry) => entry !== '');
  for (const dir of paths) {
    const candidate = join(dir, name);
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      continue;
    }
  }
  return null;
}