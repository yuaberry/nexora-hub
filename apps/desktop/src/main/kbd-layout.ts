import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Layouts de teclado — o teclado que o jogo pede.
 *
 * Um jogo escrito para um teclado americano pede WASD; num teclado
 * brasileiro (ABNT) as teclas estão noutro sítio, e quem joga vê o
 * camarada a andar para trás. O launcher não inventa um teclado: usa o
 * `setxkbmap` do sistema — a mesma ferramenta que as definições do sistema
 * usam — e **guarda o que havia** para o devolver quando o jogo fecha.
 *
 * A leitura dos layouts disponíveis é do sistema (`/usr/share/X11/xkb`):
 * a lista que a interface mostra é a que a máquina tem, não uma cópia de
 * uma lista que alguém achou completa.
 */

/** A pasta dos layouts do XKB. */
const XKB_SYMBOLS = '/usr/share/X11/xkb/symbols';

/** Um layout conhecido pelo sistema. */
export interface KeyboardLayout {
  /** O código do layout (`br`, `us`, …). */
  readonly code: string;
  /** A descrição, quando o sistema a publica (a primeira linha do ficheiro). */
  readonly description: string;
}

/**
 * Os layouts disponíveis nesta máquina.
 *
 * A pasta `symbols` tem um ficheiro por layout; a primeira linha costuma
 * trazer a descrição legível. Ficheiros que não são layouts (opções, como
 * `altwin`) ficam fora.
 */
export function listKeyboardLayouts(): readonly KeyboardLayout[] {
  let names: readonly string[];
  try {
    names = readdirSync(XKB_SYMBOLS);
  } catch {
    return [];
  }
  const layouts: KeyboardLayout[] = [];
  for (const name of names) {
    // Os ficheiros de opção não são layouts: o `ctrl`, o `altwin`, etc.
    if (name === 'rules' || name.includes('(')) {
      continue;
    }
    const description = describeLayout(join(XKB_SYMBOLS, name));
    layouts.push({ code: name, description: description ?? name });
  }
  return layouts.sort((left, right) => left.code.localeCompare(right.code));
}

/** A descrição de um layout (a primeira linha comentada do ficheiro). */
function describeLayout(path: string): string | null {
  try {
    const text = readFileSync(path, 'utf8');
    const match = /^\/\/\s*(.+)$/m.exec(text);
    return match?.[1]?.trim() ?? null;
  } catch {
    return null;
  }
}

/** O layout activo (os códigos, separados por vírgula), ou `null`. */
export function currentLayout(): string | null {
  try {
    const out = execFileSync('setxkbmap', ['-query'], { encoding: 'utf8' });
    const match = /^layout:\s*(.+)$/m.exec(out);
    return match?.[1]?.trim() ?? null;
  } catch {
    // Sem X, ou sem a ferramenta: não há layout para ler.
    return null;
  }
}

/**
 * Aplica um layout.
 *
 * `setxkbmap` fala com o servidor X da sessão do utilizador — o mesmo
 * ambiente com que o jogo corre. Sem sessão gráfica, a chamada falha e a
 * interface diz-o, em vez de fingir que o teclado mudou.
 */
export function applyLayout(layout: string): boolean {
  const code = layout.trim();
  if (code === '' || !/^[a-z]{2}(,[a-z]{2})*$/.test(code)) {
    return false;
  }
  try {
    execFileSync('setxkbmap', ['-layout', code, '-model', 'pc105'], { encoding: 'utf8' });
    return true;
  } catch {
    return false;
  }
}

/** `true` quando o sistema tem a ferramenta dos layouts. */
export function layoutsAvailable(): boolean {
  return existsSync(XKB_SYMBOLS);
}