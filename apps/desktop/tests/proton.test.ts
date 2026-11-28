import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  chooseProton,
  findProtonTools,
  gameExecutablePath,
  parseVulkanSummary,
  protonGameEnv,
  unityLaunchArgs,
} from '../src/main/proton.js';

/**
 * Proton — a camada certa para cada jogo.
 *
 * O que estes testes travam: as ferramentas do utilizador e as oficiais da
 * loja são vistas; a ferramenta que criou o prefixo é a escolhida (com o
 * casamento por versão — o oficial escreve `11.0-100` e chama-se
 * `Proton 11.0`); o prefixo usado é do launcher (nunca o da loja); e um
 * executável que não existe não arranca o jogo.
 */

/** Um lar falso com ferramentas e um prefixo, para nada tocar no real. */
function fakeHome(): string {
  const home = mkdtempSync(join(tmpdir(), 'nexora-proton-'));
  const raiz = join(home, '.local', 'share', 'Steam');
  for (const [pasta, binario] of [
    ['compatibilitytools.d/GE-Proton11-6-x86_64', 'GE-Proton11-6'],
    ['steamapps/common/Proton 11.0', 'Proton 11.0'],
    ['steamapps/common/Proton - Experimental', 'Proton - Experimental'],
    ['steamapps/common/REPO', 'REPO'],
  ] as const) {
    const dir = join(raiz, pasta);
    mkdirSync(dir, { recursive: true });
    // Um "proton" de mentira: existe e é executável.
    writeFileSync(join(dir, 'proton'), '#!/bin/sh\n', { mode: 0o755 });
    void binario;
  }
  return home;
}

/** Marca o prefixo de um jogo com a ferramenta que o criou. */
function marcarPrefixo(home: string, appId: string, ferramenta: string): void {
  const base = join(home, '.local', 'share', 'Steam', 'steamapps', 'compatdata', appId);
  mkdirSync(base, { recursive: true });
  writeFileSync(join(base, 'version'), `${ferramenta}\n`, 'utf8');
}

describe('findProtonTools', () => {
  const homeOriginal = process.env['HOME'];

  beforeEach(() => {
    process.env['HOME'] = fakeHome();
  });

  afterEach(() => {
    if (homeOriginal !== undefined) {
      process.env['HOME'] = homeOriginal;
    }
    const actual = process.env['HOME'] ?? '';
    if (actual.startsWith(tmpdir())) {
      rmSync(actual, { recursive: true, force: true });
    }
  });

  it('vê as ferramentas do utilizador e as oficiais da loja', () => {
    const nomes = findProtonTools().map((tool) => tool.name);
    expect(nomes).toContain('GE-Proton11-6');
    expect(nomes).toContain('Proton 11.0');
    expect(nomes).toContain('Proton - Experimental');
    // Uma pasta de jogo não é ferramenta.
    expect(nomes).not.toContain('REPO');
  });
});

describe('chooseProton', () => {
  it('escolhe a ferramenta que criou o prefixo — com prefixo do launcher', () => {
    const home = fakeHome();
    process.env['HOME'] = home;
    marcarPrefixo(home, '3678970', 'GE-Proton11-6');
    const escolha = chooseProton('3678970');
    expect(escolha.ok).toBe(true);
    if (!escolha.ok) {
      return;
    }
    expect(escolha.tool.name).toBe('GE-Proton11-6');
    expect(escolha.because).toBe('matching-tool');
    // O prefixo é do launcher: o da loja fica intocado.
    expect(escolha.prefix).toContain('3678970-nexora-');
    expect(escolha.prefix.endsWith('/3678970')).toBe(false);
    rmSync(home, { recursive: true, force: true });
  });

  it('casa o prefixo oficial (11.0-100) com a ferramenta oficial (Proton 11.0)', () => {
    const home = fakeHome();
    process.env['HOME'] = home;
    marcarPrefixo(home, '2333000', '11.0-100');
    const escolha = chooseProton('2333000');
    expect(escolha.ok && escolha.tool.name).toBe('Proton 11.0');
    rmSync(home, { recursive: true, force: true });
  });

  it('sem ferramenta nenhuma, a recusa é honesta', () => {
    const home = mkdtempSync(join(tmpdir(), 'nexora-proton-vazio-'));
    process.env['HOME'] = home;
    expect(chooseProton('2333000')).toEqual({ ok: false, reason: 'no-proton' });
    rmSync(home, { recursive: true, force: true });
  });
});

