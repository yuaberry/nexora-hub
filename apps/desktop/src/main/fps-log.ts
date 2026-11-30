import { openSync, readSync, closeSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * FPS medido — a leitura do que o renderizador diz.
 *
 * A regra do projecto: nada de números inventados. O FPS não é estimado
 * pela rapidez da interface: é **lido do renderizador do jogo**. O Wine
 * (e portanto o Proton) tem um canal de depuração, `fps`, que imprime uma
 * linha por fotograma apresentado:
 *
 *   `…:trace:fps:wglSwapBuffers @ approx 15.86fps, total 16.52fps`
 *
 * O launcher liga esse canal quando corre um jogo, guarda a saída num
 * ficheiro **dele** (na pasta de dados, nunca na da loja) e lê a última
 * linha: `approx` é o que o ecrã mostrou agora, `total` é a média desde o
 * arranque. Se o canal não existir ou o jogo for nativo, a leitura é
 * `null` — e a interface diz "sem medição", não um número que ninguém mediu.
 */

/** Uma leitura de FPS. */
export interface FpsReading {
  /** FPS instantâneo do último fotograma (o `approx` do renderizador). */
  readonly current: number;
  /** Média desde o arranque do jogo (o `total` do renderizador). */
  readonly average: number;
  /** Nome do jogo a que a leitura pertence. */
  readonly gameKey: string;
}

/**
 * O caminho do registo de FPS de um jogo.
 *
 * A pasta é a dos dados do launcher (`.dev-data` em desenvolvimento, a do
 * utilizador quando empacotado) — nunca a da loja.
 */
export function fpsLogPath(dataDir: string, gameKey: string): string {
  const slug = gameKey.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 64);
  return join(dataDir, 'fps', `${slug || 'jogo'}.log`);
}

/**
 * Lê uma linha do registo e devolve a medição, ou `null`.
 *
 * Função pura: a linha entra, os dois números saem. Uma linha sem os dois
 * campos não é uma medição — e não se adivinha o que falta.
 */
export function parseFpsLine(line: string): { current: number; average: number } | null {
  const match = /approx\s+([0-9.]+)fps,\s*total\s+([0-9.]+)fps/.exec(line);
  if (match === null) {
    return null;
  }
  const current = Number(match[1]);
  const average = Number(match[2]);
  if (!Number.isFinite(current) || !Number.isFinite(average)) {
    return null;
  }
  return { current, average };
}

/** A última medição de um texto de registo (ou `null` quando não há). */
export function parseFpsLog(text: string): { current: number; average: number } | null {
  const lines = text.split('\n');
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index];
    if (line === undefined) {
      continue;
    }
    const reading = parseFpsLine(line);
    if (reading !== null) {
      return reading;
    }
  }
  return null;
}

/**
 * O canal de depuração a juntar ao ambiente do jogo.
 *
 * Se o ambiente já tiver um `WINEDEBUG`, o `fps` é **acrescentado** (com
 * `+`): mexer no que o utilizador pôs lá seria estragar a configuração
 * dele. Sem nada, o canal é só `fps`.
 */
export function fpsDebugChannel(existing: string | undefined): string {
  if (existing === undefined || existing.trim() === '') {
    return 'fps';
  }
  return existing.includes('fps') ? existing : `${existing}+fps`;
}

/**
 * A leitura incremental de um registo de FPS.
 *
 * O ficheiro cresce enquanto o jogo corre; o leitor guarda a posição e lê
 * só o que é novo. Um ficheiro que encolhe (o jogo reiniciou e truncou) é
 * lido do início — a medição anterior já não vale.
 */
export class FpsTail {
  private offset = 0;

  constructor(private readonly path: string) {}

  /** A última medição conhecida, lendo apenas o que é novo. */
  read(): { current: number; average: number } | null {
    try {
      const size = readFileSync(this.path).length;
      if (size < this.offset) {
        this.offset = 0;
      }
      if (size === this.offset) {
        return null;
      }
      const fd = openSync(this.path, 'r');
      try {
        const buffer = Buffer.alloc(size - this.offset);
        const bytes = readSync(fd, buffer, 0, buffer.length, this.offset);
        this.offset += bytes;
        return parseFpsLog(buffer.subarray(0, bytes).toString('utf8'));
      } finally {
        closeSync(fd);
      }
    } catch {
      // Sem ficheiro (jogo nativo, ou ainda não começou): não há medição.
      return null;
    }
  }
}

/**
 * A leitura persistente de um registo de FPS.
 *
 * O registo só cresce quando o renderizador apresenta fotogramas: entre
 * dois fotogramas não há linha nova, e a última medição conhecida continua
 * a valer. O que não pode é uma leitura que **desaparece** — um cartão que
 * mostrasse o FPS por um segundo e "sem medição" no seguinte seria pior que
 * não medir nada.
 *
 * Daí a validade da própria leitura: passado o prazo sem linhas novas, o
 * jogo deve ter saido (ou o renderizador parou) e a medição deixa de valer —
 * `null`, honesto. O prazo é injectado (testa-se sem relógio).
 */
export class FpsReader {
  private readonly tail: FpsTail;
  private ultima: { current: number; average: number } | null = null;
  private ultimoEm = 0;

  constructor(
    path: string,
    /** Milissegundos que uma leitura continua a valer sem linhas novas. */
    private readonly validaMs = 10_000,
  ) {
    this.tail = new FpsTail(path);
  }

  /** A leitura actual, ou `null` quando não há (ou já não vale). */
  read(agora: number): { current: number; average: number } | null {
    const nova = this.tail.read();
    if (nova !== null) {
      this.ultima = nova;
      this.ultimoEm = agora;
      return nova;
    }
    if (this.ultima !== null && agora - this.ultimoEm <= this.validaMs) {
      return this.ultima;
    }
    return null;
  }
}

/**
 * A leitura de FPS de um jogo, partilhada pelo processo principal.
 *
 * A ponte (`fps:read`) e o overlay leem a mesma medição: um leitor por
 * jogo, vivo enquanto o processo principal durar — a posição de leitura e
 * a última medição não se perdem entre consumidores. A pasta de dados é
 * injectada (a mesma da base local) para que os testes não dependam do
 * caminho real.
 */
const readers = new Map<string, FpsReader>();

/** A leitura actual de um jogo (ou `null` quando não há, ou já não vale). */
export function fpsReading(dataDir: string, gameKey: string, agora = Date.now()): { current: number; average: number } | null {
  let reader = readers.get(gameKey);
  if (reader === undefined) {
    reader = new FpsReader(fpsLogPath(dataDir, gameKey));
    readers.set(gameKey, reader);
  }
  return reader.read(agora);
}

/** Esquece os leitores (os testes e o encerramento da app). */
export function resetFpsReaders(): void {
  readers.clear();
}

/** A pasta dos dados do launcher (a mesma da base local). */
export function dataDirOf(databasePath: string): string {
  return dirname(databasePath);
}

/** O caminho do registo a partir da base de dados (atalho para os testes). */
export function fpsLogFromDatabase(databasePath: string, gameKey: string): string {
  return fpsLogPath(dataDirOf(databasePath), gameKey);
}