import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Button, Card, EmptyState, type Translator, useInterface } from '@nexora/ui';
import { steamStoreUrl } from '@nexora/core';
import { useLibrary, useRunner, ErrorNote } from '../state/desktop.js';
import { accessToken } from '../lib/api.js';
import { coverFit, coverUrl } from '../lib/media.js';
import type { CollectionView } from '../../shared/preload-api.js';
import { formatDate, formatPlayTime } from '../lib/format.js';
import { CommunitySection } from '../components/CommunitySection.js';
import { ForumSection } from '../components/ForumSection.js';
import { PerformanceCard } from '../components/PerformanceCard.js';
import { ModsSection } from '../components/ModsSection.js';
import { DlcSection } from '../components/DlcSection.js';
import { ScreensCard } from '../components/ScreensCard.js';
import { AboutSection } from '../components/AboutSection.js';
import { GameImage } from '../components/GameImage.js';
import { CloudSavesCard } from '../components/CloudSavesCard.js';
import { InviteFriendsCard } from '../components/InviteFriendsCard.js';
import { ControlsCard } from '../components/ControlsCard.js';
import { CoverSection } from '../components/CoverSection.js';
import type { SaveSnapshotView } from '../../shared/preload-api.js';
import type { LaunchResultView } from '../../shared/preload-api.js';

/** A mensagem de um arranque que correu bem — chaves explícitas. */
function launchOk(result: Extract<LaunchResultView, { ok: true }>, t: Translator): string {
  const base = result.via === 'steam' ? t('runner.session.openingSteam') : t('runner.session.started');
  // O cliente da loja está alterado por outra ferramenta: o jogo corre, mas o
  // online oficial precisa de um cliente limpo — a nota diz ao jogador.
  return result.note === 'steam-altered' ? `${base} ${t('runner.session.note.steamAltered')}` : base;
}

/** A mensagem de um arranque recusado — chaves explícitas, nunca dinâmicas. */
function launchRefused(result: Extract<LaunchResultView, { ok: false }>, t: Translator): string {
  switch (result.reasonKey) {
    case 'not-seen':
      return t('runner.session.notSeen');
    case 'steam-altered':
      return t('runner.session.steamAltered');
    case 'missing-executable':
      return t('details.executable.missing');
    case 'not-installed':
      return t('details.notInstalled');
    default:
      return t('runner.launch.error');
  }
}


/**
 * Detalhes do jogo — a segunda pele do launcher.
 *
 * Capa grande, acções à vista, metadados em pares chave/valor, e os saves
 * por baixo. A capa é o ficheiro local; sem ficheiro, o placeholder do tema
 * (nunca uma imagem inventada). O tempo jogado é medido localmente — e a
 * interface diz que sincronizar com a conta é fase futura.
 */
