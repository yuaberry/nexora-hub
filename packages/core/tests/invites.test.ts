import { describe, expect, it } from 'vitest';
import {
  EMPTY_INVITES,
  incomingInvites,
  inviteGame,
  INVITE_TTL_MS,
  outgoingInvites,
  respondInvite,
  type GameInvite,
  type InvitesState,
} from '../src/social/invites.js';

/**
 * Convites de jogo — as regras puras.
 *
 * O que estes testes travam: só amigos recebem convite, entre dois só há um
 * pendente, a validade expira o convite (e ninguém o aceita depois), e só
 * quem recebeu responde — quem enviou apenas pode cancelar.
 */

const T0 = '2026-01-01T10:00:00.000Z';
const DEPOIS = new Date(Date.parse(T0) + INVITE_TTL_MS + 1_000).toISOString();
const DENTRO = new Date(Date.parse(T0) + INVITE_TTL_MS - 1_000).toISOString();

/** Estado com dois amigos (o domínio de amizades dá a lista). */
function estado(amigos: readonly string[] = ['amigo-1']): InvitesState {
  return { ...EMPTY_INVITES, friendIds: amigos };
}

/** Convida `amigo-1` para o jogo `jogo-1`. */
function convidar(state: InvitesState, now: string = T0, amigo = 'amigo-1'): InvitesState {
  const outcome = inviteGame(state, {
    actorId: 'eu',
    friendId: amigo,
    gameId: 'jogo-1',
    gameTitle: 'R.E.P.O.',
    inviteId: 'convite-1',
    now,
  });
  if (!outcome.ok) {
    throw new Error(`convite deveria ser aceite: ${outcome.reason}`);
  }
  return outcome.state;
}

describe('convidar a jogar', () => {
  it('cria o convite com validade e estado pendente', () => {
    const state = convidar(estado());
    const [invite] = state.invites;
    expect(invite?.status).toBe('pending');
    expect(invite?.gameTitle).toBe('R.E.P.O.');
    expect(Date.parse(invite?.expiresAt ?? '')).toBe(Date.parse(T0) + INVITE_TTL_MS);
    expect(invite?.respondedAt).toBeNull();
  });

  it('recusa quem não é amigo', () => {
    const outcome = inviteGame(estado(), {
      actorId: 'eu', friendId: 'estranho', gameId: 'jogo-1', gameTitle: 'R.E.P.O.', inviteId: 'c1', now: T0,
    });
    expect(outcome).toEqual({ ok: false, reason: 'not-friends' });
  });

  it('recusa convidar a si mesmo', () => {
    const outcome = inviteGame(estado(['eu']), {
      actorId: 'eu', friendId: 'eu', gameId: 'jogo-1', gameTitle: 'R.E.P.O.', inviteId: 'c1', now: T0,
    });
    expect(outcome).toEqual({ ok: false, reason: 'self-invite' });
  });

  it('recusa um convite sem jogo', () => {
    const outcome = inviteGame(estado(), {
      actorId: 'eu', friendId: 'amigo-1', gameId: '  ', gameTitle: 'R.E.P.O.', inviteId: 'c1', now: T0,
    });
    expect(outcome).toEqual({ ok: false, reason: 'game-empty' });
  });

  it('recusa um segundo pendente entre os mesmos dois', () => {
    const state = convidar(estado());
    const outcome = inviteGame(state, {
      actorId: 'eu', friendId: 'amigo-1', gameId: 'jogo-2', gameTitle: 'Outro', inviteId: 'c2', now: T0,
    });
    expect(outcome).toEqual({ ok: false, reason: 'invite-pending' });
  });

  it('aceita outro pendente para um amigo diferente', () => {
    const state = convidar(estado(['amigo-1', 'amigo-2']), T0, 'amigo-2');
    const outcome = inviteGame(state, {
      actorId: 'eu', friendId: 'amigo-1', gameId: 'jogo-1', gameTitle: 'R.E.P.O.', inviteId: 'c2', now: T0,
    });
    expect(outcome.ok).toBe(true);
  });
});

