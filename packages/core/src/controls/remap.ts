/**
 * Remap do comando — o comando a falar a língua do teclado.
 *
 * Há jogos que só percebem teclas: um comando na mão não chega lá. O remap
 * é a ponte — um botão ou eixo do comando **carrega** uma tecla, e o jogo
 * recebe-a como se fosse do teclado. A regra é pura: os eventos do comando
 * entram (código, género, valor), as acções de teclado saem — nada de
 * sistema aqui, para que se teste sem comando nem teclado nenhum.
 *
 * Três regras que estas funções travam:
 *
 * - um eixo tem **zona morta** (o kernel nunca assenta exactamente em zero:
 *   sem ela, o dedo a tremer escolheria uma direcção sozinho);
 * - um eixo tem **dois sentidos** (o manípulo para a esquerda é uma tecla,
 *   para a direita é outra — e largar o manípulo larga a tecla);
 * - um botão **mantido** mantém a tecla carregada: não é um som contínuo,
 *   é uma tecla que fica premida até ser largada.
 */

/** O género da fonte de um evento do comando. */
export type GamepadEventKind = 'button' | 'axis';

/** Uma ligação: um botão ou eixo do comando aponta para uma tecla. */
export interface GamepadBinding {
  /** O código do evento do comando (`BTN_*` para botões, `ABS_*` para eixos). */
  readonly code: number;
  readonly kind: GamepadEventKind;
  /** Só em eixos: o sentido que conta (`-1` = negativo, `1` = positivo). */
  readonly direction?: -1 | 1;
  /** A tecla a emitir (código `KEY_*` do Linux). */
  readonly key: number;
}

/** O que um jogo sabe fazer com o comando. */
export interface RemapConfig {
  /** `false` = o comando passa tal e qual (o jogo percebe-o). */
  readonly enabled: boolean;
  readonly bindings: readonly GamepadBinding[];
}

/** Ligações por omissão — movimento e acção, o que um jogo de acção pede. */
export function defaultBindings(): readonly GamepadBinding[] {
  return [
    { code: 0, kind: 'axis', direction: -1, key: KEY_A },
    { code: 0, kind: 'axis', direction: 1, key: KEY_D },
    { code: 1, kind: 'axis', direction: -1, key: KEY_W },
    { code: 1, kind: 'axis', direction: 1, key: KEY_S },
    { code: 304, kind: 'button', key: KEY_SPACE },
    { code: 308, kind: 'button', key: KEY_J },
    { code: 307, kind: 'button', key: KEY_K },
    { code: 305, kind: 'button', key: KEY_L },
    { code: 310, kind: 'button', key: KEY_Q },
    { code: 311, kind: 'button', key: KEY_E },
    { code: 314, kind: 'button', key: KEY_TAB },
    { code: 315, kind: 'button', key: KEY_ESC },
    { code: 544, kind: 'button', key: KEY_UP },
    { code: 545, kind: 'button', key: KEY_DOWN },
    { code: 546, kind: 'button', key: KEY_LEFT },
    { code: 547, kind: 'button', key: KEY_RIGHT },
  ];
}

/** A configuração por omissão (ligada, com as ligações de origem). */
export function defaultRemapConfig(): RemapConfig {
  return { enabled: true, bindings: defaultBindings() };
}

/** O valor máximo de um eixo no kernel. */
export const AXIS_MAX = 32_767;

/** A zona morta de um eixo (~25% do curso: um dedo a tremer não conta). */
export const AXIS_DEADZONE = 8_000;

/** `true` quando um valor de eixo conta para um sentido. */
export function axisActive(value: number, direction: -1 | 1): boolean {
  const magnitude = Math.abs(value);
  if (magnitude <= AXIS_DEADZONE) {
    return false;
  }
  return Math.sign(value) === direction;
}

/** A tecla de um botão, ou `null` quando o botão não está ligado. */
export function keyForButton(config: RemapConfig, code: number): number | null {
  const binding = config.bindings.find((row) => row.kind === 'button' && row.code === code);
  return binding === undefined ? null : binding.key;
}

/**
 * As acções de teclado que um evento do comando provoca.
 *
 * Um botão dá **uma** acção (premido = tecla em baixo, largado = tecla em
 * cima). Um eixo dá **as duas** — porque voltar o eixo ao centro tem de
 * largar a tecla que estava carregada, e o kernel não diz qual era: a
 * resposta é o estado de cada sentido (a tecla do sentido activo em baixo,
 * a do outro em cima). Uma tecla que sobe quando já estava em cima não faz
 * nada — o jogo vê uma tecla normal, não um fantasma.
 */
export function keyActions(
  config: RemapConfig,
  event: {
    readonly code: number;
    readonly kind: GamepadEventKind;
    /** Em botões: `1` premido, `0` largado. Em eixos: o valor do kernel. */
    readonly value: number;
  },
): readonly { readonly key: number; readonly down: boolean }[] {
  const bindings = config.bindings.filter((row) => row.code === event.code && row.kind === event.kind);
  if (bindings.length === 0) {
    return [];
  }
  if (event.kind === 'button') {
    const binding = bindings[0];
    return binding === undefined ? [] : [{ key: binding.key, down: event.value !== 0 }];
  }
  return bindings.map((binding) => ({
    key: binding.key,
    down: axisActive(event.value, binding.direction ?? 1),
  }));
}

/**
 * Junta uma configuração do utilizador à de origem.
 *
 * As teclas novas entram; as que desapareceram saem. O que o utilizador
 * guardou é o que vale — mas uma configuração vazia (ou inválida) cai nas
 * ligações de origem, porque um remap sem movimento não é remap.
 */
export function mergeRemapConfig(stored: Partial<RemapConfig> | null): RemapConfig {
  if (stored === null || !Array.isArray(stored.bindings)) {
    return defaultRemapConfig();
  }
  const bindings = stored.bindings.filter(
    (binding): binding is GamepadBinding =>
      typeof binding === 'object' &&
      binding !== null &&
      typeof binding.code === 'number' &&
      (binding.kind === 'button' || binding.kind === 'axis') &&
      typeof binding.key === 'number' &&
      (binding.kind === 'button' || binding.direction === -1 || binding.direction === 1),
  );
  return {
    enabled: typeof stored.enabled === 'boolean' ? stored.enabled : true,
    bindings: bindings.length > 0 ? bindings : defaultBindings(),
  };
}

// Códigos de teclas (Linux `KEY_*`) — só os que as ligações de origem usam.
const KEY_ESC = 1;
const KEY_TAB = 15;
const KEY_Q = 16;
const KEY_W = 17;
const KEY_E = 18;
const KEY_A = 30;
const KEY_S = 31;
const KEY_D = 32;
const KEY_J = 36;
const KEY_K = 37;
const KEY_L = 38;
const KEY_UP = 103;
const KEY_DOWN = 108;
const KEY_LEFT = 105;
const KEY_RIGHT = 106;
const KEY_SPACE = 57;