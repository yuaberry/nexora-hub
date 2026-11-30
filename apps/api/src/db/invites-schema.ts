import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * Esquema dos convites de jogo.
 *
 * Um convite aponta para um jogo (a chave externa da biblioteca) e tem
 * validade: passado o prazo, a leitura deriva `expired` — a regra é do
 * domínio (`@nexora/core/social/invites`), e a base guarda o que foi
 * gravado. Como nos pedidos de amizade, a resposta marca o estado e o
 * momento; nada é apagado.
 */

/** Convites de jogo. */
export const gameInvites = pgTable('game_invites', {
  id: uuid('id').primaryKey().defaultRandom(),
  fromUserId: uuid('from_user_id').notNull(),
  toUserId: uuid('to_user_id').notNull(),
  /** A chave externa do jogo na biblioteca de quem joga. */
  gameId: text('game_id').notNull(),
  /** O título do jogo (para quem recebe ler sem abrir o jogo). */
  gameTitle: text('game_title').notNull(),
  /** `pending`, `accepted`, `declined` ou `cancelled`. */
  status: text('status').notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  /** ISO-8601 UTC em que o convite deixa de valer. */
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  respondedAt: timestamp('responded_at', { withTimezone: true }),
});