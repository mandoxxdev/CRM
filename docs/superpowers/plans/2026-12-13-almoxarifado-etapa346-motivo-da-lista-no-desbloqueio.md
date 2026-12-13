# Almoxarifado — Etapa 346: o motivo da lista no desbloqueio avulso (feature 01, D (341) 1, 3ª fatia)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 345, item 1 (B1734). Feature 01 (🟡). Espelho da Etapa 345. Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-13_motivo-da-lista-no-desbloqueio.md` (`ea4324eb`, 1h). Letra B: **B1735** a **B1738**
> (`docs/almoxarifado-novidades-por-etapa.md`).

## Medição (Fase 0, 13/12/2026)

- **Rota:** `POST /api/almoxarifado/materiais/:id/desbloquear` (`auth`, `requirePermission('ajustar_estoque')`, **sem** `validate`) →
  `inspectionService.desbloquearMaterial(db, user, id, body)`: quantidade positiva, `justificativa` obrigatória (*"Justificativa é obrigatória
  para desbloqueio"*), `lote_id` (209) e o motor com `tipo: 'DESBLOQUEIO'`, `motivo: 'Desbloqueio avulso'` (fixo), **sem** 4º argumento.
  Único chamador do serviço: a rota (`extended.js:1384`).
- **Motor:** a opção `motivoIdDoCadastro` (345, `stockService.js` ~1494) grava o id nos params sem reescrever o `motivo` e não olha o tipo.
- **NC:** a liberação por não conformidade chama o motor direto com `motivo: MOTIVO_LIBERACAO_NC`; a recusa do estorno casa
  `mov.tipo === 'DESBLOQUEIO' && mov.motivo === MOTIVO_LIBERACAO_NC` (`stockService.js` ~3562). Com o `motivo` fixo do desbloqueio avulso, o
  nome do cadastro nunca chega a `motivo`.
- **`grep "Desbloqueio avulso"`** (fora dos testes): só a gravação (`inspectionService.js:548`) e um comentário da NC.
- **Cadastro:** `TIPOS_DE_MOTIVO` = rota + `ESTORNO` + `BLOQUEIO` (17). Os congelados `motivosMovimentacaoCrud` (4), (9) e (12) usam
  DESBLOQUEIO como exemplo de tipo **recusado**; (14), `motivoDoEstorno` RN-344.01 e `motivoDoBloqueio` RN-345.01 contam o `/tipos`.
- **Tela:** a mesma janela de `InspecoesAlmoxarifado.js`; `abrirAjuste` busca só para `'BLOQUEAR'` (`if (tipo !== 'BLOQUEAR') return;`);
  `bloqueioPelaLista` só é verdadeiro no BLOQUEAR; o teste "o Desbloquear não busca motivos" (`InspecoesBloqueioMotivo.test.js`) muda de
  regra. A aba: `ConfiguracoesAlmoxarifado.js:356` filtra ESTORNO e BLOQUEIO da escolha da obrigatória.
- **Tamanho:** serviço + uma entrada no cadastro + a janela (molde pronto) — cabe em 1h. Nada fica de fora por tamanho.

## Decisões

- **B1735 — DESBLOQUEIO entra como tipo de motivo** (`TIPOS_DE_MOTIVO` = rota + `ESTORNO` + `BLOQUEIO` + `DESBLOQUEIO`; `/tipos` com 18,
  DESBLOQUEIO por último) e **fica fora da escolha da lista obrigatória** (o `PUT /obrigatorios` continua recusando; a aba tira DESBLOQUEIO
  dos checkboxes). Mesma razão do B1731. **Descartado:** incluir já. Reversível.
- **B1736 — o motivo é julgado no serviço, antes do motor e da trava; o `motivo` do livro continua *"Desbloqueio avulso"*.** Mesmo molde do
  B1732: `resolverMotivoDoDesbloqueio(db, body)` (`validarMotivoDoTipo(..., 'DESBLOQUEIO')`), a justificativa vira *"Nome"* ou *"Nome —
  complemento"* e o id vai pelo 4º argumento (`motivoIdDoCadastro`). Consequência guardada por cenário: um motivo cadastrado com o nome
  *"Liberação por não conformidade"* não transforma o desbloqueio avulso numa liberação por NC — o estorno dele continua permitido.
  **Descartado:** generalizar `resolverMotivoDoBloqueio(db, body, tipo)` (mudaria a assinatura de quem já está pronto; o miolo comum vai para
  uma função interna); deixar o motor resolver (trocaria o `motivo` e casaria com a recusa da NC).
- **B1737 — o relatório *Movimentações por motivo* passa a contar o desbloqueio com motivo** (linha *Desbloqueio*), a mesma razão do B1733.
  Reversível: `tipo NOT IN (...)`.
- **B1738 — na janela, a escolha do motivo vem antes do lote na validação** (a ordem dos toasts: material/quantidade → motivo → justificativa
  → lote), a mesma ordem que o Bloquear já usa; o campo Lote do 209 continua acima na janela e não muda. **Descartado:** reordenar os campos.

## Regras (RN-346.xx)

- **RN-346.01** — O cadastro aceita DESBLOQUEIO (POST, PUT); `?tipo=DESBLOQUEIO` lista os ativos dele; `GET /tipos` = os 15 da rota +
  `ESTORNO` + `BLOQUEIO` + `DESBLOQUEIO` (18).
- **RN-346.02** — `PUT /motivos-movimentacao/obrigatorios` recusa DESBLOQUEIO com *"Tipo de movimentação inválido para motivo:
  DESBLOQUEIO"*; a aba não oferece o checkbox.
- **RN-346.03** — Desbloqueio com `motivo_id` de motivo ativo que serve a DESBLOQUEIO → 200; a linha DESBLOQUEIO grava `motivo_id`, `motivo`
  = *"Desbloqueio avulso"* e `justificativa` = *"Nome"* ou *"Nome — complemento"*; o bloqueado do material desce. Com `lote_id`, idem (o
  lote do 209 segue valendo).
- **RN-346.04** — Recusas (400, nada desbloqueado), literais da Etapa 66 (as mesmas da RN-345.04, com `DESBLOQUEIO` no *"não serve"*).
  Quantidade inválida continua primeiro.
- **RN-346.05** — Sem `motivo_id`, como antes: *"Justificativa é obrigatória para desbloqueio"*, `motivo_id` nulo.
- **RN-346.06** — O Histórico filtrado pelo motivo traz a linha DESBLOQUEIO; *Movimentações por motivo* conta-a na linha *Desbloqueio*.
- **RN-346.07** — Um motivo cadastrado com o nome *"Liberação por não conformidade"*, usado no desbloqueio avulso, grava `motivo` =
  *"Desbloqueio avulso"*, e o estorno dessa linha é aceito (não cai na recusa da liberação por NC).
- **RN-346.08** — Janela *Desbloquear material*: com motivos ativos de DESBLOQUEIO, select *"Selecionar motivo..."* + motivos + *"Outro
  (digitar)"*; motivo → *Complemento (opcional)* e envio `{ quantidade, motivo_id, justificativa?, lote_id? }`; *"Outro"* → a
  *Justificativa* de antes. Sem escolher → toast *"Escolha o motivo do desbloqueio ou "Outro (digitar)""*. Lista vazia ou busca que falha →
  só a justificativa. O Bloquear continua buscando `?tipo=BLOQUEIO`.

## Contrato (congelado)

`POST /api/almoxarifado/materiais/:id/desbloquear` — `ajustar_estoque`.

- Corpo: `{ quantidade, justificativa, lote_id? }` **ou** `{ quantidade, motivo_id, justificativa?, lote_id? }`.
- **200** `{ success: true }`. **400** com as literais da RN-346.04/05. 403/404 como hoje.

`GET /api/almoxarifado/motivos-movimentacao/tipos` → `[...15 da rota, 'ESTORNO', 'BLOQUEIO', 'DESBLOQUEIO']`.

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [ ] **T1** — servidor: `motivoDoDesbloqueio.api.test.js` (vermelho), `TIPOS_DE_MOTIVO`, `resolverMotivoDoDesbloqueio`, serviço; atualizar
  os congelados. Controle positivo.
- [ ] **T2** — tela: `InspecoesDesbloqueioMotivo.test.js` (vermelho), a janela e o filtro da aba; reler o teste "o Desbloquear não busca".
  Controle positivo.
- [ ] **T3** — suítes, uma por vez.
- [ ] **T4** — fechamento.
