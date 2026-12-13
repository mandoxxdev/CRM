# Almoxarifado — Etapa 344: o motivo da lista no estorno (feature 01, D (341) 1, 1ª fatia)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 343, item 1. Feature 01 (🟡). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-12_motivo-da-lista-no-estorno.md` (`8b4ee931`, 1h15). Letra B: **B1727** a **B1730**
> (`docs/almoxarifado-novidades-por-etapa.md`).

## Medição (Fase 0, 12/12/2026)

- **Rota:** `POST /api/almoxarifado/movimentacoes/:id/cancelar` (`auth`, `requirePermission('ajustar_estoque')`, `validate(CancelamentoSchema)`
  com `{ motivo: string min 1 }`) → `stockService.cancelarMovimentacao(db, user, id, motivo, opcoesEstorno)`. O texto vai para o claim
  (`cancelamento_motivo`, fora da seção — o claim é a guarda da corrida) e para a `justificativa` da linha ESTORNO, gravada por
  `gravarLivroDoEstorno` **dentro** da seção da trava por material (117/118). O `INSERT` dela **não** tem `motivo_id` (o teste
  `motivosMovimentacaoIntegracao` (8) prova que o ESTORNO não herda o da original).
- **Outros chamadores** de `cancelarMovimentacao` (sucata `scrapService`, remessa `thirdPartyService`, EPI `epiService`): passam texto e não mudam.
- **Cadastro de motivos** (`motivoMovimentacao.js`): `validarTipos`, `listarMotivos(?tipo=)` e a lista obrigatória (`lerTiposObrigatorios`,
  `salvarTiposObrigatorios`) julgam contra `TIPOS_MOVIMENTO_ROTA` (sem ESTORNO). `GET /motivos-movimentacao/tipos` devolve a mesma lista;
  a aba (`ConfiguracoesAlmoxarifado.js`) desenha dela os checkboxes do motivo **e** os da *"Escolha da lista obrigatória"*.
- **`resolverMotivoDoCadastro`** (motor) ignora `tipo === 'ESTORNO'` — o motor nunca recebe ESTORNO por `registrarMovimentacao`; não muda.
- **Relatórios:** *Movimentações por motivo* (340) exclui ESTORNO (RN-340.01); *Ajustes/Perdas por motivo* filtram por tipo. O *Histórico*
  filtra `m.motivo_id = ?` — a linha ESTORNO com motivo do cadastro passa a aparecer no filtro.
- **Tela:** mini-modal de estorno em `MovimentacoesAlmoxarifado.js` (`estornoTarget`, `estornoMotivo`, textarea obrigatória, `confirmarEstorno`).
- **Testes de resposta congelada que mudam:** `motivosMovimentacaoCrud` (4) (ESTORNO recusado no POST), o caso ESTORNO do PUT, (12)
  (`?tipo=ESTORNO` → 400) e (14) (`/tipos` = os 15 da rota). A regra mudou nesta etapa; os testes passam a dizer a regra nova.
- **Tamanho:** rota + cadastro + uma janela — cabe em 1h15. Nada ficou de fora por tamanho.

## Decisões

- **B1727 — ESTORNO entra como tipo de motivo.** Lista única `TIPOS_DE_MOTIVO` = `TIPOS_MOVIMENTO_ROTA` + `ESTORNO` em
  `motivoMovimentacao.js`; vale no POST/PUT, no `?tipo=` e no `GET /tipos` (a aba mostra o checkbox *ESTORNO*). **Descartado:** uma rota de
  tipos só para o estorno (terceira lista para a tela).
- **B1728 — o estorno fica FORA da "Escolha da lista obrigatória" nesta fatia.** O servidor continua recusando ESTORNO no `PUT /obrigatorios`
  (*"Tipo de movimentação inválido para motivo: ESTORNO"*) e a aba tira ESTORNO dos checkboxes de obrigatório. O estorno é gesto de correção;
  travá-lo sem motivo cadastrado prenderia um lançamento errado no livro. **Descartado:** incluir já (mais uma regra na rota e na janela).
  Reversível: tirar o filtro da aba e trocar a lista em `lerTiposObrigatorios`/`salvarTiposObrigatorios` + `exigirMotivoDaLista` na rota.
