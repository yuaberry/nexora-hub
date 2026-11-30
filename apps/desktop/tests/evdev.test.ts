import { describe, expect, it } from 'vitest';
import { EV_ABS, EV_KEY, EvdevReader, gamepadFromCapabilities, listInputDevices, parseCapabilities } from '../src/main/evdev.js';

/**
 * evdev — a leitura dos dispositivos de entrada.
 *
 * O que estes testes travam: o parsing das capacidades do kernel (hex para
 * códigos) e a distinção entre um comando de jogo e um rato — porque um rato
 * também tem botões e eixos, e ligar o remap ao rato seria absurdo. A
 * leitura em si prova-se contra os dispositivos **reais** desta máquina.
 */

describe('as capacidades do kernel', () => {
  it('lê o bitmap hexagonal do kernel', () => {
    // EV_KEY(1) + EV_ABS(3) = 0b1010 = 0xa
    expect(parseCapabilities('a')).toEqual([1, 3]);
    expect(parseCapabilities('1b')).toEqual([0, 1, 3, 4]);
  });

  it('um bitmap vazio não dá códigos', () => {
    expect(parseCapabilities('')).toEqual([]);
    expect(parseCapabilities('0')).toEqual([]);
  });

  it('um texto que não é hexadecimal não dá códigos', () => {
    expect(parseCapabilities('zz')).toEqual([]);
  });
});

describe('o que é um comando de jogo', () => {
  const botoes = [272, 304, 305, 307, 308, 310, 311, 314, 315, 316];

  it('os botões do padrão e o manípulo esquerdo', () => {
    expect(gamepadFromCapabilities(botoes, [0, 1, 2, 5])).toBe(true);
  });

  it('um rato: botões do padrão, mas sem o manípulo', () => {
    // O rato declara ABS_MISC (40), não o manípulo esquerdo.
    expect(gamepadFromCapabilities(botoes, [40])).toBe(false);
  });

  it('um controlo de multimédia: eixos de volume, sem o manípulo', () => {
    // Os botões do volume do portátil: assinatura completa, mas os eixos são
    // o ABS_VOLUME (32).
    expect(gamepadFromCapabilities(botoes, [32])).toBe(false);
  });

  it('o manípulo sem os botões do padrão não chega', () => {
    const rato = [272, 273, 274, 275];
    expect(gamepadFromCapabilities(rato, [0, 1])).toBe(false);
  });
});

describe('os dispositivos reais desta máquina', () => {
  it('o kernel expõe dispositivos e nenhum rato passa por comando', () => {
    const devices = listInputDevices();
    expect(devices.length).toBeGreaterThan(0);
    // Há sempre um teclado ou um rato nesta máquina; nenhum é comando (hoje).
    expect(devices.filter((device) => device.looksLikeGamepad)).toEqual([]);
    // Todos têm nome — o kernel sabe o que são.
    expect(devices.every((device) => device.name.length > 0)).toBe(true);
  });
});

describe('a leitura', () => {
  it('um dispositivo real: lê quando pode, e não rebenta quando não pode', () => {
    const devices = listInputDevices();
    expect(devices.length).toBeGreaterThan(0);
    const path = devices[0]?.path ?? '/dev/input/event0';
    const reader = new EvdevReader(path);
    if (reader.open) {
      // Sem nada premido, a leitura é vazia — e não um erro.
      const eventos = reader.read();
      expect(Array.isArray(eventos)).toBe(true);
      for (const evento of eventos) {
        expect([EV_KEY, EV_ABS]).toContain(evento.type);
        expect(Number.isInteger(evento.code)).toBe(true);
        expect(Number.isInteger(evento.value)).toBe(true);
      }
      reader.close();
      expect(reader.open).toBe(false);
    } else {
      // Sem permissão (a conta não está no grupo `input`): o leitor fica
      // mudo, e a interface diz "sem leitura" — não inventa botões.
      expect(reader.read()).toEqual([]);
      expect(reader.open).toBe(false);
    }
  });
  it('um caminho que não existe não abre', () => {
    const reader = new EvdevReader('/dev/input/event-nao-existe');
    expect(reader.open).toBe(false);
    expect(reader.read()).toEqual([]);
  });
});