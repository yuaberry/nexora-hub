import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SaveWatcher } from '../src/main/save-watch.js';

/**
 * Vigia dos saves — o save do jogo a aparecer sozinho.
 *
 * Os testes correm pastas e ficheiros reais: a promessa é que uma mudança
 * na pasta cria um snapshot com o rótulo automático e que a ausência de
 * mudança não cria nenhum.
 */
describe('SaveWatcher', () => {
  it('arquiva quando a pasta muda — e só quando muda', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexora-watch-'));
    const pasta = join(dir, 'saves');
    mkdirSync(pasta, { recursive: true });
    // Um save já existente: a primeira volta regista, não arquiva.
    writeFileSync(join(pasta, 'user1.dat'), 'progresso inicial');

    const criados: string[] = [];
    const vigilante = new SaveWatcher(
      {
        games: () => [{ gameKey: 'jogo', title: 'Jogo de Teste', savePath: pasta }],
        saves: {
          create: async (gameKey: string, label: string, _savePath: string) => {
            criados.push(label);
            return { ok: true as const, record: { id: 'x', gameId: gameKey, label, createdAt: 'agora', path: pasta, sizeBytes: 0, checksum: 'x', revision: 1 } };
          },
        },
        autoLabel: 'Save automático',
      },
      120,
    );
    vigilante.start();

    // Sem mudança: nada é arquivado.
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(criados).toEqual([]);

    // O "jogo" salva: um ficheiro novo na pasta.
    writeFileSync(join(pasta, 'user2.dat'), 'novo save');
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(criados).toHaveLength(1);
    expect(criados[0]).toBe('Save automático');

    vigilante.stop();
    rmSync(dir, { recursive: true, force: true });
  });

  it('a pasta vazia não é vigiada', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexora-watch-vazia-'));
    const criados: string[] = [];
    const vigilante = new SaveWatcher(
      {
        games: () => [{ gameKey: 'jogo', title: 'Jogo', savePath: join(dir, 'nao-existe') }],
        saves: {
          create: async (gameKey: string, label: string, _savePath: string) => {
            criados.push(label);
            return { ok: true as const, record: { id: 'x', gameId: gameKey, label, createdAt: 'agora', path: 'x', sizeBytes: 0, checksum: 'x', revision: 1 } };
          },
        },
        autoLabel: 'Save automático',
      },
      120,
    );
    vigilante.start();
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(criados).toEqual([]);
    vigilante.stop();
    rmSync(dir, { recursive: true, force: true });
  });
});