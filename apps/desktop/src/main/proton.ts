/**
 * Proton — correr os jogos do utilizador com a camada que lhes corresponde.
 *
 * A regra que este módulo impõe nasce de uma prova real: um jogo cujo prefixo
 * foi criado pelo **GE-Proton11-6** crasha (`d3d11: failed to create factory`)
 * quando é aberto com outro Proton — o prefixo fica inválido e o jogo morre.
 * A solução não é apagar nada: é escolher a camada certa.
 *
 * Três regras, por ordem:
 *
 * 1. se a ferramenta que **criou** o prefixo do jogo está instalada, é essa
 *    que corre o jogo — o prefixo é o do jogo, tal como a loja o deixou;
 * 2. corre-se num prefixo **do launcher** (por jogo e ferramenta), nunca no
 *    prefixo da loja — que fica intocado, quanto mais apagado. A prova real
 *    apanhou um prefixo da loja danificado, que fazia morrer qualquer
 *    ferramenta; a solução foi o prefixo próprio, não a remoção do alheio;
 * 3. o ambiente é completo (`DISPLAY`, `XAUTHORITY`, `XDG_RUNTIME_DIR`, …): a
 *    prova real apanhou um jogo que morria com *No displays available* só
 *    porque faltava o `XDG_RUNTIME_DIR` — nada disso é segredo, é ambiente.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join } from 'node:path';

/** Uma ferramenta Proton encontrada na máquina. */
export interface ProtonTool {
  /** O nome como a loja a conhece (`GE-Proton11-6`, `Proton 11.0`, …). */
  readonly name: string;
  /** A pasta da ferramenta (onde vive o executável `proton`). */
  readonly dir: string;
}

/**
 * Os sítios onde as ferramentas de compatibilidade vivem.
 *
 * Por ordem: primeiro as que o utilizador instalou (`compatibilitytools.d`),
 * depois as que vêm no pacote da loja (`steamapps/common/Proton …`) — onde
 * vivem o Proton 11.0 e a Experimental. Um prefixo criado por uma oficial
 * (`11.0-100`) só reconhece a oficial da loja, e ela tem de estar na lista.
 */
function toolRoots(): readonly string[] {
  const home = homedir();
  const oficiais = join(home, '.local', 'share', 'Steam', 'steamapps', 'common');
  return [
    join(home, '.local', 'share', 'Steam', 'compatibilitytools.d'),
    join(home, '.steam', 'steam', 'compatibilitytools.d'),
    oficiais,
  ];
}

/**
 * As ferramentas Proton instaladas — as do utilizador primeiro.
 *
 * A ordem é deliberada: as ferramentas que o utilizador instalou vêm antes
 * das oficiais do pacote da loja, porque é nelas que os prefixos desta
 * máquina nasceram.
 */
export function findProtonTools(): readonly ProtonTool[] {
  const found = new Map<string, string>();
  // Primeiro as que o utilizador instalou e as oficiais da pasta `common` —
  // a ordem do Map é a de inserção, e a ordem importa.
  for (const raiz of toolRoots()) {
    let nomes: readonly string[];
    try {
      nomes = readdirSync(raiz);
    } catch {
      continue;
    }
    for (const nome of nomes) {
      const dir = join(raiz, nome);
      // Só pastas de ferramenta: o nome tem "proton" (Proton, GE-Proton,
      // UMU-Proton) e o executável existe. Uma pasta de jogo que por acaso
      // tenha um ficheiro chamado `proton` não é uma camada de compatibilidade.
      if (!/proton/i.test(nome) || !existsSync(join(dir, 'proton'))) {
        continue;
      }
      // O nome como a loja a conhece (sem o `-x86_64` do sufixo da pasta).
      found.set(nome.replace(/-x86_64$/, ''), dir);
    }
  }
  return [...found.entries()].map(([name, dir]) => ({ name, dir }));
}

/** O nome da ferramenta que criou o prefixo do jogo, ou `null`. */
export function prefixToolName(appId: string): string | null {
  const base = join(homedir(), '.local', 'share', 'Steam', 'steamapps', 'compatdata', appId);
  for (const caminho of [join(base, 'version'), join(base, 'config_info')]) {
    if (!existsSync(caminho)) {
      continue;
    }
    try {
      const texto = readFileSync(caminho, 'utf8');
      const primeira = texto.split('\n')[0]?.trim();
      if (primeira !== undefined && primeira !== '') {
        return primeira;
      }
    } catch {
      // ficheiro ilegível: tenta o próximo
    }
  }
  return null;
}

/** A decisão de que camada corre um jogo, e com que prefixo. */
export type ProtonChoice =
  | {
      readonly ok: true;
      readonly tool: ProtonTool;
      /** A pasta do prefixo a usar. */
      readonly prefix: string;
      /** `true` quando o prefixo é novo (o do jogo fica intocado). */
      readonly fresh: boolean;
      /** Porque esta escolha — para a interface poder explicar. */
      readonly because: 'matching-tool' | 'official-tool';
    }
  | { readonly ok: false; readonly reason: 'no-proton' };

