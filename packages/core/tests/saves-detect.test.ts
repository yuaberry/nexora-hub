import { describe, expect, it } from 'vitest';
import { protonPrefixPath, saveCandidates, saveFolderName } from '../src/saves/detect.js';

/**
 * Detecção da pasta de saves — pura.
 *
 * O que estes testes travam: o nome da pasta é normalizado (acentos, pontos,
 * espaços); o prefixo Proton só aparece com AppID **e** caminho de instalação
 * dentro de uma biblioteca da Steam; e sem nenhum dos dois a lista não
 * inventa caminhos.
 */
describe('saveFolderName', () => {
  it('normaliza acentos, pontos e espaços', () => {
    expect(saveFolderName('R.E.P.O.')).toBe('r-e-p-o');
    expect(saveFolderName('Hollow Knight')).toBe('hollow-knight');
    expect(saveFolderName('  TBH: Task Bar Hero! ')).toBe('tbh-task-bar-hero');
    expect(saveFolderName('Counter-Strike 2')).toBe('counter-strike-2');
  });

  it('um título vazio não dá nome', () => {
    expect(saveFolderName('   ')).toBe('');
  });
});

describe('protonPrefixPath', () => {
  it('acha o prefixo dentro de uma biblioteca da Steam', () => {
    const prefixo = protonPrefixPath({
      title: 'R.E.P.O.',
      installPath: '/home/llinux/.local/share/Steam/steamapps/common/RÉPO',
      steamAppId: '3241660',
      home: '/home/llinux',
    });
    expect(prefixo).toBe('/home/llinux/.local/share/Steam/steamapps/compatdata/3241660');
  });

  it('sem AppID ou fora da biblioteca, não há prefixo', () => {
    const base = { title: 'X', installPath: '/home/llinux/jogos/X', home: '/home/llinux' };
    expect(protonPrefixPath({ ...base, steamAppId: null })).toBeNull();
    expect(protonPrefixPath({ ...base, steamAppId: '123' })).toBeNull();
  });
});

describe('saveCandidates', () => {
  it('as pastas nativas vêm antes de tudo', () => {
    const lista = saveCandidates({ title: 'Jogo X', installPath: null, steamAppId: null, home: '/home/llinux' });
    expect(lista[0]?.path).toBe('/home/llinux/.local/share/jogo-x');
    expect(lista[0]?.because).toBe('linux-native');
  });

  it('com AppID e biblioteca, o prefixo Proton entra na lista', () => {
    const lista = saveCandidates({
      title: 'R.E.P.O.',
      installPath: '/home/llinux/.local/share/Steam/steamapps/common/RÉPO',
      steamAppId: '3241660',
      home: '/home/llinux',
    });
    const proton = lista.filter((candidata) => candidata.because.startsWith('proton'));
    expect(proton.length).toBeGreaterThan(0);
    expect(proton[0]?.path).toContain('/compatdata/3241660/pfx/drive_c/users/steamuser/');
  });

  it('um título sem nome não dá candidatas', () => {
    expect(saveCandidates({ title: '!!!', installPath: null, steamAppId: null, home: '/home/llinux' })).toEqual([]);
  });
});
