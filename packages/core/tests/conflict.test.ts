import { describe, expect, it } from 'vitest';
import { conflictChoices, hasConflictChoice } from '../src/social/conflict.js';
import type { CloudSaveEntry } from '../../cloud/src/cloud-saves.js';
import type { SaveSnapshotRecord } from '../../cloud/src/snapshots.js';

/**
 * As escolhas de um conflito — o que se pode escolher.
 *
 * Regra: uma escolha existe quando o lado respectivo existe. Quem só tem
 * versão local não recebe "usar a da nuvem"; quem só tem a da nuvem não
 * recebe "ficar com a minha". E com os dois lados, a escolha é real — duas
 * opções, na ordem em que a interface as mostra.
 */

/** Um snapshot local de teste. */
function local(revision = 3): SaveSnapshotRecord {
  return {
    id: 'local-1',
    gameId: 'jogo',
    label: 'Guardado automático · 12:00',
    createdAt: '2026-01-01T12:00:00.000Z',
    path: '/tmp/save',
    sizeBytes: 40_498,
    checksum: 'abc',
    revision,
  };
}

/** Uma versão da nuvem de teste. */
function remota(revision = 3): CloudSaveEntry {
  return {
    id: 'cloud-1',
    gameKey: 'jogo',
    label: 'Guardado automático · 12:00',
    checksum: 'def',
    sizeBytes: 40_000,
    revision,
    createdAt: '2026-01-01T11:00:00.000Z',
  };
}

describe('as escolhas de um conflito', () => {
  it('com os dois lados, as duas escolhas existem', () => {
    const choices = conflictChoices(local(), remota());
    expect(choices.map((choice) => choice.kind)).toEqual(['keep-local', 'take-remote']);
    expect(hasConflictChoice(local(), remota())).toBe(true);
  });

  it('cada escolha carrega as duas versões, para a interface mostrar', () => {
    const [keep, take] = conflictChoices(local(), remota());
    expect(keep?.local?.sizeBytes).toBe(40_498);
    expect(keep?.remote?.sizeBytes).toBe(40_000);
    expect(take?.remote?.sizeBytes).toBe(40_000);
  });

  it('só com versão local, uma escolha', () => {
    const choices = conflictChoices(local(), undefined);
    expect(choices.map((choice) => choice.kind)).toEqual(['keep-local']);
    expect(hasConflictChoice(local(), undefined)).toBe(false);
  });

  it('só com versão na nuvem, uma escolha', () => {
    const choices = conflictChoices(undefined, remota());
    expect(choices.map((choice) => choice.kind)).toEqual(['take-remote']);
    expect(hasConflictChoice(undefined, remota())).toBe(false);
  });

  it('sem nenhum lado, nenhuma escolha', () => {
    expect(conflictChoices(undefined, undefined)).toEqual([]);
    expect(hasConflictChoice(undefined, undefined)).toBe(false);
  });
});