export function GameDetailPage({
  gameId,
  onBack,
}: {
  readonly gameId: string;
  readonly onBack: () => void;
}): ReactNode {
  const { t, locale } = useInterface();
  const library = useLibrary();
  const runner = useRunner();
  const [message, setMessage] = useState<string | null>(null);

  const games = library.value ?? [];
  const game = games.find((entry) => entry.externalKey === gameId) ?? null;

  const onPlay = useCallback(async () => {
    if (game === null) {
      return;
    }
    const result = await runner.launch(game.id, accessToken() ?? undefined);
    setMessage(result.ok ? launchOk(result, t) : launchRefused(result, t));
  }, [game, runner, t]);

  /**
   * Abrir no cliente oficial da Steam.
   *
   * O caminho legítimo para jogar como a loja corre: a Steam arranca o
   * jogo com a licença do utilizador, o Proton escolhido por ela e os
   * servidores oficiais. Só aparece quando o jogo tem appid — veio de um
   * manifesto da loja; sem ele, o botão não existiria a fingir.
   */
  const onOpenInSteam = useCallback(async () => {
    const api = globalThis.window?.nexora;
    if (api === undefined || game?.steamAppId == null) {
      return;
    }
    const result = await api.steam.open(game.steamAppId);
    setMessage(result.ok ? t('steam.opened') : t('error.generic'));
  }, [game, t]);

  /**
   * Abrir a página do jogo na loja.
   *
   * Para uma entrada que não está instalada, este é o caminho honesto: a
   * compra e a instalação acontecem na loja, nunca no launcher. O URL é
   * construído pelo domínio (o appid é a chave) e aberto pelo processo
   * principal — o renderer não abre endereços.
   */
  const onOpenInStore = useCallback(async () => {
    const api = globalThis.window?.nexora;
    if (api === undefined || game?.steamAppId == null) {
      return;
    }
    await api.shell.openExternal(steamStoreUrl(game.steamAppId));
  }, [game]);

  if (library.loading) {
    return <p>{t('common.loading')}</p>;
  }

  if (game === null) {
    return (
      <EmptyState title={t('library.search.noResults')} hint={t('library.empty.hint')}>
        <Button onClick={onBack}>{t('common.action.back')}</Button>
      </EmptyState>
    );
  }

  // O herói: a arte do jogo como fundo (o véu garante a leitura), o título e
  // as acções principais por cima. Um logo — arte com margens — não serve de
  // fundo: assenta contido no centro, sobre o gradiente do tema.
  const heroUrl = coverFit(game.cover) === 'cover' ? coverUrl(game.cover) : null;

  return (
    <div className="nx-stack">
      <section
        className="hub-hero hub-hero--game"
        style={heroUrl === null ? undefined : { backgroundImage: `url("${heroUrl}")` }}
      >
        {heroUrl === null ? null : (
          <div className="hub-hero__blur" style={{ backgroundImage: `url("${heroUrl}")` }} />
        )}
        <div className="hub-hero__grid">
          <div className="hub-hero__cover">
            <GameImage
              src={coverUrl(game.cover)}
              fit={coverFit(game.cover)}
              alt=""
              fallback={<span aria-hidden="true">{game.title.slice(0, 1).toUpperCase()}</span>}
            />
          </div>
          <div className="hub-hero__body">
            <span className="hub-hero__meta">{game.tags.join(' · ')}</span>
            <strong className="hub-hero__title">{game.title}</strong>
          <div className="hub-row">
            <Button variant="primary" onClick={() => void onPlay()} disabled={!game.installed}>
              {t('common.action.play')}
            </Button>
            {game.steamAppId === null ? null : (
              <Button onClick={() => void onOpenInSteam()}>{t('steam.open')}</Button>
            )}
            {game.steamAppId === null ? null : (
              <Button onClick={() => void onOpenInStore()}>{t('catalog.store')}</Button>
            )}
            <Button
              aria-pressed={game.favorite}
              onClick={() => {
                void library.toggleFavorite(game.id);
              }}
            >
              {game.favorite ? t('details.favorite') : t('details.notFavorite')}
            </Button>
          </div>
          </div>
        </div>
      </section>


      <div className="hub-detail">
        <div className="nx-stack">
          <dl className="hub-kv">
            <div className="hub-kv__row">
              <dt className="hub-kv__key">{t('details.playedTime')}</dt>
              <dd style={{ margin: 0 }}>{formatPlayTime(game.totalSeconds, locale, t)}</dd>
            </div>
            <div className="hub-kv__row">
              <dt className="hub-kv__key">{t('details.lastPlayed')}</dt>
              <dd style={{ margin: 0 }}>{formatDate(game.lastPlayedAt, locale, t('details.neverPlayed'))}</dd>
            </div>
            <div className="hub-kv__row">
              <dt className="hub-kv__key">{t('details.installPath')}</dt>
              <dd className="hub-break" style={{ margin: 0 }}>{game.installPath ?? t('catalog.notInstalled')}</dd>
            </div>
            <div className="hub-kv__row">
              <dt className="hub-kv__key">{t('details.executablePath')}</dt>
              <dd className="hub-break" style={{ margin: 0 }}>{game.executablePath ?? t('catalog.notInstalled')}</dd>
            </div>
          </dl>

          <div className="hub-row">
            <Button
              onClick={() => {
                const api = globalThis.window?.nexora;
                if (api === undefined) {
                  return;
                }
                void api.shortcuts.create(game.id).then((result) => {
                  setMessage(result.ok ? t('shortcuts.created') : t('shortcuts.unsupported'));
                });
              }}
            >
              {t('shortcuts.create')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                void library.remove(game.id).then(onBack);
              }}
            >
              {t('details.remove')}
            </Button>
          </div>

          <CollectionsBar gameKey={game.externalKey} onMessage={setMessage} />

          {message === null ? null : <p className="nx-banner"><span>{message}</span></p>}
          {library.error === null ? null : <ErrorNote message={library.error} retry={library.reload} />}
        </div>
      </div>

      {game.installed ? null : (
        <p className="nx-banner">
          <span>{t('details.notInstalled')}</span>{' '}
          <Button onClick={() => void onOpenInStore()}>{t('catalog.store')}</Button>
        </p>
      )}

      <SavesCard gameKey={game.externalKey} savePath={game.installPath} onMessage={setMessage} />

      {/* Saves na nuvem: as versões dos dois lados e a decisão de conflito. */}
      <CloudSavesCard gameKey={game.externalKey} />

      {/* Convidar amigos: o convite aponta para este jogo e vale 5 minutos. */}
      <InviteFriendsCard gameId={game.externalKey} gameTitle={game.title} />

      {/* Controlos: a bateria, o teclado deste jogo e o remap do comando. */}
      <ControlsCard gameKey={game.externalKey} />

      <CommunitySection gameId={game.externalKey} />

      {/* Fórum do jogo: tópicos e respostas, com as regras da API. */}
      <ForumSection gameId={game.externalKey} />

      {/* Sobre: a descrição curta da loja, guardada para uso offline. */}
      <AboutSection game={game} />

      {/* Capturas: os momentos do jogo, no disco do utilizador. */}
      <ScreensCard gameKey={game.externalKey} />

      {/* Capa: a automática (a da Steam) e a personalização do utilizador. */}
      <CoverSection game={game} onChanged={() => library.reload()} />

      {/* DLCs: nomes da loja, instaladas do disco. */}
      <DlcSection game={game} />

      {/* Modos instalados: a leitura é local (os .jar da pasta mods). */}
      <ModsSection installPath={game.installPath} />

      {/* Leituras reais do sistema: o cartão mede enquanto a página está
          aberta — o jogo a correr é quando ele mais interessa. */}
      <PerformanceCard label={t('perf.whilePlaying')} gameKey={game.externalKey} />
    </div>
  );
}