describe('responder a um convite', () => {
  it('quem recebeu aceita — e o convite fica aceito', () => {
    const state = convidar(estado());
    // Dentro da validade: aceitar é a regra normal.
    const outcome = respondInvite(state, { actorId: 'amigo-1', inviteId: 'convite-1', action: 'accept', now: DENTRO });
    expect(outcome.ok).toBe(true);
    expect(outcome.ok && outcome.invite.status).toBe('accepted');
  });

  it('quem recebeu recusa', () => {
    const state = convidar(estado());
    const outcome = respondInvite(state, { actorId: 'amigo-1', inviteId: 'convite-1', action: 'decline', now: T0 });
    expect(outcome.ok && outcome.invite.status).toBe('declined');
  });

  it('quem enviou cancela', () => {
    const state = convidar(estado());
    const outcome = respondInvite(state, { actorId: 'eu', inviteId: 'convite-1', action: 'cancel', now: T0 });
    expect(outcome.ok && outcome.invite.status).toBe('cancelled');
  });

  it('quem enviou não pode aceitar', () => {
    const state = convidar(estado());
    const outcome = respondInvite(state, { actorId: 'eu', inviteId: 'convite-1', action: 'accept', now: T0 });
    expect(outcome).toEqual({ ok: false, reason: 'not-recipient' });
  });

  it('um estranho não responde', () => {
    const state = convidar(estado());
    const outcome = respondInvite(state, { actorId: 'estranho', inviteId: 'convite-1', action: 'accept', now: T0 });
    expect(outcome).toEqual({ ok: false, reason: 'not-recipient' });
  });

  it('um convite expirado não se aceita', () => {
    const state = convidar(estado());
    const outcome = respondInvite(state, { actorId: 'amigo-1', inviteId: 'convite-1', action: 'accept', now: DEPOIS });
    expect(outcome).toEqual({ ok: false, reason: 'invite-expired' });
  });

  it('um convite respondido não se volta a responder', () => {
    const state = convidar(estado());
    const aceite = respondInvite(state, { actorId: 'amigo-1', inviteId: 'convite-1', action: 'accept', now: T0 });
    expect(aceite.ok).toBe(true);
    if (!aceite.ok) {
      return;
    }
    const outra = respondInvite(aceite.state, { actorId: 'amigo-1', inviteId: 'convite-1', action: 'decline', now: T0 });
    expect(outra).toEqual({ ok: false, reason: 'not-pending' });
  });

  it('um convite que não existe não se responde', () => {
    const outcome = respondInvite(estado(), { actorId: 'amigo-1', inviteId: 'fantasma', action: 'accept', now: T0 });
    expect(outcome).toEqual({ ok: false, reason: 'invite-not-found' });
  });
});

describe('a leitura dos convites', () => {
  it('um pendente dentro da validade continua pendente', () => {
    const state = convidar(estado());
    expect(incomingInvites(state, 'amigo-1', DENTRO)[0]?.status).toBe('pending');
    expect(outgoingInvites(state, 'eu', DENTRO)[0]?.status).toBe('pending');
  });

  it('um pendente fora da validade lê-se expirado', () => {
    const state = convidar(estado());
    expect(incomingInvites(state, 'amigo-1', DEPOIS)[0]?.status).toBe('expired');
    expect(outgoingInvites(state, 'eu', DEPOIS)[0]?.status).toBe('expired');
  });

  it('um convite respondido guarda a resposta e o momento', () => {
    const state = convidar(estado());
    const aceite = respondInvite(state, { actorId: 'amigo-1', inviteId: 'convite-1', action: 'accept', now: T0 });
    expect(aceite.ok).toBe(true);
    if (!aceite.ok) {
      return;
    }
    const lido = incomingInvites(aceite.state, 'amigo-1', DEPOIS)[0] as GameInvite;
    expect(lido.status).toBe('accepted');
    expect(lido.respondedAt).toBe(T0);
  });
});