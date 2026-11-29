/**
 * Detecção do executável de uma pasta de jogo.
 *
 * A detecção é **heurística e explicável**: pontua cada candidato e devolve o
 * melhor. Não há magia — quando a heurística falha, a importação recusa a
 * pasta com o motivo (`no-executable`), e o utilizador escolhe outra pasta,
 * em vez de o launcher adivinhar e arrancar o instalador.
 */

import { isExecutableName, isNonGameExecutable } from './naming.js';

/** Um candidato encontrado no disco. */
export interface ExecutableCandidate {
  /** Caminho absoluto. */
  readonly path: string;
  /** Nome do ficheiro. */
  readonly name: string;
  /**
   * Profundidade dentro da pasta instalada (0 = na raiz).
   *
   * O executável do jogo vive na raiz; o que está enterrado em
   * `system32/discord/` é infra-estrutura de outro programa. Quem escolhe
   * penaliza a profundidade — a prova real apanhou launchers de terceiros a
   * serem escolhidos como "o jogo".
   */
  readonly depth?: number;
}

/** Um candidato pontuado (para explicar a decisão nos testes). */
export interface RankedCandidate {
  readonly candidate: ExecutableCandidate;
  readonly score: number;
}

/** Bónus e penalidades da heurística — declaradas, não escondidas. */
const SCORES = {
  windowsExe: 10,
  linuxElf: 8,
  shellScript: 5,
  appImage: 4,
  nonGame: -100,
  /** Cada nível de subpasta custa 3 — uma subpasta é sinal de infra-estrutura. */
  depthPenalty: 3,
  /** Um binário dentro do Windows/Wine nunca é o jogo. */
  systemBinary: -100,
  commonGameName: 3,
  /** Bónus do candidato que combina com o nome da pasta. */
  folderMatch: 25,
} as const;

/**
 * Pontua um candidato.
 *
 * O contexto que faltava à heurística: o **nome da pasta**. Um jogo chama-se
 * como a pasta que o contém — `Hollow Knight/hollow_knight.exe` é o jogo;
 * `.../discord/bridge.exe` é ferramenta de terceiro que veio no pacote. Sem
 * olhar para a pasta, a detecção escolhia o `bridge.exe` do Discord dentro de
 * `league-of-legends` — e o utilizador ficava com um atalho que abre o
 * Discord.
 */
export function scoreExecutable(
  candidate: ExecutableCandidate,
  minNameLength = 0,
  folderName?: string,
): number {
  const { name } = candidate;
  let score = 0;

  const lower = name.toLowerCase();
  if (lower.endsWith('.exe')) {
    score += SCORES.windowsExe;
  } else if (lower.endsWith('.x86_64') || lower.endsWith('.x86')) {
    score += SCORES.linuxElf;
  } else if (lower.endsWith('.appimage')) {
    score += SCORES.appImage;
  } else if (lower.endsWith('.sh')) {
    score += SCORES.shellScript;
  }

  if (isNonGameExecutable(name)) {
    score += SCORES.nonGame;
  }

  // Um executável enterrado em subpastas perde: o jogo está na raiz.
  const depth = Math.max(0, candidate.depth ?? 0);
  score -= depth * SCORES.depthPenalty;

  // Um binário de sistema do Windows/Wine (`…/windows/system32/`) nunca é o
  // executável do jogo. A prova real: uma pasta de prefixo Wine com launchers
  // de terceiros fazia o launcher escolher `bridge.exe`, `upc.exe` e
  // `rundll.exe` — e o jogador carregava em Jogar e não acontecia nada.
  if (isSystemBinaryPath(candidate.path)) {
    score += SCORES.systemBinary;
  }

  // Um nome mais longo costuma ser o do jogo (não `run`, não `start`), mas o
  // bónus é fraco: nunca decide sozinho contra um instalador penalizado.
  if (name.length > minNameLength) {
    score += SCORES.commonGameName;
  }

  // O candidato que "combina" com a pasta ganha um bónus declarado: é o sinal
  // mais forte de que é o executável do jogo.
  if (folderName !== undefined && nameMatchesFolder(name, folderName)) {
    score += SCORES.folderMatch;
  }

  return score;
}

/**
 * `true` quando o caminho é infra-estrutura do Windows/Wine.
 *
 * Os binários do sistema vivem em `windows/`, `system32/` e `syswow64/` —
 * dentro de qualquer prefixo. Um jogo corre da sua própria pasta (a raiz da
 * instalação ou `drive_c/Program Files/…`), nunca de lá.
 */
export function isSystemBinaryPath(path: string): boolean {
  const normalizado = path.replace(/\\/g, '/').toLowerCase();
  return normalizado.includes('/windows/');
}

/**
 * `true` quando o nome do ficheiro "combina" com o da pasta.
 *
 * Comparação por esqueleto de consoantes (sem extensão): `hollow_knight` e
 * `Hollow Knight` têm o mesmo esqueleto — e é essa comparação que não depende
 * de underscore, espaço ou capitalização.
 */
export function nameMatchesFolder(fileName: string, folderName: string): boolean {
  const skeletonOf = (value: string): string =>
    value
      .toLowerCase()
      .replace(/\.[a-z0-9]+$/, '')
      .replace(/[^a-z0-9]/g, '')
      .replace(/[aeiou]/g, '');

  const fileSkeleton = skeletonOf(fileName);
  const folderSkeleton = skeletonOf(folderName);
  if (fileSkeleton === '' || folderSkeleton === '') {
    return false;
  }
  return fileSkeleton === folderSkeleton || folderSkeleton.startsWith(fileSkeleton) || fileSkeleton.startsWith(folderSkeleton);
}

/**
 * Ordena candidatos pelo melhor para o pior.
 *
 * Um candidato "não-jogo" só vence se for o **único** — a heurística nunca
 * devolve `null` quando existe algo plausível.
 */
export function rankExecutables(
  candidates: readonly ExecutableCandidate[],
  folderName?: string,
): readonly RankedCandidate[] {
  const executableCandidates = candidates.filter((candidate) =>
    isExecutableName(candidate.name),
  );
  return executableCandidates
    .map((candidate) => ({ candidate, score: scoreExecutable(candidate, 0, folderName) }))
    .sort((left, right) => right.score - left.score || left.candidate.name.localeCompare(right.candidate.name));
}

/**
 * Escolhe o executável principal de uma pasta.
 *
 * Devolve `null` quando não há candidato — a importação recusa a pasta com
 * motivo honesto em vez de arrancar o primeiro ficheiro.
 */
export function detectExecutable(
  candidates: readonly ExecutableCandidate[],
  folderName?: string,
): ExecutableCandidate | null {
  const ranked = rankExecutables(candidates, folderName);
  if (ranked.length === 0) {
    return null;
  }
  // Um candidato "não-jogo" (instalador, desinstalador) nunca é escolhido
  // enquanto existir outro: a pontuação negativa garante a ordenação, e este
  // filtro só protege o caso de haver um único candidato negativo.
  const best = ranked[0]!;
  if (best.score <= 0) {
    return null;
  }
  return best.candidate;
}