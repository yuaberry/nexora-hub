import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Badge, useInterface } from '@nexora/ui';
import { useLibrary } from '../state/desktop.js';
import { useAuth } from '../state/auth.js';
import { initials } from './GameTile.js';
import type { DownloadTaskView } from '../../shared/preload-api.js';
import { coverFit, coverUrl } from '../lib/media.js';
import { apiRequest } from '../lib/api.js';
import { GameImage } from './GameImage.js';

/**
 * Ícones das secções — traço próprio (1.6), sem emoji e sem dependências.
 *
 * A escolha é deliberada: um emoji depende da fonte do sistema (no Linux pode
 * sair a cores), e um conjunto de ícones inteiro seria peso para dezoito
 * entradas. Aqui cada ícone é um caminho pequeno, desenhado para ler a
 * 1.25rem e herdar a cor do item.
 */
const ICONS: Record<string, string> = {
  home: 'M3 10.5 12 3l9 7.5M5.5 9.5V20h13V9.5',
  library: 'M4 5h16v14H4zM4 9h16M9 5v14',
  downloads: 'M12 3v12M7 10l5 5 5-5M4 20h16',
  settings:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.09a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55h.09a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.09a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1z',
  store: 'M3 9h18l-1.5 11h-15zM8 9V6a4 4 0 0 1 8 0v3',
  stats: 'M4 20V10M10 20V4M16 20v-7M2 20h20',
  family: 'M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 20v-1a4 4 0 0 0-3-3.87M16 4.13a4 4 0 0 1 0 7.75',
  friends: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  clans: 'M12 2 3 7v13h18V7zM9 21V10h6v11',
  events: 'M12 3 3 8l9 5 9-5-9-5zM3 14l9 5 9-5',
  diagnostics: 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  remotePlay: 'M2 8.5A2.5 2.5 0 0 1 4.5 6h15A2.5 2.5 0 0 1 22 8.5v7A2.5 2.5 0 0 1 19.5 18H4.5A2.5 2.5 0 0 1 2 15.5zM8 21h8M12 18v3',
  optimizer: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  chat: 'M21 11.5a8.4 8.4 0 0 1-8.5 8.4 8.6 8.6 0 0 1-3.8-.9L3 21l1.9-5.2a8.4 8.4 0 0 1-.9-3.8A8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5z',
  achievements: 'M12 2 3 7v6c0 5 3.8 9.7 9 11 5.2-1.3 9-6 9-11V7zM9 12l2 2 4-4',
  benchmark: 'M12 20a8 8 0 1 1 8-8M12 12l4-4',
  plugins: 'M14 7V4h-4v3M4 7h16v13H4zM4 12h16',
  account: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 14c-5 0-8 2.7-8 6v1h16v-1c0-3.3-3-6-8-6z',
};

/** Um ícone de secção (traço fino, herda a cor do item). */
function SidebarIcon({ name }: { readonly name: string }): ReactNode {
  const path = ICONS[name];
  if (path === undefined) {
    return null;
  }
  return (
    <span className="hub-sidebar__icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d={path} />
      </svg>
    </span>
  );
}

/**
 * Barra lateral do launcher — marca, navegação, biblioteca e estado.
 *
 * A biblioteca fica **ao alcance de um clique**: a lista filtra enquanto se
 * escreve e abre os detalhes do jogo. O rodapé diz o que a fila de downloads
 * está a fazer — com o número real de tarefas activas, nunca um texto fixo.
 *
 * A conta é opcional: sem sessão, a entrada leva ao ecrã de login; com
 * sessão, mostra quem está e oferece trocar de conta.
 */
