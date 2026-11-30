import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Button, Card, useInterface } from '@nexora/ui';
import { accessToken } from '../lib/api.js';
import type { FriendView } from '../../shared/preload-api.js';

/**
 * Convidar amigos para jogar.
 *
 * Um convite é *"vem jogar comigo"*: nasce da página do jogo, aponta para
 * este jogo e vale 5 minutos (a validade é regra do servidor). A pessoa
 * recebe o convite na página de amigos dela — e aceitar abre o jogo.
 *
 * A lista de amigos só existe com conta: sem sessão, o convite não se envia
 * e a interface diz porquê, em vez de fingir um botão que funciona.
 */
export function InviteFriendsCard({
  gameId,
  gameTitle,
}: {
  /** A chave externa do jogo na biblioteca (o que o convite carrega). */
  readonly gameId: string;
  /** O título do jogo (para quem recebe ler sem abrir nada). */
  readonly gameTitle: string;
}): ReactNode {
  const { t } = useInterface();
  const api = globalThis.window?.nexora;
  const signedIn = accessToken() !== null;

  const [friends, setFriends] = useState<readonly FriendView[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const token = accessToken();
    if (api === undefined || token === null) {
      setFriends([]);
      return;
    }
    const list = await api.friends.list(token);
    setFriends(list.ok ? (list.friends ?? []) : []);
    if (!list.ok) {
      setMessage(list.message ?? t('error.generic'));
    }
  }, [api, t]);

  useEffect(() => {
    if (signedIn) {
      void load();
    }
  }, [load, signedIn]);

  const onInvite = useCallback(
    (friend: FriendView) => {
      const token = accessToken() ?? '';
      return (async () => {
        setBusy(true);
        const result = await api?.invites.send(friend.userId, gameId, gameTitle, token) ?? { ok: false };
        setBusy(false);
        setMessage(result.ok ? t('invites.sent', { name: friend.displayName ?? friend.email ?? friend.userId }) : (result.message ?? t('error.generic')));
      })();
    },
    [api, gameId, gameTitle, t],
  );

  if (!signedIn) {
    return (
      <Card>
        <div className="nx-stack">
          <strong>{t('invites.share')}</strong>
          <p className="nx-subtitle">{t('invites.share.signIn')}</p>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="nx-stack">
        <strong>{t('invites.share')}</strong>
        <span className="nx-subtitle">{t('invites.share.hint')}</span>
        {message === null ? null : <p className="nx-banner"><span>{message}</span></p>}
        {friends === null ? (
          <p className="nx-subtitle">{t('common.loading')}</p>
        ) : friends.length === 0 ? (
          <p className="nx-subtitle">{t('invites.share.none')}</p>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '0.5rem' }}>
            {friends.map((friend) => (
              <li key={friend.userId} className="hub-row hub-row--between">
                <span className="hub-break">{friend.displayName ?? friend.email ?? friend.userId}</span>
                <Button variant="primary" disabled={busy} onClick={() => void onInvite(friend)}>
                  {t('invites.share')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}