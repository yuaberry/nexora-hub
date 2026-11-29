import { useEffect, useRef } from 'react';
import { useAuth } from './auth.js';
import { accessToken } from '../lib/api.js';

/**
 * Presença automática — os amigos vêem "Jogando <jogo>" mesmo quando o jogo
 * foi aberto pelo cliente da Steam.
 *
 * A regra do launcher é que a medida é real, e a presença segue a mesma
 * regra: o observador de processos (no processo principal) vê o jogo a
 * correr, e este gancho bate o coração na API enquanto durar — com o token
 * da sessão do renderer, que nunca sai daqui.
 *
 * O intervalo é o mesmo que a página de amigos anuncia (45 s): um coração
 * mais rápido seria gastar rede por nada, e um mais lento apagaria a
 * presença a meio de uma sessão longa.
 */
const PRESENCE_INTERVAL_MS = 45_000;

/** Intervalo do coração da presença (exportado para o teste de contrato). */
export const PRESENCE_HEARTBEAT_MS = PRESENCE_INTERVAL_MS;

/**
 * O tipo do temporizador — o do `setInterval` no navegador (`Timeout` no
 * Node, `number` no DOM: o renderer vive no DOM).
 */
type PresenceTimer = ReturnType<typeof setInterval>;

/** Mantém a presença enquanto um jogo observado estiver a correr. */
export function useGamePresence(): void {
  const { user } = useAuth();
  const timer = useRef<PresenceTimer | null>(null);
  const jogoActual = useRef<string | null>(null);

  useEffect(() => {
    const api = globalThis.window?.nexora;
    if (api === undefined || user === null) {
      return;
    }

    const bater = (): void => {
      const jogo = jogoActual.current;
      const token = accessToken();
      if (jogo === null || token === null) {
        return;
      }
      void api.friends.heartbeat(jogo, token);
    };

    const parar = (): void => {
      if (timer.current !== null) {
        clearInterval(timer.current);
        timer.current = null;
      }
      jogoActual.current = null;
    };

    const actualizar = async (): Promise<void> => {
      const aCorrer = (await api.watch.running())[0];
      if (aCorrer === undefined) {
        parar();
        return;
      }
      // O mesmo jogo continua: o coração já está a bater.
      if (timer.current !== null && jogoActual.current === aCorrer.gameId) {
        return;
      }
      jogoActual.current = aCorrer.gameId;
      bater();
      timer.current = setInterval(bater, PRESENCE_INTERVAL_MS);
    };

    const deixarDeOuvir = api.watch.onChange(() => {
      void actualizar();
    });
    void actualizar();

    return () => {
      deixarDeOuvir();
      parar();
    };
  }, [user]);
}