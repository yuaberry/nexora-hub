import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Badge, Card, useInterface } from '@nexora/ui';
import { defaultBindings } from '@nexora/core';

/**
 * Controlos — a bateria, o teclado do jogo e o remap do comando.
 *
 * Três coisas que quem joga pede, e cada uma com a sua honestidade:
 *
 * 1. **a bateria** é lida do sistema — e num desktop não há leitura, e o
 *    cartão diz "sem bateria" em vez de mostrar uma percentagem inventada;
 * 2. **o layout do teclado** é real: o jogo guarda o layout que pede, o
 *    launcher aplica-o quando o jogo começa e repõe o que havia quando
 *    acaba (o teclado do utilizador não é nosso);
 * 3. **o remap do comando** (o comando a carregar teclas, para jogos que só
 *    percebem teclado) está **meio caminho**: a leitura e a tradução estão
 *    feitas e testadas, mas emitir as teclas precisa de duas coisas que
 *    esta máquina ainda não dá — a conta no grupo `input` e uma dependência
 *    nativa para criar o dispositivo virtual. O cartão diz o que falta, e
 *    não oferece um editor que não faz nada.
 */

/** O nome legível de um código de tecla (o que o remap emitiria). */
const KEY_NAMES: Readonly<Record<number, string>> = {
  1: 'Esc', 15: 'Tab', 16: 'Q', 17: 'W', 18: 'E', 28: 'Enter', 30: 'A', 31: 'S', 32: 'D',
  36: 'J', 37: 'K', 38: 'L', 57: 'Espaço', 103: '↑', 105: '←', 106: '→', 108: '↓',
};

/** O nome legível de um código de botão do comando (o padrão do kernel). */
const PAD_NAMES: Readonly<Record<number, string>> = {
  304: 'A', 305: 'B', 307: 'Y', 308: 'X', 310: 'LB', 311: 'RB', 314: 'Select', 315: 'Start', 544: '↑', 545: '↓', 546: '←', 547: '→',
  0: 'manípulo esquerdo', 1: 'manípulo esquerdo',
};

export function ControlsCard({
  gameKey,
}: {
  /** A chave do jogo na biblioteca (a que a configuração pertence). */
  readonly gameKey: string;
}): ReactNode {
  const { t, locale } = useInterface();
  const api = globalThis.window?.nexora;

  const [layouts, setLayouts] = useState<readonly { code: string; description: string }[] | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [gameLayout, setGameLayout] = useState<string | null>(null);
  const [battery, setBattery] = useState<{ percent: number | null; charging: boolean; available: boolean } | null>(null);
  const [remap, setRemap] = useState<{ gamepadConnected: boolean; gamepadPath: string | null; blockedBy: string | null } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (api === undefined) {
      return;
    }
    const [lista, guardado, bateria, remapeamento] = await Promise.all([
      api.controls.layouts(),
      api.controls.layout(gameKey),
      api.controls.battery(),
      api.controls.remap(gameKey),
    ]);
    setLayouts(lista.layouts ?? []);
    setCurrent(lista.current);
    setGameLayout(guardado.ok ? guardado.layout : null);
    setBattery(bateria);
    setRemap(remapeamento.ok && remapeamento.remap ? remapeamento.remap : null);
  }, [api, gameKey]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const onPickLayout = useCallback(
    (value: string) => {
      if (api === undefined) {
        return;
      }
      void (async () => {
        const layout = value === '' ? null : value;
        const resultado = await api.controls.setLayout(gameKey, layout);
        setMessage(resultado.ok ? (layout === null ? t('controls.layout.cleared') : t('controls.layout.saved')) : (resultado.message ?? t('error.generic')));
        await reload();
      })();
    },
    [api, gameKey, reload, t],
  );

  return (
    <Card>
      <div className="nx-stack">
        <div className="hub-row hub-row--between">
          <strong>{t('controls.title')}</strong>
          {battery !== null && battery.available && battery.percent !== null ? (
            <Badge tone={battery.charging ? 'positive' : 'planned'}>
              {battery.charging ? t('controls.battery.charging') : t('controls.battery.discharging')}
            </Badge>
          ) : null}
        </div>

        {/* A bateria — a leitura do sistema, sem percentagem inventada. */}
        <div className="hub-row hub-row--between">
          <span className="nx-subtitle">{t('controls.battery')}</span>
          <span>
            {battery === null
              ? t('common.loading')
              : !battery.available || battery.percent === null
                ? t('controls.battery.none')
                : `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(battery.percent)} %`}
          </span>
        </div>
        <span className="nx-subtitle">{t('controls.battery.hint')}</span>

        {/* O teclado do jogo — guarda-se aqui, aplica-se quando o jogo abre. */}
        <strong className="nx-subtitle">{t('controls.layout')}</strong>
        <div className="hub-row">
          <select
            className="nx-input"
            aria-label={t('controls.layout')}
            value={gameLayout ?? ''}
            onChange={(event) => {
              onPickLayout(event.target.value);
            }}
          >
            <option value="">{t('controls.layout.system')}</option>
            {(layouts ?? []).map((layout) => (
              <option key={layout.code} value={layout.code}>
                {layout.code} — {layout.description}
              </option>
            ))}
          </select>
        </div>
        <span className="nx-subtitle">
          {current === null
            ? t('controls.layout.unknown')
            : t('controls.layout.current', { layout: current })}
          {' · '}
          {t('controls.layout.hint')}
        </span>

        {/* O remap — o que está feito e o que falta, sem fingir. */}
        <strong className="nx-subtitle">{t('controls.remap')}</strong>
        <div className="hub-row hub-row--between">
          <span className="nx-subtitle">{t('controls.remap.state')}</span>
          <Badge tone={remap?.gamepadConnected === true ? 'positive' : 'planned'}>
            {remap?.gamepadConnected === true ? t('controls.remap.connected') : t('controls.remap.notConnected')}
          </Badge>
        </div>
        <span className="nx-subtitle">{t('controls.remap.boundary')}</span>
        <ul className="nx-subtitle" style={{ margin: 0, paddingLeft: '1.1rem', display: 'grid', gap: '0.2rem' }}>
          {defaultBindings().slice(0, 8).map((binding) => (
            <li key={`${binding.kind}-${binding.code}-${binding.direction ?? 'b'}`}>
              {PAD_NAMES[binding.code] ?? `código ${binding.code}`}
              {binding.kind === 'axis' ? (binding.direction === -1 ? ' ←/↑' : ' →/↓') : ''} → {KEY_NAMES[binding.key] ?? `tecla ${binding.key}`}
            </li>
          ))}
        </ul>

        {message === null ? null : <p className="nx-banner"><span>{message}</span></p>}
      </div>
    </Card>
  );
}

/** Os nomes dos layouts (os códigos que a máquina tem). */
