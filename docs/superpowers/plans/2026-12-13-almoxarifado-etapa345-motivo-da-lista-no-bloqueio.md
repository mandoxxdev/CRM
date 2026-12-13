# Almoxarifado — Etapa 345: o motivo da lista no bloqueio avulso (feature 01, D (341) 1, 2ª fatia)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 344, item 1. Feature 01 (🟡). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-13_motivo-da-lista-no-bloqueio.md` (`a1953a7b`, 1h15). Letra B: **B1731** a **B1734**
> (`docs/almoxarifado-novidades-por-etapa.md`).

## Medição (Fase 0, 13/12/2026)

- **Rota:** `POST /api/almoxarifado/materiais/:id/bloquear` (`auth`, `requirePermission('ajustar_estoque')`, **sem** `validate`) →
  `inspectionService.bloquearMaterial(db, user, id, body)`: quantidade positiva, `justificativa` obrigatória (*"Justificativa é obrigatória
  para bloqueio"*), `lote_id` opcional (249) e o motor com `tipo: 'BLOQUEIO'`, `motivo: 'Bloqueio avulso'` (fixo) e `{ bloqueioAvulso: true }`.
  Único chamador do serviço: a rota.
- **Motor:** `registrarMovimentacao` pega a trava do material (97) e, dentro dela, `resolverMotivoDoCadastro` — com `motivo_id` nos params,
  julga e **reescreve `motivo`** com o nome do cadastro (apagaria o *"Bloqueio avulso"*). O `INSERT` do livro já grava `motivo_id`.
- **`grep "Bloqueio avulso"`** em `server/services`, `server/routes` e `client/src` (fora dos testes): só a gravação
  (`inspectionService.js:516`). Nenhuma regra casa pelo texto do BLOQUEIO (a do estorno casa pelo do DESBLOQUEIO da NC, que não muda).
- **Cadastro:** `TIPOS_DE_MOTIVO` (344) = `TIPOS_MOVIMENTO_ROTA` + `ESTORNO`; BLOQUEIO está fora (é tipo de retenção). A obrigatória
  (`lerTiposObrigatorios`/`salvarTiposObrigatorios`) julga contra `TIPOS_MOVIMENTO_ROTA`; a aba filtra ESTORNO no `BlocoMotivosObrigatorios`.
- **Relatórios:** *Movimentações por motivo* (340) conta todo tipo com `motivo_id`, menos ESTORNO — o bloqueio com motivo passa a contar.
  *Ajustes/Perdas por motivo* filtram por tipo (não veem BLOQUEIO). O Histórico filtra `m.motivo_id = ?`.
- **Tela:** janela *Bloquear material* de `InspecoesAlmoxarifado.js` (`ajusteTarget`/`ajusteForm`, textarea *Justificativa* obrigatória,
  validação por toast). A mesma janela serve ao *Desbloquear* — que não muda.
- **Testes congelados que mudam:** `motivosMovimentacaoCrud` (14) (`/tipos` = 16 → 17) e `motivoDoEstorno` RN-344.01 (`/tipos`).
- **Tamanho:** rota/serviço + uma opção no motor + cadastro + uma janela — cabe em 1h15. Nada ficou de fora por tamanho.

## Decisões

- **B1731 — BLOQUEIO entra como tipo de motivo** (`TIPOS_DE_MOTIVO` = rota + `ESTORNO` + `BLOQUEIO`; `GET /tipos` com 17, BLOQUEIO por
  último) e **fica fora da escolha da lista obrigatória** (o servidor continua recusando no `PUT /obrigatorios`; a aba tira BLOQUEIO dos
  checkboxes, a mesma linha do ESTORNO). Bloqueio é gesto de qualidade/urgência; travá-lo sem motivo cadastrado prenderia uma avaria na
  prateleira. **Descartado:** incluir já. Reversível como o B1728.
- **B1732 — o motivo é julgado no serviço, antes do motor e da trava; o `motivo` do livro continua *"Bloqueio avulso"*.**
  `bloquearMaterial` chama `resolverMotivoDoBloqueio(db, body)` (`validarMotivoDoTipo(..., 'BLOQUEIO')`, as literais da Etapa 66); a
  `justificativa` do livro vira *"Nome"* ou *"Nome — complemento"* e o id vai ao motor pelo 4º argumento (`opcoes.motivoIdDoCadastro`, nunca
  do body), que o grava no `INSERT` sem reescrever o `motivo`. Com `motivo_id`, o complemento (`justificativa`) é opcional; sem ele, tudo
  como antes. **Descartado:** passar `motivo_id` nos params e deixar o motor resolver (apagaria *"Bloqueio avulso"* e julgaria dentro da
  trava); trocar o `motivo` pelo nome (o Histórico mostraria o nome nas duas colunas).
- **B1733 — o relatório *Movimentações por motivo* passa a contar o bloqueio com motivo** (linha *Bloqueio*): é um lançamento com motivo
  do cadastro, não um estorno; a paridade RN-340.08 (linhas de Ajuste e Perda) não muda. **Descartado:** excluir BLOQUEIO como o ESTORNO.
  Reversível: `tipo NOT IN ('ESTORNO','BLOQUEIO')`.
- **B1734 — o DESBLOQUEIO fica para outra fatia.** Colide com o rótulo da liberação por NC (`MOTIVO_LIBERACAO_NC`, que a recusa do estorno
  casa pelo `motivo`) — o caminho seguro é o mesmo (manter o `motivo` fixo), mas a janela é a mesma e os testes do 209 são muitos. A janela
  do Desbloquear fica idêntica.

## Regras (RN-345.xx)

- **RN-345.01** — O cadastro aceita BLOQUEIO (POST, PUT); `?tipo=BLOQUEIO` lista os ativos dele; `GET /tipos` = os 15 da rota + `ESTORNO`
  + `BLOQUEIO` (17).
- **RN-345.02** — `PUT /motivos-movimentacao/obrigatorios` recusa BLOQUEIO com *"Tipo de movimentação inválido para motivo: BLOQUEIO"*; a
  aba não oferece o checkbox BLOQUEIO na escolha da lista obrigatória.
- **RN-345.03** — Bloqueio com `motivo_id` de motivo ativo que serve a BLOQUEIO → 200; a linha BLOQUEIO grava `motivo_id`, `motivo` =
  *"Bloqueio avulso"* e `justificativa` = *"Nome"* ou *"Nome — complemento"*; o bloqueado do material sobe.
- **RN-345.04** — Recusas (400, nada bloqueado), literais da Etapa 66: `motivo_id` não inteiro positivo → *"motivo_id deve ser um número
  inteiro positivo"*; com `motivo` → *"Informe o motivo do cadastro (motivo_id) ou o motivo digitado (motivo), não os dois"*; inexistente →
  *"Motivo de movimentação não encontrado"*; desativado → *"O motivo "⟨nome⟩" está desativado"*; não serve → *"O motivo "⟨nome⟩" não serve
  para movimentação do tipo BLOQUEIO"*; `justificativa` não texto → *"justificativa deve ser texto"*. Quantidade inválida continua primeiro.
- **RN-345.05** — Sem `motivo_id`, como antes: `justificativa` obrigatória (*"Justificativa é obrigatória para bloqueio"*), `motivo_id` nulo.
- **RN-345.06** — O Histórico filtrado pelo motivo traz a linha BLOQUEIO; *Movimentações por motivo* conta-a na linha *Bloqueio* (B1733).
- **RN-345.07** — Janela *Bloquear material*: com motivos ativos de BLOQUEIO, select *"Selecionar motivo..."* + os motivos + *"Outro
  (digitar)"*; motivo escolhido → *Complemento (opcional)* e envio `{ quantidade, motivo_id, justificativa? }`; *"Outro"* → a
  *Justificativa* obrigatória de antes (envio `{ quantidade, justificativa }`). Lista vazia ou busca que falha → só a justificativa, como
  antes. O *Desbloquear* não muda e não busca motivos.

## Contrato (congelado)

`POST /api/almoxarifado/materiais/:id/bloquear` — `ajustar_estoque`.

- Corpo: `{ quantidade, justificativa, lote_id? }` **ou** `{ quantidade, motivo_id, justificativa?, lote_id? }`.
- **200** `{ success: true }`. **400** com as literais da RN-344.04/345.05. 403/404 como hoje.

`GET /api/almoxarifado/motivos-movimentacao/tipos` → `[...15 da rota, 'ESTORNO', 'BLOQUEIO']`. `GET /motivos-movimentacao?tipo=BLOQUEIO` → lista.

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [x] **T1** — servidor: teste `motivoDoBloqueio.api.test.js` (vermelho), `TIPOS_DE_MOTIVO`, `resolverMotivoDoBloqueio`, serviço, opção do
  motor; atualizar os congelados de `/tipos`. Controle positivo. — `112737b6`.
- [x] **T2** — tela: teste `InspecoesBloqueioMotivo.test.js` (vermelho), janela do Bloquear e o filtro da aba. Controle positivo. — `3cb6ecda`.
- [x] **T3** — suítes, uma por vez — ver "Verificação".
- [x] **T4** — fechamento: novidades (B1731 a B1734, D (345), F (345), topo, "Onde estamos"; D (341) 1 com o bloqueio resolvido), spec 01, mapa,
  guia, manual (6.4b, 15.3 e 21d), este plano.

## Execução (13/12/2026)

- **T1** — 8 cenários; vermelho antes do código: **2/8** passavam (RN-345.02, a obrigatória que já recusava BLOQUEIO, e RN-345.05, o bloqueio de
  texto — os dois descrevem o comportamento que fica) e **6/8 vermelhos**. `TIPOS_DE_MOTIVO` ganhou `BLOQUEIO`; `resolverMotivoDoBloqueio(db, body)`
  usa `validarMotivoDoTipo(..., 'BLOQUEIO')` (a régua extraída na 344) e devolve `null` sem `motivo_id`; `bloquearMaterial` a chama logo depois da
  quantidade (a ordem das recusas: quantidade, motivo, justificativa) e passa o id ao motor por `{ bloqueioAvulso: true, motivoIdDoCadastro }`; o
  motor, depois de `resolverMotivoDoCadastro`, põe o id nos params só quando eles não trouxeram `motivo_id` e o valor é inteiro positivo. **8/8**.
  Os congelados `motivosMovimentacaoCrud` (14) e `motivoDoEstorno` RN-344.01 (`/tipos` 16 → 17) mudaram porque a regra mudou. Vizinhos: `motivosMovimentacaoCrud`
  18/18, `motivoDoEstorno` 8/8, `motivosMovimentacaoIntegracao` 8/8, `motivosMovimentacaoUso` 11/11, `motivoDaListaObrigatorio` 8/8,
  `relatorioMovimentacoesPorMotivo` 8/8, `estorno` 12/12, `bloquearIndicandoOLote` 19/19, `bloqueioSabeOLote` 25/25, `bloqueioGuardas` 4/4,
  `estornoDesbloqueioComLote` 15/15. Controle positivo (perl com âncora contada = 1, cópia no scratchpad, md5 antes/depois iguais): **5 sabotagens,
  todas vermelhas no cenário certo** — o motor ignorando a opção (345.03 ×2, 345.06); o serviço sem passar a opção (os mesmos 3); o cadastro sem
  BLOQUEIO (6 cenários); o serviço sem julgar o motivo (345.03 ×2, 345.04, 345.06); a justificativa sem o nome (345.03 ×2).
- **T2** — 9 cenários; vermelho: **4/9** (lista vazia, busca que falha, "sem escolher não chama a API" e o Desbloquear passavam — o comportamento de
  antes). Na janela: `bloqueioMotivos`, `bloqueioEscolha`, `bloqueioCompl`, a busca `?tipo=BLOQUEIO` em `abrirAjuste('BLOQUEAR')` (contador contra
  resposta de janela fechada; justificativa digitada antes vira "Outro" pelo ref), a Justificativa só com "Outro" ou sem lista, o complemento com o
  motivo, a recusa por toast *"Escolha o motivo do bloqueio ou "Outro (digitar)""* e o corpo `{ quantidade, motivo_id, justificativa? }`. **9/9**, e a
  suíte antiga (`InspecoesAlmoxarifado.test.js`) verde sem mudar nada — o mock dela responde `[]` à busca. A aba: o `BlocoMotivosObrigatorios` filtra
  BLOQUEIO também; cenário novo em `MotivosObrigatoriosConfig` (vermelho antes). Controle positivo: **5 sabotagens, todas vermelhas no cenário certo**
  — sem a busca (5 cenários); envio sempre texto (os 2 do `motivo_id`); sem o "Outro" do texto digitado antes (1); o Desbloquear buscando (1); a aba
  sem o filtro (1).
- **Divergência do plano:** nenhuma de regra. A recusa *"sem escolher"* da janela não estava escrita na RN-345.07 — entrou como o toast acima (o
  botão **Confirmar** desta janela nunca foi desabilitado; a validação dela é por toast, e a etapa manteve o padrão).

Fase 2 (revisão do plano por agente fresco) e Fase 5 (revisão adversarial por agente fresco) **não rodadas** — o pedido desta etapa foi executar sem
subagentes; as revisões foram minhas: (1) **a trava** — o motivo é julgado em `bloquearMaterial`, antes de `registrarMovimentacao` (que pega a trava
do material); dentro do motor só entra como valor no `INSERT` do livro; a guarda do bloqueável (97/249) e a ordem não mudaram; (2) **o body** — o
serviço monta os params à mão: um `motivo_id` no body nunca chega ao motor pelos params (seria resolvido de novo e trocaria o `motivo`); a opção vem
só do 4º argumento, que nenhuma rota repassa do cliente; (3) **os outros chamadores** — o BLOQUEIO da devolução para Quarentena (`returnService`)
chama o motor sem a opção e grava `motivo_id` nulo, como antes; nenhum outro serviço chama `bloquearMaterial`; (4) **o último gesto** — cadastrar
BLOQUEIO → `?tipo=BLOQUEIO` → janela → `/bloquear` com o id → linha BLOQUEIO com o id → Histórico filtrado e *Movimentações por motivo* trazem; o
estorno do bloqueio (6.10) não olha o `motivo_id` e segue igual (`estorno` 12/12); *Ajustes/Perdas por motivo* filtram por tipo; (5) **a aba** — o
formulário de motivo mostra a caixa BLOQUEIO (vem de `/tipos`) e o bloco da obrigatória não; (6) **corrida aceita** — o motivo desativado entre a
validação e o `INSERT` grava, a mesma janela do estorno (B1729) e do motor desde a Etapa 66.

## Verificação (13/12/2026, uma suíte por vez)

- `cd server && npm run test:api`: **754/756** arquivos — os 2 que falham são os de Propostas que já falhavam (`propostaBilingueTemplate`: BI-T01;
  `propostaPdfExigeLogin`: a lista de rotas abertas). Um arquivo a mais que na 344 (`motivoDoBloqueio`).
- `cd server && npm run test:almoxarifado`: **44 passou, 0 falhou**.
- `cd client && CI=true npx react-scripts test --watchAll=false --maxWorkers=2`: **308 suítes, 3899/3899** (a suíte inteira terminou; nenhuma
  morta por memória).
- `cd client && CI=true npx react-scripts build`: **Compiled successfully**.
- `test:validation`, `test:safealter`, `test:sqlite`: **não rodados** (o pedido desta etapa lista só as suítes acima; nenhuma migração nem
  coluna nova — `motivo_id` já existia no livro desde a Etapa 66).

## Retro (4 números)

- Rodadas de correção até verde: 0 (os dois testes novos ficaram verdes na primeira implementação; o vermelho antes do código e as 10 sabotagens
  provam que eles sabem falhar).
- Achados de revisão: 0 reais, 0 ruído (revisão própria — ver acima).
- Paralelismo: nenhum (tudo `tronco`, uma pessoa).
- Defeito que escapou: — (preencher na próxima etapa). Da 344: nenhum achado nesta etapa (o estorno 12/12 e o `motivoDoEstorno` 8/8 seguem verdes).

## Próxima tarefa detalhada

O bloqueio avulso saiu da D (341) 1. O que sobra da feature 01 e não depende de resposta:

1. **Feature 01 — D (341) 1, 3ª fatia: o motivo da lista no Desbloquear Material** (a mesma janela de `InspecoesAlmoxarifado.js`, B1734). **Medir
   antes de prometer** (~1h, menor que esta: o molde inteiro já existe). Hoje: `POST /api/almoxarifado/materiais/:id/desbloquear` (`ajustar_estoque`,
   sem `validate`) → `inspectionService.desbloquearMaterial(db, user, id, body)`: quantidade, `justificativa` obrigatória (*"Justificativa é
   obrigatória para desbloqueio"*), `lote_id` (209: obrigatório na janela quando há bloqueado em lote) e o motor com `tipo: 'DESBLOQUEIO'`,
   `motivo: 'Desbloqueio avulso'` (fixo). **Pontos de atenção:** (a) DESBLOQUEIO entra em `TIPOS_DE_MOTIVO` depois de BLOQUEIO (`/tipos` 17 → 18;
   os congelados `motivosMovimentacaoCrud` (4) e (9) **recusam DESBLOQUEIO hoje** e `motivoDoEstorno`/`motivoDoBloqueio` RN-…01 contam o `/tipos` —
   mudam); fica **fora** da obrigatória (o filtro do `BlocoMotivosObrigatorios` recebe DESBLOQUEIO); (b) **a colisão com a NC é só pelo `motivo`**:
   a recusa do estorno casa `mov.tipo === 'DESBLOQUEIO' && mov.motivo === MOTIVO_LIBERACAO_NC` (`stockService.js` ~3562) — mantendo o `motivo` fixo
   *"Desbloqueio avulso"* (o B1732 deste plano), o motivo do cadastro nunca vira *"Liberação por não conformidade"*, mesmo que alguém cadastre um
   motivo com esse nome; ponha um cenário que prove isso; (c) o molde do servidor é o desta etapa: `resolverMotivoDoDesbloqueio` (ou generalizar
   `resolverMotivoDoBloqueio(db, body, tipo)`), chamado em `desbloquearMaterial` antes do motor, e `motivoIdDoCadastro` no 4º argumento — a opção do
   motor já existe e não olha o tipo; (d) a janela: `abrirAjuste` hoje só busca para `'BLOQUEAR'` (`if (tipo !== 'BLOQUEAR') return;`) — trocar pela
   busca do tipo certo (`?tipo=DESBLOQUEIO`) e reler o teste "o Desbloquear não busca motivos" de `InspecoesBloqueioMotivo.test.js` (a regra muda; o
   teste passa a dizer a nova); a validação do lote do 209 (`exigeLote`) vem antes e não muda; (e) o *Movimentações por motivo* passa a contar o
   desbloqueio também (a mesma razão do B1733).
2. **Feature 01 — as outras fatias da D (341) 1** (inventário, não conformidade, devolução): cada uma tem tela e regra próprias.
3. **Feature 05 — D (285) 1 / D (283) 1** — motor, ~1h30, **só se aparecer na operação**.
4. O resto da feature 01 (tabela de conversões, grupo acima de família, tipos de documento, transportadoras) é **cadastro** — pela regra de
   12/11/2026 nasce no Compras, não aqui. As demais 🟡 (06, 21, 22, 23, 25) esperam resposta ou a feature 22 — não escolher.

O que já está pronto e a próxima não precisa reabrir: `TIPOS_DE_MOTIVO` e `GET /tipos` (a aba mostra o tipo novo sozinha); `validarMotivoDoTipo`
(as literais da Etapa 66 para qualquer tipo); a opção `motivoIdDoCadastro` do motor (grava o id sem reescrever o `motivo`); o filtro do bloco da
obrigatória (`ConfiguracoesAlmoxarifado.js`, a mesma linha recebe DESBLOQUEIO); o molde da janela (`InspecoesAlmoxarifado.js`,
`bloqueioMotivos`/`bloqueioEscolha`/`bloqueioCompl`) e dos testes (`motivoDoBloqueio.api.test.js`, `InspecoesBloqueioMotivo.test.js`).
