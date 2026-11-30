import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Badge, Button, useInterface } from '@nexora/ui';
import { useLibrary } from '../state/desktop.js';
import { useGamepad } from '../state/gamepad.js';
import { GameShelf } from '../components/GameShelf.js';
import { formatPlayTime } from '../lib/format.js';
import { coverUrl } from '../lib/media.js';
import type { GamepadCommand } from '@nexora/core';

/**
 * Modo grande ecrã — o launcher a dez pés.
 *
 * A mesma biblioteca, desenhada para o sofá: ecrã inteiro, tipografia e
 * cápsulas maiores, e navegação **por comando de jogo** — as direcções
 * movem a selecção entre as cápsulas (linha a linha, como no sofá), o A
 * joga o que está focado e o B volta ao launcher. O teclado faz o mesmo
 * caminho (setas, Enter, Escape), porque um sofá também tem um teclado ao
 * lado.
 *
 * O comando é lido pelo `Gamepad API` e traduzido pelo núcleo: um botão
 * **mantido** é um comando só — ninguém atravessa a lista carregado no A.
 * Se não houver comando ligado, a interface diz-o (nada é anunciado antes
 * de existir). Os dados são os de sempre: as prateleiras mostram o que é
 * real, e uma prateleira sem jogos não existe.
 */
