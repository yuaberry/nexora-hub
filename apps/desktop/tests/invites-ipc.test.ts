import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * IPC dos convites — a fronteira de confiança.
 *
 * O renderer é entrada externa: estes testes travam a validação dos
 * argumentos (um convite sem jogo não se envia, uma acção desconhecida não
 * passa) e a tradução da resposta da API na vista do renderer — incluindo
 * quem é o "outro lado" em cada lista.
 */

/** Canais registados pelo módulo (o `ipcMain` é um duplo de teste). */
const handlers = new Map<string, (...args: readonly unknown[]) => Promise<unknown>>();

vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, fn: (...args: readonly unknown[]) => Promise<unknown>) => {
      handlers.set(channel, fn);
    },
  },
}));

/** Token de sessão válido para os testes. */
const TOKEN = 'token-de-teste';

/** Resposta que a API devolve (o `fetch` é um duplo de teste). */
function stubFetch(payload: unknown, status = 200): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: status >= 200 && status < 300,
      status,
      text: async () => JSON.stringify(payload),
    })),
  );
}

/** Corre um canal registado (o primeiro argumento é o evento do IPC). */
async function run(channel: string, ...args: readonly unknown[]): Promise<unknown> {
  const handler = handlers.get(channel);
  if (handler === undefined) {
    throw new Error(`canal não registado: ${channel}`);
  }
  return handler({}, ...args);
}

beforeEach(async () => {
  handlers.clear();
  vi.unstubAllGlobals();
  vi.resetModules();
  const modulo = await import('../src/main/invites-ipc.js');
  modulo.registerInvitesIpc();
});

describe('validação dos argumentos', () => {
  it('recusa um convite sem jogo', async () => {
    const result = await run('invites:send', 'amigo', '  ', 'R.E.P.O.', TOKEN);
    expect(result).toEqual({ ok: false, message: 'Jogo inválido.' });
  });

  it('recusa um convite sem amigo', async () => {
    const result = await run('invites:send', '', 'jogo-1', 'R.E.P.O.', TOKEN);
    expect(result).toEqual({ ok: false, message: 'Amigo inválido.' });
  });

  it('recusa uma acção desconhecida', async () => {
    const result = await run('invites:respond', 'convite-1', 'beijar', TOKEN);
    expect(result).toEqual({ ok: false, message: 'Acção inválida.' });
  });

  it('recusa sem sessão', async () => {
    const result = await run('invites:list', null);
    expect(result).toEqual({ ok: false, message: 'Sessão obrigatória.' });
  });
});

describe('a resposta da API na vista do renderer', () => {
  it('um convite recebido mostra quem convidou', async () => {
    stubFetch({
      incoming: [
        {
          id: 'c1',
          from: 'amigo-1',
          to: 'eu',
          gameId: '/home/eu/jogo',
          gameTitle: 'R.E.P.O.',
          displayName: 'Amiga',
          status: 'pending',
          createdAt: '2026-01-01T10:00:00.000Z',
          expiresAt: '2026-01-01T10:05:00.000Z',
        },
      ],
      outgoing: [],
      ttlSeconds: 300,
    });
    const result = (await run('invites:list', TOKEN)) as {
      ok: boolean;
      incoming: { userId: string; displayName: string | null; gameTitle: string; status: string }[];
      outgoing: unknown[];
    };
    expect(result.ok).toBe(true);
    expect(result.incoming).toHaveLength(1);
    // Nos recebidos, o outro lado é quem enviou.
    expect(result.incoming[0]?.userId).toBe('amigo-1');
    expect(result.incoming[0]?.displayName).toBe('Amiga');
    expect(result.incoming[0]?.gameTitle).toBe('R.E.P.O.');
    expect(result.outgoing).toHaveLength(0);
  });

  it('um convite enviado mostra para quem foi', async () => {
    stubFetch({
      incoming: [],
      outgoing: [
        {
          id: 'c2',
          from: 'eu',
          to: 'amigo-2',
          gameId: '/home/eu/jogo',
          gameTitle: 'Hollow Knight',
          displayName: 'Amigo',
          status: 'pending',
          createdAt: '2026-01-01T10:00:00.000Z',
          expiresAt: '2026-01-01T10:05:00.000Z',
        },
      ],
    });
    const result = (await run('invites:list', TOKEN)) as {
      incoming: unknown[];
      outgoing: { userId: string }[];
    };
    expect(result.outgoing).toHaveLength(1);
    // Nos enviados, o outro lado é quem recebeu.
    expect(result.outgoing[0]?.userId).toBe('amigo-2');
  });

  it('um convite aceito devolve o jogo pelo launcher abrir', async () => {
    stubFetch({ status: 'accepted', gameId: '/home/eu/jogo', gameTitle: 'R.E.P.O.' });
    const result = await run('invites:respond', 'convite-1', 'accept', TOKEN);
    expect(result).toEqual({ ok: true, status: 'accepted' });
  });
});