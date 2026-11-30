import { describe, expect, it } from 'vitest';
import {
  AXIS_DEADZONE,
  axisActive,
  defaultBindings,
  defaultRemapConfig,
  keyActions,
  mergeRemapConfig,
} from '../src/controls/remap.js';

/**
 * Remap do comando — o comando a falar a língua do teclado.
 *
 * O que estes testes travam: um eixo tem zona morta (um valor ao centro não
 * conta), um eixo tem dois sentidos (para a esquerda é uma tecla, para a
 * direita é outra, e voltar ao centro larga a tecla), um botão mantido mantém
 * a tecla, e a configuração do utilizador vale — mas uma configuração vazia
 * cai nas ligações de origem.
 */

describe('as ligações de origem', () => {
  it('cobrem o movimento e a acção', () => {
    const bindings = defaultBindings();
    expect(bindings.length).toBeGreaterThan(10);
    // O manípulo esquerdo são quatro teclas (WASD).
    expect(bindings.filter((row) => row.kind === 'axis')).toHaveLength(4);
    // O A do comando é o espaço (o botão 304).
    expect(bindings.find((row) => row.code === 304 && row.kind === 'button')?.key).toBe(57);
  });

  it('a configuração por omissão vem ligada', () => {
    expect(defaultRemapConfig().enabled).toBe(true);
  });
});

describe('a zona morta do eixo', () => {
  it('um valor ao centro não conta', () => {
    expect(axisActive(0, -1)).toBe(false);
    expect(axisActive(0, 1)).toBe(false);
    expect(axisActive(AXIS_DEADZONE, 1)).toBe(false);
    expect(axisActive(-AXIS_DEADZONE, -1)).toBe(false);
  });

  it('um valor para lá da zona morta conta, no sentido certo', () => {
    expect(axisActive(20_000, 1)).toBe(true);
    expect(axisActive(20_000, -1)).toBe(false);
    expect(axisActive(-20_000, -1)).toBe(true);
  });
});

describe('as acções de teclado', () => {
  const config = defaultRemapConfig();

  it('um botão premido carrega a tecla; largado, solta-a', () => {
    expect(keyActions(config, { code: 304, kind: 'button', value: 1 })).toEqual([{ key: 57, down: true }]);
    expect(keyActions(config, { code: 304, kind: 'button', value: 0 })).toEqual([{ key: 57, down: false }]);
  });

  it('um eixo dá teclas diferentes em cada sentido', () => {
    const esquerda = keyActions(config, { code: 0, kind: 'axis', value: -20_000 });
    expect(esquerda.find((row) => row.down === true)?.key).toBe(30);
    const direita = keyActions(config, { code: 0, kind: 'axis', value: 20_000 });
    expect(direita.find((row) => row.down === true)?.key).toBe(32);
  });

  it('o eixo que volta ao centro solta a tecla que estava carregada', () => {
    // O centro dá as duas em cima: a que estava carregada sobe, a outra
    // continua como estava.
    const centro = keyActions(config, { code: 1, kind: 'axis', value: 0 });
    expect(centro.every((row) => row.down === false)).toBe(true);
    expect(centro.map((row) => row.key)).toEqual([17, 31]);
    // E um valor ao centro, mas com deriva dentro da zona morta: o mesmo.
    expect(keyActions(config, { code: 1, kind: 'axis', value: 100 }).every((row) => row.down === false)).toBe(true);
  });

  it('um código não ligado não faz nada', () => {
    expect(keyActions(config, { code: 999, kind: 'button', value: 1 })).toEqual([]);
    expect(keyActions(config, { code: 5, kind: 'axis', value: 20_000 })).toEqual([]);
  });

  it('o d-pad do comando são teclas de seta', () => {
    expect(keyActions(config, { code: 544, kind: 'button', value: 1 })).toEqual([{ key: 103, down: true }]);
    expect(keyActions(config, { code: 547, kind: 'button', value: 1 })).toEqual([{ key: 106, down: true }]);
  });
});

describe('a configuração do utilizador', () => {
  it('as teclas novas entram', () => {
    const config = mergeRemapConfig({ enabled: true, bindings: [{ code: 304, kind: 'button', key: 28 }] });
    expect(keyActions(config, { code: 304, kind: 'button', value: 1 })).toEqual([{ key: 28, down: true }]);
  });

  it('pode desligar o remap', () => {
    const config = mergeRemapConfig({ enabled: false, bindings: defaultBindings() });
    expect(config.enabled).toBe(false);
  });

  it('uma configuração vazia cai nas ligações de origem', () => {
    expect(mergeRemapConfig({ enabled: true, bindings: [] }).bindings).toHaveLength(16);
    expect(mergeRemapConfig(null).bindings).toHaveLength(16);
    expect(mergeRemapConfig({}).enabled).toBe(true);
  });

  it('ligações inválidas são deixadas fora', () => {
    const config = mergeRemapConfig({
      enabled: true,
      bindings: [
        { code: 304, kind: 'button', key: 57 },
        { code: 'x', kind: 'button', key: 57 } as unknown as { readonly code: number; readonly kind: 'button'; readonly key: number },
        { code: 0, kind: 'axis', key: 30 } as unknown as { readonly code: number; readonly kind: 'axis'; readonly key: number },
      ],
    });
    expect(config.bindings).toHaveLength(1);
    expect(config.bindings[0]?.key).toBe(57);
  });
});