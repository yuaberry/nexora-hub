/**
 * Nomes e identificadores de entradas locais.
 *
 * O launcher trabalha com o que o utilizador **já tem**: uma pasta com um
 * nome. O título vem do nome da pasta — nunca inventado, nunca consultado em
 * serviço externo — e o identificador estável é o caminho normalizado, para
 * que importar a mesma pasta duas vezes não duplique a entrada.
 */

import { realpathSync } from 'node:fs';
import { basename, normalize, sep } from 'node:path';

/**
 * Identificador estável de uma pasta instalada.
 *
 * Normaliza separadores e caixa: o mesmo jogo encontrado por caminhos
 * diferentes (`C:\Games\X` e `c:/games/x`) é a mesma entrada.
 *
 * O caminho é **resolvido** antes de normalizar: `~/.steam/steam` e
 * `~/.local/share/Steam` são a mesma pasta por simlink, e sem resolver os
 * dois chegariam como chaves diferentes — o mesmo jogo entraria duas vezes
 * na biblioteca (aconteceu na prova real da importação oficial, e é por isso
 * que esta linha existe). Um caminho que não existe fica normalizado: a
 * importação de uma pasta que desapareceu continua a dar a mesma chave.
 */
export function externalKeyFor(installPath: string): string {
  let resolved = installPath;
  try {
    resolved = realpathSync(installPath);
  } catch {
    // A pasta não existe (ou foi desmontada): o caminho normalizado serve.
  }
  return normalize(resolved).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}

/**
 * Título legível a partir do nome da pasta.
 *
 * `league-of-legends_v2` → `League Of Legends V2`. Pontos e underscores viram
 * espaços; cada palavra fica com a inicial em maiúscula — excepto as que o
 * utilizador escreveu em maiúsculas completas (siglas como `gta` ficam
 * `Gta`, o que é aceitável: o título é editável na fase de importação).
 */
export function prettyFolderName(installPath: string): string {
  const withoutSeparators = normalize(installPath).replace(/[/\\]+$/, '');
  // Raiz de disco (`C:`, `/`): não há nome de pasta a mostrar.
  if (withoutSeparators === '' || /^[a-zA-Z]:$/.test(withoutSeparators)) {
    return 'Jogo local';
  }
  const raw = basename(withoutSeparators);
  if (raw === '' || raw === '.' || raw === '..') {
    return 'Jogo local';
  }
  const spaced = raw
    .replace(/[._\-+]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (spaced === '') {
    return 'Jogo local';
  }
  return spaced
    .split(' ')
    .map((word) => (word.length === 0 ? word : word[0]!.toUpperCase() + word.slice(1)))
    .join(' ');
}

/** `true` quando um nome de ficheiro parece um executável de jogo. */
export function isExecutableName(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.endsWith('.exe') ||
    lower.endsWith('.x86_64') ||
    lower.endsWith('.x86') ||
    lower.endsWith('.appimage') ||
    lower.endsWith('.sh')
  );
}

/**
 * Nomes que **não** são o executável do jogo.
 *
 * Instaladores, desinstaladores e relatórios de erro vivem ao lado do
 * executável e são a causa clássica de um launcher arrancar a coisa errada.
 */
const NON_GAME_EXECUTABLES: readonly RegExp[] = [
  /^unins/i,
  /^uninst/i,
  /^uninstall/i,
  /^setup/i,
  /^install/i,
  /^crash reporter/i,
  /^crashreport/i,
  /^unitycrash/i,
  /^vcredist/i,
  /^dxsetup/i,
  /^dxwebsetup/i,
  /^dotnet/i,
  /^oalinst/i,
  /^redist/i,
  /^notification/i,
  /^eula/i,
  /^readme/i,
  /^config/i,
  /^settings/i,
  /^options/i,
  /^updater?\./i,
  /^patching/i,
  /^activation/i,
  // Pontes de chat e lançadores de terceiros que vivem **dentro** da pasta do
  // jogo: o Discord escreve `bridge.exe` em `system32`, e a Ubisoft o seu
  // `upc.exe` dentro das pastas de outros programas. A prova real apanhou
  // ambos a serem escolhidos como "o executável do jogo" — e o jogador
  // carregava em Jogar e nada acontecia.
  /^bridge/i,
  /^upc/i,
  /^gameoverlayrenderer/i,
  /^steamerrorreporter/i,
  // Binários do próprio sistema Windows: vivem em qualquer prefixo Wine e não
  // são jogos. Uma pasta sem executável de jogo nenhum devolve `null` — a
  // importação recusa-a com motivo em vez de criar uma entrada que não joga.
  /^rundll(32)?\./i,
  // Componentes do Windows que vivem nos prefixos Wine: nunca são o jogo que
  // o utilizador importou (a prova real apanhou `wmplayer.exe` e
  // `iexplore.exe` a serem escolhidos para uma pasta que é uma loja).
  /^wmplayer\./i,
  /^iexplore\./i,
  /^iexplorer\./i,
  /^explorer\./i,
  /^winhlp32\./i,
  /^mspaint\./i,
  /^write\./i,
  /^sndvol32\./i,
  /^cmd\./i,
  /^conhost\./i,
  /^notepad\./i,
  /^regedit\./i,
  /^taskmgr\./i,
  /^winver\./i,
  /^msinfo32\./i,
  /^systray\./i,
];

/** `true` quando o nome pertence à lista de não-jogos. */
export function isNonGameExecutable(name: string): boolean {
  return NON_GAME_EXECUTABLES.some((pattern) => pattern.test(name));
}

/** Se o caminho usa separadores Windows (diagnóstico de importação). */
export function usesWindowsSeparators(path: string): boolean {
  return path.includes('\\') && !path.includes('/');
}

/** Separador de caminhos do sistema (reexportado para os testes). */
export { sep };