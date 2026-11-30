import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  friendIds,
  incomingInvites,
  inviteGame,
  outgoingInvites,
  respondInvite,
  type GameInvite,
} from '@nexora/core';
import { errors, requireAuth } from '../../plugins/errorHandler.js';
import { audit } from '../../lib/audit.js';
import type { GameInviteRecord, Repositories } from '../../repositories/types.js';

/**
 * Convites de jogo — *"vem jogar comigo"*.
 *
 * As regras vivem no domínio (`@nexora/core/social/invites`): só amigos
 * recebem convite, entre dois só há um pendente, e a validade expira o
 * convite. A API carrega o estado (convites + amigos), aplica a transição e
 * persiste — a mesma regra corre em memória e em PostgreSQL.
 *
 * O convite carrega o jogo (a chave externa da biblioteca e o título):
 * quem recebe lê o nome sem abrir nada, e o launcher sabe o que abrir
 * quando aceita.
 */

/** Corpo do convite (o jogo para onde se convida). */
const InviteBody = z.object({
  gameId: z.string().min(1).max(512),
  gameTitle: z.string().min(1).max(200),
});

/** Vista de um convite, como o launcher a lê. */
interface InviteView {
  id: string;
  from: string;
  to: string;
  gameId: string;
  gameTitle: string;
  /** O nome público do **outro** lado (quem convidou, ou quem foi convidado). */
  displayName: string | null;
  status: GameInvite['status'];
  createdAt: string;
  expiresAt: string;
}

/** Nome público de um utilizador (`null` quando não há conta). */
async function displayNameOf(repositories: Repositories, userId: string): Promise<string | null> {
  const user = await repositories.users.findById(userId);
  return user?.displayName ?? null;
}

/** Converte um registo da base no convite do domínio. */
function toDomain(row: GameInviteRecord): GameInvite {
  return {
    id: row.id,
    fromId: row.fromUserId,
    toId: row.toUserId,
    gameId: row.gameId,
    gameTitle: row.gameTitle,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    respondedAt: row.respondedAt?.toISOString() ?? null,
  };
}

/** Regista as rotas de convites de jogo. */
export function registerInvitesRoutes(app: FastifyInstance, repositories: Repositories): void {
  // Convida um amigo para jogar um jogo.
  app.post('/api/v1/friends/:userId/invites', async (request, reply) => {
    const actor = requireAuth(request);
    const friendId = (request.params as { userId: string }).userId;
    const parsed = InviteBody.safeParse(request.body);
    if (!parsed.success) {
      throw errors.invalidRequest('Payload inválido.', [
        { path: 'gameId', message: 'Jogo inválido.', code: 'invalid_value' },
      ]);
    }
    const friends = await repositories.friends.listFriends(actor.id);
    const outcome = inviteGame(
      {
        invites: [],
        friendIds: friendIds({
          requests: [],
          friends: friends.map((row) => ({ userId: row.friendId, since: row.since.toISOString() })),
        }),
      },
      {
        actorId: actor.id,
        friendId,
        gameId: parsed.data.gameId,
        gameTitle: parsed.data.gameTitle,
        inviteId: randomUUID(),
        now: new Date().toISOString(),
      },
    );
    if (!outcome.ok) {
      throw refusal(outcome.reason);
    }
    const created = await repositories.invites.create({
      id: outcome.invite.id,
      fromUserId: actor.id,
      toUserId: friendId,
      gameId: parsed.data.gameId,
      gameTitle: parsed.data.gameTitle,
      expiresAt: new Date(Date.parse(outcome.invite.expiresAt)),
    });
    if (created === null) {
      // A base confirma antes do domínio: já há um pendente entre os dois.
      throw errors.conflict('Já tens um convite pendente para essa pessoa.', { reason: 'invite-pending' });
    }
    await audit(repositories.audit, {
      actorId: actor.id,
      action: 'friends.invite',
      entity: 'game_invite',
      entityId: created.id,
      metadata: { toUserId: friendId, gameId: parsed.data.gameId },
      requestId: request.id,
    });
    reply.status(201);
    return {
      id: created.id,
      gameId: created.gameId,
      gameTitle: created.gameTitle,
      to: friendId,
      displayName: await displayNameOf(repositories, friendId),
      status: 'pending' as const,
      expiresAt: created.expiresAt.toISOString(),
    };
  });

  // Os meus convites — recebidos e enviados, com a validade aplicada.
  app.get('/api/v1/invites', async (request) => {
    const actor = requireAuth(request);
    const now = new Date().toISOString();
    const [incoming, outgoing] = await Promise.all([
      repositories.invites.listIncoming(actor.id),
      repositories.invites.listOutgoing(actor.id),
    ]);
    const names = new Map(
      await Promise.all(
        [...new Set(incoming.concat(outgoing).flatMap((row) => [row.fromUserId, row.toUserId]))].map(
          async (id) => [id, await displayNameOf(repositories, id)] as const,
        ),
      ),
    );
    const view = (invite: GameInvite): InviteView => {
      const other = invite.fromId === actor.id ? invite.toId : invite.fromId;
      return {
        id: invite.id,
        from: invite.fromId,
        to: invite.toId,
        gameId: invite.gameId,
        gameTitle: invite.gameTitle,
        displayName: names.get(other) ?? null,
        status: invite.status,
        createdAt: invite.createdAt,
        expiresAt: invite.expiresAt,
      };
    };
    const domain = { invites: [...incoming, ...outgoing].map(toDomain), friendIds: [] };
    return {
      incoming: incomingInvites(domain, actor.id, now).map(view),
      outgoing: outgoingInvites(domain, actor.id, now).map(view),
      // A validade é do domínio — declarada, não escondida.
      ttlSeconds: 300,
    };
  });

  // Aceita um convite recebido.
  app.post('/api/v1/invites/:inviteId/accept', async (request) => respond(request, repositories, 'accept'));

  // Recusa um convite recebido.
  app.post('/api/v1/invites/:inviteId/decline', async (request) =>
    respond(request, repositories, 'decline'),
  );

  // Cancela um convite enviado.
  app.post('/api/v1/invites/:inviteId/cancel', async (request) => respond(request, repositories, 'cancel'));
}

