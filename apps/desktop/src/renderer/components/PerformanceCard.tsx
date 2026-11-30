import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Badge, Card, useInterface } from '@nexora/ui';
import type { TelemetrySampleView } from '../../shared/preload-api.js';

/**
 * Desempenho — as leituras reais do sistema.
 *
 * CPU, memória e temperaturas vêm do `/proc` e do `/sys`: medidas, não
 * estimativas. O **FPS** também é medido — pelo renderizador do jogo: o
 * launcher corre o jogo com o canal `fps` do Wine ligado, guarda a saída
 * num ficheiro seu e lê a última linha (o fotograma apresentado agora e a
 * média desde o arranque). Sem leitura — jogo nativo, ou aberto por outro
 * lado — o cartão diz "sem medição", nunca um número inventado.
 */

/** Intervalo entre amostras (a CPU mede-se por diferença). */
const SAMPLE_MS = 2_000;

export function PerformanceCard({
  label,
  gameKey,
}: {
  readonly label?: string;
  /** O jogo em medição (a chave da biblioteca), quando há um a correr. */
  readonly gameKey?: string;
}): ReactNode {
  const { t, locale } = useInterface();
  const api = globalThis.window?.nexora;
  const [sample, setSample] = useState<TelemetrySampleView | null>(null);
  const [fps, setFps] = useState<{ current: number; average: number } | null>(null);

  const reload = useCallback(async () => {
    if (api === undefined) {
      return;
    }
    setSample(await api.telemetry.sample());
    if (gameKey !== undefined && gameKey !== '') {
      setFps(await api.watch.fps(gameKey));
    }
  }, [api, gameKey]);

  useEffect(() => {
    void reload();
    const timer = setInterval(() => {
      void reload();
    }, SAMPLE_MS);
    return () => {
      clearInterval(timer);
    };
  }, [reload]);

  const hottest = sample?.temperatures[0] ?? null;
  const percent = (value: number | null | undefined): string =>
    value === null || value === undefined ? t('perf.unknown') : `${format(value, locale)} %`;

  return (
    <Card>
      <div className="nx-stack">
        <strong>{label ?? t('perf.title')}</strong>
        <div className="hub-settings-grid">
          <div className="nx-stack">
            <span className="nx-subtitle">{t('perf.cpu')}</span>
            <span className="hub-hero__title">{percent(sample?.cpuPercent)}</span>
          </div>
          <div className="nx-stack">
            <span className="nx-subtitle">{t('perf.memory')}</span>
            <span className="hub-hero__title">{percent(sample?.memoryPercent)}</span>
          </div>
          <div className="nx-stack">
            <span className="nx-subtitle">{t('perf.temperature')}</span>
            <span className="hub-hero__title">
              {hottest === null ? t('perf.unknown') : `${format(hottest.celsius, locale)} °C`}
            </span>
            <span className="nx-subtitle">
              {hottest === null ? t('perf.noSensors') : `${hottest.chip}${hottest.label === null ? '' : ` · ${hottest.label}`}`}
            </span>
          </div>
          <div className="nx-stack">
            <span className="nx-subtitle">{t('perf.load')}</span>
            <span className="hub-hero__title">
              {sample?.loadAverage === null || sample?.loadAverage === undefined
                ? t('perf.unknown')
                : format(sample.loadAverage, locale)}
            </span>
          </div>
        </div>
        <div className="hub-row hub-row--between">
          <span className="nx-subtitle">{t('perf.fps')}</span>
          {fps === null ? null : <Badge tone="positive">{t('perf.fps.measured')}</Badge>}
        </div>
        {fps === null ? (
          <span className="nx-subtitle">{t('perf.fps.none')}</span>
        ) : (
          <span className="hub-hero__title">
            {t('perf.fps.value', { current: format(fps.current, locale), average: format(fps.average, locale) })}
          </span>
        )}
        <span className="nx-subtitle">{t('perf.fps.reading')}</span>
        <span className="nx-subtitle">{t('perf.hint')}</span>
      </div>
    </Card>
  );
}

/** Número formatado no idioma (uma casa decimal quando faz sentido). */
function format(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
}