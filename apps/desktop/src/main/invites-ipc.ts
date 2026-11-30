/**
 * IPC dos convites de jogo — *"vem jogar comigo"*.
 *
 * O mesmo desenho dos outros canais: o token vem do renderer, é
 * reencaminhado à API e esquecido. As regras (só amigos, validade, quem
 * responde) são do servidor — aqui só passa o pedido e a resposta, com os
 * argumentos validados porque o renderer é entrada externa.
 */

import { ipcMain } from 'electron';
import { DEFAULT_API_BASE_URL } from './config.js';
import type { GameInviteView, InvitesListView, SocialWriteResult } from '../shared/preload-api.js';

/** Resposta crua de uma chamada à API. */
type ApiPayload = Record<string, unknown> & { error?: { message?: string } };

/** Resultado de uma chamada à API. */
type ApiOutcome =
  | { readonly ok: true; readonly payload: ApiPayload }
  | { readonly ok: false; readonly message: string };

/**
 * Chamada autenticada à API, com o token da sessão do renderer.
 *
 * O token **nunca** é guardado: recebido, usado no cabeçalho, esquecido.
 */
async function apiCall(
  method: 'GET' | 'POST',
  path: string,
  token: unknown,
  body?: Record<string, unknown>,
): Promise<ApiOutcome> {
  if (typeof token !== 'string' || token === '') {
    return { ok: false, message: 'Sessão obrigatória.' };
  }
  try {
    const response = await fetch(`${DEFAULT_API_BASE_URL}${path}`, {
      method,
      headers: {
        accept: 'application/json',
        authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    const payload = (text === '' ? {} : JSON.parse(text)) as ApiPayload;
    if (!response.ok) {
      return { ok: false, message: payload.error?.message ?? 'Pedido recusado.' };
    }
    return { ok: true, payload };
  } catch {
    return { ok: false, message: 'A API está inacessível.' };
  }
}

/** Converte uma vista da API na vista do renderer (`outro` = o campo do outro lado). */
function toInviteView(row: unknown, outro: 'from' | 'to'): GameInviteView | null {
  if (typeof row !== 'object' || row === null) {
    return null;
  }
  const invite = row as Record<string, unknown>;
  const id = invite['id'];
  const from = invite['from'];
  const to = invite['to'];
  if (typeof id !== 'string' || typeof from !== 'string' || typeof to !== 'string') {
    return null;
  }
  const status = invite['status'];
  return {
    id,
    // O outro lado: quem enviou (nos recebidos) ou para quem foi (nos enviados).
    userId: outro === 'from' ? from : to,
    displayName: typeof invite['displayName'] === 'string' ? (invite['displayName'] as string) : null,
    gameId: typeof invite['gameId'] === 'string' ? (invite['gameId'] as string) : '',
    gameTitle: typeof invite['gameTitle'] === 'string' ? (invite['gameTitle'] as string) : '',
    status:
      status === 'pending' || status === 'accepted' || status === 'declined' || status === 'cancelled' || status === 'expired'
        ? status
        : 'pending',
    createdAt: typeof invite['createdAt'] === 'string' ? (invite['createdAt'] as string) : '',
    expiresAt: typeof invite['expiresAt'] === 'string' ? (invite['expiresAt'] as string) : '',
  };
}

/** Regista os canais dos convites. */
export function registerInvitesIpc(): void {
  ipcMain.handle('invites:list', async (_event, token: unknown): Promise<InvitesListView> => {
    const outcome = await apiCall('GET', '/api/v1/invites', token);
    if (!outcome.ok) {
      return { ok: false, message: outcome.message };
    }
    const payload = outcome.payload;
    const incoming = Array.isArray(payload['incoming']) ? payload['incoming'] : [];
    const outgoing = Array.isArray(payload['outgoing']) ? payload['outgoing'] : [];
    return {
      ok: true,
      incoming: incoming.map((row) => toInviteView(row, 'from')).filter((row): row is GameInviteView => row !== null),
      outgoing: outgoing.map((row) => toInviteView(row, 'to')).filter((row): row is GameInviteView => row !== null),
      ttlSeconds: typeof payload['ttlSeconds'] === 'number' ? (payload['ttlSeconds'] as number) : undefined,
    };
  });

  ipcMain.handle(
    'invites:send',
    async (
      _event,
      friendId: unknown,
      gameId: unknown,
      gameTitle: unknown,
      token: unknown,
    ): Promise<SocialWriteResult> => {
      if (typeof friendId !== 'string' || friendId === '') {
        return { ok: false, message: 'Amigo inválido.' };
      }
      if (typeof gameId !== 'string' || gameId.trim() === '') {
        return { ok: false, message: 'Jogo inválido.' };
      }
      if (typeof gameTitle !== 'string' || gameTitle.trim() === '') {
        return { ok: false, message: 'Título do jogo inválido.' };
      }
      const outcome = await apiCall('POST', `/api/v1/friends/${encodeURIComponent(friendId)}/invites`, token, {
        gameId,
        gameTitle: gameTitle.trim(),
      });
      if (!outcome.ok) {
        return { ok: false, message: outcome.message };
      }
      return { ok: true, status: 'pending' };
    },
  );

  ipcMain.handle(
    'invites:respond',
    async (_event, inviteId: unknown, action: unknown, token: unknown): Promise<SocialWriteResult> => {
      if (typeof inviteId !== 'string' || inviteId === '') {
        return { ok: false, message: 'Convite inválido.' };
      }
      if (action !== 'accept' && action !== 'decline' && action !== 'cancel') {
        return { ok: false, message: 'Acção inválida.' };
      }
      const outcome = await apiCall('POST', `/api/v1/invites/${encodeURIComponent(inviteId)}/${action}`, token);
      if (!outcome.ok) {
        return { ok: false, message: outcome.message };
      }
      return {
        ok: true,
        status: typeof outcome.payload['status'] === 'string' ? (outcome.payload['status'] as string) : undefined,
      };
    },
  );
}