- **B1729 — o contrato da rota é o da v2 (Etapa 66): `{ motivo_id, justificativa? }` ou `{ motivo }`.** O `motivo_id` é validado na
  **rota**, antes do serviço (fora da trava), e o serviço o recebe pronto em `opcoesEstorno.motivoId`, gravado só no `INSERT` da linha
  ESTORNO (dentro da seção) — o claim e a ordem não mudam. O texto do estorno vira *"Nome"* ou *"Nome — complemento"* (claim e
  `justificativa`). Motivo desativado entre a validação e a gravação grava assim mesmo (a mesma janela do motor, que resolve antes da trava).
  **Descartado:** validar dentro de `cancelarMovimentacao` (a sucata, a remessa e o EPI passariam a conhecer o cadastro sem usar).
- **B1730 — o relatório "Movimentações por motivo" continua sem o ESTORNO** (RN-340.01). O Histórico encontra o estorno pelo filtro de
  motivo. **Descartado:** uma linha *Estorno* por motivo no relatório (mudaria a paridade RN-340.08 com Ajustes/Perdas, que excluem estornados).
  Reversível: tirar `tipo <> 'ESTORNO'` do filtro.

## Regras (RN-344.xx)

- **RN-344.01** — O cadastro de motivos aceita ESTORNO entre os tipos (POST, PUT); `?tipo=ESTORNO` lista os ativos que servem ao estorno;
  `GET /tipos` devolve os 15 da rota + `ESTORNO` (16, ESTORNO por último).
- **RN-344.02** — `PUT /motivos-movimentacao/obrigatorios` continua recusando ESTORNO com a literal *"Tipo de movimentação inválido para
  motivo: ESTORNO"*; a aba não oferece o checkbox ESTORNO na escolha da lista obrigatória.
- **RN-344.03** — Estorno com `motivo_id` de motivo ativo que serve a ESTORNO → 200; a linha ESTORNO grava `motivo_id` e `justificativa` =
  nome (ou *"Nome — complemento"* com `justificativa`); a original grava o mesmo texto em `cancelamento_motivo`.
- **RN-344.04** — Recusas (400, nada estornado — a original continua `cancelado = 0` e o saldo não muda), com as literais da Etapa 66:
  `motivo_id` não inteiro positivo → *"motivo_id deve ser um número inteiro positivo"*; `motivo_id` + `motivo` → *"Informe o motivo do
  cadastro (motivo_id) ou o motivo digitado (motivo), não os dois"*; inexistente → *"Motivo de movimentação não encontrado"*; desativado →
  *"O motivo "⟨nome⟩" está desativado"*; não serve a ESTORNO → *"O motivo "⟨nome⟩" não serve para movimentação do tipo ESTORNO"*;
  `justificativa` não texto → *"justificativa deve ser texto"*. Sem `motivo_id` e sem `motivo` (ou vazio) → 400 *"Dados inválidos — motivo: motivo é obrigatório"* (o formato do `validate`; o `{}` antes dava a literal genérica do Zod).
- **RN-344.05** — Sem `motivo_id`, o estorno é como antes (texto livre; ESTORNO com `motivo_id` nulo).
- **RN-344.06** — O Histórico filtrado pelo motivo traz a linha ESTORNO; *Movimentações por motivo* não a conta (B1730).
- **RN-344.07** — Janela de estorno: com motivos ativos de ESTORNO, select *"Selecionar motivo..."* + os motivos + *"Outro (digitar)"*;
  escolhido um motivo, aparece o *Complemento (opcional)* e o envio vai `{ motivo_id, justificativa? }`; *"Outro"* mostra o texto livre
  (envio `{ motivo }`). Lista vazia ou busca que falha → só o texto livre, como antes. Confirmar desabilitado sem motivo.

## Contrato (congelado)

`POST /api/almoxarifado/movimentacoes/:id/cancelar` — `ajustar_estoque`.

- Corpo: `{ motivo: string }` **ou** `{ motivo_id: number, justificativa?: string }`.
- **200** como hoje. **400** com as literais da RN-344.04. 403/404 como hoje.

`GET /api/almoxarifado/motivos-movimentacao/tipos` → `[...15 da rota, 'ESTORNO']`. `GET /motivos-movimentacao?tipo=ESTORNO` → lista.

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [ ] **T1** — servidor: teste `motivoDoEstorno.api.test.js` (vermelho), `TIPOS_DE_MOTIVO`, `resolverMotivoDoEstorno`, schema, rota e
  `INSERT`; atualizar os congelados de `motivosMovimentacaoCrud`. Controle positivo.
- [ ] **T2** — tela: teste `MovimentacoesEstornoMotivo.test.js` (vermelho), janela de estorno e o filtro da aba. Controle positivo.
- [ ] **T3** — suítes, uma por vez.
- [ ] **T4** — fechamento: novidades (B1727 a B1730, D (344), F (344), topo), spec 01, mapa, guia, manual, este plano.
