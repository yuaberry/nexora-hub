import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Badge, Button, Card, EmptyState, useInterface, type Translator } from '@nexora/ui';
import { accessToken } from '../lib/api.js';
import type {
  FriendRequestView,
  FriendView,
  GameInviteView,
  InvitesListView,
  PresenceView,
} from '../../shared/preload-api.js';

/**
 * Amigos — quem joga o quê.
 *
 * A presença é um **coração que bate**: o launcher bate enquanto um jogo
 * corre (a cada 30 s) e diz que parou quando a sessão acaba. Quem passou da
 * validade aparece offline — nada de "a jogar" fantasma. Só amigos vêem a
 * presença uns dos outros; a de um estranho não existe nesta API.
 *
 * Os **convites de jogo** vivem aqui: quem convida manda da página do jogo,
 * quem recebe aceita (e o launcher abre o jogo) ou recusa. O convite vale
 * 5 minutos — a validade é regra do servidor, e a interface mostra *expirou*
 * em vez de esconder o convite.
 */

/** Intervalo de actualização da lista (a validade do coração é 45 s). */
const REFRESH_MS = 15_000;

/** O que a página sabe. */
interface SocialState {
  readonly friends: readonly FriendView[];
  readonly incoming: readonly FriendRequestView[];
  readonly outgoing: readonly FriendRequestView[];
  readonly presence: PresenceView | null;
  readonly invites: InvitesListView | null;
}