/** A raiz dos compatdata (a mesma da loja). */
export function compatRoot(): string {
  return join(homedir(), '.local', 'share', 'Steam', 'steamapps', 'compatdata');
}

/**
 * Escolhe a camada para um jogo — e o prefixo onde ela corre.
 *
 * A prova real desta fase foi decisiva: o prefixo que a loja tinha criado
 * (GE-Proton11-6) faz **qualquer** ferramenta morrer com *No displays
 * available* — o prefixo está danificado para a detecção de ecrãs. Um prefixo
 * novo, com a mesma ferramenta, corre o jogo. Daí a regra:
 *
 * - corre-se num prefixo **do launcher**, por jogo e ferramenta
 *   (`compatdata/<appid>-nexora-<ferramenta>`): estável, novo na primeira
 *   vez, e **nunca** o prefixo da loja — que fica exactamente como está, nada
 *   é apagado nem reescrito;
 * - a ferramenta preferida é a que criou o prefixo da loja (quando existe),
 *   porque é a que o jogo conhecia; sem ela, a Experimental.
 */
export function chooseProton(appId: string): ProtonChoice {
  const tools = findProtonTools();
  if (tools.length === 0) {
    return { ok: false, reason: 'no-proton' };
  }
  const preferida = prefixToolName(appId);
  // O prefixo guarda a versão da ferramenta que o criou: o oficial escreve
  // `11.0-100`, e a ferramenta chama-se `Proton 11.0` — o casamento é pelo
  // início da versão, não pelo nome inteiro.
  const igual =
    preferida === null
      ? undefined
      : tools.find((tool) => {
          if (tool.name === preferida) {
            return true;
          }
          const versao = tool.name.replace(/^Proton\s+/, '');
          return versao !== '' && preferida.startsWith(versao);
        });
  const tool = igual ?? tools.find((item) => item.name === 'Proton Experimental') ?? tools.find((item) => item.name.startsWith('Proton ')) ?? tools[0];
  if (tool === undefined) {
    return { ok: false, reason: 'no-proton' };
  }
  return {
    ok: true,
    tool,
    // Prefixo do launcher: o da loja fica intocado (nada é apagado).
    prefix: join(compatRoot(), `${appId}-nexora-${slug(tool.name)}`),
    fresh: true,
    because: igual === undefined ? 'official-tool' : 'matching-tool',
  };
}

/** Nome de pasta seguro para uma ferramenta. */
function slug(nome: string): string {
  return nome.replace(/[^a-z0-9-]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase();
}

/**
 * O ambiente completo do jogo.
 *
 * A prova real apanhou dois ambientes incompletos: sem `XDG_RUNTIME_DIR` o SDL
 * do jogo morre com *No displays available*, e as variáveis que injudem
 * bibliotecas noutros processos (`LD_PRELOAD`, `LD_AUDIT`) fazem o contrário
 * do que prometem. Aqui o ambiente é o do utilizador, completo e limpo.
 */
export function protonGameEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined) {
      continue;
    }
    if (key === 'LD_PRELOAD' || key === 'LD_AUDIT' || key === 'LD_LIBRARY_PATH') {
      continue;
    }
    if (key.startsWith('SLS')) {
      continue;
    }
    env[key] = value;
  }
  if (env['XDG_RUNTIME_DIR'] === undefined || env['XDG_RUNTIME_DIR'] === '') {
    env['XDG_RUNTIME_DIR'] = join('/run', 'user', String(process.getuid?.() ?? 1000));
  }
  if (env['DISPLAY'] === undefined || env['DISPLAY'] === '') {
    env['DISPLAY'] = ':0';
  }
  if (env['XAUTHORITY'] === undefined || env['XAUTHORITY'] === '') {
    env['XAUTHORITY'] = join(homedir(), '.Xauthority');
  }
  return env;
}

/**
 * O executável do jogo — como está na base, ou dentro da pasta de instalação.
 *
 * A base guarda o caminho **absoluto** (foi assim que a importação o detectou);
 * juntá-lo à pasta daria um caminho que não existe e o jogo nunca arrancava.
 * Nada é adivinhado: só passa um caminho que existe no disco.
 */
export function gameExecutablePath(installPath: string, executable: string): string | null {
  if (isAbsolute(executable) && existsSync(executable)) {
    return executable;
  }
  const direto = join(installPath, executable);
  return existsSync(direto) ? direto : null;
}

/** O nome da pasta de um jogo (para o compatdata quando não há AppID). */
export function fallbackAppId(installPath: string): string {
  return dirname(installPath).replace(/[^a-z0-9-]+/gi, '-').slice(0, 64).toLowerCase();
}

/**
 * Cria a pasta do prefixo, se faltar.
 *
 * A prova real ensinou: o Proton **não** cria a pasta do compatdata — abre o
 * `pfx.lock` dentro dela e morre com `FileNotFoundError` quando ela não
 * existe. É a mesma lição do prefixo Wine: quem arranca cria o directório.
 */
export function ensureProtonPrefix(prefix: string): void {
  mkdirSync(prefix, { recursive: true });
}