export function BigPicturePage({
  onExit,
  onOpenGame,
}: {
  readonly onExit: () => void;
  readonly onOpenGame: (gameId: string) => void;
}): ReactNode {
  const { t, locale } = useInterface();
  const library = useLibrary();
  const root = useRef<HTMLDivElement>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);

  const games = library.value ?? [];

  const rows = useMemo(
    () => ({
      hot: [...games].sort((left, right) => right.totalSeconds - left.totalSeconds),
      recent: [...games]
        .filter((game) => game.lastPlayedAt !== null)
        .sort((left, right) => (right.lastPlayedAt ?? '').localeCompare(left.lastPlayedAt ?? '')),
      discover: games.filter((game) => game.totalSeconds === 0),
    }),
    [games],
  );

  const featured = useMemo(
    () =>
      [...games]
        .filter((game) => game.lastPlayedAt !== null)
        .sort((left, right) => (right.lastPlayedAt ?? '').localeCompare(left.lastPlayedAt ?? ''))[0] ??
      [...games].sort((left, right) => right.totalSeconds - left.totalSeconds)[0] ??
      null,
    [games],
  );

  /** As linhas de cápsulas, no ecrã (as prateleiras, pela ordem do DOM). */
  const lines = useCallback((): readonly (readonly HTMLButtonElement[])[] => {
    const node = root.current;
    if (node === null) {
      return [];
    }
    return [...node.querySelectorAll<HTMLElement>('.hub-shelf')].map((shelf) => [
      ...shelf.querySelectorAll<HTMLButtonElement>('.hub-capsule__art'),
    ]);
  }, []);

  /** O cartão focado, para os comandos partirem sempre de um sítio certo. */
  const focused = useCallback((): HTMLButtonElement | null => {
    const active = document.activeElement;
    return active instanceof HTMLButtonElement && active.classList.contains('hub-capsule__art') ? active : null;
  }, []);

  /** Move o foco dentro da grelha (linhas e colunas, sem sair do ecrã). */
  const move = useCallback(
    (command: GamepadCommand) => {
      const items = lines();
      if (items.length === 0) {
        return;
      }
      const current = focused();
      // Em que linha e coluna estamos (sem foco: o canto superior esquerdo).
      let row = 0;
      let column = 0;
      if (current !== null) {
        row = items.findIndex((line) => line.includes(current));
        column = row === -1 ? 0 : items[row]?.indexOf(current) ?? 0;
        row = row === -1 ? 0 : row;
      }
      const linesCount = items.length;
      const columnsCount = items[row]?.length ?? 0;
      if (columnsCount === 0) {
        return;
      }
      let nextRow = row;
      let nextColumn = column;
      if (command === 'left') {
        nextColumn = (column - 1 + columnsCount) % columnsCount;
      } else if (command === 'right') {
        nextColumn = (column + 1) % columnsCount;
      } else if (command === 'up') {
        nextRow = (row - 1 + linesCount) % linesCount;
        // A linha de cima pode ter menos cartões: o foco vai para o último
        // que existir, em vez de ficar sem sítio.
        nextColumn = Math.min(column, (items[nextRow]?.length ?? 1) - 1);
      } else if (command === 'down') {
        nextRow = (row + 1) % linesCount;
        nextColumn = Math.min(column, (items[nextRow]?.length ?? 1) - 1);
      }
      const alvo = items[nextRow]?.[nextColumn];
      alvo?.focus();
      setFocusKey(gameKeyOf(alvo));
    },
    [focused, lines],
  );

  /** O A joga o que está focado; o B volta ao launcher. */
  const onCommand = useCallback(
    (command: GamepadCommand) => {
      if (command === 'back') {
        onExit();
        return;
      }
      if (command === 'confirm') {
        const current = focused();
        const key = gameKeyOf(current) ?? focusKey;
        if (key !== null && key !== undefined && key !== '') {
          onOpenGame(key);
        }
        return;
      }
      move(command);
    },
    [focusKey, focused, move, onExit, onOpenGame],
  );

  const gamepad = useGamepad(onCommand);

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const comandos: Record<string, GamepadCommand> = {
        ArrowRight: 'right',
        ArrowLeft: 'left',
        ArrowUp: 'up',
        ArrowDown: 'down',
      };
      if (event.key === 'Escape') {
        onExit();
      } else if (event.key === 'Enter') {
        // O Enter e o espaço já activam o botão focado: nada a fazer.
      } else {
        const comando = comandos[event.key];
        if (comando !== undefined) {
          move(comando);
        }
      }
    },
    [move, onExit],
  );

  // A selecção começa no primeiro cartão — o modo sofá não pede rato para
  // começar a navegar.
  useEffect(() => {
    const primeiro = lines()[0]?.[0];
    primeiro?.focus();
    setFocusKey(gameKeyOf(primeiro));
  }, [lines, games.length]);

  if (library.loading) {
    return <p className="hub-big__loading">{t('common.loading')}</p>;
  }

  return (
    <div
      className="hub-big"
      ref={root}
      role="application"
      aria-label={t('bigpicture.title')}
      onKeyDown={onKeyDown}
      tabIndex={-1}
    >
      <header className="hub-big__bar">
        <span className="hub-big__clock">
          {new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(new Date())}
        </span>
        <Badge tone={gamepad.connected ? 'positive' : 'planned'}>
          {gamepad.connected ? t('bigpicture.gamepad.on') : t('bigpicture.gamepad.off')}
        </Badge>
        <span style={{ flex: 1 }} />
        <Button onClick={onExit}>{t('bigpicture.exit')}</Button>
      </header>

      {featured !== null ? (
        <section
          className="hub-big__hero"
          style={coverUrl(featured.cover) === null ? undefined : { backgroundImage: `url("${coverUrl(featured.cover)})` }}
        >
          <span className="hub-big__heroLabel">{t('home.featured')}</span>
          <strong className="hub-big__heroTitle">{featured.title}</strong>
          <div className="hub-row">
            <Button variant="primary" onClick={() => onOpenGame(featured.externalKey)}>
              {t('details.title')}
            </Button>
          </div>
        </section>
      ) : null}

      <div className="hub-big__shelves">
        <GameShelf
          title={t('home.tab.hot')}
          games={rows.hot}
          size="lg"
          hoursLabelOf={(game) => (game.totalSeconds >= 3600 ? formatPlayTime(game.totalSeconds, locale, t) : null)}
          playLabel={t('common.action.play')}
          onSelect={onOpenGame}
          onPlay={onOpenGame}
        />
        <GameShelf
          title={t('home.tab.recent')}
          games={rows.recent}
          size="lg"
          hoursLabelOf={(game) => (game.totalSeconds >= 3600 ? formatPlayTime(game.totalSeconds, locale, t) : null)}
          playLabel={t('common.action.play')}
          onSelect={onOpenGame}
          onPlay={onOpenGame}
        />
        <GameShelf
          title={t('home.tab.discover')}
          games={rows.discover}
          size="lg"
          hoursLabelOf={(game) => (game.totalSeconds >= 3600 ? formatPlayTime(game.totalSeconds, locale, t) : null)}
          playLabel={t('common.action.play')}
          onSelect={onOpenGame}
          onPlay={onOpenGame}
        />
      </div>

      <p className="hub-big__hint">{t('bigpicture.hint')}</p>
    </div>
  );
}

/** A chave do jogo de um cartão focado (o artigo da cápsula guarda-a). */
function gameKeyOf(card: HTMLButtonElement | null | undefined): string | null {
  if (card === null || card === undefined) {
    return null;
  }
  return card.closest('.hub-capsule')?.getAttribute('data-game-id') ?? null;
}
