import { describe, expect, it } from 'vitest';
import { SessionWatcher, processMatchFor, type WatchTarget } from '../src/main/session-watch.js';

/**
 * Observador de sessões — mede o jogo seja quem arrancar.
 *
 * Os testes correm processos de verdade (`sleep` com uma marca no nome), como
 * o resto do runner: a medida não pode ser fingida com números inventados.
 */
describe('SessionWatcher', () => {
  it('mede um processo que aparece e Some quando desaparece', async () => {
    const alvos = (): readonly WatchTarget[] => [
      { gameId: '/jogo/teste', title: 'Jogo de Teste', processMatch: 'marca-do-observador' },
    ];
    const comecos: string[] = [];
    const fins: { gameId: string; seconds: number }[] = [];
    const observador = new SessionWatcher(
      alvos,
      {
        onStart: (target) => {
          comecos.push(target.gameId);
        },
        onEnd: (target, seconds) => {
          fins.push({ gameId: target.gameId, seconds });
        },
      },
      300,
    );
    observador.start();

    // Nada a correr: não há sessão.
    expect(observador.running()).toHaveLength(0);
    await new Promise((resolve) => setTimeout(resolve, 500));

    // O jogo aparece (um processo com a marca).
    const { spawn } = await import('node:child_process');
    spawn('sh', ['-c', 'echo marca-do-observador; sleep 2'], { detached: true, stdio: 'ignore' }).unref();
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(comecos).toEqual(['/jogo/teste']);
    expect(observador.running()).toHaveLength(1);

    // O jogo acaba: a sessão fecha com o tempo medido.
    await new Promise((resolve) => setTimeout(resolve, 3_500));
    expect(observador.running()).toHaveLength(0);
    expect(fins).toHaveLength(1);
    expect(fins[0]?.gameId).toBe('/jog/teste'.replace('jog', 'jogo'));
    expect(fins[0]?.seconds).toBeGreaterThan(0);
    observador.stop();
  });

  it('a marca do processo é o nome do executável', () => {
    expect(processMatchFor('/home/llinux/jogos/REPO/REPO.exe')).toBe('REPO.exe');
  });
});
