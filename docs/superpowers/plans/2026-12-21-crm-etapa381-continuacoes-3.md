# Etapa 381 (Operacional, Almoxarifado e Compras) — continuações, 3ª parte

> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-21_colaborador-usuario-e-acabamentos.txt` (3 itens, 2h). Decisões **B1916** a **B1918** na
> letra B de `docs/almoxarifado-novidades-por-etapa.md`.
> **Fatia visível:** o campo **Usuário do sistema** no cadastro do colaborador; as recusas com as opções da tela; *"angela"* acha *"MARIA ÂNGELA"* em Horas
> Extras.
> Fora de escopo por pedido: Propostas, `Layout.js` e Lista de Preços.

Cada item veio de um plano anterior: (1) a "próxima tarefa detalhada" da 380 (`2026-12-21-crm-etapa380-continuacoes-2.md`, B1905 da 379); (2) o que a 380
declarou de fora na B1911 (frases próprias com códigos e o "Lote" duplicado); (3) o (b) da fila menor da 380 (B1889/B1913).

## Fase 0 — medido no código (21/12/2026)

- **(1)** As rotas do colaborador moram no `server/index.js` (callbacks); nenhum teste com `testApp` as carrega, só o `subirIndex` (`tests/helpers/indexReal.js`,
  servidor de verdade numa pasta vazia). `GET /api/usuarios` já devolve id, nome, e-mail e ativo a todo usuário logado (B841, `services/leituraDeUsuarios.js`).
  A tela (`ColaboradorForm.js`) já tinha o "só quem administra" do CPF e do salário (`isSystemAdmin || isModuleAdmin('operacional')`). O `testApp` cria
  `colaboradores` sem a coluna: toda lista de horas extras com `c.usuario_id` cairia lá — a coluna entrou no harness.
- **(2)** 14 frases próprias listavam códigos (`schemas.js` do recebimento, `compras/schemas.js` ×3, `lotService` ×2, `toolService` ×2, `thirdPartyService` ×2,
  `scrapDisposalService`, `extended.js` ×3 — perfil, estoque parado, notificação —, `reportService`, `almoxarifado.js` v1) + a lista genérica do Zod
  (`validation.js`, `invalid_value`). `lote` e `lote_id` saíam os dois *Lote* (`rotuloDeCampo.js`, regra geral). 13 testes de servidor e 1 de tela fixavam o
  texto.
- **(3)** `casaBusca` só tinha os 2 usos do Operacional (`HorasExtras.js`, `AtividadesColaboradores.js`).

## Regras (RN)

- **RN-381.01** `colaboradores.usuario_id` (nulo; `ALTER` no callback do `CREATE`). Só quem administra o Operacional grava (no `POST` e no `PUT`; dos demais o
  campo é ignorado) e lê (o `GET` tira a coluna para os demais). Vazio/`null` desliga; ausente mantém. 400 *"Usuário do sistema não encontrado. Escolha um da
  lista."* (não existe, não é inteiro positivo). Um usuário liga a no máximo um colaborador: 409 *"Este usuário já está ligado ao colaborador CARLA
  SOUZA."*, nada gravado; conferido no comando (`INSERT … SELECT … WHERE ? IS NULL OR NOT EXISTS`, `UPDATE … WHERE id = ? AND (? IS NULL OR NOT EXISTS
  (… o.id <> colaboradores.id))`), sem transação.
- **RN-381.02** A própria hora extra: `registrado_por = eu` ou `colaborador.usuario_id = eu` ou (sem ligação) e-mail igual. A ligação vence o e-mail. A lista
  não manda `colaborador_email` nem `colaborador_usuario_id`.
- **RN-381.03** As recusas listam as opções como a tela; a lista genérica do Zod passa cada opção por `rotuloDoValor` (sem sublinhado, com acento, sigla de
  1 letra intacta).
- **RN-381.04** `lote` → *Código do lote*; `lote_id` → *Lote*.
- **RN-381.05** Horas Extras e Atividades filtram com `casaBuscaSemAcento`.

## Contratos

| Porta | Antes | Agora |
|---|---|---|
| `POST/PUT /api/operacional/colaboradores` | sem `usuario_id` | `usuario_id` (administrador): 400/409 da RN-381.01 |
| `GET /api/operacional/colaboradores[/:id]` | `c.*` | `c.*` com `usuario_id` só para quem administra |
| `GET /api/operacional/horas-extras` | `propria` pelo lançador ou e-mail | `propria` também pela ligação (RN-381.02) |
| As 14 recusas e o `valor inválido (use …)` | códigos (`NOTA_FISCAL`, `em_analise`) | nomes da tela (RN-381.03) |

## Tasks

Todas `tronco` (uma pessoa só na árvore; o pedido proibiu a suíte inteira e mandou commit local, sem push).

- [x] T1 RN-381.01/02 — `colaboradorUsuario.js`, `index.js`, `horasExtras.deQuemE`, lista, `ColaboradorForm` — `ddb19d0f`
- [x] T2 RN-381.03/04 — 14 frases, `rotuloDoValor`, `lote` — `3f613e0b`; achado da revisão: unidade de compra e peso total — `1d8c8eb0`
- [x] T3 RN-381.05 — as duas telas — `02fe51f0`
- [x] T4 documentos — commit do fechamento

**Divergência do pedido:** o pedido dizia *"use NOTA_FISCAL ou PEDIDO_COMPRA" e parecidas*. A varredura achou 14 frases com lista de códigos (feitas) e mais ~18
que citam o **nome de uma coluna** (*"material_id é obrigatório"*) — outra classe; ficam como próxima tarefa (abaixo). A do item do pedido (*"unidade_compra
deve ser kg, pç ou m"*) entrou porque lista opções.

## Testes (rodados um a um, sem a suíte inteira, por pedido)

- **Novos:** `colaboradorUsuarioDoSistema` 5/0 (servidor de verdade: coluna no boot, quem vê e grava, 409 ao criar e editar, 400, corrida de 3 gestos × 5
  rodadas, a própria hora extra pela ligação); `fabricaHoraExtraPresencaAtividade` 21/0 (1 novo, B1916); `validacaoComRotulos` 11/0 (4 novos); tela:
  `ColaboradorForm.test.js` 16/16 (4 novos), `Etapa160Fabrica.test.js` (2 com o sem acento; `src/components/operacional` + `buscaNoNavegador` 117/117).
- **Que fixavam o texto, atualizados com o texto novo escrito no teste:** `comprasPedidoCriar` 13, `comprasPedidoEditarExcluir` 13,
  `comprasSchemasFornecedorCotacao` 19, `comprasPedidoUnidadeDeCompra` 10, `movimentacaoV1Lote` 37, `notificacaoFila` 19, `perfisUsuario` 14,
  `recebimentoPortasIntegracao` 4, `recebimentoTipoEnum` 7, `relatoriosSaldos` 17, `remessaTerceiroCiclo` 53, `remessaTerceiroRotas` 38,
  `reposicaoEstoqueParado` 8, `sucateamentoAprovacao` 24, `toolManutencaoRetorno` 17; tela `PedidoCompraForm.test.js` 136/136.
- **Vizinhos:** `osEHoraExtraPorQuemPode` 2, `quemVeColaboradorERequisicao` 2, `fabricaPeloServidorReal` 6, `epiEntrega` 29, `epiLeituras` 6,
  `relatorioEpiPorColaborador` 12, `termoFerramentaVerificacao` 16, `loteRotas` 9, `comprasCotacaoRotas` 10, `anexoDocumento` 22, `comprasIpiDoMaterial` 5,
  `comprasPedidoDocumento` 31, `comprasPedidoOs` 28, `epiValidadeDeUso` 15, `motivoDoEstorno` 8, `quantidadeArredondadaRequisicao` 17, `recebimentoComOs` 31,
  `bloqueadoDoLote` 23; `npm run test:validation` 4/0; `CI=true react-scripts build` ok.
- **Controles positivos:** (T1) tirar o `NOT EXISTS` dos dois comandos e a linha da ligação no `deQuemE` → `colaboradorUsuarioDoSistema` 2/5 ((b), (d) e (e)
  caem); restaurado por cópia. Tela: tirar o "só quem administra" do carregamento e mandar o `usuario_id` de todos → 2 falham. O caso novo de
  `fabricaHoraExtraPresencaAtividade` foi escrito depois do código (não rodou vermelho); a mesma linha do `deQuemE` é a que o controle acima derruba.
  (T2/T3) rodaram vermelhos com o código antigo antes da troca: as 4 novas de `validacaoComRotulos` (que conferem as constantes do recebimento e do Compras),
  `remessaTerceiroCiclo` 2, `reposicaoEstoqueParado`, `toolManutencaoRetorno` ×2, `movimentacaoV1Lote` (tipo), `notificacaoFila`, `relatoriosSaldos`,
  `sucateamentoAprovacao`, `comprasPedidoUnidadeDeCompra`, `Etapa160Fabrica` 2. Os do Compras e do recebimento (`comprasPedido*`, `recebimento*`,
  `comprasSchemasFornecedorCotacao`, `PedidoCompraForm`) e o de `perfisUsuario` foram atualizados depois da troca — não rodaram vermelhos.

## Revisão própria (cenário concreto)

- **Editar sem mexer no usuário:** a tela manda o `usuario_id` que recebeu; o `UPDATE` exclui o próprio colaborador do `NOT EXISTS` → 200 (teste (b)).
- **PUT de colaborador que não existe com `usuario_id`:** `changes = 0` com ligação → confere se existe → 404, não 409 (teste (b)).
- **Usuário ligado e depois inativado:** some da lista do seletor, mas o ligado aparece com *"— inativo"* e o salvar não o troca (teste de tela).
- **Quem não administra salva o formulário:** a tela não manda `usuario_id` e o servidor ignora o que vier — a ligação gravada fica (teste (a)).
- **Achado:** a frase da unidade de compra citava a coluna e o teste só conferia "contém" — virou frase da tela e asserção inteira (`1d8c8eb0`).

## Tarefa seguinte (feita na Etapa 382, 29/12/2026 — `784c3fe3`; ver a seção da 382 abaixo)

- [x] **As recusas que citam o nome de uma coluna (resto da B1917).** Mesma régua: o campo como a tela o chama, texto novo escrito nos testes.

| Frase de hoje | Onde | Testes que fixam |
|---|---|---|
| *"motivo_id deve ser um número inteiro positivo"* | `services/almoxarifado/motivoMovimentacao.js:206` | 8 arquivos |
| *"data_necessidade deve estar no formato AAAA-MM-DD"* | `requisitionCreateService.js:91` | 4 |
| *"lote_id deve ser um número inteiro positivo"* | `inspectionService.js:536` | 2 |
| *"quantidade_recebida deve ser um número"* | `receiptService.js:1565/1574` | 1 |
| *"antes_de inválido — …"* | `returnService.js:620` | 1 |
| *"ipi_percentual deve estar entre 0 e 100"*, *"peso_unitario não pode ser negativo"* | `services/compras/schemas.js:144/145` | 1 e 0 |
| *"quantidade_aprovada e quantidade_reprovada têm de ser …"*, *"quantidade_reprovada não pode ser negativa …"* | `inspectionService.js:229`, `stockService.js:2236` | 0 |
| *"material_id é obrigatório"* (×2), *"material_id obrigatorio para criar lote"*, *"requisicao_id inválido"* | `schemas.js:386`, `extended.js:1612/884`, `lotService.js:186` | 0 |
| *"fator_conversao_… é obrigatório … quando unidade_… é informada"* (×2), *"data_calibracao/data_validade é obrigatória"* | `schemas.js:246/255/779/780` | 0 |

- **Contrato:** só o texto muda (status e formato `{ error }` iguais). Levantar a lista de novo com
  `grep -rnoE "['\`][a-z]+_[a-z_]+ (deve|é|e|nao|não|inválid|obrigat)" services/almoxarifado services/compras routes/almoxarifado* routes/compras*.js`.
- **Pontos de atenção:** nenhuma tela lê essas frases (conferir com grep em `client/src` antes); o `validate(schema)` já põe o rótulo na frente, então a frase
  nova não repete o campo (*"Dados inválidos — Material: obrigatório"*, não *"Material: material é obrigatório"*); as do serviço chamadas direto (sem
  `validate`) precisam do nome inteiro. `Layout.js` não se toca.
- **Também na fila (menores, da 380):** (a) a pergunta do km muito maior nas telas do gestor, se a B1915 for respondida com "sim"; (c) a B1834 continua
  esperando; (d) mostrar na lista de colaboradores a quem cada um está ligado, se pedido (B1916).

## Etapa 382 — Mensagens (29/12/2026)

> Estimativa: item 2 de `docs/estimativas/2026-12/estimativa_2026-12-29_revisao-seguranca-e-pacotes.md` (2h). Decisão **B1919** na letra B de
> `docs/almoxarifado-novidades-por-etapa.md`. Prefixo dos commits: `Mensagens:`.

- [x] T1 as frases e os testes — `784c3fe3`
- [x] T2 documentos (novidades, guia, manual, este plano) — commit do fechamento

**Fase 0 (medido):** o grep da tabela acima achou 18 linhas; 2 delas (`extended.js:884/1612`) eram só o comentário com o texto antigo — **a tabela estava
errada**: as duas frases já tinham mudado na Etapa 379 (*"A requisição informada é inválida."*, *"Escolha o material."*). As 16 de verdade foram trocadas, mais 4
do mesmo bloco que o grep não pegava (sem sublinhado ou montadas): `NCM_INVALIDO`, `ENCARGO_NEGATIVO` (frete, ICMS-ST, desconto), *"codigo do lote
obrigatorio"* e o `OS_DOIS` do motivo. `total_desconto` entrou no mapa de `rotuloDeCampo.js` como *Desconto* (como o pedido de compra chama). Nenhuma tela lê
as frases (`client/src`: só dois testes de tela simulavam a da data de necessidade; atualizados).

**Régua (RN-382.01):** frase do `validate(schema)` = só o problema (o rótulo vem na frente: *"Dados inválidos — Material (item 1): campo obrigatório"*); frase do
serviço = *"Rótulo: problema"* (*"Motivo: valor inválido (escolha um da lista)"*). Status e `{ error }` iguais.

**Testes (um a um, por pedido):** atualizados com a frase nova escrita: `motivoDaDevolucao` 11, `motivoDaNaoConformidade` 7, `motivoDoBloqueio` 8,
`motivoDoDesbloqueio` 10, `motivoDoEstorno` 8, `motivoDoInventario` 6, `motivoNaMovimentacaoRapida` 5, `motivosMovimentacaoUso` 11,
`indicadoresSpec27Integracao` 8, `relatoriosIndicadoresSpec27` 29, `bloquearIndicandoOLote` 19, `bloqueioSabeOLote` 25, `recebimentoChegouZero` 17,
`devolucaoEntregasAntigas` 7, `comprasPedidoDocumento` 31, `materialCompleto` 20 (os dois do fator só conferiam "cita fator"/"cita a coluna"; agora a
frase inteira). Novos: `validacaoComRotulos` 15 (4 novos), `inspecaoRotas` 12 (1 asserção nova). Vizinhos: `comprasPedidoCriar` 13,
`comprasSchemasFornecedorCotacao` 19, `comprasPedidoEditarExcluir` 13, `comprasPedidoUnidadeDeCompra` 10, `comprasPedidoIntegracao` 7,
`comprasPedidoCopiar` 3, `comprasPedidoImportar` 13, `toolCalibracao` 10, `materialCamposLidos` 38, `materialCamposLidosFase5` 43,
`camposLidosIntegracao` 3, `materialServiceCriacao` 13, `devolucaoVinculo` 30, `loteRotas` 9; `npm run test:validation` 4/0; tela
`RequisicaoForm.test.js` + `RequisicaoMaterialCesta.test.js` 9/9. **Controle positivo:** com as frases antigas de volta (encargo, NCM, calibração, material
da requisição, código do lote, inspeção e o rótulo *Desconto* tirado do mapa) → `validacaoComRotulos` 11/4 e `inspecaoRotas` 11/1; restaurado por cópia, 15/0 e
12/0. Os testes que fixavam o texto antigo foram atualizados depois da troca (não rodaram vermelhos com a frase nova).

## Próxima tarefa detalhada

> **FEITA na Etapa 386 (29/12/2026)** — `d9be814f`; plano `docs/superpowers/plans/2026-12-29-crm-etapa386-resto-das-mensagens.md` (decisão **B1928**).
> Divergências: a linha do manual da cotação já estava certa desde `8dfc444b`; entraram também o filtro do relatório Movimentações por motivo
> (`idDoFiltro`, mesma frase) e, no manual, a frase da transferência de reserva que não era a do código. A fila menor (a), (c) e (d) passou para a
> próxima tarefa daquele plano.

- [x] **O resto das frases com nome de coluna (fora do grep da 381).** Mesma régua da RN-382.01. Levantadas com
`grep -rnoE "(error: |Error\(|erro(400)?\((400, )?|message: )['\`][^'\`]*\b[a-z]+_[a-z_]+\b[^'\`]*['\`]" services/almoxarifado services/compras routes/almoxarifado* routes/compras*.js`:

| Frase de hoje | Onde | Testes que fixam |
|---|---|---|
| *"material_id, tipo e quantidade são obrigatórios"* | `stockService.js:1539` | `quantidadeArredondada` (2) |
| *"material_id, quantidade e motivo são obrigatórios"* | `returnService.js:128` | `motivoObrigatorioNosGestos` |
| *"Parâmetro "motivo_id"/"material_id"/"janela_dias" deve ser …"* (×4) | `reportService.js:308/354/399/854` | medir |
| *"serie_ids repetidos na lista informada"* (×2) | `seriesService.js:191`, `stockService.js:1006` | medir |
| *"reserva_id só vale numa saída …"* | `stockService.js:1591` | medir |
| *"informe o cliente_id"*, *"… projeto_id, os_id, os_referencia ou cliente_id"* | `clienteEstoqueService.js:84`, `reservationService.js:115` | medir |
| *"(itens_separados)"*, *"(lote_id)"*, *"(valor_venda …)"*, *"(quantidade_baixa)"*, *"(baixar_original esta ligado)"* | `requisitionService.js:2134`, `scrapDisposalService.js:226/901`, `scrapService.js:302`, `schemas.js:630` | medir |
| *"justificativa deve ser texto"* | `motivoMovimentacao.js` (`MSG_USO.COMPLEMENTO`) | 5 arquivos de motivo |

- **Fora:** `thirdPartyService.js:52` (*"acao: remessar_terceiro"*) é a recusa de permissão (403), como a do sucateamento na B1917 — outra classe.
- **Manual:** `docs/almoxarifado-manual-do-sistema.md` (seção de cotações, linha da *"valor unitário negativo"*) ainda cita *"itens.⟨posição⟩.valor_unitario"*, o
  caminho de antes da Etapa 380 — conferir a frase de hoje e corrigir.
- **Pontos de atenção:** nenhuma tela lê essas frases (conferir em `client/src`); as de rota antiga (`/api/almoxarifado/movimentacoes` v1) podem ter
  integração de fora — só o texto muda.
- **Também na fila (menores, da 380):** (a), (c) e (d) como acima.

## Retro (4 números)

- Rodadas de correção até verde: 1 (o `testApp` sem a coluna nova; o teste da tela de perfis precisava da tabela de usuários e foi para `perfisUsuario`).
- Achados de revisão própria: 1 real (a frase da unidade de compra com o nome da coluna e o teste que só conferia "contém").
- Paralelismo: nenhum (uma árvore, sequencial, por pedido).
- Defeito que escapou: preencher na etapa seguinte.
