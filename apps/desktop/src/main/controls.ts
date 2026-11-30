import { Notification } from 'electron';
import { applyLayout, currentLayout } from './kbd-layout.js';
import { readBattery } from './battery.js';

/** O que os controlos precisam da base local: ler a configuração do jogo. */
type SettingsStore = {
  readonly getSetting: (gameKey: string, key: string) => string | null;
};

/** O que os controlos precisam para guardar a configuração do jogo. */
type SettingsWriter = SettingsStore & {
  readonly setSetting: (gameKey: string, key: string, value: string) => void;
};

/**
 * Os controlos em jogo — o layout e a bateria, ligados à sessão.
 *
 * Duas coisas pequenas que fazem falta a quem joga:
 *
 * 1. **o teclado do jogo** — se o jogo tem um layout guardado, ele passa a
 *    valer quando o jogo começa e é devolvido quando acaba (o que havia
 *    antes fica guardado — o teclado do utilizador não é nosso);
 * 2. **a bateria** — enquanto o jogo corre, a bateria é vigiada; quando
 *    fica fraca, o utilizador é avisado (uma notificação do sistema, não
 *    um número que ninguém vê).
 *
 * A leitura da bateria é a do sistema (`/sys/class/power_supply`): sem
 * bateria — um desktop — não há leitura, e a vigia não finge.
 */

/** A chave da configuração do layout, na base local. */
const LAYOUT_KEY = 'keyboard-layout';

/** A percentagem em que a bateria é digna de aviso. */
const BATERIA_FRACA = 25;

/** Intervalo entre leituras da bateria (um minuto basta). */
const BATERIA_INTERVALO_MS = 60_000;

/** O layout que havia antes do jogo (`null` quando não há nada a repor). */
let layoutAnterior: string | null = null;

/** O temporizador da vigia da bateria. */
let vigiaBateria: NodeJS.Timeout | null = null;

/** O layout guardado de um jogo (ou `null`). */
export function layoutOf(store: SettingsStore, gameKey: string): string | null {
  return store.getSetting(gameKey, LAYOUT_KEY);
}

/** Guarda o layout de um jogo (uma string vazia apaga a configuração). */
export function setLayoutOf(store: SettingsWriter, gameKey: string, layout: string | null): void {
  if (layout === null || layout.trim() === '') {
    // Sem layout guardado: a entrada sai (uma linha vazia seria lixo).
    store.setSetting(gameKey, LAYOUT_KEY, '');
    return;
  }
  store.setSetting(gameKey, LAYOUT_KEY, layout.trim());
}

/**
 * Aplica o layout do jogo, se ele tiver um.
 *
 * O que havia antes fica guardado **uma vez** — se o utilizador mudar o
 * teclado a meio do jogo, a mudança é dele, e o jogo não a sobrescreve.
 */
export function aplicarLayoutDoJogo(store: SettingsStore, gameKey: string): void {
  const layout = layoutOf(store, gameKey);
  if (layout === null || layout.trim() === '') {
    return;
  }
  if (layoutAnterior === null) {
    layoutAnterior = currentLayout();
  }
  applyLayout(layout);
}

/** Repõe o layout que havia antes do jogo (e esquece-o). */
export function reporLayoutDoJogo(): void {
  if (layoutAnterior === null) {
    return;
  }
  applyLayout(layoutAnterior);
  layoutAnterior = null;
}

/** A percentagem da bateria (ou `null` quando não há bateria). */
export function batteryPercent(): number | null {
  return readBattery()?.percent ?? null;
}

/**
 * Vigia a bateria enquanto o jogo corre.
 *
 * Avisa quando a bateria fica fraca **e** não está a carregar — um portátil
 * a carregar não precisa de aviso. A notificação é do sistema, com o nome
 * do jogo, porque o que está em jogo é o jogo.
 */
export function iniciarVigiaBateria(gameTitle: string): void {
  pararVigiaBateria();
  const avisar = (): void => {
    const estado = readBattery();
    if (estado === null || estado.percent === null) {
      return;
    }
    if (estado.percent <= BATERIA_FRACA && !estado.charging) {
      new Notification({
        title: 'Bateria fraca',
        body: `${gameTitle} está a correr e a bateria está em ${estado.percent}%.`,
      }).show();
    }
  };
  // A primeira leitura é imediata: quem abriu o jogo com 20% fica a saber
  // já, não daqui a um minuto.
  avisar();
  vigiaBateria = setInterval(avisar, BATERIA_INTERVALO_MS);
}

/** Pára a vigia da bateria. */
export function pararVigiaBateria(): void {
  if (vigiaBateria !== null) {
    clearInterval(vigiaBateria);
    vigiaBateria = null;
  }
}

/** Esquece o layout guardado (os testes e o encerramento). */
export function resetLayoutSession(): void {
  layoutAnterior = null;
  pararVigiaBateria();
}