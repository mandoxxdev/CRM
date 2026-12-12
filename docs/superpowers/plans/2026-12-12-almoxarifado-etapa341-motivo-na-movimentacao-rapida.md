# Almoxarifado — Etapa 341: motivo do cadastro na movimentação rápida da tela de Materiais (feature 01, item aberto dos motivos)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 340, candidata 2 (a candidata 1, o C566 da feature 05, **já estava resolvida** —
> ver Medição). Feature 01 (🟡), checklist dos motivos da Etapa 66 (`specs/modulo-almoxarifado/01-cadastros-materiais/README.md`, linha
> *"motivo do cadastro na v1 (`POST /movimentacoes`, movimentação rápida da tela de Materiais) … continuam texto fixo"*). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-12_motivo-na-movimentacao-rapida.md` (`f816b9bb`, 1h).
> Letra B: **B1718** e **B1719** (`docs/almoxarifado-novidades-por-etapa.md`).

## Medição (Fase 0, 12/12/2026)

- **C566 já resolvido.** O plano da 340 mandava "conferir primeiro se as Etapas 284-292 já resolveram". Resolveram: a **Etapa 285**
  (`56625289`, `41c2ed5e`) — o detalhe manda `saldo_entregavel_na_ordem` e a janela de entrega pré-preenche `min(maxEntregaNaTela,
  saldo_entregavel_na_ordem)`; a 287 (`3e3f6e14`) refinou pela prévia da própria porta. O bloco da 285 na spec 05 diz *"C566"* no título e a
  letra B registra *"C566 resolvido"* (B1673), mas o item `[ ] Fora (C566, a próxima)` do bloco da **Etapa 283** continuou desmarcado — e
  o plano da 340 o leu como aberto. **O registro estava errado**; corrigido no fechamento (o item passa a `[x]` com os hashes da 285).
- **A v1 hoje.** `POST /api/almoxarifado/movimentacoes` (`server/routes/almoxarifado.js`) monta os params do motor à mão
  (`material_id, tipo, quantidade, motivo, referencia, observacoes, justificativa: motivo || null`) — `motivo_id` do body **não chega** ao
  motor (provado em `motivosMovimentacaoUso` (8), RN-07 da Etapa 66) — e exige `motivo` texto para SAIDA e AJUSTE (*"Motivo é obrigatório
  para saída e ajuste"*).
- **A tela hoje.** O modal rápido de `MateriaisAlmoxarifado.js` (botões de entrada/saída da linha) tem um `<input>` de texto "Motivo" e
  manda `{ material_id, tipo, quantidade, motivo, referencia }`.
- **Os tipos casam.** Os quatro tipos da v1 (ENTRADA, SAIDA, AJUSTE, DEVOLUCAO) estão em `TIPOS_MOVIMENTO_ROTA` com o mesmo nome
  (medido com `node -e`): o cadastro aceita cada um, e o `GET /motivos-movimentacao?tipo=` responde para os quatro. A D8 da 66 (`AJUSTE` não
  casa com `AJUSTE_POSITIVO`) não morde: a v1 grava `AJUSTE` mesmo.
- **O motor já valida tudo** (`motivoMovimentacao.resolverMotivoDoCadastro`, chamado no topo de `registrarMovimentacao`): formato, "os
  dois", inexistente, desativado, não serve ao tipo; grava o nome do momento + o id e a justificativa *"Nome — complemento"*.
- **O molde da tela** é a Nova Movimentação (`MovimentacoesAlmoxarifado.js`, Etapa 66 RN-09): select com os motivos do tipo + *"Outro
  (digitar)"*, complemento opcional, busca que falha cai no texto com aviso.

## Decisões

- **B1718 — a v1 passa o `motivo_id` ao motor, com a mesma régua da v2.** Com `motivo_id` (qualquer valor que não seja ausente/`null`), a
  exigência *"Motivo é obrigatório para saída e ajuste"* é satisfeita pelo cadastro e quem julga é o motor (as cinco literais da Etapa 66);
  o complemento vai em `justificativa`. Por consequência, `motivo` texto **e** `motivo_id` juntos passam a ser **400** *"Informe o motivo do
  cadastro (motivo_id) ou o motivo digitado (motivo), não os dois"* — antes a v1 aceitava e jogava o `motivo_id` fora (o teste (8) da 66
  provava isso; revogado aqui e dito no próprio teste). **Descartado:** ignorar o `motivo_id` quando vier texto (mantinha o (8), mas deixava
  duas regras para o mesmo campo — a v1 calaria o que a v2 recusa). Reversível: na rota, mandar `motivo_id: null` quando houver texto.
  Sem `motivo_id`, o corpo de antes passa **idêntico** (inclusive `justificativa` do body ignorada, como sempre).
- **B1719 — a resposta 201 da v1 diz o motivo gravado.** Com `motivo_id`, `motivo` da resposta é o **nome do cadastro** gravado no livro
  (antes da 341 a v1 só ecoava o body) e ganha `motivo_id`. Sem `motivo_id`, a resposta é a de antes, mais `motivo_id: null`. Aditivo.

## Regras (RN-341.xx)

- **RN-341.01** — v1 com `motivo_id` válido (serve ao tipo, ativo) e sem `motivo`: 201; o livro grava `motivo_id`, `motivo` = nome do
  cadastro e `justificativa` = nome (sem complemento) ou *"Nome — complemento"*; vale para SAIDA e AJUSTE sem texto (a exigência é
  satisfeita) e para ENTRADA.
- **RN-341.02** — v1 com `motivo_id` recusado pelo motor responde 400 com a literal da Etapa 66 (formato, os dois, não encontrado,
  desativado, não serve ao tipo) e **nada** muda (livro e saldo intactos).
- **RN-341.03** — v1 sem `motivo_id`: idêntica a antes (texto livre; SAIDA/AJUSTE sem texto → *"Motivo é obrigatório para saída e
  ajuste"*); `motivo_id: null` conta como ausente.
- **RN-341.04** — a movimentação rápida com motivo do cadastro entra no relatório *Movimentações por motivo* (Etapa 340) — integração
  pela rota.
- **RN-341.05 (tela)** — o modal rápido busca `GET /almoxarifado/motivos-movimentacao?tipo=<tipo>` ao abrir e ao trocar o tipo. Com lista:
  select *"Selecionar motivo..."*, os motivos, *"Outro (digitar)"*; motivo do cadastro → payload com `motivo_id` numérico, **sem** `motivo`,
  e o complemento (se houver) em `justificativa`; *"Outro"* → o campo de texto e o payload de antes.
- **RN-341.06 (tela)** — sem motivo cadastrado para o tipo, só o campo de texto de antes; a busca que falha também, com o aviso
  *"Não foi possível carregar os motivos do cadastro — digite o motivo."* A busca nunca trava a movimentação.
- **RN-341.07 (tela)** — trocar o tipo limpa a escolha do cadastro que não vier na lista do tipo novo; o texto digitado antes de a lista
  chegar vira *"Outro"* (não some atrás do select).

## Contrato (congelado)

`POST /api/almoxarifado/movimentacoes` (v1), gate `movimentar` (sem mudança)

- Body: o de antes + `motivo_id` (inteiro positivo, opcional) + `justificativa` (texto, opcional; **só lido com `motivo_id`**).
- **201** `{ id, material_id, tipo, quantidade, saldo_anterior, saldo_posterior, motivo, motivo_id, referencia, observacoes[, aviso_validade] }`
  — `motivo` = o gravado no livro quando houver `motivo_id` (B1719).
- **400** as literais de antes, mais as da Etapa 66 vindas do motor: `motivo_id deve ser um número inteiro positivo`; `Informe o motivo do
  cadastro (motivo_id) ou o motivo digitado (motivo), não os dois`; `Motivo de movimentação não encontrado`; `O motivo "<nome>" está
  desativado`; `O motivo "<nome>" não serve para movimentação do tipo <TIPO>`.
- A tela consome `GET /api/almoxarifado/motivos-movimentacao?tipo=<TIPO>` (sem mudança).

## Tasks (todas `tronco`, sequenciais — uma pessoa, sem paralelismo)

- [ ] **T1** — teste `server/tests/api/motivoNaMovimentacaoRapida.api.test.js` (vermelho), com a integração pela rota (v1 → relatório
  *Movimentações por motivo*); o (8) de `motivosMovimentacaoUso` passa a provar o 400 "os dois" (B1718).
- [ ] **T2** — a rota v1. Controle positivo por sabotagem (perl, cópia, md5).
- [ ] **T3** — teste de tela `client/src/components/almoxarifado/MateriaisMovRapidaMotivo.test.js` (vermelho) e o modal. Controle positivo.
- [ ] **T4** — suítes (`test:api`, `test:almoxarifado`, Jest, build), uma por vez.
- [ ] **T5** — fechamento: novidades (B1718, B1719), spec 01 e 05 (o C566), mapa, guia, manual, este plano.
