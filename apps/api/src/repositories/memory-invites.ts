import { randomUUID } from 'node:crypto';
import type {
  GameInviteRecord,
  InvitesRepository,
  NewGameInviteInput,
} from './types.js';

/**
 * Convites de jogo em memória.
 *
 * As mesmas regras do PostgreSQL: um convite pendente entre duas pessoas só
 * existe uma vez (em qualquer direcção), e a resposta só marca o que estava
 * pendente. O modo degradado da API corre com estas regras — o comportamento
 * é o mesmo, apenas a persistência difere.
 */
export class MemoryInvitesRepository implements InvitesRepository {
  private readonly rows = new Map<string, GameInviteRecord>();

  async listIncoming(userId: string): Promise<readonly GameInviteRecord[]> {
    return [...this.rows.values()]
      .filter((row) => row.toUserId === userId)
      .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
  }

  async listOutgoing(userId: string): Promise<readonly GameInviteRecord[]> {
    return [...this.rows.values()]
      .filter((row) => row.fromUserId === userId)
      .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
  }

  async create(input: NewGameInviteInput): Promise<GameInviteRecord | null> {
    // Um pendente entre os dois — em qualquer direcção — impede outro.
    const exists = [...this.rows.values()].some(
      (row) =>
        row.status === 'pending' &&
        ((row.fromUserId === input.fromUserId && row.toUserId === input.toUserId) ||
          (row.fromUserId === input.toUserId && row.toUserId === input.fromUserId)),
    );
    if (exists) {
      return null;
    }
    const record: GameInviteRecord = {
      id: input.id,
      fromUserId: input.fromUserId,
      toUserId: input.toUserId,
      gameId: input.gameId,
      gameTitle: input.gameTitle,
      status: 'pending',
      createdAt: new Date(),
      expiresAt: input.expiresAt,
      respondedAt: null,
    };
    this.rows.set(record.id, record);
    return record;
  }

  async respond(
    inviteId: string,
    status: 'accepted' | 'declined' | 'cancelled',
    now: Date,
  ): Promise<GameInviteRecord | null> {
    const row = this.rows.get(inviteId);
    if (row === undefined || row.status !== 'pending') {
      return null;
    }
    const updated: GameInviteRecord = { ...row, status, respondedAt: now };
    this.rows.set(inviteId, updated);
    return updated;
  }
}

/** Identificador de convite (reexportado para os testes). */
export { randomUUID };