/** Uma resposta de convite — a mesma rota serve aceitar, recusar e cancelar. */
async function respond(
  request: { params: unknown; id: string },
  repositories: Repositories,
  action: 'accept' | 'decline' | 'cancel',
): Promise<unknown> {
  const actor = requireAuth(request as never);
  const inviteId = (request.params as { inviteId: string }).inviteId;
  const [incoming, outgoing] = await Promise.all([
    repositories.invites.listIncoming(actor.id),
    repositories.invites.listOutgoing(actor.id),
  ]);
  const outcome = respondInvite(
    { invites: [...incoming, ...outgoing].map(toDomain), friendIds: [] },
    { actorId: actor.id, inviteId, action, now: new Date().toISOString() },
  );
  if (!outcome.ok) {
    throw refusal(outcome.reason);
  }
  const status = action === 'accept' ? 'accepted' : action === 'decline' ? 'declined' : 'cancelled';
  const updated = await repositories.invites.respond(inviteId, status, new Date());
  if (updated === null) {
    throw errors.conflict('Este convite já foi respondido.', { reason: 'not-pending' });
  }
  await audit(repositories.audit, {
    actorId: actor.id,
    action: `friends.invite.${action}`,
    entity: 'game_invite',
    entityId: inviteId,
    metadata: { gameId: updated.gameId },
    requestId: request.id,
  });
  return { id: updated.id, status, gameId: updated.gameId, gameTitle: updated.gameTitle };
}

/** Traduz uma recusa do domínio no erro do contrato. */
function refusal(reason: string): ReturnType<typeof errors.conflict> {
  switch (reason) {
    case 'self-invite':
      return errors.invalidRequest('Não te podes convidar a ti mesmo.');
    case 'not-friends':
      return errors.forbidden('Só podes convidar quem é teu amigo.');
    case 'invite-pending':
      return errors.conflict('Já tens um convite pendente para essa pessoa.', { reason });
    case 'invite-not-found':
      return errors.notFound('Convite não encontrado.');
    case 'not-recipient':
      return errors.forbidden('Este convite não é teu.');
    case 'not-sender':
      return errors.forbidden('Só quem enviou pode cancelar.');
    case 'invite-expired':
      return errors.conflict('Este convite expirou.', { reason });
    case 'not-pending':
      return errors.conflict('Este convite já foi respondido.', { reason });
    case 'game-empty':
      return errors.invalidRequest('O convite precisa de um jogo.');
    default:
      return errors.conflict('Pedido recusado pelo estado actual.', { reason });
  }
}