import { describe, expect, it } from 'vitest';
import {
  idleSnapshot,
  newCommands,
  pressedCommands,
  snapshotOf,
  STICK_DEADZONE,
  type GamepadSnapshot,
} from '../src/gamepad.js';

/**
 * Comando de jogo — a tradução pura.
 *
 * O que estes testes travam: o manípulo e o d-pad são a mesma coisa (os
 * dois movem), um manípulo à deriva dentro da zona morta não move nada, e
 * um botão **mantido** é um comando só — o sofá não corre com quem carrega.
 */

/** Um snapshot com botões dados (o d-pad e o A/B). */
function comBotoes(indices: readonly number[], axes = { x: 0, y: 0 }): GamepadSnapshot {
  const buttons: boolean[] = [];
  for (const index of indices) {
    buttons[index] = true;
  }
  return { buttons, axes };
}

describe('os comandos de um estado', () => {
  it('o A confirma e o B volta', () => {
    expect(pressedCommands(comBotoes([0]))).toEqual(['confirm']);
    expect(pressedCommands(comBotoes([1]))).toEqual(['back']);
  });

  it('o d-pad move nas quatro direcções', () => {
    expect(pressedCommands(comBotoes([14]))).toEqual(['left']);
    expect(pressedCommands(comBotoes([15]))).toEqual(['right']);
    expect(pressedCommands(comBotoes([12]))).toEqual(['up']);
    expect(pressedCommands(comBotoes([13]))).toEqual(['down']);
  });

  it('o manípulo move como o d-pad', () => {
    expect(pressedCommands({ buttons: [], axes: { x: -0.9, y: 0 } })).toEqual(['left']);
    expect(pressedCommands({ buttons: [], axes: { x: 0.9, y: 0 } })).toEqual(['right']);
    expect(pressedCommands({ buttons: [], axes: { x: 0, y: -0.9 } })).toEqual(['up']);
    expect(pressedCommands({ buttons: [], axes: { x: 0, y: 0.9 } })).toEqual(['down']);
  });

  it('um manípulo à deriva dentro da zona morta não move nada', () => {
    expect(pressedCommands({ buttons: [], axes: { x: STICK_DEADZONE - 0.05, y: 0 } })).toEqual([]);
    expect(pressedCommands({ buttons: [], axes: { x: 0, y: -(STICK_DEADZONE - 0.05) } })).toEqual([]);
    // Mesmo a direito: na fronteira, não passa.
    expect(pressedCommands({ buttons: [], axes: { x: STICK_DEADZONE, y: 0 } })).toEqual([]);
  });

  it('sem nada premido, nada', () => {
    expect(pressedCommands(idleSnapshot())).toEqual([]);
  });
});

describe('a aresta — o que é novo', () => {
  it('carregar e manter é um comando só', () => {
    const primeiro = newCommands(idleSnapshot(), comBotoes([0]));
    expect(primeiro).toEqual(['confirm']);
    // Mantido: nada de novo.
    expect(newCommands(comBotoes([0]), comBotoes([0]))).toEqual([]);
  });

  it('soltar e carregar outra vez volta a contar', () => {
    const largado = newCommands(comBotoes([0]), idleSnapshot());
    expect(largado).toEqual([]);
    expect(newCommands(idleSnapshot(), comBotoes([0]))).toEqual(['confirm']);
  });

  it('dois botões ao mesmo tempo dão dois comandos', () => {
    expect(newCommands(idleSnapshot(), comBotoes([15, 0]))).toEqual(['right', 'confirm']);
  });

  it('o manípulo que passa a zona morta conta como novo', () => {
    const antes: GamepadSnapshot = { buttons: [], axes: { x: 0, y: 0 } };
    const agora: GamepadSnapshot = { buttons: [], axes: { x: 0.8, y: 0 } };
    expect(newCommands(antes, agora)).toEqual(['right']);
    expect(newCommands(agora, { buttons: [], axes: { x: 0.9, y: 0 } })).toEqual([]);
  });
});

describe('o snapshot do browser', () => {
  it('lê os botões e os eixos de um comando real', () => {
    const snapshot = snapshotOf({
      buttons: [{ pressed: false }, { pressed: true }, ...Array.from({ length: 14 }, () => ({ pressed: false }))],
      axes: [0.1, -0.9],
    });
    expect(snapshot).not.toBeNull();
    expect(snapshot?.buttons[1]).toBe(true);
    expect(snapshot?.axes).toEqual({ x: 0.1, y: -0.9 });
    expect(pressedCommands(snapshot as GamepadSnapshot)).toEqual(['up', 'back']);
  });

  it('sem comando ligado, não há snapshot', () => {
    expect(snapshotOf(null)).toBeNull();
  });
});