export function Sidebar({
  route,
  activeGameId,
  onNavigate,
  onSelectGame,
}: {
  readonly route: 'home' | 'library' | 'downloads' | 'settings' | 'store' | 'stats' | 'family' | 'friends' | 'optimizer' | 'chat' | 'achievements' | 'benchmark' | 'clans' | 'events' | 'diagnostics' | 'remotePlay' | 'account' | 'plugins';
  /** Jogo em detalhe (para marcar na lista), ou `null`. */
  readonly activeGameId: string | null;
  readonly onNavigate: (target: 'home' | 'library' | 'downloads' | 'settings' | 'store' | 'stats' | 'family' | 'friends' | 'clans' | 'events' | 'diagnostics' | 'remotePlay' | 'optimizer' | 'chat' | 'achievements' | 'benchmark' | 'account' | 'plugins') => void;
  readonly onSelectGame: (gameId: string) => void;
}): ReactNode {
  const { t } = useInterface();
  const library = useLibrary();
  const { user, switchAccount } = useAuth();
  const [filter, setFilter] = useState('');
  const [active, setActive] = useState<readonly DownloadTaskView[]>([]);

  const games = library.value ?? [];

  // O selo equipado (cosmético do tipo `badge`): aparece ao lado do nome —
  // é a prova de que o que se comprou se vê.
  const [badge, setBadge] = useState<string | null>(null);
  const loadBadge = useCallback(async () => {
    if (user === null) {
      setBadge(null);
      return;
    }
    try {
      const body = await apiRequest<{ items?: readonly { id: string; equipped: boolean }[] }>('/api/v1/cosmetics');
      const equipado = body.items?.find((item) => item.equipped);
      setBadge(equipado?.id ?? null);
    } catch {
      setBadge(null);
    }
  }, [user]);

  useEffect(() => {
    void loadBadge();
  }, [loadBadge]);

  // Comprar, equipar ou tirar um selo noutra página actualiza o daqui: o
  // aviso vem do cartão de cosméticos, e a barra lateral volta a lê-lo.
  useEffect(() => {
    const onChange = (): void => {
      void loadBadge();
    };
    globalThis.addEventListener('nexora:cosmetics-changed', onChange);
    return () => {
      globalThis.removeEventListener('nexora:cosmetics-changed', onChange);
    };
  }, [loadBadge]);

  const loadActive = useCallback(async () => {
    const api = globalThis.window?.nexora;
    if (api === undefined) {
      return;
    }
    const list = await api.downloads.list();
    const tasks = list.tasks;
    setActive(tasks.filter((task) => task.state === 'downloading' || task.state === 'queued' || task.state === 'paused'));
  }, []);

  useEffect(() => {
    void loadActive();
    const timer = setInterval(() => {
      void loadActive();
    }, 3_000);
    return () => {
      clearInterval(timer);
    };
  }, [loadActive]);

  const filtered = useMemo(() => {
    if (filter.trim() === '') {
      return games;
    }
    const needle = filter.trim().toLowerCase();
    return games.filter((game) => game.title.toLowerCase().includes(needle));
  }, [games, filter]);

  const items: readonly { readonly id: 'home' | 'library' | 'downloads' | 'settings' | 'store' | 'stats' | 'family' | 'friends' | 'clans' | 'events' | 'diagnostics' | 'remotePlay' | 'optimizer' | 'chat' | 'achievements' | 'benchmark' | 'account' | 'plugins'; readonly label: string; readonly icon: string }[] = [
    { id: 'home', icon: 'home', label: t('nav.home') },
    { id: 'library', icon: 'library', label: t('nav.library') },
    { id: 'downloads', icon: 'downloads', label: t('nav.downloads') },
    { id: 'settings', icon: 'settings', label: t('nav.settings') },
    { id: 'store', icon: 'store', label: t('nav.store') },
    { id: 'stats', icon: 'stats', label: t('nav.stats') },
    { id: 'family', icon: 'family', label: t('nav.family') },
    { id: 'friends', icon: 'friends', label: t('nav.friends') },
    { id: 'clans', icon: 'clans', label: t('nav.clans') },
    { id: 'events', icon: 'events', label: t('nav.events') },
    { id: 'diagnostics', icon: 'diagnostics', label: t('nav.diagnostics') },
    { id: 'remotePlay', icon: 'remotePlay', label: t('nav.remotePlay') },
    { id: 'optimizer', icon: 'optimizer', label: t('nav.optimizer') },
    { id: 'chat', icon: 'chat', label: t('nav.chat') },
    { id: 'achievements', icon: 'achievements', label: t('nav.achievements') },
    { id: 'benchmark', icon: 'benchmark', label: t('nav.benchmark') },
    { id: 'plugins', icon: 'plugins', label: t('nav.plugins') },
    { id: 'account', label: user === null ? t('auth.login') : t('auth.account'), icon: 'account' },
  ];

  return (
    <aside className="hub-sidebar">
      <div className="hub-sidebar__brand">
        <span className="hub-brand__mark" aria-hidden="true">NX</span>
        <span className="hub-brand__name">{t('common.app.name')}</span>
      </div>

      <nav className="hub-sidebar__nav" aria-label={t('common.app.name')}>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`hub-sidebar__item${item.id === route ? ' hub-sidebar__item--active' : ''}`}
            aria-current={item.id === route ? 'page' : undefined}
            onClick={() => {
              onNavigate(item.id);
            }}
          >
            <SidebarIcon name={item.icon} />
            {item.label}
          </button>
        ))}
      </nav>

      <section className="hub-sidebar__section">
        <span className="hub-sidebar__label">{t('sidebar.library')}</span>
        <input
          className="nx-input"
          value={filter}
          placeholder={t('sidebar.filter')}
          aria-label={t('sidebar.filter')}
          onChange={(event) => {
            setFilter(event.target.value);
          }}
        />
        <div className="hub-lib-list">
          {filtered.length === 0 ? (
            <span className="nx-subtitle">{t('sidebar.library.empty')}</span>
          ) : (
            filtered.map((game) => (
              <button
                key={game.externalKey}
                type="button"
                className={`hub-lib-item${game.externalKey === activeGameId ? ' hub-lib-item--active' : ''}`}
                onClick={() => {
                  onSelectGame(game.externalKey);
                }}
              >
                <span className="hub-lib-item__thumb">
                  <GameImage
                    src={coverUrl(game.cover)}
                    fit={coverFit(game.cover)}
                    alt=""
                    fallback={<span aria-hidden="true">{initials(game.title)}</span>}
                  />
                </span>
                <span className="hub-lib-item__title">{game.title}</span>
              </button>
            ))
          )}
        </div>
      </section>

      <div className="hub-sidebar__footer">
        {active.length === 0 ? t('sidebar.noDownloads') : t('sidebar.downloadsActive', { count: active.length })}
        {user === null ? null : (
          <div className="nx-stack" style={{ marginTop: '0.5rem' }}>
            <span className="hub-break">
              {t('auth.signedInAs', { name: user.displayName })}
              {badge === null ? null : <Badge>{t(badgeName(badge))}</Badge>}
            </span>
            <button type="button" className="hub-sidebar__item" onClick={switchAccount}>
              {t('auth.switch')}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
/** A chave do nome do selo equipado (explícita — o catálogo é conhecido). */
function badgeName(id: string): 'cosmetic.badge.owl.name' | 'cosmetic.badge.marathon.name' | 'cosmetic.badge.century.name' {
  switch (id) {
    case 'badge-owl':
      return 'cosmetic.badge.owl.name';
    case 'badge-marathon':
      return 'cosmetic.badge.marathon.name';
    default:
      return 'cosmetic.badge.century.name';
  }
}
