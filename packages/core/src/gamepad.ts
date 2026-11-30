/**
 * Comando de jogo — o que o modo sofá percebe.
 *
 * O modo grande ecrã existe para se jogar **deitado no sofá**, e um sofá
 * tem um comando na mão, não um teclado. Este módulo é a tradução pura: o
 * estado de um comando (botões e manípulo) entra, os comandos saem — e um
 * comando **mantido** não se repete (o `newCommands` só devolve o que é
 * novo), porque um menu não deve correr com quem está a carregar num
 * botão.
 *
 * Função pura, e por isso testável sem comando nenhum na mão: os snapshots
 * são objectos simples.
 */

/** O que o modo sofá percebe de um comando. */
export type GamepadCommand = 'left' | 'right' | 'up' | 'down' | 'confirm' | 'back';

/** O estado relevante de um comando, num instante. */
export interface GamepadSnapshot {
  /** Botões premidos, por índice do padrão (`0` = A/confirmar, `1` = B/voltar). */
  readonly buttons: readonly boolean[];
  /** O manípulo esquerdo, de -1 a 1 em cada eixo. */
  readonly axes: { readonly x: number; readonly y: number };
}

/**
 * Zona morta do manípulo.
 *
 * Um manípulo largado nunca assenta exactamente em zero: sem zona morta, o
 * modo sofá escolheria um jogo sozinho ao mais pequeno toque.
 */
export const STICK_DEADZONE = 0.35;

/** Índices dos botões que o modo sofá percebe (o padrão do Gamepad API). */
const BUTTON_A = 0;
const BUTTON_B = 1;
const DPAD_UP = 12;
const DPAD_DOWN = 13;
const DPAD_LEFT = 14;
const DPAD_RIGHT = 15;

/** Um snapshot sem nada premido (o estado inicial de um comando parado). */
export function idleSnapshot(): GamepadSnapshot {
  return { buttons: [], axes: { x: 0, y: 0 } };
}

/** `true` quando um botão, por índice, está premido. */
function pressed(buttons: readonly boolean[], index: number): boolean {
  return buttons[index] === true;
}

/** Os comandos que um estado implica (incluindo os que se mantêm). */
export function pressedCommands(snapshot: GamepadSnapshot): readonly GamepadCommand[] {
  const commands: GamepadCommand[] = [];
  if (pressed(snapshot.buttons, DPAD_LEFT) || snapshot.axes.x < -STICK_DEADZONE) {
    commands.push('left');
  }
  if (pressed(snapshot.buttons, DPAD_RIGHT) || snapshot.axes.x > STICK_DEADZONE) {
    commands.push('right');
  }
  if (pressed(snapshot.buttons, DPAD_UP) || snapshot.axes.y < -STICK_DEADZONE) {
    commands.push('up');
  }
  if (pressed(snapshot.buttons, DPAD_DOWN) || snapshot.axes.y > STICK_DEADZONE) {
    commands.push('down');
  }
  if (pressed(snapshot.buttons, BUTTON_A)) {
    commands.push('confirm');
  }
  if (pressed(snapshot.buttons, BUTTON_B)) {
    commands.push('back');
  }
  return commands;
}

/**
 * Os comandos **novos** entre dois estados.
 *
 * A regra do sofá: carregar e manter num botão é **um** comando. Sem esta
 * aresta, um camarada que fica a carregar no A atravessa a lista inteira —
 * e um `confirm` repetido abriria três jogos.
 */
export function newCommands(previous: GamepadSnapshot, current: GamepadSnapshot): readonly GamepadCommand[] {
  const antes = new Set(pressedCommands(previous));
  return pressedCommands(current).filter((command) => !antes.has(command));
}

/** O snapshot de um comando do Gamepad API do browser (índice opcional). */
export function snapshotOf(
  gamepad: {
    readonly buttons: readonly { readonly pressed: boolean }[];
    readonly axes: readonly number[];
  } | null,
): GamepadSnapshot | null {
  if (gamepad === null) {
    return null;
  }
  return {
    buttons: gamepad.buttons.map((button) => button.pressed),
    axes: { x: gamepad.axes[0] ?? 0, y: gamepad.axes[1] ?? 0 },
  };
}