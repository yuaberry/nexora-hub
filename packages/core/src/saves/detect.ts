/**
 * Detecção da pasta de saves — pura, sem tocar no disco.
 *
 * Um snapshot da pasta **errada** é o bug clássico: arquivar a pasta de
 * instalação inteira (2,1 GB no R.E.P.O.) em vez dos 3 MB do progresso, e
 * restaurar o jogo inteiro para cima do que já existe. Daí a regra: a pasta
 * de saves é **encontrada** por ordem declarada, e só escolhida à mão quando
 * nenhuma das candidatas existe.
 *
 * A ordem nasce da forma como os jogos guardam o progresso:
 *
 * 1. **Linux nativo** — `~/.local/share/<jogo>` e `~/.config/<jogo>`;
 * 2. **Proton/Wine** — o prefixo do jogo, em `drive_c/users/steamuser/`:
 *    `AppData/LocalLow/<publicadora>/<jogo>`, `AppData/Roaming/<jogo>…`;
 * 3. **Documentos** — `Saved Games` e `My Documents` dentro do prefixo, para
 *    os jogos que guardam lá.
 *
 * Cada candidata é um caminho **possível**; quem escolhe a que existe é o
 * módulo do disco (`apps/desktop`), não este. Aqui a lista é pura — e por
 * isso testável sem sistema de ficheiros.
 */

/** O que a detecção precisa de saber de um jogo. */
export interface SaveCandidateInput {
  /** O título real do jogo (como está na biblioteca). */
  readonly title: string;
  /** A pasta de instalação (para os prefixos e as pastas irmãs). */
  readonly installPath: string | null;
  /** O AppID da Steam, quando o jogo veio da loja. */
  readonly steamAppId: string | null;
  /** A home do utilizador (injectável nos testes). */
  readonly home: string;
}

/** Uma candidata a pasta de saves, com o motivo de estar na lista. */
export interface SaveCandidate {
  readonly path: string;
  /** Porque esta candidata existe — a interface explica ao utilizador. */
  readonly because: 'linux-native' | 'proton-appdata-locallow' | 'proton-appdata-roaming' | 'proton-documents';
}

/** Nome normalizado de uma pasta (`R.E.P.O.` → `repo`, `Hollow Knight` → `hollow-knight`). */
export function saveFolderName(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * As candidatas a pasta de saves, por ordem de preferência.
 *
 * O prefixo Proton vive onde a loja o pôs (`…/steamapps/compatdata/<appid>/`),
 * e a pasta do utilizador noutro sítio — nenhum caminho é adivinhado sem o
 * AppID ou sem a instalação: sem esses, a lista fica vazia e quem instala
 * diz "não encontrei" em vez de mostrar uma pasta que não existe.
 */
export function saveCandidates(input: SaveCandidateInput): readonly SaveCandidate[] {
  const candidatas: SaveCandidate[] = [];
  const nome = saveFolderName(input.title);
  if (nome === '') {
    return candidatas;
  }

  // 1) Linux nativo — o costume dos jogos nativos.
  candidatas.push({ path: `${input.home}/.local/share/${nome}`, because: 'linux-native' });
  candidatas.push({ path: `${input.home}/.config/${nome}`, because: 'linux-native' });

  // 2) Proton/Wine — o prefixo do jogo (só com AppID conhecido). A estrutura
  //    é `<prefixo>/pfx/drive_c/users/steamuser/…`.
  if (input.steamAppId !== null) {
    const prefix = protonPrefixPath(input);
    if (prefix !== null) {
      const user = `${prefix}/pfx/drive_c/users/steamuser`;
      // `LocalLow/<publicadora>/<jogo>` — o caso do Unity. A publicadora não é
      // sabida: a lista inclui a pasta do jogo, e quem resolve no disco
      // desce um nível (`LocalLow/*/<jogo>`) quando nenhuma candidata serve.
      candidatas.push({ path: `${user}/AppData/LocalLow/${input.title}`, because: 'proton-appdata-locallow' });
      candidatas.push({ path: `${user}/AppData/Roaming/${input.title}`, because: 'proton-appdata-roaming' });
      candidatas.push({ path: `${user}/AppData/Local/${input.title}`, because: 'proton-appdata-roaming' });
      candidatas.push({ path: `${user}/Saved Games`, because: 'proton-documents' });
      candidatas.push({ path: `${user}/Documents`, because: 'proton-documents' });
    }
  }

  // 3) Uma pasta `saves` ao lado da instalação — o costume de jogos pequenos.
  if (input.installPath !== null) {
    candidatas.push({ path: `${input.installPath}/../save`, because: 'linux-native' });
  }

  return candidatas;
}

/**
 * A pasta do prefixo Proton de um jogo, ou `null`.
 *
 * O prefixo vive dentro da biblioteca da Steam onde o jogo está instalado:
 * `<biblioteca>/steamapps/compatdata/<appid>/`. Com o caminho da instalação,
 * a biblioteca é a pasta **mãe** de `steamapps/common`.
 */
export function protonPrefixPath(input: SaveCandidateInput): string | null {
  if (input.steamAppId === null || input.installPath === null) {
    return null;
  }
  const marco = '/steamapps/common/';
  const indice = input.installPath.indexOf(marco);
  if (indice === -1) {
    return null;
  }
  return `${input.installPath.slice(0, indice)}/steamapps/compatdata/${input.steamAppId}`;
}