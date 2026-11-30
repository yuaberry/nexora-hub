import { existsSync, openSync, readSync, closeSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * evdev — a leitura dos dispositivos de entrada do kernel.
 *
 * O kernel publica cada dispositivo em `/dev/input/event*`, com os eventos
 * num formato fixo (24 bytes em sistema de 64 bits): o tempo, o **tipo**
 * (`EV_KEY` para botões, `EV_ABS` para eixos), o **código** e o **valor**.
 * Ler é possível sem nada de especial — abrir o dispositivo e interpretar
 * bytes.
 *
 * O que este módulo **não** faz é escrever: sem `ioctl` (e sem dependências
 * nativas neste projecto) não se cria um dispositivo virtual em
 * `/dev/uinput` — e a fronteira fica escrita, não escondida. Um remap que
 * lesse o comando e não chegasse a emitir seria meia verdade, e meias
 * verdades não entram.
 */

/** A raiz dos dispositivos de entrada. */
const INPUT_DIR = '/dev/input';

/** A pasta do kernel com as capacidades de cada dispositivo. */
const SYS_INPUT = '/sys/class/input';

/** Tamanho de um evento do kernel em 64 bits (o `timeval` são 16 bytes). */
const EVENT_SIZE = 24;

/** Tipos de evento (os que o remap percebe). */
export const EV_KEY = 1;
export const EV_ABS = 3;

/** Um evento lido de um dispositivo. */
export interface InputEvent {
  /** O tipo (`EV_KEY`, `EV_ABS`, …). */
  readonly type: number;
  /** O código do botão ou do eixo. */
  readonly code: number;
  /** O valor (premido/largado em botões, a posição em eixos). */
  readonly value: number;
}

/**
 * As capacidades de um dispositivo, lidas do kernel.
 *
 * O kernel publica-as em `/sys/class/input/<dev>/device/capabilities/`, em
 * hexadecimal, um bitmap por tipo. A função é pura (texto entra, bits saem)
 * para se testar sem dispositivos.
 */
export function parseCapabilities(hex: string): readonly number[] {
  const text = hex.replace(/[\s:]/g, '');
  if (text.length === 0) {
    return [];
  }
  // O kernel escreve o bitmap do byte mais significativo primeiro.
  const codes: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const nibble = Number.parseInt(text[index] ?? '', 16);
    if (!Number.isFinite(nibble)) {
      return [];
    }
    for (let bit = 0; bit < 4; bit += 1) {
      if ((nibble & (1 << bit)) !== 0) {
        codes.push((text.length - 1 - index) * 4 + bit);
      }
    }
  }
  return codes.sort((left, right) => left - right);
}

/** Um dispositivo de entrada com o que o remap precisa de saber. */
export interface InputDevice {
  /** O caminho do dispositivo (`/dev/input/event0`). */
  readonly path: string;
  /** O nome como o kernel o conhece. */
  readonly name: string;
  /** `true` quando tem eixos (`EV_ABS`). */
  readonly hasAxes: boolean;
  /** Os códigos de botão que tem (`EV_KEY`). */
  readonly keyCodes: readonly number[];
  /** Os códigos de eixo que tem (`EV_ABS`). */
  readonly axisCodes: readonly number[];
  /** `true` quando é um comando de jogo (manípulos e botões do padrão). */
  readonly looksLikeGamepad: boolean;
}

/** Lê um ficheiro do kernel (texto aparado, ou `null`). */
function readKernel(path: string): string | null {
  try {
    return readFileSync(path, 'utf8').trim();
  } catch {
    return null;
  }
}