export function FriendsPage({
  onMessage,
}: {
  /** Abre o chat com um amigo (a App é quem navega). */
  readonly onMessage: (friend: { userId: string; displayName: string | null; email: string | null }) => void;
}): ReactNode {
  const { t } = useInterface();
  const api = globalThis.window?.nexora;

  const [state, setState] = useState<SocialState | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [email, setEmail] = useState('');

  const signedIn = accessToken() !== null;

  const reload = useCallback(async () => {
    if (api === undefined || !signedIn) {
      return;
    }
    const token = accessToken() ?? '';
    const [list, presence, invites] = await Promise.all([
      api.friends.list(token),
      api.friends.presence(token),
      api.invites.list(token),
    ]);
    setState({
      friends: list.ok ? list.friends ?? [] : [],
      incoming: list.ok ? list.incoming ?? [] : [],
      outgoing: list.ok ? list.outgoing ?? [] : [],
      presence: presence.ok ? presence : null,
      invites,
    });
    if (!list.ok) {
      setMessage(list.message ?? t('error.generic'));
    }
  }, [api, signedIn, t]);

  // A lista actualiza-se sozinha: a presença de quem está a jogar muda sem
  // ninguém carregar em nada.
  useEffect(() => {
    void reload();
    const timer = setInterval(() => {
      void reload();
    }, REFRESH_MS);
    return () => {
      clearInterval(timer);
    };
  }, [reload]);

  const run = useCallback(
    async (action: () => Promise<{ ok: boolean; message?: string }>) => {
      const result = await action();
      setMessage(result.ok ? null : (result.message ?? t('error.generic')));
      await reload();
    },
    [reload, t],
  );

  const onRequest = useCallback(() => {
    const token = accessToken() ?? '';
    return run(async () => {
      const result = await api?.friends.request(email.trim(), token) ?? { ok: false };
      if (result.ok) {
        setEmail('');
      }
      return result;
    });
  }, [api, email, run]);

  const onRespond = useCallback(
    (requestId: string, action: 'accept' | 'decline' | 'cancel') => {
      const token = accessToken() ?? '';
      return run(async () => (await api?.friends.respond(requestId, action, token)) ?? { ok: false });
    },
    [api, run],
  );

  const onRemove = useCallback(
    (userId: string) => {
      const token = accessToken() ?? '';
      return run(async () => (await api?.friends.remove(userId, token)) ?? { ok: false });
    },
    [api, run],
  );

  /**
   * Aceita um convite — e abre o jogo.
   *
   * O convite carrega a chave do jogo na biblioteca de quem convidou; se o
   * jogo não estiver instalado nesta máquina, a resposta é honesta: não há
   * o que abrir. Quem aceitou vê a mensagem, não um silêncio — por isso a
   * mensagem é escrita **depois** da escrita social (o `run` limparia o que
   * a acção deixou).
   */
  const onInvite = useCallback(
    (invite: GameInviteView, action: 'accept' | 'decline' | 'cancel') => {
      const token = accessToken() ?? '';
      void (async () => {
        const result = (await api?.invites.respond(invite.id, action, token)) ?? { ok: false };
        if (!result.ok) {
          setMessage(result.message ?? t('error.generic'));
          await reload();
          return;
        }
        if (action !== 'accept') {
          setMessage(null);
          await reload();
          return;
        }
        const games = (await api?.library.list()) ?? [];
        // A chave da biblioteca é normalizada (minúsculas); a comparação
        // ignora a caixa para que um caminho da loja (`…/common/REPO`)
        // encontre o jogo na biblioteca local.
        const game = games.find((entry) => entry.externalKey.toLowerCase() === invite.gameId.toLowerCase());
        if (game === undefined) {
          setMessage(t('invites.notInstalled'));
          await reload();
          return;
        }
        setMessage(t('invites.acceptedLaunch'));
        const launched = await api?.runner.launch(game.id, token);
        if (launched !== undefined && !launched.ok && 'reasonKey' in launched && launched.reasonKey === 'not-seen') {
          setMessage(t('runner.session.notSeen'));
        }
        await reload();
      })();
    },
    [api, reload, t],
  );

  if (!signedIn) {
    return (
      <div className="nx-stack">
        <h1 className="nx-title">{t('friends.title')}</h1>
        <EmptyState title={t('friends.signIn')} hint={t('friends.signIn.hint')} />
      </div>
    );
  }

  const friends = state?.friends ?? [];
  const presenceByUser = new Map((state?.presence?.friends ?? []).map((entry) => [entry.userId, entry]));
  const onlineCount = friends.filter((friend) => presenceByUser.has(friend.userId)).length;
  const invitesIncoming = state?.invites?.incoming ?? [];
  const invitesOutgoing = state?.invites?.outgoing ?? [];

  return (
    <div className="nx-stack">
      <div className="hub-row hub-row--between">
        <div className="nx-stack">
          <h1 className="nx-title">{t('friends.title')}</h1>
          <p className="nx-subtitle">{t('friends.subtitle')}</p>
        </div>
        <span className="nx-subtitle">
          {t('friends.online', { count: onlineCount, total: friends.length })}
        </span>
      </div>

      {message === null ? null : <p className="nx-banner"><span>{message}</span></p>}

      <Card>
        <div className="nx-stack">
          <strong>{t('friends.add')}</strong>
          <div className="hub-row">
            <input
              className="nx-input"
              value={email}
              placeholder={t('friends.add.email')}
              aria-label={t('friends.add.email')}
              onChange={(event) => {
                setEmail(event.target.value);
              }}
            />
            <Button variant="primary" onClick={() => void onRequest()}>
              {t('friends.add.action')}
            </Button>
          </div>
          <span className="nx-subtitle">{t('friends.add.hint')}</span>
        </div>
      </Card>

      {state !== null && state.incoming.length > 0 ? (
        <Card>
          <div className="nx-stack">
            <strong>{t('friends.incoming')}</strong>
            {state.incoming.map((request) => (
              <div key={request.id} className="hub-row hub-row--between">
                <span className="hub-break">{request.displayName ?? request.email ?? request.userId}</span>
                <div className="hub-row">
                  <Button onClick={() => void onRespond(request.id, 'accept')}>{t('friends.accept')}</Button>
                  <Button onClick={() => void onRespond(request.id, 'decline')}>{t('friends.decline')}</Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {state !== null && state.outgoing.length > 0 ? (
        <Card>
          <div className="nx-stack">
            <strong>{t('friends.outgoing')}</strong>
            {state.outgoing.map((request) => (
              <div key={request.id} className="hub-row hub-row--between">
                <span className="hub-break">{request.displayName ?? request.email ?? request.userId}</span>
                <Button onClick={() => void onRespond(request.id, 'cancel')}>{t('friends.cancel')}</Button>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card>
        <div className="nx-stack">
          <div className="hub-row hub-row--between">
            <strong>{t('invites.title')}</strong>
            <span className="nx-subtitle">{t('invites.poll')}</span>
          </div>
          <span className="nx-subtitle">{t('invites.subtitle')}</span>
          {invitesIncoming.length === 0 && invitesOutgoing.length === 0 ? (
            <p className="nx-subtitle">{t('invites.empty')}</p>
          ) : (
            <div className="nx-stack">
              {invitesIncoming.map((invite) => (
                <div key={invite.id} className="hub-row hub-row--between">
                  <div className="nx-stack">
                    <span className="hub-break">
                      {t('invites.from', { name: invite.displayName ?? invite.userId })}
                    </span>
                    <span className="nx-subtitle">
                      {invite.gameTitle} · {inviteLabel(invite.status, t)}
                      {invite.status === 'pending' ? ` · ${t('invites.expiresIn', { seconds: secondsLeft(invite.expiresAt) })}` : ''}
                    </span>
                  </div>
                  {invite.status === 'pending' ? (
                    <div className="hub-row">
                      <Button variant="primary" onClick={() => void onInvite(invite, 'accept')}>
                        {t('invites.accept')}
                      </Button>
                      <Button onClick={() => void onInvite(invite, 'decline')}>{t('invites.decline')}</Button>
                    </div>
                  ) : null}
                </div>
              ))}
              {invitesOutgoing.map((invite) => (
                <div key={invite.id} className="hub-row hub-row--between">
                  <div className="nx-stack">
                    <span className="hub-break">
                      {t('invites.to', { name: invite.displayName ?? invite.userId })}
                    </span>
                    <span className="nx-subtitle">
                      {invite.gameTitle} · {inviteLabel(invite.status, t)}
                      {invite.status === 'pending' ? ` · ${t('invites.expiresIn', { seconds: secondsLeft(invite.expiresAt) })}` : ''}
                    </span>
                  </div>
                  {invite.status === 'pending' ? (
                    <Button onClick={() => void onInvite(invite, 'cancel')}>{t('invites.cancel')}</Button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      <Card>
        <div className="nx-stack">
          <strong>{t('friends.list')}</strong>
          {friends.length === 0 ? (
            <p className="nx-subtitle">{t('friends.empty')}</p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '0.75rem' }}>
              {friends.map((friend) => {
                const presence = presenceByUser.get(friend.userId);
                const label = presence?.gameId
                  ? t('friends.playing', { game: gameTitle(presence.gameId) })
                  : t('friends.onlineNow');
                return (
                  <li key={friend.userId} className="hub-row hub-row--between">
                    <div className="nx-stack">
                      <span className="hub-break">{friend.displayName ?? friend.email ?? friend.userId}</span>
                      <span className="nx-subtitle">
                        {presence === undefined
                          ? t('friends.offline')
                          : label}
                      </span>
                    </div>
                    <div className="hub-row">
                      {presence === undefined ? null : <Badge tone="positive">{t('friends.onlineNow')}</Badge>}
                      <Button onClick={() => void onMessage(friend)}>{t('friends.message')}</Button>
                      <Button onClick={() => void onRemove(friend.userId)}>{t('friends.remove')}</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <span className="nx-subtitle">{t('friends.presenceHint', { seconds: 45 })}</span>
        </div>
      </Card>
    </div>
  );
}

/** Título legível do jogo em curso (o id local costuma ser o nome da pasta). */
function gameTitle(gameId: string): string {
  return gameId
    .split('/')
    .filter((part) => part.length > 0)
    .pop()
    ?.replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase()) ?? gameId;
}

/** O estado de um convite, como a interface o diz. */
function inviteLabel(status: GameInviteView['status'], t: Translator): string {
  switch (status) {
    case 'expired':
      return t('invites.expired');
    case 'accepted':
      return t('invites.accepted');
    case 'declined':
      return t('invites.declined');
    case 'cancelled':
      return t('invites.cancelled');
    default:
      return t('invites.pending');
  }
}

/** Segundos que faltam para o convite expirar (nunca negativo). */
function secondsLeft(expiresAt: string): number {
  const left = Math.round((Date.parse(expiresAt) - Date.now()) / 1000);
  return left > 0 ? left : 0;
}

