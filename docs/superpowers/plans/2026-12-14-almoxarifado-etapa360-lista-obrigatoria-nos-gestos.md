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

- [x] **T1** — servidor: `motivoObrigatorioNosGestos.api.test.js` (vermelho), marcáveis, frases, as quatro chamadas; atualizar os testes que
  travam a lista. Controle positivo. — `58d10706`.
- [x] **T2** — telas: Estorno, Bloquear/Desbloquear, Nova Devolução e a aba, com testes Jest (vermelho antes). Controle positivo. — `86a6ae4d`.
- [x] **T3** — vizinhos e suítes inteiras (números abaixo).
- [x] **T4** — fechamento (`fechar-etapa`, sem 7¼, 7½ e 8): novidades (B1778 a B1782, D (360), F (360), a seção, topo, "Onde estamos";
  as B1728, B1731 e B1735 marcadas como revogadas; as D (344) a (347) com o item resolvido e a D (348) 4 mantida por decisão), spec 01, mapa, guia,
  manual (6.4b, 6.10, 12.1, 15.3), este plano.

## Execução (14/12/2026)

- **T1** — 7 cenários. 1ª rodada: 5 vermelhos e **2 verdes falsos** (os RN-360.05 passavam porque o `PUT /obrigatorios` recusado não era
  conferido: o gesto ficava livre "provando" a independência). O teste passou a conferir o 200 de cada marcação (`ligar`): **7/7 vermelhos** contra
  o servidor de antes; **7/7** com o código. Controle positivo (âncora contada = 1, cópia no scratchpad, md5 de volta igual): **8 sabotagens, todas
  vermelhas no cenário certo** — sem a recusa no estorno (360.02), no bloqueio (360.03), no desbloqueio (360.03), na devolução (360.04); a devolução
  pela marcação DEVOLUCAO (360.04 e 360.05); sem `tipoDaLista` (360.04, o *semMotivo* da devolução); a NC seguindo DESBLOQUEIO (360.05/B1781); ESTORNO
  fora dos marcáveis (360.01, .02, .05). Vizinhos: **239 arquivos** (`motivo*` e todo arquivo de `server/tests/api` que toca `/cancelar`,
  `/bloquear`, `/desbloquear`, `/devolucoes`, `/obrigatorios`, `/decidir` ou os serviços): 237 com saída 0 na primeira passada; os 2 que caíram
  (`motivoDaListaObrigatorio` RN-342.06 e `motivoDoInventario` RN-352.05) usavam ESTORNO como "tipo de fora", trocado por AJUSTE_POSITIVO — que
  **é** da rota; trocado de novo por SUCATA (dedicado) e rodados de novo: 8/8 e 6/6.
- **T2** — 14 cenários novos (5 estorno, 5 Bloquear/Desbloquear, 4 devolução) e 3 da aba no lugar dos 3 que travavam *"não vira caixa"*. Contra a
  tela de HEAD (cópia e md5): 3, 3, 2 e 3 vermelhos; os verdes são os cenários "como antes" (busca que falha, outra caixa marcada). **6 sabotagens,
  todas vermelhas no cenário certo** (ignorar a marcação no estorno; o Desbloquear olhando BLOQUEIO; o Confirmar sem travar com a lista vazia; a
  devolução pela marcação DEVOLUCAO; o aviso da aba sem mapear DEVOLUCAO; a frase da devolução diferente da do servidor). Vizinhos `Movimentacoes*`,
  `Inspecoes*`, `Devolucoes*`, `Configuracoes*`, `Motivo*`, `Materiais*Motivo*`, `Conferencia*`, `NaoConformidades*`: **33 suítes, 494/494**.
- **Divergências do plano:** (1) no fixture de `InspecoesBloqueioMotivo` o material passou a ter bloqueado 5 (o Desbloquear precisa; os testes
  antigos seguem verdes). (2) A caixa da devolução só aparece na aba quando `/tipos` traz DEVOLUCAO (sempre, no servidor real) — preserva a contagem
  do teste antigo da aba, que usa um `/tipos` de mentira.

