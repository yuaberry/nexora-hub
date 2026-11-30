/**
 * Convites de jogo — máquina de estados pura.
 *
 * Um convite é *"vem jogar comigo"*: nasce de um amigo, aponta para um jogo e
 * tem validade. As regras que estas funções travam:
 *
 * - só quem é **amigo** recebe convite — a API os dá, e a lista de amigos é
 *   a do domínio de amizades;
 * - ninguém convida a si mesmo;
 * - entre duas pessoas só há **um** convite pendente (em qualquer direcção):
 *   um segundo é recusado enquanto o primeiro não for respondido;
 * - um convite tem **validade** (5 minutos): passado o prazo, está expirado
 *   e não se pode aceitar — um convite velho é pior que nenhum;
 * - só quem **recebeu** aceita ou recusa; quem enviou pode cancelar.
 */

/** Estado de um convite (o `expired` é derivado, nunca gravado). */
export type GameInviteStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';

/** Um convite de jogo. */
export interface GameInvite {
  readonly id: string;
  readonly fromId: string;
  readonly toId: string;
  /** A chave externa do jogo na biblioteca (o que o launcher sabe abrir). */
  readonly gameId: string;
  /** O título do jogo, para quem recebe ler sem perguntar. */
  readonly gameTitle: string;
  readonly status: GameInviteStatus;
  /** ISO-8601 UTC do convite. */
  readonly createdAt: string;
  /** ISO-8601 UTC em que o convite deixa de valer. */
  readonly expiresAt: string;
  /** ISO-8601 UTC da resposta, ou `null` enquanto está pendente. */
  readonly respondedAt: string | null;
}

/** O estado que as transições manipulam. */
export interface InvitesState {
  readonly invites: readonly GameInvite[];
  /** Amigos de quem age (a lista que o domínio de amizades produz). */
  readonly friendIds: readonly string[];
}

/** Estado inicial: sem convites. */
export const EMPTY_INVITES: InvitesState = { invites: [], friendIds: [] };

/** Validade de um convite, em milissegundos (5 minutos). */
export const INVITE_TTL_MS = 300_000;

/** Motivos de recusa. */
export type InviteRefusal =
  | 'self-invite'
  | 'not-friends'
  | 'invite-pending'
  | 'game-empty'
  | 'invite-not-found'
  | 'not-recipient'
  | 'not-sender'
  | 'invite-expired'
  | 'not-pending';

/** Resultado de uma transição. */
export type InviteOutcome =
  | { readonly ok: true; readonly state: InvitesState; readonly invite: GameInvite }
  | { readonly ok: false; readonly reason: InviteRefusal };

/** O que quem recebe ou envia pode fazer com um convite. */
export type InviteAction = 'accept' | 'decline' | 'cancel';

/**
 * O estado efectivo de um convite num dado momento.
 *
 * Um pendente fora da validade lê-se como `expired`: a validade é uma regra
 * do domínio, não um relógio escondido — ninguém precisa de a declarar.
 */
export function effectiveStatus(invite: GameInvite, now: string): GameInviteStatus {
  if (invite.status === 'pending' && Date.parse(invite.expiresAt) < Date.parse(now)) {
    return 'expired';
  }
  return invite.status;
}

/** Convites **recebidos** por um utilizador, do mais recente ao mais antigo. */
export function incomingInvites(
  state: InvitesState,
  userId: string,
  now: string,
): readonly GameInvite[] {
  return state.invites
    .filter((invite) => invite.toId === userId)
    .map((invite) => ({ ...invite, status: effectiveStatus(invite, now) }))
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
}

/** Convites **enviados** por um utilizador, do mais recente ao mais antigo. */
export function outgoingInvites(
  state: InvitesState,
  userId: string,
  now: string,
): readonly GameInvite[] {
  return state.invites
    .filter((invite) => invite.fromId === userId)
    .map((invite) => ({ ...invite, status: effectiveStatus(invite, now) }))
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
}

/** `true` quando ainda há um convite pendente entre os dois, em qualquer direcção. */
export function hasPendingInvite(state: InvitesState, left: string, right: string): boolean {
  return state.invites.some(
    (invite) =>
      invite.status === 'pending' &&
      ((invite.fromId === left && invite.toId === right) ||
        (invite.fromId === right && invite.toId === left)),
  );
}

/** Convida um amigo para jogar um jogo. */
export function inviteGame(
  state: InvitesState,
  input: {
    readonly actorId: string;
    readonly friendId: string;
    readonly gameId: string;
    readonly gameTitle: string;
    readonly inviteId: string;
    /** ISO-8601 UTC do momento do convite. */
    readonly now: string;
  },
): InviteOutcome {
  if (input.actorId === input.friendId) {
    return { ok: false, reason: 'self-invite' };
  }
  if (input.gameId.trim() === '' || input.gameTitle.trim() === '') {
    return { ok: false, reason: 'game-empty' };
  }
  if (!state.friendIds.includes(input.friendId)) {
    return { ok: false, reason: 'not-friends' };
  }
  if (hasPendingInvite(state, input.actorId, input.friendId)) {
    return { ok: false, reason: 'invite-pending' };
  }
  const invite: GameInvite = {
    id: input.inviteId,
    fromId: input.actorId,
    toId: input.friendId,
    gameId: input.gameId,
    gameTitle: input.gameTitle,
    status: 'pending',
    createdAt: input.now,
    expiresAt: new Date(Date.parse(input.now) + INVITE_TTL_MS).toISOString(),
    respondedAt: null,
  };
  return { ok: true, state: { ...state, invites: [...state.invites, invite] }, invite };
}

/** Aceita, recusa ou cancela um convite. */
export function respondInvite(
  state: InvitesState,
  input: {
    readonly actorId: string;
    readonly inviteId: string;
    readonly action: InviteAction;
    /** ISO-8601 UTC do momento da resposta. */
    readonly now: string;
  },
): InviteOutcome {
  const invite = state.invites.find((row) => row.id === input.inviteId);
  if (invite === undefined) {
    return { ok: false, reason: 'invite-not-found' };
  }
  if (input.action === 'cancel') {
    if (invite.fromId !== input.actorId) {
      return { ok: false, reason: 'not-sender' };
    }
  } else if (invite.toId !== input.actorId) {
    return { ok: false, reason: 'not-recipient' };
  }
  if (invite.status !== 'pending') {
    return { ok: false, reason: 'not-pending' };
  }
  if (effectiveStatus(invite, input.now) === 'expired') {
    return { ok: false, reason: 'invite-expired' };
  }
  const status = input.action === 'accept' ? 'accepted' : input.action === 'decline' ? 'declined' : 'cancelled';
  const updated: GameInvite = {
    ...invite,
    status,
    respondedAt: input.now,
  };
  return {
    ok: true,
    state: { ...state, invites: state.invites.map((row) => (row.id === invite.id ? updated : row)) },
    invite: updated,
  };
}