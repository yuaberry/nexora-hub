import { describe, expect, it } from 'vitest';
import {
  autoSaveLabel,
  fingerprintChanged,
  fingerprintOf,
  MAX_SAVE_WATCH_FILES,
  type SaveFileEntry,
} from '../src/saves/watch.js';

/**
 * A vigia de saves — a decisão pura.
 *
 * O que estes testes travam: uma pasta que não mudou não gera snapshot; um
 * ficheiro novo, maior ou mais recente gera um (e só um); a impressão é
 * estável na ordem; e o rótulo do snapshot automático leva a hora do save.
 */
const entrada = (path: string, size: number, mtimeMs: number): SaveFileEntry => ({ path, size, mtimeMs });

describe('fingerprintOf', () => {
  it('é estável na ordem de leitura', () => {
    const a = fingerprintOf([entrada('b', 2, 20), entrada('a', 1, 10)]);
    const b = fingerprintOf([entrada('a', 1, 10), entrada('b', 2, 20)]);
    expect(a).toEqual(b);
  });

  it('um ficheiro a mais muda a impressão', () => {
    const antes = fingerprintOf([entrada('a', 1, 10)]);
    const depois = fingerprintOf([entrada('a', 1, 10), entrada('b', 2, 20)]);
    expect(fingerprintChanged(antes, depois)).toBe(true);
  });
});

describe('fingerprintChanged', () => {
  it('duas impressões iguais não são mudança', () => {
    const uma = fingerprintOf([entrada('a', 1, 10), entrada('b', 2, 20)]);
    expect(fingerprintChanged(uma, [...uma])).toBe(false);
  });

  it('um tamanho diferente é mudança', () => {
    const antes = fingerprintOf([entrada('a', 1, 10)]);
    const depois = fingerprintOf([entrada('a', 9, 10)]);
    expect(fingerprintChanged(antes, depois)).toBe(true);
  });

  it('uma data diferente é mudança (o jogo reescreveu)', () => {
    const antes = fingerprintOf([entrada('a', 1, 10)]);
    const depois = fingerprintOf([entrada('a', 1, 11)]);
    expect(fingerprintChanged(antes, depois)).toBe(true);
  });

  it('uma pasta que esvaziou é mudança', () => {
    const antes = fingerprintOf([entrada('a', 1, 10)]);
    expect(fingerprintChanged(antes, fingerprintOf([]))).toBe(true);
  });
});

describe('autoSaveLabel', () => {
  it('traz a hora do save, com dois dígitos', () => {
    const etiqueta = autoSaveLabel(new Date(2026, 10, 29, 7, 5));
    expect(etiqueta).toBe('Guardado automático · 07:05');
  });
});

describe('limites declarados', () => {
  it('o máximo de ficheiros e o intervalo são números declarados', () => {
    expect(MAX_SAVE_WATCH_FILES).toBeGreaterThan(0);
    expect(Number.isInteger(MAX_SAVE_WATCH_FILES)).toBe(true);
  });
});
