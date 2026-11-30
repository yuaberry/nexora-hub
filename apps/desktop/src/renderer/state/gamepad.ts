import { useEffect, useRef, useState } from 'react';
import {
  newCommands,
  snapshotOf,
  type GamepadCommand,
  type GamepadSnapshot,
} from '@nexora/core';

/**
 * O comando de jogo, lido pelo renderer.
 *
 * O `Gamepad API` do browser dá o estado dos comandos ligados; este gancho
 * pergunta a cada 60 ms, traduz os comandos **novos** (a aresta é do
 * núcleo: um botão mantido é um comando só) e entrega-os a quem os quer —
 * o modo sofá. A tradução não é feita aqui: é a função pura
 * (`newCommands`), testada sem comando nenhum.
 *
 * O estado do comando é devolvido também: a interface mostra se há comando
 * ligado, em vez de fingir que o sofá tem um.
 */

/** Intervalo entre leituras (60 ms ≈ 16 perguntas por segundo). */
const POLL_MS = 60;

/** O que o gancho devolve. */
export interface GamepadState {
  /** `true` quando há um comando ligado. */
  readonly connected: boolean;
  /** O índice do comando lido, ou `null`. */
  readonly index: number | null;
}

/** O primeiro comando ligado (ou `null`). */
function firstGamepad(): Gamepad | null {
  const pads = navigator.getGamepads?.() ?? [];
  return pads.find((pad): pad is Gamepad => pad !== null) ?? null;
}

/**
 * Lê o comando e chama `onCommand` com o que é novo.
 *
 * O chamador recebe um comando de cada vez (a ordem é a do núcleo) — e o
 * mesmo gesto não repete enquanto o botão fica carregado.
 */
export function useGamepad(onCommand: (command: GamepadCommand) => void): GamepadState {
  const handler = useRef(onCommand);
  handler.current = onCommand;
  const previous = useRef<GamepadSnapshot | null>(null);
  const [state, setState] = useState<GamepadState>({ connected: false, index: null });

  useEffect(() => {
    if (typeof navigator.getGamepads !== 'function') {
      // Sem a API (um browser antigo): o modo sofá continua com teclado.
      return;
    }
    const timer = setInterval(() => {
      const pad = firstGamepad();
      const snapshot = snapshotOf(pad);
      setState({ connected: snapshot !== null, index: snapshot === null ? null : (pad?.index ?? null) });
      if (snapshot === null) {
        previous.current = null;
        return;
      }
      const antes = previous.current;
      previous.current = snapshot;
      if (antes === null) {
        // O comando acabou de ligar: o primeiro estado não é um gesto.
        return;
      }
      for (const command of newCommands(antes, snapshot)) {
        handler.current(command);
      }
    }, POLL_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);

  return state;
}