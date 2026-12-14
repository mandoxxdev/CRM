# Almoxarifado — Etapa 360: a escolha da lista obrigatória também no estorno, no bloqueio, no desbloqueio e na devolução

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 359 (item 7 da projeção da semana). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-14_lista-obrigatoria-e-epi.md` (`94d404ba`, item 1, 1h30). Feature 01 (cadastros e
> motivos). Letra B: **B1778** a **B1782** (`docs/almoxarifado-novidades-por-etapa.md`). Execução sem subagentes (pedido desta etapa): as
> revisões das Fases 2 e 5 são minhas.

## Medição (Fase 0, 14/12/2026)

- **Configuração:** uma chave só, `motivo_cadastro_obrigatorio_tipos` em `configuracoes_almoxarifado` (JSON, nasce `[]`), lida por
  `lerTiposObrigatorios` e gravada por `salvarTiposObrigatorios` (`services/almoxarifado/motivoMovimentacao.js`), ambos contra
  `TIPOS_OBRIGATORIAVEIS` = os 15 da rota + `AJUSTE_INVENTARIO` (352). Rotas: `GET/PUT /api/almoxarifado/motivos-movimentacao/obrigatorios`
  (`routes/almoxarifado/extended.js` ~358; GET só `auth`, PUT `configurar`). A recusa é `exigirMotivoDaLista(db, tipo, body)`, chamada só pelas
  portas manuais (v1, v2, `/transferencias`) e pela conclusão do inventário. Hoje `PUT` com ESTORNO, BLOQUEIO ou DESBLOQUEIO → 400 *"Tipo de
  movimentação inválido para motivo: X"* (B1728, B1731, B1735) — por isso ninguém pode tê-los marcados: ligar a regra não muda nenhuma base.
- **Estorno:** `POST /movimentacoes/:id/cancelar` — `validate(CancelamentoSchema)` (sem `motivo_id`, texto obrigatório: *"motivo é
  obrigatório"*) → `resolverMotivoDoEstorno` (na rota, antes do serviço) → `stockService.cancelarMovimentacao` (claim e trava por material lá
  dentro). A recusa nova entra **na rota, entre o resolver e o serviço**: fora da trava, antes do claim e de qualquer saldo.
- **Bloqueio / desbloqueio:** `POST /materiais/:id/bloquear|desbloquear` → `inspectionService.bloquearMaterial|desbloquearMaterial`:
  quantidade → `resolverMotivoDoBloqueio|Desbloqueio` → justificativa → `registrarMovimentacao` (trava no motor). A recusa entra depois do
  resolver, antes da justificativa e do motor. Só essas duas rotas chamam os serviços. O bloquear/desbloquear **série** (`mudarStatusSerie`,
  Lotes) não tem lista de motivos — fica fora.
- **Devolução:** `POST /devolucoes` → `returnService.registrarDevolucao`: obrigatórios (`material_id, quantidade e motivo`) →
  `resolverMotivoDaDevolucao` (o `motivo_id` é complemento do código fixo, B1740) → material, INSERT, pernas sob a trava. A recusa entra depois do
  resolver, antes de ler o material. **DEVOLUCAO** já é marcável (é o tipo da movimentação feita à mão) e **não** vale para a tela de Devoluções
  (B1739, provado pelo RN-347.02) — a marcação da tela tem de ser outra.
- **Não conformidade (medido):** `nonConformityService.decidirNaoConformidade` usa a lista de DESBLOQUEIO (`resolverMotivoDaLiberacaoNc`, 348),
  só em Aceitar/Aceitar sob desvio de NC aberta pela inspeção; a aceitação de NC manual não grava lançamento. Decisão na B1781.
- **Telas:** Estorno (`MovimentacoesAlmoxarifado.js`, mini-modal, botão desabilitado sem motivo pronto); Bloquear/Desbloquear
  (`InspecoesAlmoxarifado.js`, um modal só, recusas no `confirmar`); Nova Devolução (`DevolucoesAlmoxarifado.js`, *"Motivo da lista
  (opcional)"*, só com lista não vazia); a aba (`ConfiguracoesAlmoxarifado.js`, `BlocoMotivosObrigatorios`, tira ESTORNO/BLOQUEIO/DESBLOQUEIO
  dos checkboxes). Gancho pronto: `useTiposObrigatorios(aberto)` e `mensagemMotivoObrigatorio` (`motivoObrigatorio.js`, 343).
- **Testes que travam a lista de marcáveis** (passam a ser atualizados): RN-344.02, RN-345.02, RN-346.02 (recusam marcar), RN-352.05 e
  `motivoDaListaObrigatorio` (recusam ESTORNO junto de outro); front: `MotivosObrigatoriosConfig.test.js` (se conferir a ausência das caixas).

## Decisões

- **B1778** — quatro marcações novas na mesma lista, **desligadas**: `ESTORNO`, `BLOQUEIO`, `DESBLOQUEIO` e `DEVOLUCAO_DE_MATERIAL` (a tela de
  Devoluções). A `DEVOLUCAO` continua sendo só a movimentação feita à mão (B1739). Revoga a parte "fica fora da escolha obrigatória" das
  B1728, B1731 e B1735 — o risco que elas apontavam (o lançamento preso sem motivo ativo) fica com quem marca, e a aba avisa (B1723).
  **Descartado:** reaproveitar a marcação DEVOLUCAO (quem já a marcou para a Nova Movimentação teria a tela de Devoluções obrigatória sem
  escolher); uma chave de configuração por gesto (quatro chaves, quatro rotas de gravação para a mesma aba).
- **B1779** — onde a recusa entra: **estorno** na rota, depois do Zod e do resolver, antes de `cancelarMovimentacao` (fora da trava, antes do
  claim); **bloqueio/desbloqueio** no serviço, depois da quantidade e do resolver, antes da justificativa e do motor; **devolução** no serviço,
  depois dos obrigatórios e do resolver, antes de ler o material e do INSERT. O estorno sem texto nenhum continua recebendo primeiro *"motivo é
  obrigatório"* do Zod. **Descartado:** conferir dentro de `cancelarMovimentacao` (os estornos que o sistema faz — sucata, remessa, EPI —
  passariam a ser recusados por uma regra de tela) e mover a recusa para antes do Zod.
- **B1780** — as frases: ESTORNO, BLOQUEIO e DESBLOQUEIO usam as da 342 (*"Movimentação do tipo ⟨TIPO⟩ exige escolher o motivo da lista de
  motivos cadastrados"* / *"…mas não há motivo ativo para este tipo — cadastre um em Configurações → Motivos de Movimentação"*). A devolução: *"A
  devolução de material exige escolher o motivo da lista de motivos cadastrados"* / *"A devolução de material exige escolher o motivo da lista,
  mas não há motivo ativo do tipo DEVOLUCAO — cadastre um em Configurações → Motivos de Movimentação"*. A conta do "sem motivo ativo" da
  devolução olha os motivos de DEVOLUCAO.
- **B1781** — a decisão da não conformidade **não** segue a marcação DESBLOQUEIO. A caixa diz respeito ao **Desbloquear Material**; a decisão da
  NC é outro gesto, da Qualidade, que fecha um documento e pode chegar pela integração; travá-la sem motivo ativo prenderia a NC aberta com o
  material retido. Provado por cenário (Aceitar sem `motivo_id` com DESBLOQUEIO marcado → 200). O formulário Decidir não muda. **Reversível:**
  uma chamada `exigirMotivoDaLista(db, 'DESBLOQUEIO', dados)` nas duas decisões que liberam, ou uma quinta marcação.
- **B1782** — telas, com a marcação ligada: sem *"Outro (digitar)"*; rótulo com asterisco; enviar sem escolher mostra a frase do servidor e não
  envia; lista que chegou vazia → a frase *semMotivo* no lugar do campo e o botão desabilitado; busca que falha (motivos ou marcações) → a tela de
  antes, e o servidor decide (B1724, B1725). Na aba, as quatro caixas entram no mesmo bloco, a da devolução com o rótulo *"Devolução de material
  (tela Devoluções)"*.

## Regras (RN-360.xx)

- **RN-360.01** — `PUT /obrigatorios` aceita ESTORNO, BLOQUEIO, DESBLOQUEIO e DEVOLUCAO_DE_MATERIAL e devolve na ordem fixa (os 15, AJUSTE_INVENTARIO,
  ESTORNO, BLOQUEIO, DESBLOQUEIO, DEVOLUCAO_DE_MATERIAL); a lista nasce vazia; `XYZ` continua recusado.
- **RN-360.02** — ESTORNO marcado: estorno só com texto → 400 *exige* (ou *semMotivo* sem motivo ativo), nada estornado (saldo, `cancelado`,
  nenhuma linha ESTORNO); com `motivo_id` → 200; desmarcado → o texto volta a valer.
- **RN-360.03** — BLOQUEIO marcado: bloqueio só com justificativa → 400 *exige*/*semMotivo*, bloqueado igual; com `motivo_id` → 200. Idem
  DESBLOQUEIO no desbloqueio. A quantidade inválida continua respondendo primeiro.
- **RN-360.04** — DEVOLUCAO_DE_MATERIAL marcado: devolução sem `motivo_id` → 400 com a frase da devolução, nenhuma devolução nem lançamento; com
  `motivo_id` → 201; sem motivo ativo de DEVOLUCAO → *semMotivo* da devolução.
- **RN-360.05** — cada marcação vale só para o seu gesto: ESTORNO marcado não pega bloqueio nem devolução; DEVOLUCAO (a da Nova Movimentação)
  marcada não pega a tela de Devoluções; DESBLOQUEIO marcado não pega a decisão da NC (B1781).
- **RN-360.06** — telas (B1782): Estorno, Bloquear, Desbloquear e Nova Devolução; a aba mostra e grava as quatro caixas.

## Contrato (congelado)

- `GET /api/almoxarifado/motivos-movimentacao/obrigatorios` → `{ tipos }` (pode trazer as quatro chaves novas).
- `PUT /api/almoxarifado/motivos-movimentacao/obrigatorios` → aceita as quatro; resposta `{ tipos }` na ordem do RN-360.01.
- `POST /movimentacoes/:id/cancelar`, `POST /materiais/:id/bloquear|desbloquear`, `POST /devolucoes` → o de hoje + 400 com as frases da B1780.

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [ ] **T1** — servidor: `motivoObrigatorioNosGestos.api.test.js` (vermelho), marcáveis, frases, as quatro chamadas; atualizar os testes que
  travam a lista. Controle positivo.
- [ ] **T2** — telas: Estorno, Bloquear/Desbloquear, Nova Devolução e a aba, com testes Jest (vermelho antes). Controle positivo.
- [ ] **T3** — vizinhos e suítes inteiras.
- [ ] **T4** — fechamento (`fechar-etapa`, sem 7¼, 7½ e 8).
