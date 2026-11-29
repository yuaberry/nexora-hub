/**
 * Vigia de saves — a decisão pura: a pasta mudou?
 *
 * O jogador grava o progresso no jogo; o launcher não fica a olhar para o
 * ecrã. O que ele faz é comparar o estado da pasta de saves: se os ficheiros
 * mudaram (um novo, um maior, uma data diferente), houve um save — e o
 * snapshot é feito sem que ninguém carregue num botão.
 *
 * A regra vive aqui, sem disco: quem lê a pasta dá as entradas, e esta
 * módulo decide. Duas consequências deliberadas:
 *
 * - **uma mudança = um snapshot**. Assim que o snapshot é feito, a linha de
 *   base passa a ser a actual — o mesmo save não gera dois snapshots;
 * - **a comparação é por tamanho e data**, não por conteúdo: hashear uma
 *   pasta a cada cinco segundos seria pagar caro por uma resposta que o
 *   `mtime` já dá.
 */

/** Um ficheiro visto na pasta de saves. */
export interface SaveFileEntry {
  /** O caminho completo (ou relativo — o que quem lê usar para comparar). */
  readonly path: string;
  /** Tamanho em bytes. */
  readonly size: number;
  /** Data de modificação, em milissegundos. */
  readonly mtimeMs: number;
}

/** A linha de base da pasta: o que havia da última vez que se olhou. */
export type SaveFingerprint = readonly string[];

/**
 * A impressão digital da pasta, ordenada.
 *
 * A ordem é por caminho — e é isso que torna a comparação estável: dois
 * registos da mesma pasta, lidos em qualquer ordem, dão a mesma impressão.
 * Um caminho que muda de nome (o jogo reescreve um ficheiro) conta como
 * mudança, e é correcto que conte: o progresso mexeu.
 */
export function fingerprintOf(entries: readonly SaveFileEntry[]): SaveFingerprint {
  return [...entries]
    .map((entry) => `${entry.path}|${entry.size}|${entry.mtimeMs}`)
    .sort();
}

/** `true` quando a pasta mudou desde a linha de base. */
export function fingerprintChanged(before: SaveFingerprint, after: SaveFingerprint): boolean {
  if (before.length !== after.length) {
    return true;
  }
  for (let index = 0; index < before.length; index += 1) {
    if (before[index] !== after[index]) {
      return true;
    }
  }
  return false;
}

/** O rótulo de um snapshot automático (a interface mostra de onde veio). */
export function autoSaveLabel(date: Date): string {
  const horas = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  return `Guardado automático · ${horas}`;
}

/** O intervalo entre vigilias, em milissegundos (declarado, não mágico). */
export const SAVE_WATCH_INTERVAL_MS = 4_000;

/** O número máximo de ficheiros lidos por pasta (uma pasta maior é truncada). */
export const MAX_SAVE_WATCH_FILES = 2_000;

/** A profundidade máxima de leitura (saves vivem em pastas rasas). */
export const MAX_SAVE_WATCH_DEPTH = 4;