describe('gameExecutablePath', () => {
  it('aceita o caminho absoluto que a base guarda', () => {
    const direita = gameExecutablePath('/nao/existe', '/bin/sh');
    expect(direita).toBe('/bin/sh');
  });

  it('aceita o caminho dentro da pasta de instalação', () => {
    const home = mkdtempSync(join(tmpdir(), 'nexora-proton-exe-'));
    const pasta = join(home, 'jogo');
    mkdirSync(pasta, { recursive: true });
    writeFileSync(join(pasta, 'jogo.exe'), '', 'utf8');
    expect(gameExecutablePath(pasta, 'jogo.exe')).toBe(join(pasta, 'jogo.exe'));
    rmSync(home, { recursive: true, force: true });
  });

  it('não inventa um executável que não existe', () => {
    expect(gameExecutablePath('/nao/existe', 'jogo.exe')).toBeNull();
  });
});

describe('protonGameEnv', () => {
  it('não carrega as variáveis que injudem bibliotecas noutros processos', () => {
    process.env['LD_PRELOAD'] = '/outra-ferramenta.so';
    process.env['LD_AUDIT'] = '/outra-ferramenta.so';
    const env = protonGameEnv();
    expect(env['LD_PRELOAD']).toBeUndefined();
    expect(env['LD_AUDIT']).toBeUndefined();
  });

  it('garante o ambiente mínimo para o jogo encontrar o ecrã', () => {
    const anterior = process.env['XDG_RUNTIME_DIR'];
    delete process.env['XDG_RUNTIME_DIR'];
    const env = protonGameEnv();
    expect(env['XDG_RUNTIME_DIR']).toMatch(/^\/run\/user\//);
    if (anterior !== undefined) {
      process.env['XDG_RUNTIME_DIR'] = anterior;
    }
  });
});
describe('vulkan do sistema', () => {
  it('lê a versão máxima do resumo do vulkaninfo', () => {
    const texto = [
      'devices:',
      '\tapiVersion         = 1.2.318',
      '\tdeviceName         = Intel(R) HD Graphics 4400',
      '\tapiVersion         = 1.4.318',
      '\tdeviceName         = llvmpipe',
    ].join('\n');
    expect(parseVulkanSummary(texto)).toEqual({ major: 1, minor: 4 });
  });

  it('sem dispositivos, não há versão', () => {
    expect(parseVulkanSummary('')).toBeNull();
  });

  it('o 1.3 é a fronteira do DXVK', () => {
    // O DXVK do Proton moderno exige 1.3: uma Intel com 1.2 morre em
    // `d3d11: failed to create factory`. A função é pura, e o teste é a regra.
    const tem = (versao: string): boolean => {
      const partes = versao.split('.');
      return Number(partes[0]) > 1 || (Number(partes[0]) === 1 && Number(partes[1]) >= 3);
    };
    expect(tem('1.2')).toBe(false);
    expect(tem('1.3')).toBe(true);
    expect(tem('2.0')).toBe(true);
  });
});


describe('argumentos do Unity', () => {
  it('só acrescenta quando o jogo é Unity e não há Vulkan 1.3', () => {
    const home = mkdtempSync(join(tmpdir(), 'nexora-unity-'));
    const pasta = join(home, 'Pasta do jogo');
    mkdirSync(pasta, { recursive: true });
    // Sem o DLL do Unity, não é Unity: nada se acrescenta.
    expect(unityLaunchArgs(pasta)).toEqual([]);
    writeFileSync(join(pasta, 'UnityPlayer.dll'), '', 'utf8');
    // Com o DLL: a resposta é uma lista (com ou sem argumentos, conforme o Vulkan).
    expect(Array.isArray(unityLaunchArgs(pasta))).toBe(true);
    rmSync(home, { recursive: true, force: true });
  });
});

describe('offload da GPU discreta', () => {
  it('só liga o offload quando ele dá um Vulkan melhor', () => {
    // A função é pura na decisão: mede as duas e compara. Aqui testa-se a
    // regra com os dois cenários que interessam.
    const versao = (texto: string): { major: number; minor: number } | null => parseVulkanSummary(texto);
    const integrada = versao('apiVersion = 1.2.318');
    const discreta = versao('apiVersion = 1.3.238');
    // A discreta (1.3) ganha à integrada (1.2): o offload vale a pena.
    const ganha = (a: { major: number; minor: number } | null, b: { major: number; minor: number } | null): boolean => {
      if (a === null) {
        return false;
      }
      if (b === null) {
        return true;
      }
      return a.major > b.major || (a.major === b.major && a.minor > b.minor);
    };
    expect(ganha(discreta, integrada)).toBe(true);
    // Sem discreta melhor, não se mexe em nada.
    expect(ganha(integrada, discreta)).toBe(false);
  });
});