Fase 2 (revisão do plano por agente fresco) e Fase 5 (revisão adversarial por agente fresco) **não rodadas** — o pedido desta etapa foi executar sem
subagentes; as revisões foram minhas: (1) **a trava** — nas quatro portas a recusa é uma leitura de configuração e da lista de motivos, antes de
`cancelarMovimentacao`, do motor e do `INSERT`; nenhuma chamada nova dentro de seção; (2) **o tudo-ou-nada** — cada cenário confere saldo, bloqueado,
linhas e devoluções iguais depois da recusa; (3) **as portas manuais** — `exigirMotivoDaLista(db, req.body.tipo)` na v1/v2 com um tipo
`DEVOLUCAO_DE_MATERIAL` forjado: a v2 recusa o tipo no Zod antes; a v1 aceita só ENTRADA/SAIDA/AJUSTE/DEVOLUCAO antes da exigência — nenhuma porta
manual chega com as chaves novas; (4) **os automáticos** — sucata, remessa, EPI e quarentena chamam o motor/`cancelarMovimentacao` direto, fora da
regra; (5) **a ordem** — estorno: Zod → resolver (motivo_id ruim responde a literal da 66) → obrigatória → serviço; bloqueio: quantidade → resolver →
obrigatória → justificativa; devolução: obrigatórios → resolver → obrigatória → material; (6) **corrida aceita** — marcar a caixa com a janela aberta:
a tela só segue ao reabrir; o servidor recusa ao confirmar (B1724), a mesma janela das 342/343.

## Retro (4 números)

- Rodadas de correção até verde: 1 no teste do servidor (os 2 verdes falsos, acima) e 1 nos vizinhos (o "tipo de fora" que era da rota); 0 no código.
- Achados de revisão: 0 reais, 0 ruído (revisão própria — ver acima).
- Paralelismo: nenhum (tudo `tronco`, uma pessoa).
- Defeito que escapou: — (preencher na próxima etapa). Da 359: nenhum achado nesta etapa.

## Próxima tarefa detalhada — item 2 da estimativa `estimativa_2026-12-14_lista-obrigatoria-e-epi` (Etapa 361, 2h30)

**Validade de uso do EPI e alerta de troca** (feature 25, item *"Validade de uso / data de troca / alerta de troca"*, aberto desde a Etapa 178 à
espera dos formulários da empresa). Resposta do André (14/12, no cabeçalho da estimativa): **os dias de uso ficam no cadastro do EPI, no Compras**
(a regra *cadastro é do Compras*, CLAUDE.md). Sem os dias preenchidos, nada muda.

- **O que fazer:** (1) campo novo no material — dias de uso do EPI (`safeAlter`, inteiro positivo ou nulo), gravado **só** pela porta do Compras
  (`/api/compras/...` com `portaCompras`), lido pelo Almoxarifado; (2) a ficha do colaborador (`GET /epi/ficha/:colaborador_id`,
  `epiService.fichaDoColaborador` ~416) devolve, por entrega, a **data de troca** = data da entrega + dias de uso **do momento da entrega**
  (decidir: guardar os dias na entrega — a tabela é append-only, então o valor vai no `INSERT` — ou calcular pelo cadastro de hoje; o reversível é
  guardar); (3) a tela **Entrega de EPI → Ficha** mostra a coluna e o PDF (`fichaEpiPdf.js`) também; (4) o alerta: entregas com troca vencida ou nos
  próximos N dias (decidir N; 7 é o padrão do alerta de validade do CA? medir).
- **Medir antes:** onde o Compras grava `ca_numero`/`ca_validade` hoje (o `MaterialAlmoxarifadoForm` é compartilhado? a porta do Compras aceita os
  campos de EPI?); a forma da ficha (`fichaEpi.rota.json` é o fixture do contrato); se já existe alerta de CA vencendo para copiar o desenho.
- **Pontos de atenção:** as tabelas de entrega e evidência são **append-only** (triggers) — coluna nova entra pelo `INSERT`, nunca por `UPDATE`; a
  evidência tem hash/HMAC da linha (`registro_sha256`) — **não** pôr os dias de uso dentro do que é assinado sem medir a cadeia (a verificação das
  entregas antigas tem de continuar válida); a entrega é multipart. A devolução de EPI (item 3, Etapa 362) vem depois e mexe na mesma ficha.

## Verificação final (14/12/2026, uma por vez, sem outro test:api rodando)

- `npm run test:api`: **773/775** arquivos — os 2 de Propostas que já falhavam (`propostaBilingueTemplate` BI-T01, `propostaPdfExigeLogin`).
- `npm run test:almoxarifado`: **44 passou, 0 falhou**.
- Jest das telas (`--maxWorkers=2`, inteiro): **322 suítes, 3989/3989**.
- `CI=true npx react-scripts build`: *Compiled successfully*.
- Nada foi corrigido depois das suítes.
