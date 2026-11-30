import { and, desc, eq, or } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { gameInvites } from '../db/invites-schema.js';
import type { GameInviteRecord, InvitesRepository, NewGameInviteInput } from './types.js';

/**
 * Convites de jogo em PostgreSQL.
 *
 * O pendente único é garantido por uma **consulta antes de inserir**, nos dois
 * sentidos: dois convites entre as mesmas pessoas seriam dois "vem jogar"
 * para o mesmo par, e quem recebeu não saberia qual responder.
 */
export class PostgresInvitesRepository implements InvitesRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  async listIncoming(userId: string): Promise<readonly GameInviteRecord[]> {
    const rows = await this.db
      .select()
      .from(gameInvites)
      .where(eq(gameInvites.toUserId, userId))
      .orderBy(desc(gameInvites.createdAt));
    return rows.map(toInviteRecord);
  }

  async listOutgoing(userId: string): Promise<readonly GameInviteRecord[]> {
    const rows = await this.db
      .select()
      .from(gameInvites)
      .where(eq(gameInvites.fromUserId, userId))
      .orderBy(desc(gameInvites.createdAt));
    return rows.map(toInviteRecord);
  }

  async create(input: NewGameInviteInput): Promise<GameInviteRecord | null> {
    const pending = await this.db
      .select()
      .from(gameInvites)
      .where(
        and(
          eq(gameInvites.status, 'pending'),
          or(
            and(eq(gameInvites.fromUserId, input.fromUserId), eq(gameInvites.toUserId, input.toUserId)),
            and(eq(gameInvites.fromUserId, input.toUserId), eq(gameInvites.toUserId, input.fromUserId)),
          ),
        ),
      )
      .limit(1);
    if (pending.length > 0) {
      return null;
    }
    const rows = await this.db
      .insert(gameInvites)
      .values({
        id: input.id,
        fromUserId: input.fromUserId,
        toUserId: input.toUserId,
        gameId: input.gameId,
        gameTitle: input.gameTitle,
        expiresAt: input.expiresAt,
      })
      .returning();
    const row = rows[0];
    return row === undefined ? null : toInviteRecord(row);
  }

  async respond(
    inviteId: string,
    status: 'accepted' | 'declined' | 'cancelled',
    now: Date,
  ): Promise<GameInviteRecord | null> {
    const rows = await this.db
      .update(gameInvites)
      .set({ status, respondedAt: now })
      .where(and(eq(gameInvites.id, inviteId), eq(gameInvites.status, 'pending')))
      .returning();
    const row = rows[0];
    return row === undefined ? null : toInviteRecord(row);
  }
}

/** Converte uma linha no registo do domínio. */
function toInviteRecord(row: typeof gameInvites.$inferSelect): GameInviteRecord {
  const status =
    row.status === 'pending' || row.status === 'accepted' || row.status === 'declined' || row.status === 'cancelled'
      ? row.status
      : 'pending';
  return {
    id: row.id,
    fromUserId: row.fromUserId,
    toUserId: row.toUserId,
    gameId: row.gameId,
    gameTitle: row.gameTitle,
    status,
    createdAt: row.createdAt ?? new Date(),
    expiresAt: row.expiresAt ?? new Date(),
    respondedAt: row.respondedAt ?? null,
  };
}