import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FpsReader, FpsTail, fpsDebugChannel, fpsLogPath, fpsReading, parseFpsLine, parseFpsLog, resetFpsReaders } from '../src/main/fps-log.js';

/**
 * FPS medido — a leitura do renderizador.
 *
 * A promessa: o número vem do renderizador, não de quem olha para o
 * relógio. Estes testes travam o parser (uma linha sem os dois campos não
 * é uma medição), a leitura incremental (só o novo conta; um ficheiro que
 * encolhe lê-se do início) e o canal de depuração (acrescenta, não estraga
 * o que o utilizador pôs).
 */

/** Uma linha real do canal `fps` do Wine. */
function linha(approx: string, total: string): string {
  return `01d0:trace:fps:wglSwapBuffers @ approx ${approx}fps, total ${total}fps`;
}

describe('o parser', () => {
  it('lê os dois números de uma linha do renderizador', () => {
    expect(parseFpsLine(linha('15.86', '16.52'))).toEqual({ current: 15.86, average: 16.52 });
  });

  it('uma linha sem medição não é medição', () => {
    expect(parseFpsLine('01d0:trace:d3d:wined3d_device_create')).toBeNull();
    expect(parseFpsLine('GpuFence::Create(): Failed to create ID3D11Fence')).toBeNull();
  });

  it('lê o mais recente de um registo inteiro', () => {
    const texto = [linha('10.00', '12.00'), 'outra linha qualquer', linha('15.86', '16.52')].join('\n');
    expect(parseFpsLog(texto)).toEqual({ current: 15.86, average: 16.52 });
  });

  it('sem nenhuma linha de medição, não há número', () => {
    expect(parseFpsLog('nada de fps aqui\nnem aqui')).toBeNull();
    expect(parseFpsLog('')).toBeNull();
  });
});

describe('o canal de depuração', () => {
  it('sem WINEDEBUG, o canal é só fps', () => {
    expect(fpsDebugChannel(undefined)).toBe('fps');
    expect(fpsDebugChannel('')).toBe('fps');
  });

  it('acrescenta ao que o utilizador já pôs', () => {
    expect(fpsDebugChannel('-all')).toBe('-all+fps');
    expect(fpsDebugChannel('warn+d3d')).toBe('warn+d3d+fps');
  });

  it('não duplica o canal', () => {
    expect(fpsDebugChannel('fps')).toBe('fps');
    expect(fpsDebugChannel('-all+fps')).toBe('-all+fps');
  });
});

describe('a leitura incremental', () => {
  it('lê só o que é novo', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexora-fps-'));
    const caminho = join(dir, 'jogo.log');
    try {
      writeFileSync(caminho, `${linha('10.00', '11.00')}\n`);
      const tail = new FpsTail(caminho);
      expect(tail.read()).toEqual({ current: 10, average: 11 });
      // Nada de novo: nenhuma leitura nova.
      expect(tail.read()).toBeNull();
      writeFileSync(caminho, `${linha('10.00', '11.00')}\n${linha('14.00', '12.00')}\n`);
      expect(tail.read()).toEqual({ current: 14, average: 12 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('um ficheiro que encolheu (jogo reiniciado) lê-se do início', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexora-fps-'));
    const caminho = join(dir, 'jogo.log');
    try {
      writeFileSync(caminho, `${linha('10.00', '11.00')}\n${linha('14.00', '12.00')}\n`);
      const tail = new FpsTail(caminho);
      tail.read();
      // O jogo reiniciou: o ficheiro é mais curto.
      writeFileSync(caminho, `${linha('30.00', '20.00')}\n`);
      expect(tail.read()).toEqual({ current: 30, average: 20 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('sem ficheiro, não há medição', () => {
    const tail = new FpsTail(join(tmpdir(), 'nexora-fps-inexistente.log'));
    expect(tail.read()).toBeNull();
  });
});

describe('o caminho do registo', () => {
  it('fica na pasta de dados do launcher, com um nome por jogo', () => {
    const caminho = fpsLogPath('/dados', '/home/eu/Steam/steamapps/common/REPO');
    expect(caminho.startsWith('/dados/fps/')).toBe(true);
    expect(caminho.endsWith('.log')).toBe(true);
  });
});

describe('a leitura persistente', () => {
  /** Uma linha real do canal `fps` do Wine. */
  const momento = (n: number, approx: string, total: string): string =>
    `${linha(approx, total)}\n`.repeat(n);

  it('a última medição continua a valer enquanto há fotogramas', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexora-fps-'));
    const caminho = join(dir, 'jogo.log');
    try {
      writeFileSync(caminho, momento(3, '15.00', '15.00'));
      const leitor = new FpsReader(caminho, 10_000);
      expect(leitor.read(0)).toEqual({ current: 15, average: 15 });
      // Sem linhas novas, mas dentro da validade: a medição mantém-se —
      // um cartão que desaparecesse entre fotogramas seria pior que nada.
      expect(leitor.read(9_000)).toEqual({ current: 15, average: 15 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('passada a validade sem fotogramas novos, a medição deixa de valer', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexora-fps-'));
    const caminho = join(dir, 'jogo.log');
    try {
      writeFileSync(caminho, momento(1, '15.00', '15.00'));
      const leitor = new FpsReader(caminho, 10_000);
      leitor.read(0);
      expect(leitor.read(11_000)).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('um jogo que reinicia (o ficheiro encolhe) dá a medição nova', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexora-fps-'));
    const caminho = join(dir, 'jogo.log');
    try {
      writeFileSync(caminho, momento(2, '15.00', '15.00'));
      const leitor = new FpsReader(caminho, 10_000);
      expect(leitor.read(0)).toEqual({ current: 15, average: 15 });
      // O jogo reiniciou: o launcher truncou o registo (é assim que ele o
      // abre) e a sessão nova é mais curta que a anterior.
      writeFileSync(caminho, momento(1, '30.00', '30.00'));
      expect(leitor.read(1_000)).toEqual({ current: 30, average: 30 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('sem ficheiro, não há leitura', () => {
    const leitor = new FpsReader(join(tmpdir(), 'nexora-fps-inexistente.log'));
    expect(leitor.read(0)).toBeNull();
  });
});

describe('o leitor partilhado', () => {
  it('a ponte e o overlay leem a mesma medição', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexora-fps-'));
    try {
      mkdirSync(join(dir, 'fps'), { recursive: true });
      // O caminho é o que o leitor constrói: <dados>/fps/<slug do jogo>.log
      writeFileSync(fpsLogPath(dir, 'jogo-1'), `${linha('15.86', '16.52')}\n`);
      resetFpsReaders();
      // A mesma pasta de dados, a mesma chave: dois consumidores, um leitor.
      const primeiro = fpsReading(dir, 'jogo-1');
      const segundo = fpsReading(dir, 'jogo-1');
      expect(primeiro).toEqual({ current: 15.86, average: 16.52 });
      expect(segundo).toEqual(primeiro);
    } finally {
      resetFpsReaders();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('jogos diferentes têm leituras diferentes', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexora-fps-'));
    try {
      mkdirSync(join(dir, 'fps'), { recursive: true });
      writeFileSync(fpsLogPath(dir, 'jogo-a'), `${linha('20.00', '20.00')}\n`);
      writeFileSync(fpsLogPath(dir, 'jogo-b'), `${linha('30.00', '30.00')}\n`);
      resetFpsReaders();
      expect(fpsReading(dir, 'jogo-a')).toEqual({ current: 20, average: 20 });
      expect(fpsReading(dir, 'jogo-b')).toEqual({ current: 30, average: 30 });
    } finally {
      resetFpsReaders();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
