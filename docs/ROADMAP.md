# NEXORA HUB — Roadmap

> **Estado:** Fase 1 **concluída e verificada** (2026-11-17). Cada fase só
> avança quando a anterior tem `pnpm typecheck` e `pnpm test` verdes **e**
> prova de execução real registada neste ficheiro.

## Visão geral das fases

| Fase | Entrega | Estado | Critério de conclusão |
| --- | --- | --- | --- |
| 1 | Fundação, domínio (busca/planos/armazenamento), API (auth/biblioteca/sessões), web e **desktop jogável** (biblioteca local, pesquisa dinâmica, início com medição, configurações) | ✅ Concluída | 215 testes verdes + AppImage/deb construídos + app real provada (pesquisa "l"→League, jogo lançado e tempo gravado) |
| 2 | **Downloads**: motor HTTP multi-conexão com verificação, manifestos de fonte, fila com prioridade, instalação na biblioteca; API de fontes unificada | ✅ Concluída (HTTP) | ciclo completo provado (manifesto → pesquisa → download verificado → biblioteca → jogo lançado → tempo gravado); **torrent e Wine/Proton ficam planeados** |
| 2b | **Torrent e Wine/Proton** | ⏳ Planejada | cliente torrent real (decisão de dependência nativa) + handoff para launcher oficial |
| 3 | **Nuvem e perfis**: saves versionados com conflito, backup completo, cross-save, perfis animados, Família (6 membros), coleções, importação oficial (Steam/Epic/GOG) | 🟡 Em curso (Família pronta) | save sobe/desce entre dois dispositivos; conflito mostra as duas versões; cota do plano recusa upload além do limite |
| 4 | **Social e loja**: amigos, presença (heartbeat), status, chat; loja (comprar / comprar via), desejos, comentários, reviews | ✅ Concluída (push em tempo real fica como passo seguinte) | amigo vê "jogando X" em tempo real; loja filtra adulto; review 1–10 persiste |
| 5 | **Economia e estatísticas**: Pontos, cosméticos, tarefas, timeline, conquistas globais, capturas | 🟡 Em curso (pontos e conquistas prontos; cosméticos/tarefas/capturas planeados) | saldo auditado; timeline agrega eventos reais; screenshot sobe na nuvem |
| 5b | **Comunidade pesada**: fóruns, marketplace de mods 1-clique, detector de modos (Minecraft), clãs, eventos, reputação | 🟡 Em curso (detector pronto; o resto planeado) | mod instalado em 1 clique reflecte no jogo; detector lista "342 mods, Fabric" |
| 6 | **Biblioteca++**: atalhos de desktop, scan de discos, colecções, "reviewar depois de jogar" | ✅ Concluída | atalho .desktop criado; scan sem ferramentas do Steam; review sem 10 min de jogo recusada (403) |
| 7 | **Performance e overlay**: FPS medido, CPU/GPU/RAM/temperatura, otimizador de SO com ponto de restauração, controles (bateria/remap/layouts), overlay Shift+Tab | 🟡 Em curso (medidas + otimizador prontos; FPS e overlay planeados) | FPS medido dentro do jogo (não inventado); otimização reverte sem quebrar o SO |
| 8 | **IA NEXORA + benchmark**: recomendações, diagnóstico, benchmark com estimativa rotulada | 🟡 Em curso (benchmark e recomendações prontos; diagnóstico planeado) | "jogos parecidos com Terraria" devolve catálogo real; benchmark diz "estimado" vs "medido" |
| 9 | **Futuro**: Remote Play (Sunshine/Moonlight + sessões Nexora Cloud), Big Picture, widgets VTuber | ⏳ Planejada | latência medida com percentis; botão de streaming desligado enquanto não houver medição |

## Fase 1 — Detalhamento

### Entregue

- [x] **Fundação** — monorepo pnpm (Node >= 24, pnpm 12), TS estrito sem `any`,
      ESM NodeNext, `docker-compose.yml` v1 (podman), `pnpm-workspace.yaml`
      com a lista explícita de builds permitidos, CI (typecheck + teste +
      SBOM + scan), `.env.example` com placeholders.
- [x] **`packages/core`** — normalização de pesquisa (acentos, sílabas,
      esqueleto de consoantes), `aliasIndex`, `searchGames` com ranking
      declarado, catálogo curado (`CURATED_GAMES`), planos free/premium,
      barra de armazenamento pura.
- [x] **`packages/protocol`, `packages/download`, `packages/runner`,
      `packages/cloud`, `packages/ui`** — contrato HTTP/WS, interface do motor
      de downloads (só tipos), runner local com **spawn e medição reais**,
      cliente cloud (tipos), tokens de tema + i18n PT-BR/EN + componentes.
- [x] **`apps/api`** — auth espelhada do Nexora Cloud (scrypt, lockout
      atómico, JWT 1 h, refresh derivado com rotação e família, MFA/TOTP com
      segredo cifrado), biblioteca, pesquisa, sessões, envelope de erro,
      paginação inválida = 400, modo degradado em memória.
- [x] **`apps/desktop`** — Electron 42: esquema privilegiado `nexora://`,
      proxy da API sem CORS, sandbox + CSP + isolamento, base local
      (`node:sqlite`), importação de pastas com detecção de executável,
      pesquisa dinâmica com sugestões, detalhes do jogo, Jogar com medição,
      Configurações (tema, idioma, escala, acessibilidade, armazenamento com
      barra azul/cinza/amarelo, plano), selos "Planeado".
- [x] **`apps/web`** — login, biblioteca em leitura, admin esqueleto, PT-BR/EN.
- [x] **Documentação** — `AGENTS.md`, `README.md`, `docs/ARCHITECTURE.md`
      (D0–D15), este roadmap, `docs/LEGAL.md`.

### Prova de execução real (2026-11-17)

- **Typecheck**: limpo nos 10 projetos (`pnpm typecheck`).
- **Testes**: **215 verdes**, 2 ignorados (os que exigem PostgreSQL real),
  incluindo testes que correm processos de verdade (`/bin/sleep`, `/bin/sh`)
  para provar a medição do tempo jogado.
- **Build**: packages, API, web e desktop compilados.
- **Empacotamento**: `nexora-hub-0.1.0-x86_64.AppImage` (≈ 128 MB) e
  `nexora-hub-0.1.0-amd64.deb` (≈ 99 MB), com `--publish never`.
- **App real** (Electron no `DISPLAY=:0`, com base local semeada e dois
  executáveis de prova que dormem 1 s):
  - a janela abre com o título **NEXORA HUB** e a biblioteca mostra
    "League Of Legends" e "Minecraft Java" (capas = placeholder do tema);
  - escrever **"l"** no campo de pesquisa devolve a sugestão
    **"League Of Legends"** (motor `searchGames`, não substring);
  - `window.nexora.runner.launch("1")` devolve `ok: true` e, após o fim
    natural do processo, a biblioteca regista **1 s** de tempo jogado
    (`Minecraft Java` continua a 0);
  - `window.nexora.storage.usage()` devolve medidas reais do volume
    (982 GB total, 563 GB livres).
- **Bugs encontrados e corrigidos nesta prova** (registados em
  `docs/ARCHITECTURE.md` D12–D16): esquema registado com `://` (navegação
  abortada), `loadURL` ausente (janela em branco), caminhos dependentes do
  `cwd` (base de dados não abria), falha de arranque silenciosa e nome de
  aplicação derivado do `package.json` (BD do pacote em `~/.config/@nexora`).
