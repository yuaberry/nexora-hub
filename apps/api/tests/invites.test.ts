import { describe, expect, it } from 'vitest';
import { buildTestApp, authHeader } from './helpers.js';
import { registerUser, TEST_PASSWORD } from './fixtures.js';

/**
 * Convites de jogo — o contrato social.
 *
 * O que estes testes travam: só amigos recebem convite, entre dois só há um
 * pendente, quem recebeu responde (aceitar ou recusar) e quem enviou apenas
 * cancela — e um convite que não existe não se responde.
 */

/** App e repositórios partilhados por todos os utilizadores do teste. */
interface World {
  readonly app: Awaited<ReturnType<typeof buildTestApp>>['app'];
  readonly email: (label: string) => string;
}

async function world(): Promise<World> {
  const built = await buildTestApp();
  const stamp = Date.now();
  let counter = 0;
  return { ...built, email: (label: string) => `invite-${stamp}-${counter++}-${label}@nexora.local` };
}

/** Cria um utilizador e devolve o token e o id. */
async function conta(
  w: World,
  label: string,
): Promise<{ token: string; userId: string; email: string }> {
  const created = await registerUser(w.app, w.email(label), TEST_PASSWORD, label);
  return { token: created.accessToken, userId: created.userId, email: created.email };
}

/** Torna `amigo` amigo de `eu` (pedido + aceitação). */
async function tornarAmigos(w: World, eu: string, amigoEmail: string, amigoToken: string): Promise<void> {
  const pedido = await w.app.inject({
    method: 'POST', url: '/api/v1/friends', payload: { email: amigoEmail }, headers: authHeader(eu),
  });
  expect(pedido.statusCode).toBe(201);
  const requestId = (pedido.json() as { id: string }).id;
  const aceite = await w.app.inject({
    method: 'POST', url: `/api/v1/friends/requests/${requestId}/accept`, headers: authHeader(amigoToken),
  });
  expect(aceite.statusCode).toBe(200);
}

/** Convida um amigo para um jogo e devolve o id do convite. */
async function convidar(
  w: World,
  token: string,
  amigoId: string,
  gameId = 'jogo-1',
  gameTitle = 'R.E.P.O.',
): Promise<{ status: number; id: string }> {
  const response = await w.app.inject({
    method: 'POST', url: `/api/v1/friends/${amigoId}/invites`,
    payload: { gameId, gameTitle }, headers: authHeader(token),
  });
  return { status: response.statusCode, id: (response.json() as { id?: string }).id ?? '' };
}

/** Lê os convites de um utilizador. */
async function convites(
  w: World,
  token: string,
): Promise<{ incoming: Invite[]; outgoing: Invite[] }> {
  const response = await w.app.inject({ method: 'GET', url: '/api/v1/invites', headers: authHeader(token) });
  return response.json() as { incoming: Invite[]; outgoing: Invite[] };
}

interface Invite {
  id: string;
  from: string;
  to: string;
  gameId: string;
  gameTitle: string;
  displayName: string | null;
  status: string;
  expiresAt: string;
}

/** Responde a um convite. */
async function responder(w: World, token: string, inviteId: string, acao: string): Promise<number> {
  const response = await w.app.inject({
    method: 'POST', url: `/api/v1/invites/${inviteId}/${acao}`, headers: authHeader(token),
  });
  return response.statusCode;
}

describe('convites de jogo', () => {
  it('convida um amigo e o convite chega ao outro lado', async () => {
    const w = await world();
    const eu = await conta(w, 'eu');
    const amigo = await conta(w, 'amigo');
    await tornarAmigos(w, eu.token, amigo.email, amigo.token);
    const criado = await convidar(w, eu.token, amigo.userId);

    expect(criado.status).toBe(201);
    const dele = await convites(w, amigo.token);
    expect(dele.incoming).toHaveLength(1);
    expect(dele.incoming[0]).toMatchObject({ id: criado.id, gameTitle: 'R.E.P.O.', status: 'pending' });
    expect(dele.outgoing).toHaveLength(0);

    const meus = await convites(w, eu.token);
    expect(meus.outgoing).toHaveLength(1);
    expect(meus.incoming).toHaveLength(0);
  });

  it('quem recebeu aceita — e um convite respondido não se volta a responder', async () => {
    const w = await world();
    const eu = await conta(w, 'eu');
    const amigo = await conta(w, 'amigo');
    await tornarAmigos(w, eu.token, amigo.email, amigo.token);
    const criado = await convidar(w, eu.token, amigo.userId);

    expect(await responder(w, amigo.token, criado.id, 'accept')).toBe(200);
    expect(await responder(w, amigo.token, criado.id, 'decline')).toBe(409);
  });

  it('quem recebeu recusa', async () => {
    const w = await world();
    const eu = await conta(w, 'eu');
    const amigo = await conta(w, 'amigo');
    await tornarAmigos(w, eu.token, amigo.email, amigo.token);
    const criado = await convidar(w, eu.token, amigo.userId);

    expect(await responder(w, amigo.token, criado.id, 'decline')).toBe(200);
    const dele = await convites(w, amigo.token);
    expect(dele.incoming[0]?.status).toBe('declined');
  });

  it('recusa um estranho — só amigos recebem convite', async () => {
    const w = await world();
    const eu = await conta(w, 'eu');
    const estranho = await conta(w, 'estranho');
    expect((await convidar(w, eu.token, estranho.userId)).status).toBe(403);
  });

  it('recusa convidar a si mesmo', async () => {
    const w = await world();
    const eu = await conta(w, 'eu');
    expect((await convidar(w, eu.token, eu.userId)).status).toBe(400);
  });

  it('um convite pendente impede um segundo entre os mesmos dois', async () => {
    const w = await world();
    const eu = await conta(w, 'eu');
    const amigo = await conta(w, 'amigo');
    await tornarAmigos(w, eu.token, amigo.email, amigo.token);
    await convidar(w, eu.token, amigo.userId);
    expect((await convidar(w, eu.token, amigo.userId, 'jogo-2', 'Outro jogo')).status).toBe(409);
  });

  it('quem enviou cancela; quem recebeu não pode', async () => {
    const w = await world();
    const eu = await conta(w, 'eu');
    const amigo = await conta(w, 'amigo');
    await tornarAmigos(w, eu.token, amigo.email, amigo.token);
    const criado = await convidar(w, eu.token, amigo.userId);

    expect(await responder(w, amigo.token, criado.id, 'cancel')).toBe(403);
    expect(await responder(w, eu.token, criado.id, 'cancel')).toBe(200);
  });

  it('um convite que não existe não se responde', async () => {
    const w = await world();
    const eu = await conta(w, 'eu');
    expect(await responder(w, eu.token, '00000000-0000-0000-0000-000000000000', 'accept')).toBe(404);
  });
});