/**
 * Saves do jogo — snapshots versionados, da pasta **certa**.
 *
 * A pasta de saves é detectada na primeira vez (a ordem está no núcleo: o
 * prefixo Proton primeiro, depois as pastas nativas) e pode ser escolhida à
 * mão — a escolha nunca é substituída. Arquivar a pasta de instalação
 * inteira em vez desta era o bug: 2,1 GB em vez dos megabytes do progresso.
 */
function SavesCard({
  gameKey,
  savePath,
  onMessage,
}: {
  readonly gameKey: string;
  /** `null` numa entrada de catálogo: o jogo não está no disco. */
  readonly savePath: string | null;
  readonly onMessage: (message: string) => void;
}): ReactNode {
  const { t, locale } = useInterface();
  const api = globalThis.window?.nexora;
  const [snapshots, setSnapshots] = useState<readonly SaveSnapshotView[] | null>(null);
  const [folder, setFolder] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<readonly string[]>([]);

  const reload = useCallback(async () => {
    if (api === undefined) {
      return;
    }
    setSnapshots(await api.saves.list(gameKey));
  }, [api, gameKey]);

  // A pasta de saves: a detectada (ou a escolhida) — e as candidatas, para a
  // interface poder explicar o que procurou.
  useEffect(() => {
    const cliente = globalThis.window?.nexora;
    if (cliente === undefined) {
      return;
    }
    void cliente.saves.folder(gameKey).then((result) => {
      setFolder(result.savePath);
      setCandidates(result.candidates);
    });
  }, [gameKey]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // O save automático: o jogo salvou, o hub arquivou — a lista e o aviso
  // actualizam-se sozinhos, sem ninguém carregar em nada.
  useEffect(() => {
    const api = globalThis.window?.nexora;
    if (api === undefined) {
      return;
    }
    const parar = api.saves.onAutoSave((gameKeyDoEvento) => {
      if (gameKeyDoEvento === gameKey) {
        onMessage(t('saves.autoSaved'));
        void reload();
      }
    });
    return parar;
  }, [gameKey, onMessage, reload, t]);

  const onPickFolder = useCallback(async () => {
    const cliente = globalThis.window?.nexora;
    if (cliente === undefined) {
      return;
    }
    const escolhida = await cliente.saves.pickFolder();
    if (!escolhida.ok || escolhida.path === undefined) {
      return;
    }
    await cliente.saves.setFolder(gameKey, escolhida.path);
    setFolder(escolhida.path);
  }, [gameKey]);

  const onCreate = useCallback(async () => {
    const api = globalThis.window?.nexora;
    if (api === undefined || folder === null) {
      return;
    }
    await api.saves.create(gameKey, folder, t('saves.defaultLabel'));
    onMessage(t('saves.created'));
    await reload();
  }, [gameKey, folder, t, onMessage, reload]);

  const onRestore = useCallback(
    async (snapshotId: string) => {
      const api = globalThis.window?.nexora;
      if (api === undefined || folder === null) {
        return;
      }
      const result = await api.saves.restore(snapshotId, folder);
      onMessage(result.ok ? t('saves.restored') : t('saves.restoreFailed'));
    },
    [folder, onMessage, t],
  );

  return (
    <Card>
      <div className="nx-stack">
        <div className="hub-row hub-row--between">
          <strong>{t('saves.title')}</strong>
          <span className="nx-subtitle hub-break">
            {t('saves.folder')}: {folder ?? t('saves.noFolder')}
          </span>
        </div>

        {/* A pasta que o snapshot vai guardar — mostrada, não escondida. */}
        <div className="hub-row">
          <Button variant="primary" onClick={() => void onCreate()} disabled={folder === null}>
            {t('saves.create')}
          </Button>
          <Button onClick={() => void onPickFolder()} disabled={savePath === null}>
            {t('saves.chooseFolder')}
          </Button>
        </div>

        {folder === null && candidates.length > 0 ? (
          <div className="nx-stack">
            <span className="nx-subtitle">{t('saves.notFound')}</span>
            <ul className="nx-subtitle">
              {candidates.slice(0, 5).map((candidata) => (
                <li key={candidata} className="hub-break">
                  {candidata}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {snapshots === null ? (
          <p className="nx-subtitle">{t('common.loading')}</p>
        ) : snapshots.length === 0 ? (
          <p className="nx-subtitle">{t('saves.empty')}</p>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '0.5rem' }}>
            {snapshots.map((snapshot) => (
              <li key={snapshot.id} className="hub-row hub-row--between">
                <span className="nx-stack">
                  <strong>
                    #{snapshot.revision} · {snapshot.label}
                  </strong>
                  <span className="nx-subtitle">
                    {new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(snapshot.createdAt))} ·{' '}
                    {new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(snapshot.sizeBytes / 1_000_000)} MB
                  </span>
                </span>
                <Button onClick={() => void onRestore(snapshot.id)}>{t('saves.restore')}</Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
/**
 * Colecções do jogo — criar e adicionar.
 *
 * A colecção é local (base do launcher): sincronizar colecções com a conta é
 * fase futura, e a interface diz-o.
 */
function CollectionsBar({
  gameKey,
  onMessage,
}: {
  readonly gameKey: string;
  readonly onMessage: (message: string) => void;
}): ReactNode {
  const { t } = useInterface();
  const [collections, setCollections] = useState<readonly CollectionView[] | null>(null);
  const [name, setName] = useState('');

  const reload = useCallback(async () => {
    const api = globalThis.window?.nexora;
    if (api === undefined) {
      return;
    }
    setCollections(await api.collections.list());
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const onCreate = useCallback(async () => {
    const api = globalThis.window?.nexora;
    if (api === undefined || name.trim() === '') {
      return;
    }
    await api.collections.create(name.trim());
    setName('');
    await reload();
  }, [name, reload]);

  return (
    <div className="nx-stack">
      <strong>{t('collections.title')}</strong>
      <div className="hub-row">
        <input
          className="nx-input"
          value={name}
          placeholder={t('collections.newName')}
          aria-label={t('collections.newName')}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <Button onClick={() => void onCreate()}>{t('collections.create')}</Button>
      </div>
      {collections === null || collections.length === 0 ? (
        <span className="nx-subtitle">{t('collections.empty')}</span>
      ) : (
        <div className="hub-row">
          {collections.map((collection) => (
            <Button
              key={collection.id}
              onClick={() => {
                const api = globalThis.window?.nexora;
                if (api === undefined) {
                  return;
                }
                void api.collections.add(collection.id, gameKey).then((ok) => {
                  onMessage(ok ? t('collections.added') : t('error.generic'));
                });
              }}
            >
              + {collection.name} ({collection.count})
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
