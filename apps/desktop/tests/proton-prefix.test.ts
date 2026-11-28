import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  ensureProtonPrefix,
  markPrefixReady,
  prepareProtonPrefix,
  prefixState,
} from '../src/main/proton.js';

/**
 * Prefixos do launcher — construir, confirmar e reconstruir.
 *
 * O que estes testes travam: um prefixo que existe mas nunca foi confirmado é
 * **reconstruído** (ficou a meio de uma construção e o jogo morreria com ele);
 * um prefixo confirmado é mantido; e confirmar escreve o marcador. A pasta da
 * loja nunca é tocada por nada disto — estes testes usam pastas temporárias.
 */
describe('prefixos do launcher', () => {
  it('um prefixo que não existe fica criado e por confirmar', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexora-prefixo-'));
    const prefixo = join(dir, 'pfx');
    expect(prefixState(prefixo)).toBe('missing');
    expect(prepareProtonPrefix(prefixo)).toBe('missing');
    expect(existsSync(prefixo)).toBe(true);
    expect(prefixState(prefixo)).toBe('broken');
    rmSync(dir, { recursive: true, force: true });
  });

  it('um prefixo por confirmar é reconstruído', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexora-prefixo-'));
    const prefixo = join(dir, 'pfx');
    mkdirSync(prefixo, { recursive: true });
    // Um ficheiro qualquer dentro: um prefixo a meio da construção.
    writeFileSync(join(prefixo, 'pfx.lock'), '', 'utf8');
    expect(prefixState(prefixo)).toBe('broken');
    prepareProtonPrefix(prefixo);
    // Reconstruído: o conteúdo antigo (interrompido) já não está lá.
    expect(existsSync(join(prefixo, 'pfx.lock'))).toBe(false);
    expect(prefixState(prefixo)).toBe('broken');
    rmSync(dir, { recursive: true, force: true });
  });

  it('um prefixo confirmado é mantido e não é reconstruído', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexora-prefixo-'));
    const prefixo = join(dir, 'pfx');
    ensureProtonPrefix(prefixo);
    writeFileSync(join(prefixo, 'marca-do-jogador'), 'progresso', 'utf8');
    markPrefixReady(prefixo);
    expect(prefixState(prefixo)).toBe('ready');
    expect(prepareProtonPrefix(prefixo)).toBe('ready');
    expect(existsSync(join(prefixo, 'marca-do-jogador'))).toBe(true);
    rmSync(dir, { recursive: true, force: true });
  });
});
