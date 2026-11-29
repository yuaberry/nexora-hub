/**
 * A pasta de saves no disco — a candidata que existe.
 *
 * A lista de candidatas é pura (no núcleo); o que aqui existe é a escolha: a
 * primeira candidata que existe **e tem ficheiros**. Uma pasta vazia não é
 * uma pasta de saves — é uma pasta que alguém criou e onde nada foi guardado.
 *
 * A prova real que motivou esta fase: os snapshots eram feitos da pasta de
 * **instalação** inteira (2,1 GB no R.E.P.O.) em vez dos megabytes do
 * progresso — e restaurar repunha o jogo inteiro. A pasta de saves passa a
 * ser encontrada, mostrada e configurável.
 */

import { existsSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { saveCandidates, type SaveCandidate, type SaveCandidateInput } from '@nexora/core';

/** Uma pasta com ficheiros? (uma pasta vazia não é uma pasta de saves.) */
function hasFiles(path: string): boolean {
  try {
    return statSync(path).isDirectory() && readdirSync(path).length > 0;
  } catch {
    return false;
  }
}

/** As candidatas de um jogo (a lista pura, com a home do sistema). */
export function candidatesFor(input: Omit<SaveCandidateInput, 'home'>): readonly SaveCandidate[] {
  return saveCandidates({ ...input, home: homedir() });
}

/**
 * A pasta de saves detectada: a primeira candidata com ficheiros.
 *
 * Para jogos Proton, a procura desce um nível em `LocalLow` — o caminho
 * `LocalLow/<publicadora>/<jogo>` é o costume do Unity e não se adivinha a
 * publicadora. `null` quando nenhuma candidata serve: a interface pergunta
 * ao utilizador em vez de arquivar a pasta errada.
 */
export function detectSaveFolder(input: Omit<SaveCandidateInput, 'home'>): string | null {
  for (const candidata of candidatesFor(input)) {
    if (hasFiles(candidata.path)) {
      return candidata.path;
    }
    // `LocalLow/<publicadora>/<jogo>` — descer um nível quando a candidata
    // directa não existe (o caminho exacto do Unity).
    if (candidata.because === 'proton-appdata-locallow') {
      const encontrada = findUnderPublisher(candidata.path);
      if (encontrada !== null) {
        return encontrada;
      }
    }
  }
  return null;
}

/**
 * Procura a pasta do jogo **dentro** de `LocalLow/<publicadora>`.
 *
 * O caminho exacto do Unity é `LocalLow/<publicadora>/<jogo>` — e o nome da
 * pasta do jogo nem sempre é o título da loja (`Repo` para o R.E.P.O.,
 * `TaskbarHero` para o TBH). A prova real ensinou: devolver só a publicadora
 * arquivaria a pasta da empresa, não o progresso. A regra é descer sempre
 * que houver para onde descer:
 *
 * 1. a pasta com o nome do jogo;
 * 2. a única subpasta da publicadora (resta uma — é a do jogo);
 * 3. a própria publicadora, só quando não tem subpastas.
 */
function findUnderPublisher(localLowGame: string): string | null {
  const pai = join(localLowGame, '..');
  const nomeDoJogo = localLowGame.split('/').pop() ?? '';
  let publicadoras: readonly string[];
  try {
    publicadoras = readdirSync(pai);
  } catch {
    return null;
  }
  for (const publicadora of [...publicadoras].sort()) {
    const raiz = join(pai, publicadora);
    // 1) a pasta com o nome do jogo.
    if (hasFiles(join(raiz, nomeDoJogo))) {
      return join(raiz, nomeDoJogo);
    }
    // 2) as subpastas: se houver, é aí que o jogo está.
    let subpastas: readonly string[];
    try {
      subpastas = readdirSync(raiz, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
    } catch {
      continue;
    }
    const comFicheiros = [...subpastas].sort().filter((subpasta) => hasFiles(join(raiz, subpasta)));
    if (comFicheiros.length > 0) {
      return join(raiz, comFicheiros[0]!);
    }
    // 3) a publicadora sem subpastas: a pasta dela é a do jogo.
    if (subpastas.length === 0 && hasFiles(raiz)) {
      return raiz;
    }
  }
  return null;
}

/** A pasta existe? (a interface usa antes de pedir para a guardar.) */
export function folderExists(path: string): boolean {
  return existsSync(path) && statSync(path).isDirectory();
}