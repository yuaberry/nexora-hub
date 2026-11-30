/**
 * A escolha de um conflito de saves — o que a interface oferece.
 *
 * Mora no núcleo (e não no pacote dos saves na nuvem) porque o renderer
 * precisa dela e o renderer nunca importa módulos do Node: a regra é pura, e
 * o pacote da nuvem tem o que é do sistema — arquivos e rede.
 *
 * Quando os dois lados têm progresso diferente (`diverged`), quem joga
 * decide. A decisão não é um texto solto na interface: são duas escolhas
 * concretas, e cada uma só existe quando o lado respectivo existe — não se
 * oferece "ficar com a minha" a quem não tem versão local, nem "usar a da
 * nuvem" a quem não tem versão na nuvem.
 *
 * A escolha em si é das outras camadas (enviar ou restaurar, pelas pontes
 * que já criam o snapshot de segurança); aqui só se decide **o que se pode
 * escolher** — e testa-se sem disco nem rede. As versões são genéricas: o
 * domínio não precisa de saber como a interface as representa, só precisa
 * de as levar consigo.
 */

/** O que uma escolha faz. */
export interface ConflictChoice<L, R> {
  /** Identificador estável da escolha. */
  readonly kind: 'keep-local' | 'take-remote';
  /** A versão local em jogo, se existir. */
  readonly local: L | null;
  /** A versão da nuvem em jogo, se existir. */
  readonly remote: R | null;
}

/** As escolhas que um conflito oferece, na ordem em que a interface as mostra. */
export function conflictChoices<L, R>(
  localLatest: L | undefined,
  remoteLatest: R | undefined,
): readonly ConflictChoice<L, R>[] {
  const choices: ConflictChoice<L, R>[] = [];
  if (localLatest !== undefined) {
    choices.push({ kind: 'keep-local', local: localLatest, remote: remoteLatest ?? null });
  }
  if (remoteLatest !== undefined) {
    choices.push({ kind: 'take-remote', local: localLatest ?? null, remote: remoteLatest });
  }
  return choices;
}

/** `true` quando há escolha a fazer (as duas versões existem). */
export function hasConflictChoice(localLatest: unknown, remoteLatest: unknown): boolean {
  return localLatest !== undefined && remoteLatest !== undefined;
}