/** Os dispositivos de entrada que o kernel expõe, com as capacidades lidas. */
export function listInputDevices(): readonly InputDevice[] {
  let names: readonly string[];
  try {
    names = readdirSync(INPUT_DIR);
  } catch {
    return [];
  }
  const devices: InputDevice[] = [];
  for (const name of names) {
    if (!name.startsWith('event')) {
      continue;
    }
    const path = join(INPUT_DIR, name);
    // As capacidades vivem no `device` do evento — a pasta do kernel que o
    // evento aponta (o `input<N>` dono).
    const capsFolder = join(SYS_INPUT, name, 'device', 'capabilities');
    const caps = readKernel(join(capsFolder, 'ev'));
    if (caps === null) {
      continue;
    }
    const kinds = parseCapabilities(caps);
    const keyHex = readKernel(join(capsFolder, 'key'));
    const absHex = readKernel(join(capsFolder, 'abs'));
    const keyCodes = keyHex === null ? [] : parseCapabilities(keyHex);
    const axisCodes = absHex === null ? [] : parseCapabilities(absHex);
    devices.push({
      path,
      name: readKernel(join(SYS_INPUT, name, 'device', 'name')) ?? name,
      hasAxes: kinds.includes(EV_ABS),
      keyCodes,
      axisCodes,
      looksLikeGamepad: gamepadFromCapabilities(keyCodes, axisCodes),
    });
  }
  return devices;
}

/** Códigos dos botões de um comando de jogo (o padrão do kernel). */
const BTN_SOUTH = 304;
const BTN_EAST = 305;
const BTN_WEST = 308;
const BTN_START = 315;
const BTN_TL = 310;

/** Códigos dos eixos do manípulo esquerdo (o padrão do kernel). */
const ABS_X = 0;
const ABS_Y = 1;

/**
 * `true` quando as capacidades são de um comando de jogo, e não de um rato.
 *
 * Um rato também tem botões e (os de hoje) eixos: a diferença está nos
 * botões que **só** um comando tem — o A/B/X/Y do padrão e o Start. Sem
 * esta distinção, o remap ligaria o primeiro rato que aparecesse.
 */
export function gamepadFromCapabilities(
  keyCodes: readonly number[],
  axisCodes: readonly number[],
): boolean {
  // Os eixos do manípulo esquerdo: um rato (ou os botões de volume do
  // portátil) declara eixos — mas o `ABS_VOLUME` ou o `ABS_MISC`, não o
  // manípulo. Sem o manípulo, não é comando.
  const manípulo = axisCodes.includes(ABS_X) && axisCodes.includes(ABS_Y);
  const assinatura = keyCodes.filter((code) => code === BTN_SOUTH || code === BTN_EAST || code === BTN_WEST || code === BTN_START || code === BTN_TL);
  return manípulo && assinatura.length >= 3;
}

/**
 * Um leitor de um dispositivo: lê o que há e devolve os eventos.
 *
 * O dispositivo é aberto **sem bloqueio** — quem lê pergunta, e a ausência
 * de eventos é uma resposta normal (não há nada premido), não um erro.
 */
export class EvdevReader {
  private fd: number | null = null;

  constructor(path: string) {
    try {
      this.fd = openSync(path, 'r');
    } catch {
      // Sem permissão, ou o dispositivo desapareceu: o leitor fica mudo.
      this.fd = null;
    }
  }

  /** `true` quando o dispositivo está aberto. */
  get open(): boolean {
    return this.fd !== null;
  }

  /** Os eventos disponíveis agora (vazio quando não há). */
  read(): readonly InputEvent[] {
    const fd = this.fd;
    if (fd === null) {
      return [];
    }
    const events: InputEvent[] = [];
    // Lê até encher o buffer ou até um dispositivo sem eventos (EAGAIN).
    for (let tentativa = 0; tentativa < 64; tentativa += 1) {
      const buffer = Buffer.alloc(EVENT_SIZE);
      let bytes = 0;
      try {
        bytes = readSync(fd, buffer, 0, EVENT_SIZE, null);
      } catch {
        // EAGAIN (sem eventos) ou o dispositivo fechado: acabou a leitura.
        break;
      }
      if (bytes < EVENT_SIZE) {
        break;
      }
      events.push({
        type: buffer.readUInt16LE(16),
        code: buffer.readUInt16LE(18),
        value: buffer.readInt32LE(20),
      });
    }
    return events;
  }

  /** Fecha o dispositivo. */
  close(): void {
    if (this.fd !== null) {
      closeSync(this.fd);
      this.fd = null;
    }
  }
}

/** `true` quando o directório de eventos existe (nada de evdev na máquina). */
export function evdevAvailable(): boolean {
  return existsSync(join(INPUT_DIR, 'event0'));
}