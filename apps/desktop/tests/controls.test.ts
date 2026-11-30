import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalLibrary } from '../src/main/db.js';

/**
 * Controlos em jogo — o layout do jogo e a vigia da bateria.
 *
 * O que estes testes travam: o layout do jogo passa a valer quando o jogo
 * começa e **o que havia antes volta** quando ele acaba (o teclado do
 * utilizador não é nosso); um jogo sem layout guardado não mexe no teclado;
 * e a mudança que o utilizador faça a meio do jogo não é sobrescrita pelo
 * jogo — o que volta é o que havia no início.
 *
 * O `setxkbmap` e a bateria são sistemas reais: ficam com duplos de teste
 * (um teste não mexe no teclado de ninguém).
 */

const aplicados: string[] = [];
let layoutActual = 'br';

vi.mock('electron', () => ({
  Notification: class {
    show(): void {
      // notificação não faz nada no teste
    }
  },
}));

vi.mock('../src/main/kbd-layout.js', () => ({
  currentLayout: () => layoutActual,
  applyLayout: (layout: string) => {
    layoutActual = layout;
    aplicados.push(layout);
    return true;
  },
  listKeyboardLayouts: () => [],
}));

vi.mock('../src/main/battery.js', () => ({
  readBattery: () => null,
}));

/** Uma base local de teste (só o que os controlos usam). */
function bibliotecaFake(config: Record<string, string>): Pick<LocalLibrary, 'getSetting' | 'setSetting'> {
  return {
    getSetting: (gameKey, key) => config[`${gameKey}:${key}`] ?? null,
    setSetting: (gameKey, key, value) => {
      config[`${gameKey}:${key}`] = value;
    },
  };
}

beforeEach(async () => {
  aplicados.length = 0;
  layoutActual = 'br';
  vi.resetModules();
});

describe('o layout do jogo', () => {
  it('passa a valer quando o jogo começa — e o que havia volta quando acaba', async () => {
    const { aplicarLayoutDoJogo, reporLayoutDoJogo } = await import('../src/main/controls.js');
    const config: Record<string, string> = {};
    const biblioteca = bibliotecaFake(config);
    aplicarLayoutDoJogo(biblioteca, '/jogo/1');
    expect(aplicados).toEqual([]); // sem layout guardado, nada muda

    // O jogo guarda o layout americano.
    biblioteca.setSetting('/jogo/1', 'keyboard-layout', 'us');
    aplicarLayoutDoJogo(biblioteca, '/jogo/1');
    expect(layoutActual).toBe('us');
    // E ao fechar, volta o que havia no início.
    reporLayoutDoJogo();
    expect(layoutActual).toBe('br');
    // Repor duas vezes é seguro: a segunda não faz nada.
    reporLayoutDoJogo();
    expect(layoutActual).toBe('br');
    expect(aplicados).toEqual(['us', 'br']);
  });

  it('o que volta é o que havia no início, mesmo que o teclado mude a meio', async () => {
    const { aplicarLayoutDoJogo, reporLayoutDoJogo } = await import('../src/main/controls.js');
    const config: Record<string, string> = { '/jogo/1:keyboard-layout': 'us' };
    aplicarLayoutDoJogo(bibliotecaFake(config), '/jogo/1');
    expect(layoutActual).toBe('us');
    // O utilizador muda o teclado a meio do jogo: a mudança é dele.
    layoutActual = 'de';
    reporLayoutDoJogo();
    // O que volta é o do início — não o que o utilizador pôs a meio.
    expect(layoutActual).toBe('br');
  });

  it('a configuração do jogo grava-se e apaga-se', async () => {
    const { layoutOf, setLayoutOf } = await import('../src/main/controls.js');
    const config: Record<string, string> = {};
    const biblioteca = bibliotecaFake(config);
    expect(layoutOf(biblioteca, '/jogo/1')).toBeNull();
    setLayoutOf(biblioteca, '/jogo/1', ' us ');
    expect(layoutOf(biblioteca, '/jogo/1')).toBe('us');
    setLayoutOf(biblioteca, '/jogo/1', null);
    expect(layoutOf(biblioteca, '/jogo/1')).toBe('');
  });
});

describe('a vigia da bateria', () => {
  it('sem bateria na máquina, a vigia não inventa nem avisa', async () => {
    const { iniciarVigiaBateria, pararVigiaBateria } = await import('../src/main/controls.js');
    // O duplo de teste devolve `null` (um desktop): nada rebenta.
    iniciarVigiaBateria('R.E.P.O.');
    pararVigiaBateria();
    expect(aplicados).toEqual([]);
  });
});