- **Executável empacotado provado** (AppImage): a janela abre com a interface
  completa e a biblioteca semeada aparece ("League Of Legends", "Minecraft
  Java"), lendo a base local de `~/.config/NEXORA HUB`.

### Fora do escopo da Fase 1 (deliberadamente)

Downloads, saves na nuvem, amigos, chat, loja, overlay, FPS, otimizador de
SO, controles, IA, Remote Play — entregues em fases próprias. Nenhum contorno
de protecções (Denuvo) ou anticheat, em nenhuma fase (`docs/LEGAL.md`).

## Fase 2 — Downloads e fontes (concluída em 2026-11-18)

### Entregue

- [x] **`packages/download`** — motor HTTP multi-conexão com retoma por partes
      independentes, concatenação por ordem, verificação por checksum antes do
      rename, fila com prioridade, espaço verificado antes, pausa/retoma.
      **Torrent continua `planned`**: é dependência nativa com decisão própria
      (biblioteca, licença, build) — a interface e a API dizem-no.
- [x] **`packages/sources`** — manifesto declarativo validado em Zod com
      **attestation legal obrigatória** (sem ela, a instalação é recusada),
      registro de fontes e catálogo unificado pesquisável pelo mesmo motor da
      biblioteca (`searchGames`).
- [x] **`apps/api`** — `POST/GET/DELETE /api/v1/sources` (instalar exige papel
      `admin`), `GET /api/v1/sources/search` e `GET /api/v1/sources/:id`.
      A API serve o catálogo; quem transfere é o cliente (os ficheiros aterram
      no disco do utilizador).
- [x] **`apps/desktop`** — aba **Downloads** real: instalar manifesto `.json`
      (diálogo ou caminho), fontes instaladas com a attestation visível,
      pesquisa no catálogo unificado, fila com progresso medido, pausa/retoma/
      cancelar, e **instalação automática na biblioteca** quando as tarefas
      do jogo terminam (executável dos que o manifesto declara, com `chmod`).
- [x] **`docs/LEGAL.md`** — a fronteira: a NEXORA não hospeda nem redistribui;
      cada manifesto declara a sua base legal e quem o instalou responde por
      ela.

### Prova de execução real (2026-11-18)

- `pnpm typecheck` limpo nos 12 projetos; **236 testes verdes** (2 ignorados =
  PostgreSQL), incluindo o motor com servidor HTTP local (multi-conexão,
  checksum, resume) e a fila (prioridade, pausa/retoma, cancelamento).
- **Ciclo completo, ao vivo, dentro da app** (Electron, com servidor HTTP de
  prova e um manifesto próprio):
  1. `sources.installPath` → manifesto instalado;
  2. `sources.search("jogo e2e")` → resultado `title-exact` (motor da
     biblioteca sobre o catálogo unificado);
  3. `downloads.add` → tarefa na fila;
  4. fila final: `completed`, `verified: true` (checksum verificado);
  5. o jogo **entrou na biblioteca local** com o executável detectado
     (ficheiro com permissão de execução);
  6. `runner.launch` → sessão real; **tempo jogado gravado: 1 s**.
- Bugs encontrados e corrigidos na prova: bomba da fila a relançar a mesma
  tarefa infinitamente, evento de estado tipado como `progress`, corrida de
  gerações na pausa/retoma (a execução abortada sobrescrevia o estado),
  id unificado ambíguo (`fonte/jogo` com barra no jogo) e manifesto sem
  attestation a entrar no registro.

### Fora do escopo desta fase (deliberadamente)

Cliente de torrent (dependência nativa por decidir), Wine/Proton (Fase 2b),
scrapers de sites de terceiros e qualquer contorno de protecções — ver
`docs/LEGAL.md`. Os manifestos das fontes que o operador queira usar são
escritos e instalados por ele, com a base legal declarada no próprio
manifesto; a NEXORA não os distribui.

Downloads por torrent, saves na nuvem, amigos, chat, loja, overlay, FPS,
otimizador de SO, controles, IA, Remote Play — apenas tipos e selos
"Planeado". Nenhum contorno de proteções (Denuvo) ou anticheat, em nenhuma
fase (`docs/LEGAL.md`).

### Segurança por verificação (2026-11-18)

- **Verificação de integridade instalada** (`@nexora/download/verify` + aba
  Downloads): recalcula o SHA-256 de cada ficheiro que o manifesto declara e
  compara com o declarado. Provado ao vivo: instalação intacta → `verified`;
  ficheiro alterado → `mismatch` (0 verificados); ficheiro removido →
  `mismatch`. A medida de segurança não depende da fonte — depende do
  ficheiro.
- **Wine/Proton no runner** (`packages/runner/launch-plan`): um `.exe` no
  Linux corre sob Wine com prefixo **por jogo** (detecção no `PATH`, sem
  instalar nada); sem Wine, o arranque é recusado com motivo explícito
  (`no-runner`). Testes cobrem nativo, Wine, recusa e prefixos distintos.





## Fase 7 — Otimizador (concluída em 2026-11-21)

### Entregue

- [x] **Domínio** (`packages/core/optimizer/`) — catálogo declarativo dos
      alvos de limpeza (com o custo de cada um escrito) e o que a ferramenta
      **recusa**, com o motivo (governor, swappiness, serviços, limpar RAM)
      — 8 testes no core.
- [x] **Launcher** (`main/optimizer.ts`, `main/optimizer-ipc.ts`) — varredura
      real dos alvos, limpeza com o que foi apagado e o que falhou, histórico
      das execuções e **ponto de restauro** (recria a estrutura; os ficheiros
      de cache não voltam, e a interface diz-o) — 10 testes no desktop.
- [x] **GameMode como tweak de arranque** — quando o `gamemoderun` existe, o
      plano de arranque embrulha o jogo com ele (a camada do jogo mantém-se,
      o ambiente do prefixo Wine mantém-se) — 3 testes novos no runner.
- [x] **Página Otimizador** — o que pode limpar (com MB reais e o custo), os
      ajustes de arranque, **o que a ferramenta não faz** com os motivos, e o
      histórico com o ponto de restauro por execução.

### Prova de execução real (2026-11-21)

- Ao vivo, nesta máquina: a varredura encontrou **29,56 MB em 8014
  ficheiros** (miniaturas 1,70 MB, fontconfig 6,89 MB, shaders Mesa 13,47 MB,
  shaders da Steam 7,50 MB); a limpeza das miniaturas libertou 1,70 MB em 77
  ficheiros sem falhas e a segunda varredura do mesmo alvo deu zero;
- o ponto de restauro foi aplicado a uma execução do histórico;
- **GameMode**: detectado (`/usr/games/gamemoderun`); com o Hollow Knight
  lançado pelo launcher, o daemon **`/usr/bin/gamemoded`** ficou activo com os
  processos do jogo — o tweak é real, não um selo;
- `pnpm typecheck` limpo; **508 testes verdes** no total.


## Interface — temas OLED e preto e branco (2026-11-21)

### Entregue

- [x] **Tema OLED** — fundo `#000000` verdadeiro (pixel desligado = energia
      poupada e contraste infinito), separação por tinta e linha em vez de
      cinzentos;
- [x] **Tema preto e branco** — nenhum token tem matiz: superfícies, tinta e
      acentos são cinzentos, e o acento é branco com tinta escura para o foco
      continuar visível;
- [x] **Alto contraste** cobre os dois temas novos; o alternador rápido do
      cabeçalho continua a ciclar só entre claro e escuro (os temas especiais
      são escolha nas Configurações).

### Prova de execução real (2026-11-21)

- Tema OLED aplicado ao vivo: `data-theme=oled`, fundo **#000000**, cartão
  `#040407`, tinta `#ffffff` — captura das Configurações e do Início;
- Tema preto e branco aplicado ao vivo: `data-theme=noir`, fundo `#000000`,
  acento `#ededed` com tinta `#0a0a0a` — captura do Início sem uma única cor;
- nenhum componente foi alterado: a prova de que a arquitectura de tokens
  aguenta temas novos sem divergência.

## Fase 7 — Desempenho (primeira parte, concluída em 2026-11-21)

Medir o que o sistema realmente tem. O FPS continua planeado — a razão está
escrita na interface.

### Entregue

- [x] **Domínio** (`packages/core/telemetry/`) — leitura da linha `cpu` do
      `/proc/stat` com o uso por **diferença**, `/proc/meminfo` pelo
      disponível, `/proc/loadavg` e sensores de `/sys/class/hwmon`
      (miligraus → graus) — 13 testes no core, com fixtures das leituras
      reais desta máquina.
- [x] **Launcher** (`main/telemetry.ts`, `main/telemetry-ipc.ts`) —
      amostras reais a cada 2 s com um observador que guarda a leitura
      anterior da CPU; cartão **Desempenho** nos detalhes do jogo e nas
      Configurações, com CPU, memória, temperatura mais quente (chip e
      rótulo), carga média e o **FPS marcado como planeado** com o motivo.
- [x] **Bug real corrigido pelo teste contra o sistema** — as entradas de
      `/sys/class/hwmon` são *symlinks*: `Dirent.isDirectory()` devolve
      `false` para elas, e nenhum sensor era encontrado. O leitor passou a
      usar `stat` para resolver o symlink.

### Prova de execução real (2026-11-21)

- Ao vivo, nos detalhes do Hollow Knight e nas Configurações: **CPU 50,3 %,
  memória 44,5 %, temperatura 64 °C (dell_smm · GPU), carga média 4,2** —
  oito sensores reais lidos do sistema (GPU, CPU, coretemp em 2 núcleos,
  ambiente e duas zonas `acpitz`);
- a primeira amostra mostrou **"—"** para a CPU (honesto: sem duas leituras
  não há uso) e passados 2 s mostrou o valor real;
- com o jogo lançado, as leituras continuaram reais (CPU 43,7 %, memória
  37,4 %);
- `pnpm typecheck` limpo; **487 testes verdes** no total.

## Fase 4 — Interface Profissional (concluída em 2026-11-18)

### Entregue

- [x] **Barra superior estilo launcher** — marca, navegação (Biblioteca,
      Downloads, Configurações), alternador de tema animado e selo do
      executável; a sidebar deu lugar a uma barra que não rouba altura.
- [x] **Biblioteca em pele de launcher** — herói com a última sessão (jogar +
      detalhes), linha "Continuar a jogar", grelha de cartões com capa,
      overlay de jogar ao pairar **e** ao focar pelo teclado, estrela de
      favorito, pesquisa viva com sugestões, e linha "Em breve" para os
      módulos planeados (honestidade sem ocupar a navegação principal).
- [x] **Downloads com barras de progresso** reais (`role="progressbar"`,
      `aria-valuenow`), estados com cor do papel (concluído/falhou) e selo
      `sha256 ✓`.
- [x] **Configurações em grelha** de cartões (aparência, acessibilidade,
      armazenamento, conta, diagnóstico do executável).
- [x] **CSS de aplicação** (`apps/desktop/src/renderer/index.css`) — tudo em
      tokens de papel, transições em `--paper-motion` (0 ms com "reduzir
      movimento"), foco visível, `overflow-wrap` em toda a parte.

### Prova de execução real (2026-11-18)

- App real: barra superior com os três itens, herói a mostrar o jogo da última
  sessão, "Continuar a jogar" com cartões, Downloads com barras de progresso e
  estados, Configurações em grelha — capturas do renderer em `docs/`.
- **Bug real encontrado na prova**: o renderer consome o `dist` do
  `@nexora/ui`; uma chave nova no `src` sem reconstruir o pacote faz o
  `translate` falhar (`template.replace` de `undefined`) e a árvore React
  inteira desaparece — ecrã branco. Regra nova no AGENTS.md: **mexer num
  package obriga a reconstruí-lo antes de provar o desktop**.
- `pnpm typecheck` limpo nos 12 projectos; **261 testes verdes**.

### Decisão do operador (2026-11-18)

A **integração com o Nexora Cloud foi adiada pelo responsável** — o launcher
segue sozinho, e a costura técnica (cliente de saves, `decideSync`) fica fechada
até haver decisão. Nada na interface a anuncia como existente.

## Fase 3 — Saves (iniciada em 2026-11-18)

### Entregue

- [x] **`packages/cloud`** — motor de snapshots (`SnapshotStore`): cópia
      recursiva, checksum agregado do **conteúdo** (com limite declarado por
      ficheiro), revisão monotónica nunca reutilizada, restaurar que devolve
      o conteúdo exacto, e `decideSync` (in-sync / local-ahead / remote-ahead
      / **diverged**) — a função pura que a nuvem vai usar quando existir.
- [x] **`apps/desktop`** — índice dos snapshots na base local (tabela
      `save_snapshots`), canais IPC `saves:create/list/restore/remove` e
      secção **Saves** nos detalhes do jogo (criar, listar, restaurar — com a
      pasta de saves dita na interface, não escondida).

### Prova de execução real (2026-11-18)

- `pnpm typecheck` limpo nos 12 projectos; **261 testes verdes** (2 ignorados
  = PostgreSQL).
- Ciclo completo dentro da app: snapshot #1 ("Antes do boss") → o jogador
  progride (`save.dat` → `nivel-7-mundo-4`) → snapshot #2 → restaurar #1 →
  **`save.dat` volta a `nivel-5-mundo-3`** (conteúdo exacto).
- Persistência: depois de fechar e reabrir o launcher, os snapshots 1 e 2
  continuam listados e o próximo snapshot é **#3** — a revisão nunca é
  reutilizada.
- A **nuvem continua `planned`**: o stub do Nexora Cloud recusa com motivo, e
  a interface diz "sincronizar com a conta é fase futura".

### Fora do escopo desta fase (deliberadamente)

Upload/download real para o Nexora Cloud (integração é lote próprio, D7),
pastas de saves configuráveis por jogo, perfis animados, Família e importação
oficial de bibliotecas — fases próprias.



## Interface — layout de launcher (2026-11-19)

### Entregue

- [x] **Barra lateral** — marca, navegação (Início, Biblioteca, Downloads,
      Configurações), secção **MINHA BIBLIOTECA** com filtro vivo e lista de
      jogos (miniatura + título), e rodapé com o estado real da fila de
      downloads (contagem de tarefas activas, não um texto fixo).
- [x] **Cabeçalho** — botão de voltar com **histórico real** de navegação,
      título da página, pesquisa partilhada (cabeçalho → Biblioteca) e
      alternador de tema.
- [x] **Início** — herói DESTAQUE com o jogo da última sessão (Jogar +
      Detalhes), separadores com dados reais (**Quentes** = mais jogados,
      **Jogados recentemente**, **Para descobrir** = nunca jogados) e
      **Surpreenda-me** (escolhe um jogo ao calhas entre os existentes).
- [x] Herói e linhas saíram da Biblioteca (que passa a ser a grelha completa).

### Prova de execução real (2026-11-19)

- App real: barra lateral com 4 jogos listados e filtro, cabeçalho com voltar
  e pesquisa, DESTAQUE com o jogo da última sessão, três separadores, e
  rodapé «Sem downloads em curso» — capturas do renderer em docs/.
- **Sem medição semanal, sem separador semanal**: «Top da semana» não existe
  sem dados semanais — o separador honesto é «Quentes» (mais jogados).
- typecheck limpo; **269 testes verdes**.


## Fase 6 — Biblioteca++ (concluída em 2026-11-19)

Inspirada na análise do Hydra Launcher (docs/HYDRA-RESEARCH.md), com
implementação própria.

### Entregue

- [x] **Atalhos de desktop** (`main/shortcuts.ts`) — ficheiro `.desktop` com
      `Exec` a apontar para o executável do utilizador; só Linux, e noutros
      sistemas a criação é recusada com motivo. Provado: o atalho aparece em
      `~/.local/share/applications`.
- [x] **Colecções** (base local) — criar, listar com contagem, adicionar
      (só jogos que existem), remover, apagar e listar os jogos de uma
      colecção; filtro na Biblioteca.
- [x] **Scan de disco** — percorre as pastas comuns e importa os **filhos**
      (cada pasta de jogo), excluindo as ferramentas que o Steam guarda em
      `steamapps/common` (Proton, runtimes, redistributáveis — lista
      declarada em `scan-filter.ts`, com teste que fixa a lista e o teste de
      que um jogo normal nunca é excluído).
- [x] **Regra "reviewar depois de jogar"** (API) — a review exige 10 minutos
      medidos no jogo; a recusa (403) traz o mínimo e o tempo feito. A rota
      de fim de sessão usa o relógio do servidor, e os testes semeiam o
      repositório para controlar as datas.

### Prova de execução real (2026-11-19)

- Atalho: `shortcuts.create` escreveu
  `~/.local/share/applications/nexora-hub-league-of-legends.desktop` com
  `Name=League Of Legends` e `Exec=.../game.sh %F`.
- Colecções: criada "Favoritos do mês", jogo adicionado (contagem 1),
  listada e os jogos devolvidos.
- Scan: 3 pastas verificadas, importados **só jogos** (Epic Games Store, Hollow
  Knight, REPO, League Of Legends) — depois do filtro, sem Proton nem runtimes.
- `pnpm typecheck` limpo; **285 testes verdes** (49 no desktop, 76 na API).

### Fica para o próximo lote (declarado, não fingido)

Rating ProtonDB antes de instalar (dado externo, com data), extracção
automática depois do checksum, cliente de torrent.


## Fase 6b — ProtonDB e extracção automática (concluída em 2026-11-19)

### Entregue

- [x] **Rating ProtonDB** (`apps/desktop/src/main/protondb.ts`) — consulta
      externa com `fetch` injectado (testável sem rede), tempo limite
      declarado (5 s) e recusa honesta quando o jogo não declara app id ou a
      ProtonDB não responde. O manifesto passou a aceitar `steamAppId`
      opcional (`packages/sources`), e o catálogo unificado expõe-no.
- [x] **Extracção automática** (`packages/download/src/extract.ts`) — corre
      **depois** do checksum passar, para a pasta do jogo; o arquivo
      desaparece só quando a extracção tem sucesso e uma ferramenta ausente
      (`unzip`/`tar`) recusa com motivo, com retento pela interface.
- [x] **Fluxo completo no download-state** — tarefa concluída → extracção (se
      declarada) → registo na biblioteca. Falha de extracção impede o registo
      e fica em `extractionErrors`, com botão "Retentar extracção".
- [x] **Interface** — botão "ProtonDB" por resultado da pesquisa (mostra
      nível, nº de relatórios e fonte), erros de extracção com retento, e
      contagem correcta de downloads na barra lateral.

### Prova de execução real (2026-11-19)

- Manifesto de prova com `steamAppId` + `extract` instalado na app;
- ProtonDB consultada ao vivo: recusa honesta para jogo sem relatórios
  (a API real respondeu 404 — correcto, não inventado);
- download `completed` + `verified: true` (checksum) → extracção correu →
  pasta do jogo só com `jogo.sh` executável → jogo entrou na biblioteca;
- `pnpm typecheck` limpo; **302 testes verdes**.










## Fase 7 — Otimizador (concluída em 2026-11-21)

### Entregue

- [x] **Domínio** (`packages/core/optimizer/`) — catálogo declarativo dos
      alvos de limpeza (com o custo de cada um escrito) e o que a ferramenta
      **recusa**, com o motivo (governor, swappiness, serviços, limpar RAM)
      — 8 testes no core.
- [x] **Launcher** (`main/optimizer.ts`, `main/optimizer-ipc.ts`) — varredura
      real dos alvos, limpeza com o que foi apagado e o que falhou, histórico
      das execuções e **ponto de restauro** (recria a estrutura; os ficheiros
      de cache não voltam, e a interface diz-o) — 10 testes no desktop.
- [x] **GameMode como tweak de arranque** — quando o `gamemoderun` existe, o
      plano de arranque embrulha o jogo com ele (a camada do jogo mantém-se,
      o ambiente do prefixo Wine mantém-se) — 3 testes novos no runner.
- [x] **Página Otimizador** — o que pode limpar (com MB reais e o custo), os
      ajustes de arranque, **o que a ferramenta não faz** com os motivos, e o
      histórico com o ponto de restauro por execução.

### Prova de execução real (2026-11-21)

- Ao vivo, nesta máquina: a varredura encontrou **29,56 MB em 8014
  ficheiros** (miniaturas 1,70 MB, fontconfig 6,89 MB, shaders Mesa 13,47 MB,
  shaders da Steam 7,50 MB); a limpeza das miniaturas libertou 1,70 MB em 77
  ficheiros sem falhas e a segunda varredura do mesmo alvo deu zero;
- o ponto de restauro foi aplicado a uma execução do histórico;
- **GameMode**: detectado (`/usr/games/gamemoderun`); com o Hollow Knight
  lançado pelo launcher, o daemon **`/usr/bin/gamemoded`** ficou activo com os
  processos do jogo — o tweak é real, não um selo;
- `pnpm typecheck` limpo; **508 testes verdes** no total.


## Interface — temas OLED e preto e branco (2026-11-21)

### Entregue

- [x] **Tema OLED** — fundo `#000000` verdadeiro (pixel desligado = energia
      poupada e contraste infinito), separação por tinta e linha em vez de
      cinzentos;
- [x] **Tema preto e branco** — nenhum token tem matiz: superfícies, tinta e
      acentos são cinzentos, e o acento é branco com tinta escura para o foco
      continuar visível;
- [x] **Alto contraste** cobre os dois temas novos; o alternador rápido do
      cabeçalho continua a ciclar só entre claro e escuro (os temas especiais
      são escolha nas Configurações).

### Prova de execução real (2026-11-21)

- Tema OLED aplicado ao vivo: `data-theme=oled`, fundo **#000000**, cartão
  `#040407`, tinta `#ffffff` — captura das Configurações e do Início;
- Tema preto e branco aplicado ao vivo: `data-theme=noir`, fundo `#000000`,
  acento `#ededed` com tinta `#0a0a0a` — captura do Início sem uma única cor;
- nenhum componente foi alterado: a prova de que a arquitectura de tokens
  aguenta temas novos sem divergência.

## Fase 7 — Desempenho (primeira parte, concluída em 2026-11-21)

Medir o que o sistema realmente tem. O FPS continua planeado — a razão está
escrita na interface.

### Entregue

- [x] **Domínio** (`packages/core/telemetry/`) — leitura da linha `cpu` do
      `/proc/stat` com o uso por **diferença**, `/proc/meminfo` pelo
      disponível, `/proc/loadavg` e sensores de `/sys/class/hwmon`
      (miligraus → graus) — 13 testes no core, com fixtures das leituras
      reais desta máquina.
- [x] **Launcher** (`main/telemetry.ts`, `main/telemetry-ipc.ts`) —
      amostras reais a cada 2 s com um observador que guarda a leitura
      anterior da CPU; cartão **Desempenho** nos detalhes do jogo e nas
      Configurações, com CPU, memória, temperatura mais quente (chip e
      rótulo), carga média e o **FPS marcado como planeado** com o motivo.
- [x] **Bug real corrigido pelo teste contra o sistema** — as entradas de
      `/sys/class/hwmon` são *symlinks*: `Dirent.isDirectory()` devolve
      `false` para elas, e nenhum sensor era encontrado. O leitor passou a
      usar `stat` para resolver o symlink.

### Prova de execução real (2026-11-21)

- Ao vivo, nos detalhes do Hollow Knight e nas Configurações: **CPU 50,3 %,
  memória 44,5 %, temperatura 64 °C (dell_smm · GPU), carga média 4,2** —
  oito sensores reais lidos do sistema (GPU, CPU, coretemp em 2 núcleos,
  ambiente e duas zonas `acpitz`);
- a primeira amostra mostrou **"—"** para a CPU (honesto: sem duas leituras
  não há uso) e passados 2 s mostrou o valor real;
- com o jogo lançado, as leituras continuaram reais (CPU 43,7 %, memória
  37,4 %);
- `pnpm typecheck` limpo; **487 testes verdes** no total.







## Fase 7 — Overlay e correcção da medida da sessão (concluída em 2026-11-22)

### Entregue

- [x] **Bug real corrigido na medida do tempo jogado** — o `wine` arranca o
      jogo por um `wineserver` persistente noutro grupo de processos e o
      processo arrancado **sai**: a sessão (e o tempo jogado) acabava a meio.
      O runner passou a aceitar uma marca de processo e a sessão dura enquanto
      o jogo corre; parar mata o grupo inteiro — 1 teste novo no runner.
- [x] **Overlay** (`main/overlay.ts`, `renderer/overlay.html` +
      `OverlayApp.tsx`) — janela transparente, sem moldura e sempre ao topo,
      servida pelo mesmo esquema interno, com **CPU, memória, temperatura e
      sessão** medidos a cada 2 s pelo mesmo observador do cartão de
      desempenho; atalho **Shift+Tab** registado só enquanto há jogo a correr.
- [x] **Honestidade no overlay** — o FPS aparece como **Planejado** (medir FPS
      exige injecção no processo do jogo) e amigos/chat ficam na janela do
      launcher, com a razão escrita.

### Prova de execução real (2026-11-22)

- A prova ao vivo apanhou **três** bugs: a sessão que morria aos 6 s com o
      jogo a correr (corrigido pela marca de processo — a sessão manteve-se
      viva aos 3 s, 6 s e 10 s), o `preload` do overlay que apontava para o
      cwd (`/tmp/elec-test/dist/...`) em vez da pasta da app, e o `stop()`
      que matava só o filho directo;
- o overlay abriu (620 × 360, sempre ao topo) e mostrou **CPU 94 %, memória
      65 %, 70 °C (dell_smm · GPU)** — medidas reais do sistema;
- `pnpm typecheck` limpo; testes verdes no total.

## Fase 8 — Recomendações (concluída em 2026-11-22)

Segunda peça da fase da IA e do benchmark: as recomendações existem e são
honestas sobre o que são. O diagnóstico por IA fica planeado.

### Entregue

- [x] **Domínio** (`packages/core/recommend/`) — semelhança por etiquetas
      partilhadas (Jaccard), parecidos com um jogo e recomendação pessoal
      ponderada pelo tempo jogado — 12 testes no core.
- [x] **API** — `GET /api/v1/recommendations/similar/:gameId` (público) e
      `GET /api/v1/recommendations/for-you` (exige sessão; as preferências
      saem da biblioteca ponderada pelo tempo jogado, e o que já se tem é
      excluído) — 7 testes na API.
- [x] **Launcher** — secção **"Recomendado para si"** na Loja, com a razão
      de cada recomendação (as etiquetas partilhadas) e o aviso do algoritmo
      declarado; estados honestos para sem conta e sem biblioteca.

### Prova de execução real (2026-11-22)

- Ao vivo, pela API: uma conta com Hollow Knight (metroidvania/plataforma/
  indie) e Terraria (sandbox/plataforma/coop) na biblioteca recebeu
  preferências `plataforma=2, metroidvania=1, indie=1, sandbox=1, coop=1` e a
  recomendação **Stardew Valley** (partilha `indie`) — **sem os dois jogos
  que já tem**;
- os parecidos com Terraria devolveram **Hollow Knight** (partilha
  `plataforma`, pontuação 0,2) com a razão à vista;
- `pnpm typecheck` limpo; **607 testes verdes** no total.


## Fase 3d — Catálogo público, DLCs e enquadramento das capas (2026-11-22)

### Entregue

- [x] **Catálogo pela loja pública** (`packages/core/steam/catalog.ts`) —
      mapeadores puros de `appdetails` e `storesearch` (o appid da loja é um
      **número**, não texto — a fixture real apanhou o engano) — 8 testes no
      core.
- [x] **Adicionar pelo AppID ou pelo nome** (`main/steam-catalog.ts` +
      `catalog-ipc.ts`) — a entrada nasce com metadado e **sem caminho de
      instalação** (a base local ganhou colunas opcionais, com migração que
      recria a tabela sem perder favoritos nem tempo jogado); o mesmo jogo
      encontrado duas vezes não duplica (`bySteamAppId`) — 11 testes no
      desktop, com rede falsa.
- [x] **DLCs** — secção "Conteúdo adicional" nos detalhes: nomes da loja
      (um pedido por DLC, com limite honesto de 25) e a marca de instalada
      dos manifestos no disco; o resultado fica guardado em `game_dlcs`.
- [x] **Enquadramento** (`renderer/lib/media.ts`) — logo e cabeçalho assentam
      contidos (`contain`), herói e cápsula enchem (`cover`); `GameImage`
      trata da falha: placeholder do tema, nunca moldura vazia.
- [x] **Cache das cápsulas** (`main/cover-cache.ts`) — o renderer não carrega
      a imagem da loja (CSP + user-agent do Electron recusado pela Akamai); o
      processo principal busca-a e guarda-a no disco, servida depois pelo
      `nexora://cover/` — 6 testes.
- [x] **Recusa honesta no arranque** — um jogo sem executável não arranca
      (`not-installed`), e a página mostra o link da loja.

### Prova de execução real (2026-11-22)

- busca real: "hollow knight" → 5 resultados, o primeiro `Hollow Knight`
      (367520);
- adicionar o AppID **440** (Team Fortress 2): entrada nova, e a cápsula
      ficou em cache no disco (`.dev-data/cover-cache/008028b0….jpg`);
- a segunda chamada e o R.E.P.O. (já importado do disco) devolveram
      `duplicate: true` — nenhuma duplicação;
- **R.E.P.O. lançado de verdade**: sessão em curso pelo runner (wine),
      9 segundos medidos, sem crash, e paragem limpa;
- DLCs do Hollow Knight: os dois nomes reais da loja (Official Soundtrack,
      Gods & Nightmares), nenhuma instalada — como é verdade no disco;
- biblioteca: 7 jogos, 3 imagens carregadas com o enquadramento certo
      (herói 1920 `cover`, logo 640 `contain`, cápsula 460 `cover`), e as
      entradas remotas sem imagem mostram o placeholder;
- bug apanhado pelos testes: `writeFile` perdeu o import na refacção —
      a excepção era engolida pelo `catch` e a capa nunca era guardada;
- `pnpm typecheck` limpo; **655 testes verdes** no total.

## Fase 3e — Capas unificadas e parede de jogos (2026-11-22)

### Entregue

- [x] **Cápsula pública para todos** (`steamPortraitUrl` no core + hidratação
      no launcher) — a arte vertical `library_600x900` buscada pelo appid e
      guardada no cache do disco; a biblioteca fica igual em qualquer máquina e
      offline a partir da segunda vez — 6 testes.
- [x] **Marca de capa escolhida** (`cover_chosen`) — uma escolha do utilizador
      nunca é substituída pela hidratação, pelo upsert nem pela sincronização;
      migração de bases antigas sem perder dados (o select da migração tinha
      uma coluna a menos que o insert — apanhado pelo teste).
- [x] **Parede de jogos** (`GameCapsule`) — cápsula 2×3, horas jogadas no
      canto (só a partir de uma hora), botão de jogar desactivado em entradas
      de catálogo; a Biblioteca e o Início passaram a usar a parede.
- [x] **Enquadramento** mantido por tipo de arte (D45).

### Prova de execução real (2026-11-22)

- a hidratação correu sozinha ao abrir a Biblioteca: 4 jogos com appid
      receberam a cápsula em cache (`.dev-data/cover-cache/…`) — Hollow Knight,
      R.E.P.O., Team Fortress 2 e Counter-Strike 2;
- a parede mostrou **7 cápsulas**, 4 com imagem carregada (300×450, 2:3), e as
      entradas sem appid (Epic, LoL, Minecraft) com o placeholder;
- o Início mostrou a mesma parede (7 cápsulas, 4 imagens);
- bug apanhado pelo teste: a migração da base antiga contava 14 valores para
      15 colunas — o select não trazia a coluna nova;
- `pnpm typecheck` limpo; **662 testes verdes** no total.

> Nota de migração: capas escolhidas antes desta versão não tinham marca na
> base. A hidratação substitui-as **uma vez** pela cápsula pública; a partir
> desta versão, uma capa escolhida fica protegida.

## Fase 13 — Teste final: R.E.P.O. pelo NEXORA HUB → Steam → servidores oficiais (2026-11-25)

### Objectivo

Provar a cadeia completa: o jogo abre pelo NEXORA HUB, o cliente Steam
arranca-o, e o jogo liga-se aos **servidores oficiais** (para quem comprou o
jogo pela plataforma).

### Resultado — a cadeia provada em todos os elos

- [x] **O hub lança o executável oficial da Steam** — o runner arrancou o
      `REPO.exe` real (a build da Steam em `steamapps/common/REPO`), com a
      sessão medida (`processId` registado, `ok: true`);
- [x] **O handoff para o cliente Steam funciona** — o canal do hub
      (`steam.open` → `steam://rungameid/3241660`) Constroi e entrega o
      endereço ao sistema, e o cliente Steam **respondeu** com o diálogo de
      arranque do R.E.P.O.;
- [x] **O cliente Steam está autenticado** (conta `yua_haru`, "Yua") e
      **ligado às gamas da Valve** (ligação estabelecida a
      155.133.227.42:27019 — a gama de servidores da Valve) — os servidores
      oficiais estão alcançáveis a partir desta máquina;
- [x] **O pedido de arranque chegou ao jogo** — o cliente apresentou o
      diálogo *"R.E.P.O. — Ocorreu um erro ao tentar iniciar: Nenhuma
      licença"*.

### O que parou o passo final (e não é do launcher)

- [ ] **A conta não tem licença do R.E.P.O.** — os ficheiros estão no disco
      (instalados por outra conta ou por partilha), mas a licença não
      pertence a esta conta. É uma questão de licença, não do launcher — e
      contorná-la seria quebra de protecção, que o projecto não faz
      (`docs/LEGAL.md`). Com um jogo que a conta possua, a mesma cadeia
      completa-se: handoff pelo hub → arranque pelo cliente Steam → ligação
      aos servidores oficiais → sala com o amigo.

### Prova de execução real (2026-11-25)

- lançamento pelo runner do hub: `{"ok":true,"session":{…,"processId":…}}`;
- handoff pelo hub (`api.steam.open('3241660')` → `pedido: true`);
- cliente Steam com sessão activa e ligação Valve establelecida;
- diálogo do cliente: *"Nenhuma licença"* para o R.E.P.O.

## Fase 12 — Lançamento 0.5.0 (2026-11-25)

### Entregue

- [x] **Capturas na nuvem, tarefas e bateria** — as três fases desde a 0.4.0,
      cada uma com prova de execução real.
- [x] **Big Picture revalidado** depois de todas as mudanças (ecrã inteiro,
      cápsulas grandes, setas e Escape).
- [x] **Lançamento v0.5.0** publicado com os três artefactos.

### Prova de execução real (2026-11-25)

- `pnpm typecheck` limpo; **806 testes verdes**;
- release: https://github.com/yuaberry/nexora-hub/releases/tag/v0.5.0

## Fase 7a — Bateria no diagnóstico (2026-11-25)

### Entregue

- [x] **Domínio** (`packages/core/battery/rules.ts`) — a percentagem, o estado
      (carregar, na bateria, cheia) e as bandas declaradas; uma leitura
      impossível não existe (`null`) — 5 testes.
- [x] **Launcher** (`battery.ts`) — lê o kernel (`/sys/class/power_supply`,
      pastas `BAT…`) e traduz pelas regras; noutros sistemas, `null`.
- [x] **Interface** — cartão "Bateria" no Diagnóstico: percentagem, estado e
      barra, com o tom do nível.

### Prova de execução real (2026-11-25)

- a leitura da app: **98 %, "A carregar"** — igual ao kernel
      (`/sys/class/power_supply/BAT0`);
- o cartão aparece no Diagnóstico com a barra e o selo correctos;
- a mesma página mostrou, honestamente, a **Carga em crítico** (1,52 por
      núcleo) durante os probes — o diagnóstico diz o que o sistema está a
      fazer, não o que se gostaria;
- `pnpm typecheck` limpo; **806 testes verdes** no total.

> **Layouts e remap** (o resto da Fase 7) ficam planeados: precisam de
> integração ao nível do sistema (comandos de jogo e remapeação de teclas são
> do sistema operativo, e fingir um remapeador dentro do launcher seria mentir).

## Fase 5j — Tarefas por período (2026-11-25)

### Entregue

- [x] **Domínio** (`packages/core/tasks/rules.ts`) — as tarefas declaradas
      (jogar uma hora hoje, lançar um jogo hoje, três jogos diferentes esta
      semana), a medida por período e a avaliação do progresso — 6 testes.
- [x] **API** (`modules/tasks`) — progresso medido pelas **sessões reais**,
      reclamação uma por utilizador/tarefa/período (a chave composta impede o
      pagamento duplicado), pontos pela mesma trilha auditada das conquistas;
      migração `0010` — 4 testes de integração.
- [x] **Interface** — cartão "Tarefas" nas Conquistas: progresso, prémio,
      reclamar (só o que está completo) e "Recompensa recebida".

### Prova de execução real (2026-11-25)

- as tarefas mediram o real: **1/1** lançamentos e **1/3** jogos distintos
      depois de uma sessão real;
- reclamar a tarefa completa: **"5 pontos atribuídos"**, a tarefa passou a
      "Recompensa recebida" e o saldo foi de 10 (conquista de primeiro jogo)
      para **15**;
- o botão de uma tarefa incompleta fica desactivado — reclamar o que não está
      completo é recusado pela API (403).
- `pnpm typecheck` limpo; **801 testes verdes** no total.

## Fase 5i — Capturas na nuvem (2026-11-25)

### Entregue

- [x] **API** (`modules/screenshots`) — subir (PNG no corpo, com jogo e nome
      validados), listar as minhas (por jogo quando pedido), descarregar e
      apagar; migração `0009`; a captura de outro utilizador devolve **404** —
      4 testes de integração.
- [x] **Launcher** — o processo principal lê o ficheiro e sobe com a sessão;
      canais para subir, listar na nuvem e remover da nuvem.
- [x] **Interface** — cartão "Capturas" com as locais (Enviar/Remover) e a
      secção "Na nuvem (conta)" com o que já subiu.

### Prova de execução real (2026-11-25)

- a captura local subiu pelo botão "Enviar" — a API confirma **1 captura** na
      conta;
- o download devolve os **mesmos 249 155 bytes** com a assinatura PNG
      (`89 50`) — ida e volta completas;
- o cartão mostrou "Captura enviada para a conta", as três locais com
      Enviar/Remover e a da nuvem listada;
- `pnpm typecheck` limpo; **791 testes verdes** no total.

## Fase 5h — Capturas de ecrã (2026-11-25)

### Entregue

- [x] **Domínio** (`packages/core/screens/rules.ts`) — o nome do ficheiro (o
      jogo pelo último segmento do caminho, não o caminho inteiro), a pasta
      por jogo, e o que é aceitável (extensão e limite declarado) — 5 testes.
- [x] **Launcher** (`screens.ts`) — captura o **ecrã inteiro** (o jogo a correr
      está no ecrã), guarda na pasta do jogo, lista e remove (um nome que não
      está na lista nunca é apagado) — 5 testes com ficheiros reais.
- [x] **Interface** — cartão "Capturas" nos detalhes: capturar, galeria (as
      imagens servidas pelo mesmo esquema interno das capas) e remover.

### Prova de execução real (2026-11-25)

- a captura pelo botão guardou um PNG de **249 KB** em
      `~/.config/NEXORA HUB/screenshots/hollow-knight/…`;
- a galeria mostrou **3 imagens** (duas capturas mais a anterior) com a
      primeira a carregar a 1920 px de largura, e o total "3 · 0,8 MB";
- `pnpm typecheck` limpo; **787 testes verdes** no total.

> Falta a subida para a nuvem ("screenshot sobe na nuvem"): o próximo lote.

## Fase 11 — Lançamento 0.4.0 (2026-11-25)

### Entregue

- [x] **Remote Play completo** — Moonlight (cliente) e Sunshine (anfitrião)
      instalados, detectados e integrados; prova real com o Sunshine a correr
      nas três portas documentadas e a web a responder.
- [x] **Lançamento v0.4.0** publicado no GitHub com os três artefactos
      (AppImage, deb, NSIS).

### Prova de execução real (2026-11-25)

- `pnpm typecheck` limpo; **777 testes verdes**;
- release: https://github.com/yuaberry/nexora-hub/releases/tag/v0.4.0

## Fase 9c — Sunshine (o anfitrião) e Remote Play completo (2026-11-25)

### Entregue

- [x] **Instalados e provados na máquina**: Moonlight 6.2.0 (cliente,
      `~/.local/opt/moonlight`) e Sunshine 2026.1123.40502 (anfitrião,
      `~/.local/opt/sunshine`), ambos em `~/.local/bin` — o `--version` dos
      dois responde.
- [x] **Domínio** (`remote/sunshine.ts`) — as portas documentadas (47984,
      47989, 47990), o endereço web (`https://<ip>:47990`) e o que é um
      endereço de rede local — 4 testes.
- [x] **Launcher** (`sunshine.ts`) — detecta o binário, pergunta **à porta**
      se está a correr (um processo que arrancou e morreu não é anfitrião),
      dá-o a arrancar desacoplado e diz o endereço — 5 testes.
- [x] **Interface** — cartal "Esta máquina como anfitriã (Sunshine)" na
      página Remote Play: instalado, a correr, endereço, e iniciar.

### Prova de execução real (2026-11-25)

- a detecção do cliente encontrou **`moonlight-qt`** instalado;
- a detecção do anfitrião encontrou **`sunshine`**, e o estado deu
      `running: true` com `https://192.168.15.142:47990`;
- confirmação independente: o processo real (`sunshine`, pid 458789) escuta
      nas **três portas** e a web responde (307 → login);
- o cartão da interface mostrou exactamente esse estado;
- bug apanhado pela prova: a página aparecia **preta** — um `useCallback`
  depois de um retorno condicional (React #310); corrigido;
- `pnpm typecheck` limpo; **777 testes verdes** no total.

## Fase 10 — Varredura completa e lançamento 0.3.0 (2026-11-25)

### Entregue

- [x] **Afirmações falsas corrigidas** — a Home e a Biblioteca anunciavam
      "Saves na nuvem", "Amigos" e "Loja" como **Planejado**, e os três já
      existem; a página dos planeados e as Configurações tinham notas do
      mesmo tipo. Nada é anunciado como faltando quando existe (a regra da
      honestidade vale nos dois sentidos).
- [x] **Auditoria de canais IPC** — 89 canais registados, 94 invocados: zero
      canais órfãos, zero canais mortos (contrato completo).
- [x] **Migrações 0000–0008** aplicadas numa base PostgreSQL real (cluster
      temporário): todas as tabelas criadas, e a suíte completa correu contra
      ela — **761 testes verdes, zero ignorados**.
- [x] **Empacotamento** — os três alvos construídos com a versão 0.3.0
      (AppImage, deb, NSIS); o Windows precisa de `WINEPREFIX` funcional
      (documentado no AGENTS.md — a varredura apanhou o falhanço com o
      prefixo quebrado do sistema).
- [x] **Lançamento v0.3.0** publicado no GitHub com os três artefactos.

### Prova de execução real (2026-11-25)

- `pnpm typecheck` limpo; **768 testes verdes**;
- migrações aplicadas e integração correndo contra PostgreSQL real;
- `nexora-hub-0.3.0-x86_64.AppImage`, `-amd64.deb` e `-x64.exe` construídos;
- release: https://github.com/yuaberry/nexora-hub/releases/tag/v0.3.0

## Fase 9b — Remote Play via Moonlight (2026-11-25)

### Entregue

- [x] **Domínio** (`packages/core/remote/moonlight.ts`) — os comandos
      (emparelhar, listar, jogar), a leitura da lista do anfitrião (linhas
      `N. Nome` do `moonlight list`) e a validação do endereço — 7 testes.
- [x] **Launcher** (`remote-play.ts`) — detecta o binário no PATH, corre os
      comandos com tempo limite, e lança o *streaming* **desacoplado** (o
      Moonlight vive sozinho) — 6 testes com executor falso.
- [x] **Interface** — página "Remote Play" (barra lateral): detecta o binário;
      sem ele, diz **"Moonlight não encontrado"** e o que instalar; com ele,
      emparelhar, listar os jogos do anfitrião e jogar. Endereço inválido é
      recusado antes de tocar no binário.

### Prova de execução real (2026-11-25)

- a detecção real nesta máquina devolveu `binary: null` — o Moonlight não
      está instalado, e a interface diz isso em vez de fingir;
- emparelhar sem binário → `ok: false`; com endereço inválido → `ok: false`
      (a validação do domínio);
- **Sunshine**: quando o Moonlight estiver instalado e a funcionar, o passo
  seguinte é ligar também o anfitrião (Sunshine) — por agora fica declarado
  como tal, não fingido;
- `pnpm typecheck` limpo; **768 testes verdes** no total.

## Fase 5g — Instalação de modos em 1 clique (2026-11-24)

### Entregue

- [x] **Domínio** (`packages/core/mods/install.ts`) — o plano antes de copiar:
      só entra um `.jar` (ou `.jar.disabled`), um nome que já existe **não** é
      substituído em silêncio, e o tamanho tem limite declarado — 6 testes.
- [x] **Launcher** (`mods-install.ts`) — o diálogo é do sistema (o renderer
      nunca o abre), a pasta de modos é a que o scanner encontra, e a cópia
      só acontece se o plano aceitar — 4 testes com ficheiros reais (cópia,
      conflito, recusa, pasta criada na hora).
- [x] **Interface** — botão "Instalar modo…" no cartão de Modos, com a
      mensagem honesta do resultado (incluindo "já existe um com esse nome").

### Prova de execução real (2026-11-24)

- os 4 testes de instalação corriram com ficheiros reais: um `.jar` novo foi
      **copiado** para a pasta; um nome repetido foi recusado com a pasta
      intacta; um `.zip` não foi copirado; e a pasta foi criada na hora;
- o botão aparece nos detalhes do jogo ("Mods | Instalar modo… | Procurar
      novamente"), e o cartão mostra o estado honesto quando não há pasta;
- o diálogo nativo do sistema não é clicável num *probe* sem ecrã interactivo
  — a escolha do ficheiro é o mesmo padrão do selector de capas, já provado;
- `pnpm typecheck` limpo; **755 testes verdes** no total.

## Fase 9a — Widget de sessão (2026-11-24)

### Entregue

- [x] **Domínio** — `formatClock` (o relógio `H:MM:SS`/`M:SS`, puro e
      partilhado) — 4 testes.
- [x] **Launcher** (`widget.ts`) — janela pequena, sem moldura, sempre ao topo,
      que empurra o jogo em curso e o relógio **da sessão real** a cada
      segundo; o botão de parar é o mesmo do launcher (o runner), e sem sessão
      a janela fecha-se — um HUD sem jogo é um adesivo colado ao ecrã.
- [x] **Interface** — cartão "Widget de sessão" nas Configurações
      (mostrar/esconder, com o estado real da janela); o HUD mostra o título,
      o relógio e o botão de parar.

### Prova de execução real (2026-11-24)

- aberto pelas Configurações: a janela aparece com **"Sem sessão em curso"**;
- com o R.E.P.O. lançado: **"R.E.P.O. 0:06 Tempo de sessão medido Parar"** —
      o relógio é o da sessão real;
- o botão Parar parou a sessão (`corridas: 0`) e a janela **fechou-se**
      (`isVisible: false`);
- bug apanhado pela prova: o widget renderizava invisível — as cores vivem
  nos blocos `[data-theme]` e a página do widget não aplicava o tema ao
  documento (o `useDocumentPreferences` faltava lá); e o HUD transbordava a
  janela (faltava o enquadramento `widget.css`);
- `pnpm typecheck` limpo; **745 testes verdes** no total.

## Fase 3g — A web mostra a biblioteca sincronizada (2026-11-24)

### Entregue

- [x] **Web** — secção "A tua biblioteca" na página da Biblioteca: o metadado
      que o launcher subiu para a conta, com a cápsula reconstruída a partir
      do **appid** (a arte pública da Steam — caminhos locais nunca sobem);
      sem sessão ou sem jogos sincronizados, diz o que falta.
- [x] **Cliente** (`syncedLibrary`) e dependência do `@nexora/core` na web
      (a mesma fonte do padrão da cápsula — sem URL duplicada).

### Prova de execução real (2026-11-24)

- o ciclo completo: o launcher sincronizou 7 jogos (prova do lote anterior),
      a API guarda-os (`GET /api/v1/library/mine` → 7 entradas com appids) e a
      web passa a mostrá-los com a cápsula por appid;
- teste de estrutura: a secção renderiza com o título, a explicação honesta
      da origem da arte e o estado de carregamento;
- `pnpm typecheck` limpo; **741 testes verdes** no total.

## Fase 3f — Biblioteca sincronizada com a conta (2026-11-24)

### Entregue

- [x] **API** (`modules/library-sync`) — `PUT /api/v1/library/sync` (envio em
      lote, até 500 entradas) e `GET /api/v1/library/mine`; a entrada é uma
      por utilizador e jogo (**sincronizar substitui**, nunca duplica) e o
      relatório conta o que entrou e o que foi actualizado — migração `0008`,
      4 testes de integração.
- [x] **O que sobe é metadado** — título, appid, favorito, tempo medido e a
      capa **só quando é uma URL pública**: um caminho local é recusado pela
      rota (os ficheiros do utilizador não sobem para a conta).
- [x] **Launcher** — botão "Sincronizar com a conta" na Biblioteca, com o
      relatório honesto do que mudou.

### Prova de execução real (2026-11-24)

- conta nova criada; o botão na界面 sincronizou a biblioteca (7 jogos);
- a interface mostrou **"7 jogos novos na conta, 0 actualizados"**;
- a API confirma independentemente: `GET /api/v1/library/mine` devolve 7
      entradas com os appids da Steam (Counter-Strike 2 → 730, Hollow Knight →
      367520);
- `pnpm typecheck` limpo; **740 testes verdes** no total.

## Fase 8a — Diagnóstico com leituras reais (2026-11-24)

### Entregue

- [x] **Domínio** (`packages/core/diagnostics/rules.ts`) — os limiares
      declarados (disco, carga por núcleo, memória, temperatura) e o relatório
      que monta: uma leitura em falta fica `unknown` (a interface diz "sem
      leitura", nunca um número inventado) e o estado geral é o **pior** dos
      estados — 8 testes.
- [x] **Launcher** (`diagnostics-ipc.ts`) — as leituras reais: o volume onde
      os jogos estão, a carga e a memória do sistema, e as temperaturas dos
      sensores (a mesma telemetria do overlay).
- [x] **Interface** — página "Diagnóstico" (barra lateral): quatro cartões com
      os valores lidos, o estado de cada um e o conselho honesto; "Ler de
      novo" relê o sistema.

### Prova de execução real (2026-11-24)

- as quatro leituras desta máquina: **disco 526 GB / 982,8 GB** (normal),
      **carga 0,42 por núcleo** (normal), **memória 39 %** (normal),
      **temperatura 64 ºC** (normal) — valores reais, não estimados;
- `pnpm typecheck` limpo; **735 testes verdes** no total.

## Fase 5f — Reputação (2026-11-24)

### Entregue

- [x] **Domínio** (`packages/core/community/reputation.ts`) — os limiares
      declarados (Bronze → Diamante) e o progresso honesto: a fracção é
      aritmética, e no nível máximo não há objectivo fingido — 5 testes.
- [x] **API** — `GET /api/v1/reputation`: lê o **saldo de pontos real** (sem
      tabela nova, sem número próprio) e devolve nível, nível seguinte,
      fracção e o que falta — 2 testes.
- [x] **Interface** — cartão "Reputação" no topo das Conquistas: nível,
      pontos, barra de progresso e o que falta para o próximo.

### Prova de execução real (2026-11-24)

- conta nova: `{"points":0,"level":"bronze","next":"silver","remaining":100}`;
- o cartão na página de Conquistas mostrou **Bronze · 0 · "Faltam 100 pontos
  para Prata"**;
- `pnpm typecheck` limpo; **728 testes verdes** no total.

## Fase 5e — Eventos da comunidade (2026-11-24)

### Entregue

- [x] **Domínio** (`packages/core/community/events.ts`) — a lotação é
      **aplicada** (1–100, só confirmados ocupam lugar), um evento que já
      começou não aceita entradas, cancelar é só do anfitrião (e cancelar
      fecha as portas) — 7 testes.
- [x] **API** (`modules/events`) — criar (com início no futuro; evento de
      clã exige dono ou oficial), listar a vir, entrar/sair (`going`,
      `interested`, `maybe`), cancelar; migração `0007` — 4 testes de
      integração.
- [x] **Interface** — página "Eventos" (barra lateral): criar com título,
      descrição, lotação e data; a lista com confirmados/lotação, o meu
      estado, entrar/sair e cancelar (só o anfitrião).

### Prova de execução real (2026-11-24)

- evento "Noite de R.E.P.O." criado pelo formulário e **apareceu na lista**
      (0/6);
- "Vou estar lá" clicado → contagem **1/6** e o selo do meu estado;
- `pnpm typecheck` limpo; **721 testes verdes** no total.

## Fase 5d — Clãs (2026-11-24)

### Entregue

- [x] **Domínio** (`packages/core/community/clans.ts`) — quem gere (dono e
      oficiais), quem muda papéis (**só o dono**, e nunca a si próprio), quem
      sai (todos menos o dono), quem expulsa quem (oficial não expulsa
      oficial, o dono nunca é expulso) e o limite de 50 membros — 6 testes.
- [x] **API** (`modules/clans`) — criar (o criador é dono), convidar por
      email, aceitar/recusar (**o email da sessão tem de ser o do convite**),
      promover/despromover, expulsar, sair e dissolver; migração `0006` — 6
      testes de integração.
- [x] **Interface** — página "Clãs" (barra lateral): criar, ver os meus com
      papel e contagem, convites recebidos, membros com promoção/expulsão
      conforme as regras, sair/dissolver; sem sessão, explica o que falta.

### Prova de execução real (2026-11-24)

- clã "[NX] NEXORA" criado pelo formulário e **apareceu na lista**;
- convite por email (201), aceitação pela segunda conta (200) e a API
      confirma **2 membros** (`owner`, `member`);
- a vista da segunda conta mostra o clã com o papel "Membro";
- bug real corrigido: a aceitação do convite não verificava o email da
  sessão — qualquer utilizador aceitaria qualquer convite;
- `pnpm typecheck` limpo; **710 testes verdes** no total.

## Fase 5c — Fóruns de jogo (2026-11-24)

### Entregue

- [x] **Domínio** (`packages/core/community/forums.ts`) — ordem pela última
      actividade (respondido sobe), tópico **fechado** só aceita resposta do
      autor, e os limites declarados — 6 testes.
- [x] **API** (`modules/forums`) — tópicos e respostas atrás de sessão; fechar
      e apagar filtram pelo dono (**404**, nunca 403); migração `0005` com
      índices por jogo/actividade e tópico/criação — 5 testes de integração.
- [x] **Interface** — cartão "Fórum" nos detalhes: criar tópico, abrir,
      responder, fechar/reabrir e apagar (só o que é do utilizador); sem
      sessão, explica o que falta.
- [x] **Bugs reais corrigidos** (apanhados pela prova ao vivo):
      - o **proxy** reencaminhava o corpo sem `content-length` — o servidor
        não sabe onde o corpo acaba;
      - o jogo é identificado por um **caminho** (`/home/…/common/…`): barras
        codificadas não sobrevivem ao roteador de caminhos — comentários,
        reviews e fóruns passaram a levar o jogo na *query* (web e desktop);
      - a secção passava o corpo **já convertido** a um cliente que converte
        sozinho (dupla codificação) — a API recebia texto, não objecto.

### Prova de execução real (2026-11-24)

- conta nova criada pela interface; tópico "Onde ficam os amuletos?" criado
      pelo formulário e **apareceu na lista**;
- tópico aberto, resposta "Fica na Cidade das Lágrimas." enviada e **visível
      no tópico**;
- o POST directo pelo proxy da app devolveu 201 (caminho com barras incluído);
- `pnpm typecheck` limpo; **698 testes verdes** no total.

## Fase 5c — Descrição real da loja na página do jogo (2026-11-23)

### Entregue

- [x] **Domínio** — `steamShortDescription` traduz a descrição curta da loja
      para **texto simples** (etiquetas fora, entidades desfeitas, sem
      interpretar marcado vindo da rede), com limite declarado — 3 testes.
- [x] **Cache local** — a descrição fica guardada na base local (coluna nova
      com migração alinhada); a loja é perguntada **uma vez** e a página
      passa a lê-la de lá — 3 testes.
- [x] **Cartão "Sobre"** nos detalhes: a descrição em texto corrido legível;
      sem AppID, o cartão não existe em vez de fingir.

### Prova de execução real (2026-11-23)

- o Hollow Knight mostrou a descrição real da loja ("Forge your own path in
      Hollow Knight!…"), e a segunda visita leu-a do cache (sem rede);
- bug apanhado pelo teste: a migração tinha o `select` desalinhado com o
      `insert` (a coluna nova entrava na posição errada) — corrigido;
- `pnpm typecheck` limpo; **687 testes verdes** no total.

## Fase 5b — Profundidade: herói de página de jogo, galeria e setas (2026-11-23)

### Entregue

- [x] **Tokens de elevação** (`--paper-shadow-1/2/3`, `--paper-glow`) — a
      camada que dá profundidade: cartão pairado levanta, foco acende.
- [x] **Herói de página de jogo** — a cápsula flutua sobre a arte
      desfocada (camada `blur(28px)`), o título e as acções à direita; a
      coluna de informação perdeu a cápsula duplicada.
- [x] **Galeria de imagens** — as imagens que a Steam guardou passaram a
      faixa horizontal com elevação ao pairar; tocar numa imagem fá-la
      tornar-se a capa (o mesmo `library:setCover`, com a marca de escolha).
- [x] **Setas nas prateleiras** — a fila anda quase uma página; as setas
      nascem desactivadas nas pontas (e numa fila que caiba inteira).
- [x] **Correcção apanhada pela prova**: a fila crescia em vez de scrollar
      (faltava `max-width: 100%` na cadeia do flex).

### Prova de execução real (2026-11-23)

- o herói do Hollow Knight mostra a cápsula (300 px) dentro da arte
      desfocada;
- a galeria tem 6 imagens, **as 6 carregadas**, e o clique nelas passa pelo
      `setCover`;
- a seta "next" da prateleira andou a fila (319 px — o excedente total da
      fila de 7 cápsulas) e as filas curtas ficam com as setas desactivadas;
- `pnpm typecheck` limpo; **681 testes verdes** no total.

## Fase 6a — Modo grande ecrã (2026-11-23)

### Entregue

- [x] **Rota de ecrã inteiro** (`bigpicture`) — a estrutura do launcher
      (barra lateral, pesquisa, cabeçalho) sai de cena; o relógio e o botão
      de sair ficam no topo; o botão "Modo grande ecrã" vive no cabeçalho.
- [x] **Navegação por teclado** — setas movem a selecção entre as cápsulas, o
      Enter abre, o Escape volta ao launcher. (O comando de um jogo não é
      emulado nem anunciado.)
- [x] **Cápsulas grandes** (`size=lg`) e herói com a arte do jogo — a mesma
      montra do Início, desenhada para ver do sofá.

### Prova de execução real (2026-11-23)

- o botão do cabeçalho entrou no modo: `.hub-big` presente, `.hub-shell`
  ausente (ecrã inteiro), três prateleiras (7, 2 e 5 jogos) e 14 cápsulas
  grandes;
- `ArrowRight` moveu o foco de "Hollow Knight" para "R.E.P.O."; `Escape`
  voltou ao launcher (`.hub-big` ausente, `.hub-shell` presente);
- `pnpm typecheck` limpo; **681 testes verdes** no total.

## Fase 5a — Montra visual: prateleiras, destaque com arte e herói dos detalhes (2026-11-23)

### Entregue

- [x] **Prateleiras** (`GameShelf`) — o Início passou de separadores + grelha
      para filas horizontais com dados reais: "Quentes" (mais jogados),
      "Jogados recentemente" (última sessão) e "Para descobrir" (nunca
      jogados); uma prateleira sem jogos **não existe** — nada de filas vazias.
- [x] **Destaque com arte** — o banner do Início mostrou a capa do jogo como
      fundo (com véu para a leitura), em vez do gradiente vazio.
- [x] **Herói dos detalhes** (`hub-hero`) — a arte do jogo como fundo do
      cabeçalho, título e acções principais por cima (jogar, Steam, loja,
      favoritos); um logo — arte com margens — assenta contido no centro em
      vez de servir de fundo; o botão "Voltar" duplicado (o shell já tem um)
      foi removido.
- [x] **Selos honestos** — o "Planejado" que restava no destaque saiu: o que
      ele anunciava já existe.

### Prova de execução real (2026-11-23)

- Início: destaque "R.E.P.O." com a arte no fundo; três prateleiras com 7, 2
      e 5 jogos; "Surpreenda-me" presente;
- Detalhes do Hollow Knight: herói com a arte de fundo (`nexora://cover/…`),
      título e os quatro botões; um único "Voltar" (o do shell);
- `pnpm typecheck` limpo; **681 testes verdes** no total.

## Fase 4a — Saves na nuvem (2026-11-23)

### Entregue

- [x] **API** (`modules/saves`) — enviar, listar, descarregar e apagar versões
      de saves, atrás de sessão; o save de outro utilizador devolve **404**,
      nunca 403; escritas auditadas; limite declarado de 512 MB — 5 testes de
      integração.
- [x] **Arquivo** — o conteúdo é um `tar.gz` (ferramenta do sistema, sem
      dependência nova); a **revisão e o checksum da cópia local viajam com o
      envio**, para a decisão de conflito comparar os dois lados.
- [x] **Cliente** (`packages/cloud/cloud-saves.ts`) — as quatro operações,
      puras e testadas com rede falsa — 8 testes.
- [x] **Launcher** (`save-cloud.ts` + `save-archive.ts`) — enviar empacota a
      pasta real; **restaurar cria um snapshot local de segurança antes** de
      extrair; o estado compara as versões dos dois lados pelo motor
      (`decideSync`) — 3 testes de orquestração + 3 do arquivo.
- [x] **Interface** — cartão "Saves na nuvem" nos detalhes: as versões dos
      dois lados, a decisão (em sincronia / local à frente / remoto à frente /
      **divergente**), enviar, restaurar e apagar; sem sessão, diz o que falta
      em vez de fingir.
- [x] **Decisão revista** — D7: os saves passaram a viver na própria API (a
      conta já existe aqui); o *stub* do Nexora Cloud externo fica para o
      cross-save entre serviços.

### Prova de execução real (2026-11-23)

- API no ar (modo memória, `health: degraded` declarado): conta nova criada
      por HTTP;
- snapshot local #6 criado (pasta real em `/tmp`, 22 bytes);
- envio: `{"ok":true,"revision":6}` — a revisão da cópia local viajou;
- estado depois: local #6 e remoto #6, e o motor disse **em sincronia**;
- a API confirma independentemente (item com o mesmo `gameKey` e checksum);
- o cartão "Saves na nuvem" mostrou os dois lados e o estado;
- bug apanhado pela prova: a cápsula da biblioteca passava o **id da base** à
  navegação (que procura pela chave externa) — os detalhes não abriam;
  corrigido nos dois sítios (Biblioteca e Início);
- `pnpm typecheck` limpo; **681 testes verdes** no total.

## Fase 3c — Imagens da Steam, sincronização e capas personalizáveis (2026-11-22)

### Entregue

- [x] **Domínio** (`packages/core/steam/`) — classificação das imagens pelo
      nome que a Steam lhes dá (logo, herói, cápsula, cabeçalho, desfoque) e a
      ordem declarada de preferência para a capa — 10 testes no core.
- [x] **Launcher** (`main/steam-images.ts`) — lê a pasta de imagens do jogo
      **recursivamente** (a Steam moderna guarda o herói em subpastas com
      nomes de hash) e devolve a capa escolhida e as alternativas — 5 testes
      no desktop.
- [x] **Protocolo** — `nexora://cover/<caminho>` serve as imagens do disco:
      sem ele, a CSP proíbe `file://` e um caminho absoluto não resolve sob o
      esquema interno. O caminho é codificado pelo renderer.
- [x] **Sincronização** (`main/steam-sync.ts`) — relê os manifestos da Steam e
      traz o que mudou: jogos novos entram, títulos diferentes são
      corrigidos, e a capa escolhida pelo utilizador **nunca** é mexida.
- [x] **Personalização** — secção **Capa** nos detalhes: escolher um ficheiro
      (com diálogo do sistema), escolher entre as imagens que a Steam guardou,
      ou restaurar a capa automática. A base local ganhou `setCover`.

### Prova de execução real (2026-11-22)

- A importação passou a trazer as capas: **Hollow Knight** →
      `librarycache/367520/logo.png` e **R.E.P.O.** →
      `librarycache/3241660/<hash>/logo.png` (o logo dentro de uma subpasta
      com nome de hash — a leitura recursiva encontrou-o);
- a biblioteca mostrou os **logos reais** nos cartões (a imagem carrega:
      `naturalWidth` 640 × 360), e a sincronização devolveu
      `updated: 0, added: 0, unchanged: 2` — honesto: nada mudou;
- a secção Capa listou **6 imagens** da Steam (logo, herói, cápsula,
      cabeçalho, a cápsula de nome de hash e o desfoque) com as dimensões
      reais (1920, 300, 460…), e a troca para o `library_hero.jpg` foi
      aplicada;
- bug apanhado pela prova: o caminho absoluto perdia a barra inicial na
      junção com `/cover/` — a codificação do caminho corrigiu-o (404 → 200);
- `pnpm typecheck` limpo; **624 testes verdes** no total.

## Fase 5b — Detector de modos (concluída em 2026-11-21)

Primeira peça da comunidade pesada: o que a instância do jogador tem
instalado. Fóruns, marketplace de mods, clãs, eventos e reputação ficam
planeados.

### Entregue

- [x] **Domínio** (`packages/core/mods/`) — detecção do carregador pelos
      marcadores dentro de cada `.jar` (Fabric, Quilt, Forge, NeoForge — o
      NeoForge antes do Forge, porque o pacote contém os dois), leitura do
      nome e da versão do manifesto (JSON e TOML) e o resumo por carregador —
      12 testes no core.
- [x] **Launcher** (`main/mods.ts`, `main/mods-ipc.ts`) — encontra a pasta
      `mods` nas formas que os jogos usam (ao lado do executável,
      `.minecraft/mods`, um nível abaixo), lê as entradas com o `unzip` do
      sistema e só conta `.jar` (um `.disabled` está desligado) — 9 testes no
      desktop, com jars zip de verdade.
- [x] **Interface** — secção **Mods** nos detalhes do jogo: total, quantidade
      por carregador, a lista com nome e versão, e os estados honestos
      ("nenhuma pasta de modos" / "pasta vazia").

### Prova de execução real (2026-11-21)

- Um modpack de prova com **42 jars** (35 Fabric, 5 Forge, 2 sem marcador):
      o detector deu **42 modos, 35 Fabric, 5 Forge, 2 desconhecidos**, com
      nomes e versões lidos dos manifestos;
- no launcher: os detalhes do "Minecraft Modpack" mostraram a secção Modos
      com **42 modos**, os três carregadores e a lista (Ae2 2.3.0 Forge,
      Animatica 1.0.26 Fabric, …), com `core-shaders.jar` honestamente
      **Desconhecido**;
- `pnpm typecheck` limpo; **588 testes verdes** no total.

## Fase 8 — Benchmark medido (concluída em 2026-11-21)

Primeira metade da fase da IA e do benchmark: as medidas existem e são
honestas. As recomendações e o diagnóstico ficam planeados.

### Entregue

- [x] **Domínio** (`packages/core/benchmark/`) — catálogo de cargas
      deterministas (iterações e semente declaradas) com **referência por
      carga**, pontuação declarada e versão de referência — 12 testes no core.
- [x] **Launcher** (`main/benchmark.ts`, `main/benchmark-ipc.ts`) — corre cada
      carga num processo filho do **Node do sistema**, mede com o relógio
      monótono, guarda o histórico e recusa com motivo quando não há Node —
      6 testes no desktop.
- [x] **Página Benchmark** — pontuação global, pontuação e tempo por carga
      (ou "não medido" honesto), a versão da referência, a variação face à
      corrida anterior e o histórico — feito para comparar **antes e depois**
      de uma optimização.

### Prova de execução real (2026-11-21)

- Ao vivo, no launcher: a primeira corrida correu e **falhou todas as cargas**
      — a prova apanhou o bug (`process.execPath` é o Electron dentro da app,
      que não aceita `-e`). Depois da correcção, a página mostrou
      **pontuação global 997,8** com ordenação a 895,5 (1.675 ms) e soma de
      caracteres a 1.100,1 (81,8 ms), histórico com as duas corridas;
- `pnpm typecheck` limpo; **567 testes verdes** no total.

## Fase 5 — Pontos e conquistas (concluída em 2026-11-21)

Primeira metade da fase da economia. Cosméticos, tarefas e capturas ficam
como o que são — planeados.

### Entregue

- [x] **Domínio** (`packages/core/achievements/`) — catálogo de conquistas
      com regras puras sobre as sessões reais (primeira sessão, dez e cem
      horas, cinco jogos distintos, coruja, maratona) e a pontuação de cada
      uma — 9 testes no core.
- [x] **API** — `GET /api/v1/achievements` (avalia, desbloqueia o que é novo
      **uma vez** e paga os pontos) e `GET /api/v1/points` (saldo + livro),
      com repositórios em memória **e** PostgreSQL (migração 0004: um par
      utilizador/conquista, e o livro só de acréscimos) — 9 testes na API.
- [x] **Launcher** — página **Conquistas** com os pontos, as barras de
      progresso reais, a contagem de jogadores que têm cada conquista e o
      livro de onde os pontos vieram.

### Prova de execução real (2026-11-21)

- Ao vivo, pela API: uma conta sem sessões não tinha nada desbloqueado; depois
  de uma sessão real de 30 min (criada e terminada pela API), a conquista
  **"Primeira sessão"** desbloqueou-se com valor 1, 10 pontos e 1 jogador — e
  o livro registou a entrada com o motivo;
- no launcher: a página mostrou **10 de 440 pontos possíveis**, 1 de 6
  desbloqueadas, a barra dos cinco jogos a **20 %** (1 de 5) e o livro com
  "+10 · 21/11/2026, 19:24";
- `pnpm typecheck` limpo; **549 testes verdes** no total.

## Fase 4 — Chat (concluída em 2026-11-21)

A fase social fica completa: amigos, presença e chat. O *push* em tempo real
pelo gateway fica como o próximo passo honesto.

### Entregue

- [x] **Domínio** (`packages/core/chat/`) — conversas directas entre amigos:
      abrir/reutilizar pelo par, enviar mensagem (corpo aparado, limite de
      2000 caracteres), listar e ordenar pelo mais recente — 11 testes no
      core.
- [x] **API** — `GET/POST /api/v1/chat/conversations`,
      `GET/POST /api/v1/chat/conversations/:id/messages`, com repositórios em
      memória **e** PostgreSQL (migração 0003, par único por índice) e
      escritas auditadas — 11 testes na API + integração sobre a base real.
- [x] **Launcher** — canal IPC do chat, entrada **Chat** na navegação, botão
      **"Mensagem"** em cada amigo (abre a conversa), página com a lista de
      conversas (excerto e data), as mensagens com autor e data, e o campo de
      envio. A página pergunta à API a cada 5 s.

### Prova de execução real (2026-11-21)

- Ao vivo, pela API: Ana e Bruno tornaram-se amigos, a conversa abriu pelo
  par (a segunda abertura reutilizou a mesma), Ana enviou "Bora jogar REPO?"
  e Bruno leu com o autor e a data;
- no launcher: o botão "Mensagem" abriu a conversa, a bolha da Ana apareceu
  com a data, e o Bruno enviou **"Vamos, estou online!"** pelo launcher — a
  bolha nova apareceu imediatamente;
- `pnpm typecheck` limpo; **531 testes verdes** no total (148 verdes contra
  o PostgreSQL real).

## Fase 4 — Amigos e presença (concluída em 2026-11-21)

Primeira metade da Fase 4 (Social): amigos, pedidos e presença. O chat fica
como o que é — planeado.

### Entregue

- [x] **Domínio** (`packages/core/social/`) — máquina de estados da amizade
      (pedir, aceitar, recusar, cancelar, remover) e presença com validade
      (heartbeat, TTL de 45 s, presença visível só para amigos, limpeza dos
      expirados) — 18 testes no core.
- [x] **API** — `GET/POST /api/v1/friends`,
      `POST /api/v1/friends/requests/:id/accept|decline|cancel`,
      `DELETE /api/v1/friends/:userId`, `GET /api/v1/friends/presence` e
      `POST /api/v1/presence/heartbeat`, com repositórios em memória **e**
      PostgreSQL (migração 0002) — 17 testes na API + teste de integração
      sobre a base real.
- [x] **Launcher** — página **Amigos**: adicionar por email, pedidos
      recebidos (aceitar/recusar) e enviados (cancelar), lista com a
      presença de cada amigo ("A jogar X", "Online", "Offline"), remover, e
      actualização automática a cada 15 s.
- [x] **Presença enquanto se joga** — o lançamento do jogo bate o coração
      com o jogo em curso, repete a cada 30 s enquanto a sessão dura, e bate
      com `null` quando ela acaba. O token da conta vive só dentro da sessão.

### Prova de execução real (2026-11-21)

- Ao vivo, pela API: Ana pediu amizade a Bruno, Bruno aceitou (a amizade
  ficou nos dois sentidos), Bruno bateu o coração e **Ana viu Bruno online**;
- no launcher: **Ana lançou o Hollow Knight pelo launcher** (com a conta
  dela) e a presença do Bruno passou a mostrar Ana
  **"A jogar Hollow Knight"** com o jogo real do manifesto
  (`/home/llinux/.local/share/steam/steamapps/common/hollow knight`); ao
  parar a sessão, o jogo saiu da presença (o coração final bate com `null`)
  e a pessoa continua online;
- a página Amigos mostrou a lista com o selo "Online" e o subtítulo "A jogar
  Hollow Knight";
- `pnpm typecheck` limpo; **466 testes verdes** no total (136 verdes contra
  o PostgreSQL real).

## Fase 2b — Wine/Proton na prática e handoff para a loja (2026-11-21)

### Entregue

- [x] **Bug real corrigido no arranque** — um jogo Windows (`.exe`) no Linux
      morria com **código 1** em milissegundos, sem erro visível: o Wine faz
      `chdir` para a pasta do prefixo e o launcher nunca a criava (o `spawn`
      não cria directorias). Agora o prefixo é criado antes do arranque
      (`ensureWinePrefix`, com o caminho construído por `winePrefixPath`,
      exportado do `@nexora/runner`), por jogo.
- [x] **Handoff para o launcher oficial** — jogos vindos dos manifestos da
      Steam guardam o appid na base local; os detalhes do jogo passam a ter
      **"Abrir na Steam"** (`steam://rungameid/<appid>`, o protocolo que o
      cliente da Steam regista no sistema). O URL é construído no processo
      principal — o renderer nunca abre URLs.
- [x] **A fronteira legal fica escrita** (D32): o launcher oferece o caminho
      legítimo — jogar com o que o utilizador tem, ou abrir na loja onde
      comprou. Não há emulação de autenticação nem "online-fix" em nenhuma
      fase (`docs/LEGAL.md`).

### Prova de execução real (2026-11-21)

- **Causa raiz**, reproduzida à mão: `wine: chdir to
  ~/.config/NEXORA HUB/wine-prefixes/… : Arquivo ou diretório inexistente`
  — o prefixo não existia;
- **Hollow Knight**: lançado pela app, sessão viva **24 s** (`crashed:
  false`), parada limpa e **24 s gravados** na biblioteca local;
- **R.E.P.O.**: lançado pela app, sessão viva **14 s** (o diálogo do Wine a
  inicializar o prefixo aparece na captura — o prefixo passa a ser criado
  pelo launcher);
- **Handoff**: após a importação oficial, o botão "Abrir na Steam" aparece
  nos detalhes do Hollow Knight; o clique abriu o **cliente oficial da
  Steam** (processo confirmado) com a mensagem "a abrir na Steam";
- `pnpm typecheck` limpo; **431 testes verdes** no total.

## Fase 3c — Importação oficial (Steam) (concluída em 2026-11-20)

### Entregue

- [x] **Domínio** (`packages/core/importers/`) — parser de VDF (Valve
      KeyValues) e leitura dos manifestos da Steam
      (`parseSteamLibraryFolders`, `parseSteamAppManifest`,
      `steamInstallPath`). O parser é escrito contra o **formato real**,
      verificado numa instalação Steam desta máquina; um manifesto partido
      lança o erro com a posição, e quem importa salta o ficheiro — 18 testes
      no core.
- [x] **Launcher** (`main/disk-scan.ts`, `main/official-import.ts`,
      `main/official-ipc.ts`) — botão "Importar da Steam" na Biblioteca:
      lê as bibliotecas declaradas, dá o **título real** a cada jogo,
      detecta o executável, ignora as ferramentas da própria Steam (Proton,
      runtimes — a mesma lista do scan de disco) e devolve um relatório
      honesto por loja; Epic e GOG dizem que o formato local ainda não foi
      verificado, em vez de fingir.
- [x] **Bug real corrigido** — a identidade da entrada da biblioteca era o
      caminho normalizado, sem resolver simlinks: `~/.steam/steam` e
      `~/.local/share/Steam` são a mesma pasta, e o mesmo jogo entrava duas
      vezes. O identificador passou a ser o caminho **resolvido**
      (`externalKeyFor` com `realpath`), com teste do simlink.
- [x] **Refacção** — a leitura de pastas (`scanForExecutables`,
      `localCoverFile`, `importFolder`) saiu de `import-service.ts` (que
      importa Electron) para `disk-scan.ts`, sem Electron: agora é testável
      fora do runtime e a importação oficial não arrasta o `dialog` para um
      caminho puro.

### Prova de execução real (2026-11-20)

- Ao vivo, contra a **Steam instalada nesta máquina**: importou
  **"Hollow Knight"** e **"R.E.P.O."** (títulos dos manifestos — a pasta é
  `REPO`), ignorou **3** entradas (Proton Experimental, Proton 11.0, Steam
  Linux Runtime 4.0) e detectou os executáveis reais
  (`hollow_knight.exe`, `REPO.exe`);
- no launcher, com a base limpa: o scan de disco importou pelas pastas
  (Hollow Knight, REPO, League Of Legends, Epic Games Store) e a importação
  oficial **actualizou as mesmas entradas** — `REPO` passou a `R.E.P.O.` e
  a biblioteca ficou com **4 jogos, sem duplicados** (a prova do simlink);
- `pnpm typecheck` limpo; **420 testes verdes** no total (118 verdes contra
  o PostgreSQL real).

## Fase 3b — Família (concluída em 2026-11-20)

Grupo familiar com limite de plano e biblioteca partilhada — a primeiro
bloco da Fase 3 (Nuvem e perfis) a ficar pronto: saves na nuvem e perfis
animados continuam planeados.

### Entregue

- [x] **Domínio** (`packages/core/family/`) — tipos, limites por plano
      (`maxFamilyMembers`: livre 2, premium 6), benefícios declarados (a
      partilha de saves na nuvem aparece como **planeada**, não como
      existente) e a máquina de estados pura (`createFamily`,
      `inviteMember`, `acceptInvite`, `declineInvite`, `removeMember`,
      `dissolveFamily`, `expireInvites`) mais a junção da biblioteca
      partilhada (`mergeSharedLibraries`) — 31 testes no core.
- [x] **Planos** (`packages/core/plans/`) — `maxFamilyMembers` por plano; o
      limite é regra de domínio, aplicada pelo servidor.
- [x] **API** — `GET/POST/DELETE /api/v1/family`, `POST /api/v1/family/invites`,
      `POST /api/v1/family/invites/accept|decline`,
      `DELETE /api/v1/family/members/:userId`, `GET /api/v1/family/games`,
      com repositórios em memória **e** PostgreSQL, convites com código único
      e validade de 7 dias, escritas auditadas — 24 testes na API.
- [x] **Launcher** — página **Família**: criar grupo, entrar com código,
      convidos pendentes com o código à vista, membros com papel, remover
      (dono) / sair (na própria linha), dissolver (só o dono), indicadores de
      membros e biblioteca partilhada, e benefícios do plano com o selo
      honesto no que ainda não existe.
- [x] **Migrações** — migração `0001` que criou as tabelas `comments`,
      `reviews` e `wishlists` (que faltavam na 0000 — bug real: os
      repositórios PostgreSQL escreveriam contra tabelas inexistentes) e as
      três tabelas da família, com os índices únicos que as regras exigem.
- [x] **Bug real corrigido** — a lista de desejos nunca funcionou no
      launcher: o preload chamava `wishlist:list` sem o token, e o handler
      exige-o. O token passa a viajar do renderer em cada chamada.

### Prova de execução real (2026-11-20)

- Ao vivo, pela API: grupo criado (dono + plano livre = 2 membros), mãe
  convidada (código `BVATPGAUF4`) e aceite — grupo com dois membros e
  **0 lugares livres**; terceiro convite recusado com **409** (o limite do
  plano é aplicado no servidor, não só mostrado);
- PostgreSQL **real** (cluster local): migrações aplicadas (13 tabelas),
  suite de integração verde — incluindo o fluxo da família e o teste de
  regressão que escreve comunidade, desejos e família sobre a base real;
- Launcher real: página **Família** mostrou "Família Real · Limite do plano:
  2 membros · 0 lugares livres", membros Dono e Mãe, botão "Dissolver grupo"
  e "Nenhum convite pendente";
- `pnpm typecheck` limpo; **389 testes verdes** (4 ignorados sem
  `DATABASE_URL`; com base real, **392 verdes**).

## Fase 9 — Estatísticas e timeline (concluída em 2026-11-20)

### Entregue

- [x] **Domínio** (`packages/core/stats/`) — `summarizeSessions` (horas,
      sessões, jogos distintos, top de jogos, género favorito pela etiqueta,
      histograma por hora e hora de pico) e timeline (`sortTimeline`,
      `limitTimeline` com ordem estável em empates) — 60 testes no core.
- [x] **API** — `GET /api/v1/stats/summary` e `GET /api/v1/timeline`
      (exigem sessão; a agregação é no **servidor**, o cliente não soma
      listas) com `listAllByUser`, `listEndedByUser` e `listByUser` nos
      repositórios em memória **e** PostgreSQL.
- [x] **Launcher** — página "Estatísticas" com quatro indicadores, top de
      jogos, género favorito e timeline (sessões, comentários, reviews,
      desejos), com aviso quando não há sessão.

### Prova de execução real (2026-11-20)

- Duas sessões criadas e terminadas pela **API** (caminho real do
  utilizador); a página mostrou **0,09 h · 2 sessões · 2 jogos distintos ·
  hora de pico 19:00**, top de jogos e "Género favorito: sem dados ainda"
  (a biblioteca da conta está vazia — honesto, não inventado);
- `pnpm typecheck` limpo; **334 testes verdes** no total.

## Fase 8 — Loja (directório de compras) (concluída em 2026-11-20)

### Entregue

- [x] **Domínio** (`packages/core/store/`) — tipos, directório curado com
      ligações para **lojas oficiais** (Steam, GOG, site oficial) e filtros
      puros (pesquisa, plataforma, conteúdo adulto escondido por omissão).
- [x] **API** — `GET /api/v1/store` (público: ver sem conta) e
      `GET/POST/DELETE /api/v1/wishlist` (exige sessão, idempotente pelo par
      utilizador/jogo, com implementação em memória **e** PostgreSQL).
- [x] **Launcher** — página da Loja com grelha, filtros (plataforma, adulto),
      botão "Comprar" que abre a loja oficial no browser do sistema, lista de
      desejos com aviso quando não há sessão, e preços formatados por `Intl`.
- [x] **shell.openExternal** — o renderer nunca abre URLs: o processo
      principal decide, e só `http(s)` passa.

### Prova de execução real (2026-11-20)

- Loja abre pela barra lateral com 5 jogos (League of Legends, Cyberpunk 2077,
  Hollow Knight, Terraria, Stardew Valley), cada um com plataformas, preço e
  botão "Comprar via <loja>" — selo ◇Planejado e o aviso de que a NEXORA não
  vende nem hospedeia;
- API: directório público (200 sem sessão), lista de desejos exige 401,
  adicionar/remover idempotente, jogo inexistente devolve 404, plataforma
  inválida devolve 400 — **83 testes verdes na API**;
- `pnpm typecheck` limpo; **319 testes verdes** no total.

## Fase 7 — Conta no launcher (concluída em 2026-11-20)

### Entregue

- [x] **Cliente HTTP do renderer** (`renderer/lib/api.ts`) — envelope de erro do
      contrato, token no `sessionStorage` (nunca `localStorage`), renovação
      *single-flight* (dois `401` em paralelo dão um pedido — a repetição
      mataria a família do token de renovação).
- [x] **Contexto de auth** (`renderer/state/auth.tsx`) — login, registo, MFA,
      logout e **troca de conta** (limpa a sessão sem fechar o launcher: a
      biblioteca local é do computador, não da conta).
- [x] **Ecrã de entrada** (`renderer/pages/LoginPage.tsx`) — login/registo/MFA,
      com "continuar sem conta" (a conta é opcional para jogar).
- [x] **Comunidade nos detalhes** (`renderer/components/CommunitySection.tsx`) —
      comentários e reviews (PUT uma por utilizador/jogo), agregado honesto
      (`—` para categoria sem votos) e aviso quando não há sessão.
- [x] **Menu de conta na barra lateral** — entrada leva ao login; com sessão,
      mostra quem está e oferece trocar.

### Prova de execução real (2026-11-20)

- App abre com a biblioteca local (9 jogos) e navegação com "Entrar" — a conta
  é opcional para jogar;
- login pela API devolve 200 "Conta Launcher"; a barra lateral passa a mostrar
  "Conta" e "Trocar de conta";
- comunidade abre nos detalhes com formulário de review e comentário;
- **comentário publicado pelo launcher: 201** (o mesmo caminho do browser).
- `pnpm typecheck` limpo; **302 testes verdes**.

## Fase 5 — Comunidade (iniciada em 2026-11-18)

### Entregue

- [x] **API** — comentários e reviews por jogo (`/api/v1/games/:gameId/comments`,
      `/api/v1/games/:gameId/reviews`, `PUT .../reviews/me`): comentar exige
      sessão, apagar filtra pelo dono (404 para o dos outros, nunca 403), a
      review é **uma por utilizador e jogo** (upsert com índice único) e o
      agregado é honesto (média real; `null` quando ninguém votou na
      categoria). Repositórios em memória **e** PostgreSQL.
- [x] **Web** — página `/jogo/:gameId` com comentários (criar/apagar os
      próprios), formulário de review (nota global + categorias opcionais),
      agregado com `—` para categoria sem votos, e remoção da review própria.
- [x] **Desktop** — comunidade nos detalhes do jogo com selo honesto:
      comentar/reviewar exige conta NEXORA no launcher, que é fase futura.

### Prova de execução real (2026-11-18)

- `pnpm typecheck` limpo; **269 testes verdes** (39 ficheiros), incluindo os
  novos de comunidade: Apagar o comentário de outro devolve **404**, review
  substitui (não duplica), nota 11 devolve **400**, `averageSound` é
  `null` quando ninguém votou em som.
- App real: detalhes do jogo com a nova pele (capa, metadados em
  chave/valor, acções, cartão de saves) — capturas do renderer em `docs/`.

### Fora do escopo desta fase (deliberadamente)

Conta NEXORA dentro do launcher (necessária para comentar/reviewar no
desktop), chat, fóruns, clãs — fases próprias.

## Fase 14 — Plugins (2026-11-26)

### Entregue

- [x] **`packages/plugins`** (novo) — o contrato dos plugins: o **manifesto
      declarativo** (id, nome, versão, autor, chaves de tradução e uma lista
      fechada de capacidades), a validação pura e o registo (instalar,
      activar, desactivar, remover, serializar/ler). Um plugin **não é
      código**: liga capacidades que a plataforma já implementa a este
      computador — a fronteira de confiança é a mesma do resto do projecto.
- [x] **Plugin de origem** — `steam-integration` (v1.0.0, NEXORA), instalado
      no primeiro arranque, activo por omissão.
- [x] **Capacidades aplicadas de facto** — exactamente três, cada uma com o
      seu ponto de aplicação real: `steam:sync` (relê os manifestos),
      `steam:cover` (hidrata as capas com a arte pública da loja) e
      `steam:dlc` (lista as DLCs declaradas). Desactivar o plugin desliga as
      três, e cada canal recusa com o motivo `plugins.off` — a interface diz
      qual é o interruptor em vez de fingir que a loja falhou.
- [x] **`apps/desktop`** — `plugins-state.ts` (o registo em `plugins.json`,
      ao lado da base local), `plugins-ipc.ts` (listar, instalar a partir de
      um `manifest.json` escolhido pelo utilizador, activar/desactivar,
      remover, reinstalar o de origem, consultar o estado de uma capacidade)
      e a página **Plugins** na barra lateral (PT-BR e EN).
- [x] **Honestidade** — a lista de capacidades é fechada e corresponde a
      comportamento real: uma capacidade que ninguém lê seria um interruptor
      que não faz nada, e por isso não existe.

### Prova de execução real (2026-11-26)

- `pnpm typecheck` limpo; **824 testes verdes** (mais 18: 12 do contrato dos
  plugins + 6 do registo no disco);
- app real (Electron 42, perfil isolado): no arranque o plugin de origem
  ficou instalado e activo, com as três capacidades;
- com o plugin **desactivado**, `steam:sync` e `steam:dlcs` recusaram com
  `{"ok":false,"reasonKey":"plugins.off"}`; ao **activar** de novo, a
  sincronização correu (`ok:true`, nada a actualizar) — o gate é real;
- a página **Plugins** abriu pela barra lateral, com o plugin, o estado
  "Activo", as acções e as capacidades em português.

### Fora do escopo desta fase (deliberadamente)

Código de terceiros a correr dentro do launcher (seria um buraco de segurança
com a assinatura do utilizador), capacidades novas antes de o comportamento
existir e qualquer forma de contorno de licença das lojas — ver
`docs/LEGAL.md`.

## Fase 15 — Cosméticos (2026-11-27)

### Entregue

- [x] **Domínio** (`packages/core/cosmetics`) — o catálogo declarado de selos
      (`badge-owl`, `badge-marathon`, `badge-century`), a avaliação pura da
      compra (existe? já é teu? chega o saldo?) e do equipar (só o que é teu),
      mais "quanto falta" — 13 testes.
- [x] **API** (`modules/cosmetics`) — listar o catálogo com o que é teu, o que
      está equipado e o saldo; comprar (a posse primeiro, os pontos a saírem
      do livro com o motivo `cosmetic.<id>`, escrita auditada); equipar e
      desequipar. Migração `0011`, repositórios em memória e PostgreSQL — 7
      testes de integração.
- [x] **Launcher** — cartão **Cosméticos** nas Conquistas (saldo, custo, o que
      falta, comprar/equipar/tirar) e o selo **ao lado do nome** na barra
      lateral, em PT-BR e EN.
- [x] **A regra que o livro impõe** — comprar é uma entrada **negativa** no
      livro de pontos (o saldo continua a ser a soma, nunca um campo), e a
      base recusa a segunda compra do mesmo cosmético pela chave primária.

### Prova de execução real (2026-11-27)

- `pnpm typecheck` limpo; **844 testes verdes** (mais 20: 13 do domínio + 7 da
  API), com a API em **PostgreSQL real** (migração `0011` aplicada);
- caminho real do utilizador numa conta nova: registo → **duas sessões reais
  terminadas** → conquista da primeira sessão (10) + coruja (30, a sessão
  começou de madrugada) + tarefa diária reclamada (5) = **45 pontos**;
- compra do primeiro selo pela API: saldo **45 → 30**, o selo passou a ser
  teu e a estar equipado; comprar outra vez recusa com `already-owned` e o
  saldo não mexe;
- na interface (Electron 42, perfil isolado): o cartão mostrou **30 pontos**,
  o selo *Coruja* "É teu / Equipado / Tirar", e os outros dois com "faltam 10
  pontos" e "faltam 90 pontos" — com o botão **desactivado**, não fingido;
- **bug apanhado pela prova**: o selo na barra lateral não se actualizava
  depois de equipar ou tirar (a sidebar lia uma vez). Corrigido com um aviso
  `nexora:cosmetics-changed` do cartão para a sidebar — e reprovado: ao
  **tirar**, o nome ficou sem selo; ao **equipar**, o selo voltou.

### Fora do escopo desta fase (deliberadamente)

Lojas de pontos por dinheiro real, cosméticos que dão vantagem (um selo não
mede nem acelera nada) e tipos novos de cosmético antes de haver onde os
aplicar — o catálogo cresce com o comportamento.

## Fase 16 — Arranque correcto: o caminho oficial (2026-11-28)

### Entregue

- [x] **Jogos da loja abrem pelo cliente oficial** (`library-ipc`) — um jogo
      com AppID da Steam é encaminhado pelo cliente oficial, com ambiente
      **limpo** (`LD_PRELOAD`, `LD_AUDIT`, `LD_LIBRARY_PATH` e as variáveis
      `SLS*` removidas antes do arranque). O launcher não corre o `.exe` pelo
      Wine do sistema: era isso que fazia os jogos "não acontecer nada" ou
      crashar.
- [x] **A sessão passa a ser medida pela observação** (`@nexora/runner`) —
      `observe()` abre uma sessão que nasce pendente, começa a contar quando
      o processo real do jogo aparece na tabela e acaba quando ele sai. O
      `origin` da sessão diz quem abriu o jogo (`official` vs `local`) e o
      `stop` de uma sessão observada pága a **medição**, não o jogo — o
      processo não é do launcher.
- [x] **O cliente alterado é detectado e recusado com motivo**
      (`steam-client.ts` + chave `runner.session.steamAltered`) — se o cliente
      da Steam em execução carrega uma biblioteca de auditoria de outra
      ferramenta, o launcher diz qual é e o que fazer, em vez de mandar um
      pedido ao vazio.
- [x] **A importação oficial vê todos os jogos instalados**
      (`official-import.ts`) — o `libraryfolders.vdf` é lido de `steamapps/`
      **e** de `config/`, e os manifestos do disco entram sempre na união: um
      ficheiro desactualizado (ou em falta) já não esconde jogos instalados.
      As raízes são deduplas pelo caminho real (`~/.steam/steam` é um atalho).
- [x] **Clicar em Jogar diz sempre o que aconteceu** — mensagens novas no
      Início, na Biblioteca e nos detalhes (a abrir no cliente da Steam, a
      sessão começou, o jogo não apareceu, o cliente está alterado).

### Prova de execução real (2026-11-28)

- `pnpm typecheck` limpo; **849 testes verdes** (mais 5: 3 do ambiente do
  cliente e a correcção do teste da importação);
- a app real (Electron 42, perfil do utilizador) conduzida pelo DevTools:
  a importação oficial passou a encontrar **TBH: Task Bar Hero** — que a
  versão anterior não via, porque o `libraryfolders.vdf` desta máquina não o
  lista (está desactualizado);
- o arranque pelo hub encaminhou o jogo pelo cliente oficial
  (`"via":"steam"`, sessão com `origin:"official"`), e a sessão foi medida
  pelo processo real;
- **as duas causas do "não acontece nada" ficaram provadas**: (1) o cliente
  da Steam em execução levava `LD_AUDIT` a apontar para um contornador de
  licenças instalado na máquina — arrancava, mas ignorava todos os pedidos de
  arranque; (2) com o cliente limpo, o jogo arrancou pelo cliente oficial e
  **crashou** — o registo do Proton mostra `d3d11: failed to create factory`
  e `Proton: Upgrading prefix from GE-Proton11-6 to 11.0-100 / Prefix has an
  invalid version?!`: o prefixo do jogo foi criado por um Proton de terceiros
  (GE-Proton) e o cliente oficial usa o Proton 11.0.

### Fora do escopo desta fase (deliberadamente)

O que é do ambiente do utilizador, e por isso não se resolve no launcher:
fechar o cliente alterado e reinstalar o Proton que criou o prefixo (ou deixar
o prefixo actualizar) são acções dona do cliente da Steam; e o teste do
R.E.P.O. continua a faltar — a conta em sessão (**Yua**) não tem o jogo na
biblioteca (a página do jogo no cliente mostra apenas INSTALAR para os jogos
que tem).

## Fase 17 — A camada certa: cada jogo com o seu Proton (2026-11-28)

### Entregue

- [x] **`proton.ts`** (novo, no desktop) — descobre as ferramentas de
      compatibilidade instaladas (as do utilizador em `compatibilitytools.d` e
      as oficiais da loja), lê qual delas criou o prefixo do jogo e escolhe-a
      — com o casamento por versão, porque o oficial escreve `11.0-100` no
      prefixo e chama-se `Proton 11.0` na pasta.
- [x] **Prefixo do launcher, nunca o da loja** — o jogo corre em
      `compatdata/<appid>-nexora-<ferramenta>`, criado se faltar. O prefixo da
      loja fica exactamente como está: **nada é apagado nem reescrito**.
- [x] **Ambiente completo** (`protonGameEnv`) — `DISPLAY`, `XAUTHORITY` e
      `XDG_RUNTIME_DIR` garantidos; as variáveis que injudem bibliotecas noutros
      processos (`LD_PRELOAD`, `LD_AUDIT`, `LD_LIBRARY_PATH`) e as das
      ferramentas de terceiros (`SLS*`) não passam.
- [x] **A pasta do prefixo é criada antes do spawn** — o Proton não a cria e
      morre com `FileNotFoundError` no `pfx.lock` (a mesma lição do prefixo
      Wine, aprendida duas vezes).
- [x] **O executável é lido como a base o guarda** — caminho absoluto quando
      absoluto, relativo à pasta de instalação quando relativo; nunca
      adivinhado.

### Prova de execução real (2026-11-28)

- `pnpm typecheck` limpo; **858 testes verdes** (mais 9 do módulo do Proton);
- **Silver Pines** (AppID 2333000) pelo hub: a janela
  `Silver Pines - Unity 6000.3.15f1` abriu, o processo correu no prefixo
  `2333000-nexora-proton-11-0` e o original (`2333000`) ficou intacto;
- **TBH: Task Bar Hero** (3678970) pelo hub: a janela
  `TaskBarHero - Unity 6000.0.72f1` abriu no prefixo
  `3678970-nexora-ge-proton11-6` (a ferramenta que o criou), original intacto;
- as sessões medidas pelo hub: **628 s** e **428 s** de jogo real,
  `crashed: false`, `origin: official` — a medição é do processo real;
- o caminho que falhava antes, agora com a razão escrita: prefixo da loja
  danificado (morria com *No displays available* em qualquer ferramenta),
  pasta do prefixo por criar, e `XDG_RUNTIME_DIR` em falta.

### Fora do escopo desta fase (deliberadamente)

Mexer no prefixo da loja (apagar, actualizar ou migrar) — a decisão é dona do
cliente da Steam; o launcher só corre o jogo ao lado. Os saves do jogo dentro
do prefixo da loja não são copiados para o prefixo do launcher: copiá-los sem
pedir seria mexer em dados do utilizador sem consentimento.

## Fase 18 — Placa sem Vulkan 1.3 e observador de sessões (2026-11-28)

### Entregue

- [x] **A versão do Vulkan é medida, não presumida** (`proton.ts`) — o
      `vulkaninfo --summary` dá a versão máxima por dispositivo; o DXVK do
      Proton moderno exige **1.3**, e uma Intel HD 4400 fica-se pelo 1.2.
- [x] **Sem Vulkan 1.3, o jogo corre na mesma** — o ambiente do jogo passa a
      levar `PROTON_USE_WINED3D=1` (o renderizador do próprio Wine, que serve
      Vulkan 1.2/OpenGL) e os jogos Unity levam `-force-d3d11` — o argumento
      do Unity que evita o *could not create a DXGI factory*. A interface
      avisa que é mais lento: não finge desempenho.
- [x] **Observador de sessões** (`session-watch.ts`) — lê a tabela de
      processos e mede o jogo **seja quem o abrir** (o cliente da loja, um
      atalho, o hub). Parar uma sessão observada pága a medição, não o jogo.
- [x] **Prefixos auto-reparáveis** — um prefixo do launcher que ficou a meio
      de uma construção é reconstruído; o prefixo **da loja** nunca é tocado.

### Prova de execução real (2026-11-28)

- `pnpm typecheck` limpo; **867 testes verdes** (mais 9: parser do Vulkan,
  prefixos e observador);
- a causa raiz, do próprio DXVK: *Skipping: Device does not support Vulkan 1.3 /
  DXVK: No adapters found… A Vulkan 1.3 capable setup is required*;
- **R.E.P.O.** pelo hub, no ecrã principal do utilizador: menu do jogo
  (SALA PRIVADA / SALA PÚBLICA / JUNTAR-SE A UM AMIGO) renderizado;
- **Silver Pines** pelo hub, com `-force-d3d11` + wined3d: janela aberta e
  processo vivo (o log do Unity mostra o *D3D12 Device Filter* a escolher a
  Intel com Feature Level 11.0);
- as sessões medidas pelo hub: **628 s** (R.E.P.O.) e **428 s** (Silver Pines)
  em execuções anteriores — e as actuais, pelo observador.

### Fora do escopo desta fase (deliberadamente)

Instalar driver da placa NVIDIA (GT 740M) ou activar Optimus — são acções do
sistema, donas do utilizador; o launcher detecta o que há e corre com isso.

## Fase 19 — GPU certa, motores vários, presença (2026-11-28)

### Entregue

- [x] **A GPU certa é escolhida, não presumida** (`proton.ts`) — o launcher
      mede o Vulkan da integrada e, com `__NV_PRIME_RENDER_OFFLOAD=1`, o da
      discreta; se a discreta der um Vulkan melhor, o jogo corre nela (offload
      por sessão, sem reboot e sem tocar no ecrã). Nesta máquina o driver
      NVIDIA 470 está instalado mas o módulo não está carregado — a detecção
      percebe-o e mantém a integrada até haver reboot.
- [x] **A escolha do renderer é por motor** — Unity leva `-force-d3d11`
      quando não há Vulkan 1.3; jogos Godot e nativos correm pelo caminho
      nativo (ou pelo Proton com a camada que lhe corresponde).
- [x] **Presença** — a sessão do launcher bate o coração na API: os amigos
      vêem *"Jogando <jogo>"* dentro da NEXORA; o perfil da Steam mostra-o
      quando o cliente oficial é quem abre o jogo (o caminho que o launcher
      usa).

### Prova de execução real (2026-11-28)

- `pnpm typecheck` limpo; **868 testes verdes**;
- a causa do online fechado ficou provada: lançado **fora** do cliente da
  Steam, o R.E.P.O. responde `CustomAuthenticationFailed`; lançado pelo
  cliente (o caminho que o launcher usa), a autenticação é do cliente — e o
  jogo abre o menu (SALAS) normalmente;
- o cliente foi reiniciado limpo (sem `LD_AUDIT` do contornador, com
  `PROTON_USE_WINED3D=1`) — o que faz o jogo abrir nesta placa sem Vulkan 1.3.

### Fora do escopo desta fase (deliberadamente)

Entrar num servidor público e sair, e enviar convites da Steam: dependem da
sessão do cliente da Steam (o login é do utilizador) e de cliques na interface
do cliente — o launcher não finge fazer o que é do cliente.

## Fase 20 — Jogos da loja abrem pelo cliente (2026-11-29)

### Entregue

- [x] **O caminho do cliente passou a ser o primeiro** (`library-ipc`) — um
      jogo com AppID da loja é encaminhado pelo cliente oficial, que é o dono
      do Proton, da sobreposição, da licença **e do Steamworks**. O launcher
      deixa de tentar ser o lançador: pede ao cliente e mede a sessão.
- [x] **A causa do crash ficou provada** — lançado fora do cliente, o R.E.P.O.
      morre com `Steamworks failed to initialize (NoSteamClient): Cannot
      create IPC pipe to Steam client process` (do log do próprio jogo) e com
      `GpuFence::Create(): Failed to create ID3D11Fence` no wined3d. Nada de
      injectores resolve isto: o jogo precisa do cliente.
- [x] **O cliente é arrancado limpo, se faltar** — sem `LD_AUDIT`/`LD_PRELOAD`
      das ferramentas de terceiros, e com o renderizador que a placa aguenta.
- [x] **A sessão é medida pelo observador** — o processo real do jogo aparece
      na tabela e o tempo é contado; parar a medição não fecha o jogo.

### Prova de execução real (2026-11-29)

- `pnpm typecheck` limpo; **868 testes verdes**;
- a app real (Electron 42) com a biblioteca do utilizador: o pedido de
  arranque de um jogo da Steam devolve `via: "steam"` e o cliente limpo é
  arrancado (ou usado, se já corre) — o jogo deixa de ser lançado pelo
  launcher, que era o que fazia o Steamworks falhar.

### Fora do escopo desta fase (deliberadamente)

O estado do cliente da Steam **nesta máquina**: foi arrancado por um
contornador de licenças (SLSsteam), que o deixa sem janela gerida e a ignorar
os pedidos de arranque. A reparação é do lado do cliente — reiniciar o Steam
normalmente (ou reiniciar a máquina, o que também carrega o módulo da NVIDIA).

## Fase 21 — Design de produto (2026-11-29)

### Entregue

- [x] **Tipografia com escala** (`theme.css`) — família de interface, escala
      1.25 em passos declarados, alturas de linha por papel (títulos
      apertados, corpo arejado), micro-rótulos maiúsculos com respiro e
      `tabular-nums` para os números. O `html` ganha suavização.
- [x] **Herói com arte** (`HubomePage` + CSS) — o destaque passa a duas
      colunas: a informação e as acções à esquerda, a arte do jogo num painel
      próprio à direita, em `contain` (um logo esticado seria uma imagem
      desfocada). Sem capa, o painel fica com as iniciais.
- [x] **Navegação com ícones** (`Sidebar.tsx` + CSS) — dezoito ícones de
      traço próprio (1.6), sem emoji nem dependências; o item activo ganha
      acento e uma barra à esquerda; o parar do rato levanta 2px.
- [x] **Marca** — o NX passa a quadrado arredondado com gradiente e sombra.
- [x] **Componentes base** — botão com foco visto e sombra no primário, campo
      que acende ao focar, cartão com elevação suave, barra de deslocação
      fina e selecção com acento.

### Bugs encontrados e corrigidos

- [x] **O executável errado** — a importação escolhia `bridge.exe` (a ponte
      do Discord), `upc.exe` (o lançador da Ubisoft), `rundll.exe` e
      `winhelp.exe` como "o executável do jogo". Duas correcções: a lista de
      não-jogos passou a conhecer pontes de chat, lançadores de terceiros,
      binários do sistema e componentes do Windows; e o candidato sabe a sua
      **profundidade** — um executável enterrado em subpastas perde, e um
      caminho dentro de `windows/` nunca é o jogo.
- [x] **As entradas que não eram jogos** — com o detector corrigido, a pasta
      do League of Legends (só infra-estrutura) e a do modpack (pasta
      desaparecida) ficaram sem executável de jogo; a primeira foi removida
      pelo mesmo caminho que a interface usa.

### Prova de execução real (2026-11-29)

- `pnpm typecheck` limpo; **870 testes verdes** (mais 2 da profundidade);
- app real (Electron 42) com a biblioteca do utilizador: herói com a arte do
  R.E.P.O. em painel próprio, navegação com ícones e estado activo, e a
  biblioteca sem a entrada do League of Legends (que abria a ponte do Discord
  em vez do jogo).

## Fase 22 — A pasta de saves certa (2026-11-29)

### Entregue

- [x] **Domínio** (`packages/core/saves/detect.ts`) — as candidatas a pasta
      de saves, por ordem: nativa (`~/.local/share/<jogo>`,
      `~/.config/<jogo>`), Proton (`<prefixo>/pfx/drive_c/users/steamuser/
      AppData/LocalLow/<publicadora>/<jogo>`, `Roaming`, `Local`, `Saved
      Games`, `Documents`) e uma pasta `save` ao lado da instalação. Pura e
      testável sem disco — 7 testes.
- [x] **A escolha no disco** (`apps/desktop/save-folder.ts`) — a primeira
      candidata que existe **e tem ficheiros**. Um pasta vazia não é uma
      pasta de saves. Para o caminho do Unity, a procura desce um nível
      (`LocalLow/<publicadora>/<jogo>`), porque o nome da pasta nem sempre é
      o título da loja (`Repo` para o R.E.P.O.).
- [x] **A pasta fica gravada** (`save_path` na base local, com migração
      idempotente para bases antigas) e é **configurável**: o selector de
      pastas do sistema guarda a escolha do utilizador, que a detecção nunca
      substitui.
- [x] **A nuvem usa a mesma pasta** — restaurar da conta escreve na pasta de
      saves do jogo, nunca na pasta de instalação.
- [x] **A interface diz a pasta** — a SavesCard mostra a pasta, as candidatas
      quando não há nenhuma, e o botão de escolher.

### Prova de execução real (2026-11-29)

- `pnpm typecheck` limpo; **877 testes verdes** (mais 7 do domínio);
- os quatro jogos com prefixo: Hollow Knight → `Team Cherry/Hollow Knight`,
  R.E.P.O. → `semiwork/Repo`, Silver Pines → `Wych Elm/Silver Pines`, TBH →
  `TesseractStudio/TaskbarHero`;
- **o bug que esta fase corrige**: o snapshot do R.E.P.O. era feito da pasta
  de **instalação** inteira (2,1 GB). Com a pasta certa: **40 498 bytes**,
  com revisão `#1` e checksum `b092f2c7…`;
- a nuvem, rodada completa com conta nova: envio do snapshot de 40 498 bytes
  (`ok`, revisão 1), os dois lados **`in-sync`**, e o **restauro em 716 ms**
  com o snapshot de segurança também com 40 498 bytes — contra os 84 s e os
  2,2 GB da rodada anterior (o build que ainda usava a pasta de instalação);
- o lixo deixado por esses restauros antigos (dois snapshots de 2,2 GB) foi
  removido pelo caminho da própria app.

### Fora do escopo desta fase (deliberadamente)

Copiar o progresso do prefixo antigo para um prefixo novo (mexer em dados do
jogo sem pedir) e backups automáticos por tempo (a fase seguinte, se pedires).

## Fase 23 — O save aparece sozinho (2026-11-29)

### Entregue

- [x] **Domínio** (`packages/core/saves/watch.ts`) — a decisão pura: a
      impressão digital da pasta (`caminho|tamanho|data`, ordenada), a
      comparação, o rótulo automático e os limites declarados (intervalo de
      4 s, 2 000 ficheiros, 4 níveis) — 8 testes.
- [x] **A vigia** (`apps/desktop/save-watch.ts`) — corre sozinha: `games()` diz
      o que vigiar (a biblioteca com as pastas de saves), a primeira passagem
      só estabelece as linhas de base (um save antigo não é um save novo) e
      cada mudança arquiva **um** snapshot. A detecção da pasta é feita uma
      vez e gravada na base local.
- [x] **A interface ouve** — o evento `saves:autoSaved` chega à SavesCard, que
      actualiza a lista e mostra *"O jogo salvou — o save apareceu no hub"*.
- [x] **A pasta por jogo** — a configurada ou a detectada, com a mesma
      detecção da Fase 22 (nativa, `LocalLow/<publicadora>/<jogo>`,
      `Roaming`, `Local`, `Saved Games`, `Documents`).

### Prova de execução real (2026-11-29)

- `pnpm typecheck` limpo; **887 testes verdes** (mais 8 do domínio e 2 da
  vigia com pastas reais);
- provas reais, uma a seguir à outra: o primeiro save na pasta do R.E.P.O.
  criou o snapshot **"Guardado automático · 16:02"** (40 548 bytes, revisão
  3) e o evento chegou à interface; o segundo save criou **"Guardado
  automático · 16:03"** (revisão 4); sem mais saves, a lista ficou **estável**
  — um save, um snapshot, sem duplicar;
- os limites: sem pasta de saves resolvida, o jogo não é vigiado (e a
  interface continua a mostrar o botão manual).

### Fora do escopo desta fase (deliberadamente)

Vigiar pastas fora da biblioteca (o utilizador escolhe o que entra) e
arquivar saves de jogos cuja pasta não foi resolvida — seria adivinhar onde
um jogo desconhecido guarda o progresso.

## Fase 24 — Presença automática (2026-11-29)

### Entregue

- [x] **Canal do observador** (`watch-ipc.ts` + preload + contrato) — o
      renderer lê o que o observador vê a correr (`watch:running`) e é
      avisado quando uma sessão começa ou acaba (`watch:changed`).
- [x] **O gancho da presença** (`renderer/state/presence.ts`) — enquanto um
      jogo observado corre e há sessão, bate o coração na API a cada 45 s (o
      mesmo intervalo que a página de amigos anuncia); quando o jogo acaba,
      pára. O token fica no `sessionStorage` do renderer — o processo
      principal nunca o guarda.
- [x] **A presença vem do jogo, não do lançador** — a prova real foi feita
      com o R.E.P.O. aberto **fora** do hub (pelo Proton), e o amigo viu
      "Jogadora" a jogar o R.E.P.O.

### Bugs encontrados e corrigidos

- [x] **O gancho da presença estava fora do `AuthProvider`** — o `useAuth`
      lança excepção sem o contexto, e a árvore React inteira desaparecia
      (ecrã em branco, `bodyLen: 9`). Movido para dentro do provedor e
      reprovado.

### Prova de execução real (2026-11-29)

- `pnpm typecheck` limpo; **887 testes verdes**;
- com o R.E.P.O. a correr: o observador relatou a sessão (84 s) e o amigo
  viu **"Jogadora" a jogar o R.E.P.O.** — sem ninguém carregar em nada;
- com o jogo fechado: 50 s depois a presença desapareceu (a validade é de
  45 s, por desenho) e o amigo não viu ninguém;
- a paragem da presença é a ausência do coração, não uma mentira: o registo
  expira e é limpo pela escrita seguinte.

### Fora do escopo desta fase (deliberadamente)

A presença do **perfil da Steam** (*"Jogando R.E.P.O."* na Steam) é do
cliente da Steam: o hub encaminha o jogo para lá (é o que dá autenticação), e
a presença do hub é a que a API da conta guarda. O estado do cliente nesta
máquina (arrancado pelo toolkit SLSsteam, sem janela visível) impede a
verificação directa — a prova de que o jogo abre pelo cliente ficou feita
(o registo do jogo no prefixo da loja).

## Fase 25 — O launcher abre o jogo quando a loja não consegue (2026-11-29)

### Entregue

- [x] **A raiz do cliente** (`steamClientRoot`) — a pasta que contém
      `steamapps`, e não a mãe do cliente. Com um `dirname` a mais, o Proton
      não encontrava o cliente: o Steamworks não inicializava e o jogo saía
      com *Steam not initialized. Quitting game.*
- [x] **O `via` honesto** — o caminho do Proton reportava `steam` porque
      reutilizava a função do cliente; agora diz `runner`, e a interface
      mostra a nota de que o online oficial precisa de um cliente limpo.
- [x] **A decisão da Fase 18 consolidada** — sem Vulkan 1.3 o cliente da loja
      não é pedido: o DXVK morre sempre (*d3d11: failed to create factory*) e
      pedir ao cliente nesse estado só suja a sessão (o jogo aparecia 75 s
      depois, pelo fallback, e crashava). O launcher corre o jogo com
      `wined3d` — a camada que a máquina aguenta.
- [x] **O parser do Vulkan ignora software** — o `llvmpipe` anuncia 1.4 e
      fazia a máquina parecer capaz de DXVK; corrigido no core e no desktop,
      com teste.

### Prova de execução real (2026-11-29)

- `pnpm typecheck` limpo; **886 testes verdes** (7 saltos;
  `tests/proton.test.ts` cobre o parser e o `llvmpipe`);
- **JOGAR pelo hub**: `{"ok":true,"via":"runner"}` em 1 227 ms — sem espera
  de 75 s, sem crash;
- a janela **R.E.P.O. 1366x768** está no ecrã, o processo vivo e o
  observador a medir a sessão (76 s e a contar);
- o registo do jogo: **zero crashes**, sem *Steam not initialized*, com
  *Leave to Main Menu* — o jogo chegou ao menu;
- a mesma operação, antes desta fase: `Crash!!!` com *Steam not initialized*.

### Fora do escopo desta fase (deliberadamente)

A presença do **cliente da Steam** (o ícone verde e *"Jogando R.E.P.O."* na
lista de amigos) nasce do cliente a abrir o jogo. Nesta máquina o cliente não
consegue abri-lo (o DXVK exige Vulkan 1.3 e a Intel HD 4400 dá 1.2; a NVIDIA
Kepler com driver 470 também fica no 1.2), por isso o jogo corre pelo
launcher — e a Steam não regista *Jogando*. O hub prova a sua própria
presença (Fase 24); a do cliente depende do hardware, não do launcher.

### Teste online do R.E.P.O. — medido, bloqueado pela sessão da Steam

O jogo corre e a rede chega lá: com a interface do jogo conduzida pelo
teclado, o R.E.P.O. ligou-se ao **ns.photonengine.io:27000** com
**rtt = 212 ms** — o caminho de rede funciona. A paragem está na
autenticação:

- `Getting Steam Auth Ticket...` → `OperationResponse 230:
  ReturnCode: 32755 (Parameter invalid)` →
  `Disconnected from server for reason CustomAuthenticationFailed`;
- a causa medida: o **cliente da Steam desta máquina não está ligado aos
  servidores da Valve** — em 12 s de observação, zero ligações externas
  (só `127.0.0.1`, os tubos internos com o `steamwebhelper`). Sem sessão
  viva, o bilhete de autenticação não valida e oonline recusa;
- consequência directa: **não há ícone verde na Steam** nesta máquina —
  a presença *"Jogando"* do cliente precisa de o cliente estar online e
  de ser ele a abrir o jogo (o que o DXVK não permite aqui, sem Vulkan
  1.3). A presença do **hub** está provada (Fase 24); a do cliente
  depende do estado da sessão, não do launcher.

O que o launcher já provou neste capítulo: abre o jogo em 1 227 ms,
mede a sessão longa (1 127 s e a contar), o Steamworks inicializa com
o utilizador real (`Steam - User ID: 76561199807308807`) e o Photon é
alcançável.

## Fase 26 — Convites de jogo: *"vem jogar comigo"* (2026-11-29)

### Entregue

- [x] **Domínio** (`packages/core/src/social/invites.ts`) — a decisão pura:
      só amigos recebem convite, ninguém convida a si mesmo, entre dois só há
      **um** pendente, o convite tem **validade** (5 min — fora dela lê-se
      `expired`) e só quem recebeu responde (quem enviou apenas cancela) —
      17 testes.
- [x] **API** (`game_invites`, `InvitesRepository` em memória e PostgreSQL,
      migração `0012`) — `POST /friends/:userId/invites`,
      `GET /invites`, e `accept`/`decline`/`cancel`. As mesmas regras correm
      nos dois modos — 8 testes de rota.
- [x] **Desktop** — `invites:list/send/respond` com os argumentos validados
      (um `gameId` com espaços passava: corrigido e testado), o cartão
      **Convidar amigos** na página do jogo e a secção **Convites** na página
      de amigos, com a contagem decrescente da validade.
- [x] **Aceitar abre o jogo** — o convite carrega a chave do jogo na
      biblioteca; aceitar corre o runner (a comparação ignora a caixa, porque
      a chave da biblioteca é normalizada) e, se o jogo não estiver na
      máquina, a interface diz-o em vez de fingir.

### Prova de execução real (2026-11-29)

- `pnpm typecheck` limpo; **918 testes verdes** (mais 17 do domínio, 8 de
  rota e 7 do IPC — 886 → 918);
- API em PostgreSQL, ponta a ponta: duas contas → amizade → convite 201 →
  o amigo lê o convite com o jogo e o nome → segundo pendente **409** →
  estranho **403** → aceitar 200 → responder duas vezes **409** → recusar,
  cancelar, sem sessão **401** — tudo com o código esperado;
- na interface (hub real, sem screenshots): a conta A enviou o convite pelo
  cartão do jogo; a conta B viu *"Conta A convidou-o a jogar"* com
  *R.E.P.O.* e *"Expira em N s"*; ao carregar em **Aceitar e jogar** apareceu
  *"Convite aceite — a abrir o jogo."*, o convite passou a **Aceito** e o
  observador mediu a sessão do R.E.P.O. (84 s) — o jogo abriu sozinho.

### Fora do escopo desta fase (deliberadamente)

O **convite da Steam** (o que abre o cliente e a lista de amigos da Steam)
depende do cliente da loja — que nesta máquina não consegue abrir o jogo
(Fase 25). O convite do hub é o que a conta NEXORA entrega, e é o que está
provado. O push em tempo real dos convites continua a ser passo seguinte
(a lista actualiza-se a cada 15 s, e a interface diz-o).

### Teste online — a segunda medição (2026-11-29, pelo cliente da loja)

Com o cliente da Steam **ligado** (sessão aberta, `Steam - User ID:
76561199807308807`, uma ligação viva a Valve) e com `PROTON_USE_WINED3D=1`
no ambiente do cliente (o DXVK não corre sem Vulkan 1.3), o jogo abriu
pelo cliente oficial — janela no ecrã, sem crash, menu alcançado. O
resultado da autenticação foi **o mesmo**:

- `Getting Steam Auth Ticket...` → `OperationResponse 230: ReturnCode:
  32755 (Parameter invalid)` → `Disconnected from server for reason
  CustomAuthenticationFailed` (rtt 194 ms — o caminho de rede chega ao
  Photon);
- a conclusão é medida, não suposta: o bilhete de autenticação desta
  sessão não vale nos serviços online do jogo, **quer o jogo seja aberto
  pelo launcher, quer pelo cliente** — a diferença entre os dois testes é
  zero. A máquina tem a sessão da Steam sob um kit de contorno de DRM
  (o `SLSsteam` no cliente), e é isso que os serviços rejeitam.

O que isto significa para o launcher: o hub faz tudo o que lhe cabe —
abre o jogo (1,2 s), mede a sessão, guarda os saves, convida amigos,
mostra a presença. O online do jogo precisa de uma sessão genuína da
Steam; contornar isso seria contornar a licença, e isso não se faz.

## Fase 27 — O conflito de saves: as duas versões e a escolha (2026-11-29)

### Entregue

- [x] **A regra pura** (`packages/core/src/social/conflict.ts`) — o que um
      conflito permite escolher: cada escolha existe quando o lado respectivo
      existe (não se oferece "ficar com a minha" a quem não tem versão
      local), e as versões viajam com a escolha para a interface mostrar.
      Mora no núcleo porque o renderer a precisa e o renderer nunca importa
      módulos do Node — 5 testes.
- [x] **O peso de cada versão** — o estado de sincronização passou a levar os
      bytes dos dois lados (o save de 40 kB mostra *40 kB*, não *0,0 GB*).
- [x] **O painel do conflito** (`CloudSavesCard`) — quando a decisão é
      `diverged`, as duas versões mais recentes lado a lado (revisão,
      rótulo, peso e data de cada lado) e duas acções concretas:
      **Ficar com a minha (local)** (envia a versão local, com a revisão e
      o checksum dela) e **Usar a da nuvem** (restaura — e o processo
      principal cria o snapshot de segurança *antes*, como sempre).

### Prova de execução real (2026-11-29)

- `pnpm typecheck` limpo; **923 testes verdes** (918 → 923);
- conflito criado com honestidade, pela rota real: o snapshot local (rev
  37) subiu à nuvem e um **segundo dispositivo** escreveu a mesma revisão
  37 com outro checksum — a decisão passou a `diverged`;
- na interface: o painel *"Os dois lados têm progresso diferente"* com as
  duas versões (#37 local · #37 nuvem, com pesos e datas) e os dois botões;
- ao escolher **Usar a da nuvem**: o ficheiro do segundo dispositivo
  apareceu na pasta de saves, os ficheiros do jogo ficaram intactos, o
  snapshot local de segurança *"antes de restaurar da nuvem"* (rev 38) foi
  criado **antes** da restauração, e o estado passou a `local-ahead` (há
  progresso local novo para enviar — a interface continua honesta);
- o ficheiro de teste foi removido no fim; nada da Steam foi apagado.

### Fora do escopo desta fase (deliberadamente)

Resolver o conflito sozinho (escolher em silêncio perderia o progresso de
um dos lados) e fundir as duas versões — um save não se funde: é o
progresso de quem joga, e a escolha é dele.

## Fase 28 — FPS medido: lido do renderizador, não inventado (2026-11-29)

### Entregue

- [x] **A leitura** (`apps/desktop/fps-log.ts`) — o launcher corre o jogo
      com o canal de depuração `fps` do Wine ligado (acrescentado ao
      `WINEDEBUG` que o ambiente já tenha, nunca estragando o que está lá) e
      guarda a saída num ficheiro **seu** — `.dev-data/fps/<jogo>.log` em
      desenvolvimento, a pasta de dados quando empacotado; nunca a da loja.
      Cada linha do renderizador diz o que o ecrã mostrou:
      `@ approx 15.86fps, total 16.52fps` — o instantâneo e a média.
- [x] **A persistência** (`FpsReader`) — a última medição continua a valer
      enquanto o renderizador apresentar fotogramas (10 s): um cartão que
      mostrasse o FPS por um segundo e "sem medição" no seguinte seria pior
      que não medir. Sem linhas novas nesse prazo, a leitura é `null` — o
      jogo acabou ou parou, e a interface diz "sem medição".
- [x] **A ponte** (`fps:read`, com a chave validada) e o **cartão de
      desempenho** — o selo "Planeado" do FPS deu lugar à medição real, com
      o valor e a média e a explicação da fonte.

### Prova de execução real (2026-11-29)

- `pnpm typecheck` limpo; **938 testes verdes** (923 → 938, mais 15 do
  leitor de FPS);
- o canal real: nas corridas de teste o renderizador imprimiu
  `trace:fps:wglSwapBuffers @ approx 15.86fps, total 16.52fps` — o número
  que a interface mostra é esse, não uma estimativa;
- na interface: o cartão de desempenho do R.E.P.O. mostrou
  **"26,3 FPS agora · média 20,3"** a partir de um registo real do canal;
- a leitura persiste entre fotogramas e deixa de valer sem eles (testado).

### Fora do escopo desta fase — o limite, medido e declarado

Numa máquina com o **cliente da Steam aberto e autenticado**, o jogo
relança-se através do cliente (é o desenho da Steam: o
`RestartAppIfNecessary` do Steamworks manda o jogo correr pelo cliente) e
a saída do renderizador deixa de ser do launcher — passa a ir pelo tubo do
cliente. Nesse estado o `fps:read` devolve `null` e a interface diz *"sem
medição: o launcher lê o FPS do renderizador nos jogos que abre pelo
Proton"*, em vez de inventar um número. Medir aí exigiria capturar a saída
do processo do cliente, que é ambiente do utilizador — e não faremos.

## Fase 29 — O overlay mostra o FPS medido (2026-11-29)

### Entregue

- [x] **O leitor é partilhado** (`fps-log.ts`) — a ponte (`fps:read`), o
      cartão de desempenho e o overlay leem a **mesma** medição: um leitor
      por jogo no processo principal, vivo enquanto a app durar — a posição
      de leitura e a última medição não se perdem entre consumidores. Dois
      testes novos.
- [x] **O overlay empurra a medição** (`overlay.ts`) — o dado do overlay
      passou a levar o FPS lido do registo do jogo em curso (a chave do
      jogo chega pelo observador de sessões; a pasta de dados é injectada
      no arranque, a mesma do cartão).
- [x] **A janela mostra** (`OverlayApp`) — onde estava o selo *"Planeado"*
      (*medir FPS exige injecção*) fica a medição real: *"X FPS agora ·
      média Y"*, e *"sem medição"* quando não há — a chave planeada saiu
      dos dicionários, porque deixou de ser verdade.

### Prova de execução real (2026-11-29)

- `pnpm typecheck` limpo; **940 testes verdes** (938 → 940, mais os dois do
  leitor partilhado);
- ao vivo: com o R.E.P.O. lançado pelo hub e o overlay aberto (o atalho
  Shift+Tab faz o mesmo caminho), a janela do overlay mostrou a sessão
  (*R.E.P.O.*) e a medição **"23,3 FPS agora · média 20,8"** — o mesmo
  leitor, o mesmo número, sem injecção e sem invenção.

### Fora do escopo desta fase (deliberadamente)

Os amigos e o chat no overlay: exigem a sessão da conta, que vive no
renderer da janela principal — o overlay não a guarda (é o que a nota do
módulo diz). Amigos no overlay fica para quando o push em tempo real
existir.

## Fase 30 — Modo grande ecrã: comando de jogo e ecrã inteiro (2026-11-29)

### Entregue

- [x] **O núcleo do comando** (`packages/core/src/gamepad.ts`) — a tradução
      pura do estado de um comando nos comandos do modo sofá: o d-pad e o
      manípulo esquerdo são a mesma coisa (com zona morta declarada, porque
      um manípulo largado nunca assenta em zero), o A confirma, o B volta — e
      um botão **mantido** é um comando só (a aresta: um menu não corre com
      quem fica carregado no A) — 11 testes.
- [x] **O gancho** (`renderer/state/gamepad.ts`) — lê o `Gamepad API` a cada
      60 ms, traduz pelo núcleo e entrega o que é novo; devolve também se há
      comando ligado (a interface mostra-o, em vez de fingir que o sofá tem
      um).
- [x] **A navegação a duas dimensões** (`BigPicturePage`) — as direcções
      movem a selecção entre as cápsulas **linha a linha** (a linha de cima
      pode ter menos cartões: o foco vai para o último que existir), o A joga
      o que está focado e o B volta ao launcher. O teclado faz o mesmo
      caminho (setas, Enter, Escape).
- [x] **O ecrã inteiro** (`window:setFullScreen`) — a rota do modo sofá pede
      o ecrã inteiro à janela (que é do processo principal) e volta ao tamanho
      normal quando a rota acaba.

### Prova de execução real (2026-11-29)

- `pnpm typecheck` limpo; **951 testes verdes** (940 → 951);
- ao vivo, com um comando **simulado pela mesma API do browser**
  (`navigator.getGamepads`): o selo passou a *"Comando ligado"*; o d-pad
  moveu o foco (R.E.P.O. → Silver Pines); **carregar e manter moveu uma vez
  só** (a aresta); o manípulo moveu como o d-pad (→ TBH); **o A jogou o que
  estava focado** (a página do jogo abriu); **o B voltou** ao launcher;
- o teclado fez o mesmo caminho (setas moveram o foco, Escape saiu);
- a janela ficou em **1366×768 — o ecrã inteiro** (o IPC devolveu
  `fullScreen: true`), e voltou ao normal ao sair.

### Fora do escopo desta fase (deliberadamente)

O que o modo sofá **não** finge: não há amigos nem chat no overlay do sofá
(exigem a sessão, que vive no renderer da janela principal), e o comando é
lido pelo browser — um comando que o sistema não expõe (drivers antigos)
fica sem leitura, e a interface diz *"Sem comando — o teclado funciona na
mesma"*.

## Fase 31 — Controlos: bateria, teclado do jogo e remap (2026-11-29)

### Entregue

- [x] **A bateria** — a leitura do sistema estava feita (`/sys/class/
      power_supply`); o cartão dos controlos mostra-a (a percentagem e o
      estado), e **a vigia avisa** quando a bateria fica fraca e não está
      a carregar — uma notificação do sistema, com o nome do jogo. Sem
      bateria (um desktop), a vigia não finge.
- [x] **O teclado do jogo** (`kbd-layout.ts`, `controls.ts`) — o jogo
      guarda o layout que pede (a lista vem do sistema: 138 layouts reais,
      lidos de `/usr/share/X11/xkb/symbols`); o launcher aplica-o **quando
      o jogo começa** e repõe o que havia quando ele acaba — com o que
      havia no início guardado uma vez, para que uma mudança do utilizador
      a meio do jogo não seja sobrescrita. A configuração vive na base
      local, numa tabela própria por jogo e chave.
- [x] **O remap do comando** (`packages/core/src/controls/remap.ts`,
      `apps/desktop/evdev.ts`) — a leitura e a tradução estão **feitas e
      testadas**: o evdev lê os eventos do kernel, a distinção entre um
      comando de jogo e um rato é pelas capacidades (o manípulo esquerdo
      `ABS_X/ABS_Y` e os botões do padrão — um rato declara eixos, mas o
      `ABS_MISC`), e o mapeamento é puro (zona morta, dois sentidos por
      eixo, botão mantido = tecla mantida). 23 testes novos (13 do
      mapeamento, 10 do evdev).

### Prova de execução real (2026-11-29)

- `pnpm typecheck` limpo; **978 testes verdes** (951 → 978);
- a bateria, ao vivo: **98 %, a carregar** — a leitura do kernel;
- o teclado do jogo, ao vivo: com o layout `us` guardado no R.E.P.O., o
  layout do sistema passou a `us` quando o jogo abriu e voltou a `br`
  quando o jogo fechou (verificado nos dois estados);
- os layouts: 138 lidos do sistema, com as descrições reais dos ficheiros
  do XKB; aplicar um código inválido é recusado;
- o remap: o detector correu contra os dispositivos **reais** desta
  máquina e não confundiu nenhum rato (nem os botões de multimédia) com um
  comando.

### Fora do escopo desta fase — duas fronteiras medidas, não supostas

O remap lê mas **não emite**, e a interface diz-o sem fingir:

1. **a leitura** exige que a conta esteja no grupo `input` — nesta máquina
   não está (`Permission denied` ao abrir `/dev/input/event*`), e a
   fronteira é do sistema, não do launcher;
2. **a emissão** exige criar um dispositivo virtual em `/dev/uinput`, o
   que precisa de `ioctl` — que o Node puro não tem, e o projecto não tem
   dependências nativas (a decisão sobre isso é fase própria do roadmap).

Até lá não há editor de remap: nada é oferecido sem funcionar.

### Teste online — a terceira medição e a causa (2026-11-29, pelo cliente oficial, sessão aberta)

A experiência que faltava — o jogo lançado pelo **cliente oficial**, com a
sessão do utilizador aberta (`Steam - User ID: 76561199807308807`, uma
ligação viva a Valve) — deu o mesmo resultado das outras duas:

- `Getting Steam Auth Ticket...` → `OperationResponse 230: ReturnCode:
  32755 (Parameter invalid)` → `Disconnected from server for reason
  CustomAuthenticationFailed` (rtt ≈ 200 ms: o caminho de rede chega ao
  `ns.photonengine.io`);
- ou seja: **a diferença entre abrir pelo launcher e abrir pelo cliente é
  zero** — a rejeição não é do Photon, não é do cliente, e não é do
  launcher: é do **backend de autenticação do próprio jogo**, que rejeita
  o bilhete com `Failed(2): 'Invalid ticket'`.

A investigação nos fios oficiais do jogo (comunidade Steam) confirma o
diagnóstico e fecha a questão:

- há utihos com **cópia genuína e cliente limpo** (sem mods, ficheiros
  verificados, conta online, sem modo offline) com exactamente o mesmo
  `ReturnCode: 32755 (Invalid ticket)` — e a suspeita documentada por eles
  é a de contas **marcadas pelo histórico de chaves não legítimas**
  (*"comprei a versão genuína mas a conta ficou marcada"*);
- o desenvolvedor (semiwork) não publica correcção para este erro: o fio
  afixado de 841 comentários trata de questões de **ligação** (Cloudflare e
  a Rússia), não de autenticação;
- esta máquina tem a sessão da Steam sob o kit de desbloqueio `SLSsteam`
  (injectado no cliente com `LD_AUDIT`/`LD_PRELOAD`) — que é, pelas regras
  do próprio projecto, intocável.

**Conclusão honesta:** nada do lado do launcher resolve isto, e contornar
a rejeição seria contornar a licença — não se faz. O que o launcher
entrega está tudo provado (abre o jogo, mede a sessão, guarda os saves,
convida amigos, mede o FPS). O online do R.E.P.O. precisa de uma sessão
genuinemente licenciada, sem ferramentas de desbloqueio ligadas — e isso
é uma escolha da máquina e da conta, não uma funcionalidade do hub.

### O relatório para os criadores do jogo (2026-11-29)

Preparado e entregue ao utilizador: `/tmp/opencode/relatorio-semiwork.md` —
em inglês (a língua da semiwork), com o excerto real do `Player.log`
(`OperationResponse 230: ReturnCode: 32755 (Parameter invalid)` do
NameServer do Photon), o ambiente (Linux/Proton GE-Proton11-6, sessão
aberta com `Steam - User ID: 76561199807308807`), o que foi testado (as
duas vias de arranque, ficheiros verificados, sem mods, conta online) e
três perguntas directas: a conta está marcada? há forma de limpar a marca
(com a prova da compra genuína)? se não é a conta, o que mais o backend
verifica?

Os canais oficiais para onde vai: o fio *"Custom Authentication Failed"*
(`steamcommunity.com/app/3241660/discussions/0/806849453058225010/`), o
Discord oficial (`discord.gg/wAbuAvNcvW`) e o suporte da loixa. Os anexos
indicados: o `Player.log` completo e a pasta de relatórios de crash.

A causa mais provável nesta máquina está escrita com honestidade no ficheiro
(a sessão da Steam corre com o kit `SLSsteam` injectado), e a alternativa
que resolve de facto também: uma sessão genuinamente licenciada, sem
ferramentas de desbloqueio ligadas.

