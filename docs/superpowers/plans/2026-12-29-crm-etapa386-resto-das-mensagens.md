# Etapa 386 (Almoxarifado) — Mensagens, 2ª parte: o resto das recusas sem o nome da coluna

> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-29_resto-das-mensagens.md` (1 item, 1h45; commit `0a51e417`). Decisão **B1928** na letra B
> de `docs/almoxarifado-novidades-por-etapa.md`. Prefixo dos commits: `Mensagens 2:`.
> Origem: a "próxima tarefa detalhada" de `2026-12-21-crm-etapa381-continuacoes-3.md` (seção da Etapa 382). Mesma régua da **RN-382.01**.
> Fora de escopo por pedido: `thirdPartyService.js:52` (recusa de permissão, 403); suítes inteiras e o build da tela (rodados pelo André).

- [x] T1 as frases, os testes e o controle positivo — `d9be814f`
- [x] T2 documentos (novidades, guia, manual, este plano, o plano da 381) — commit do fechamento

## Fase 0 — medido no código (29/12/2026)

- O grep do plano da 381 confirmou as linhas da tabela; as outras que ele acha citam um valor interpolado (`${lote.data_validade}`, `${r.material_id}`),
  não o nome do campo (depois da troca, o mesmo grep acha 47 linhas, todas desse tipo, mais as duas deixadas abaixo). Fora da tabela, só `requisitionService.js:840` (*"saldoDisponivelParaItem: item sem id ou requisicao_id"*), que é erro interno de
  programação e nunca chega à tela — deixado.
- `reportService.idDoFiltro` monta a mesma frase para `motivo_id` e `material_id` (relatório Movimentações por motivo) — entrou, com o rótulo de
  `rotuloDoNome`.
- **Tela:** nenhuma em `client/src` compara essas frases. O aviso da tela de Reservas (*"Informe ao menos um destino: projeto, OS ou cliente"*) e o da tela de
  Sobras (*"Informe a quantidade baixada do material de origem"*) são textos próprios da tela; a frase nova do servidor da reserva ficou igual ao da tela.
  Os testes de tela que citam `itens_separados` conferem o corpo do pedido, não a frase.
- **Manual (cotações):** a linha que o plano mandava corrigir (*"itens.⟨posição⟩.valor_unitario"*) **já estava certa** desde `8dfc444b` (revisão dos
  manuais do mesmo dia): *"Dados inválidos — Valor unitário (item ⟨n⟩): valor unitário do item da cotação não pode ser negativo"*, conferida rodando o
  `CotacaoSchema` com `formatZodError` (*"Valor unitário (item 1): valor unitário do item da cotação não pode ser negativo"*). Nada a mudar.
- **Manual (outras):** 12 linhas citavam as frases antigas (motivo com complemento, reserva, transferência, separação, devolução, sucata, relatórios por
  motivo, Indicadores, mensagens da movimentação); trocadas. Na mesma linha da transferência, *"(status atual: CONSUMIDA)"* estava errado desde `eda73702`
  (o código diz *"(situação: Consumida)"*) — corrigido junto.

## Regra (RN-386.01)

A da RN-382.01: frase do serviço = *"Rótulo: problema"*; frase do `validate(schema)` = só o problema (o rótulo vem na frente). Status e formato `{ error }`
iguais. `quantidade_baixa` entrou no mapa de `rotuloDeCampo.js` como *Quantidade baixada* (como a tela de Sobras chama; pela regra geral saía *"Quantidade
baixa"*).

| Antes | Agora | Onde |
|---|---|---|
| *"material_id, tipo e quantidade são obrigatórios"* | *"Material, tipo e quantidade são obrigatórios"* | `stockService.js` (motor) |
| *"material_id, quantidade e motivo são obrigatórios"* | *"Material, quantidade e motivo são obrigatórios"* | `returnService.js` |
| *"Parâmetro "motivo_id" deve ser um número inteiro positivo"* | *"Motivo: valor inválido (escolha um da lista)"* | `reportService.js` (2 lugares) |
| *"Parâmetro "material_id" deve ser um número inteiro positivo"* | *"Material: valor inválido (escolha um da lista)"* | `reportService.js` (3 lugares) |
| *"Parâmetro "janela_dias" deve ser um número inteiro maior que zero"* | *"Janela: informe um número inteiro de dias maior que zero"* | `reportService.js` |
| *"serie_ids repetidos na lista informada"* | *"Séries: a mesma série foi informada mais de uma vez"* | `seriesService.js`, `stockService.js` |
| *"reserva_id só vale numa saída … tire o reserva_id do movimento"* | *"Reserva: só vale numa saída … tire a reserva do movimento"* | `stockService.js` |
| *"informe o cliente_id"* | *"Cliente: campo obrigatório"* | `clienteEstoqueService.js` |
| *"Informe ao menos um destino: projeto_id, os_id, os_referencia ou cliente_id"* | *"Informe ao menos um destino: projeto, OS ou cliente"* | `reservationService.js` |
| *"Informe os itens separados em lista (itens_separados)"* | *"Informe os itens separados em lista"* | `requisitionService.js` |
| *"… informe o lote a sucatear (lote_id) — a baixa …"* | *"… informe o lote a sucatear — a baixa …"* | `scrapDisposalService.js` |
| *"… (valor_venda maior que zero) — o destino VENDIDA …"* | *"… (maior que zero) — o destino Vendida …"* | `scrapDisposalService.js` |
| *"Informe a quantidade baixada do material de origem (quantidade_baixa)"* | *"Quantidade baixada: campo obrigatório ao baixar o material de origem"* | `scrapService.js` |
| *"Dados inválidos — Quantidade baixa: informe … (baixar_original esta ligado)"* | *"Dados inválidos — Quantidade baixada: campo obrigatório ao baixar o material de origem"* | `schemas.js` + mapa |
| *"justificativa deve ser texto"* | *"Justificativa: deve ser texto"* | `motivoMovimentacao.js` (`MSG_USO.COMPLEMENTO`) |

## Testes (um a um, por pedido; nada de suíte inteira nem build)

Vermelhos antes da troca (rodados com a frase nova escrita e o código antigo), verdes depois. Contagem final:
`quantidadeArredondada` 55, `motivoDaDevolucao` 11, `motivoObrigatorioNosGestos` 7, `relatorioMotivoMovimentacao` 5, `relatorioAjustesPorMotivo` 10,
`relatorioPerdasPorMotivo` 8, `relatorioMovimentacoesPorMotivo` 8, `relatoriosIndicadores` 7, `relatoriosTempoRecebimento` 22, `serieService` 13,
`transferenciaComSerie` 18, `filaTravaIntegracao` 8, `reservaIdSoEmSaida` 11, `travaRevisaoFase5` 9, `relatoriosRegistro` 20, `separacaoFormaDaEntrada` 24,
`motivoDoBloqueio` 8, `motivoDoDesbloqueio` 10, `motivoDoEstorno` 8, `motivosMovimentacaoUso` 11, `reservaTransferenciaExpiracao` 16 (1 novo),
`sucateamentoAprovacao` 24, `sucateamento` 29, `retalhoGeracao` 21 (1 novo + 1 asserção nova) — todos com 0 falhas. Vizinhos sem mudança: `validacaoComRotulos`
15, `sucateamentoRotas` 15, `retalhoRotas` 9, `serieRotas` 3. Os que só conferiam "contém" (`serieService` com `/serie_ids repetidos/`, `sucateamento` com
`/lote/i`, `sucateamentoAprovacao` com `/valor/i`) agora comparam a frase inteira.

**Controle positivo** (cópia de segurança no scratchpad, `md5sum` antes e depois): com as frases antigas de volta em 5 lugares — o `filtroInvalido` dos
relatórios, a linha *Quantidade baixada* tirada do mapa, o destino da reserva, a venda da sucata e o `COMPLEMENTO` — caíram, cada um pela asserção da frase:
`relatorioMotivoMovimentacao` 4/1, `relatorioAjustesPorMotivo` 9/1, `relatorioMovimentacoesPorMotivo` 7/1, `retalhoGeracao` 20/1 (o do schema; o do serviço
tem a frase própria e não depende do mapa), `reservaTransferenciaExpiracao` 15/1, `sucateamentoAprovacao` 23/1, `motivoDoBloqueio` 7/1,
`motivosMovimentacaoUso` 10/1. Restaurado por cópia: `md5sum -c` OK nos 5 arquivos e os 8 de volta a 0 falhas.

**Não rodado (por pedido):** `npm run test:api` inteiro, `test:almoxarifado`, `test:validation` e os testes e o build da tela.

## Próxima tarefa detalhada

As três da fila menor que vem da Etapa 380 (o (b) foi feito na 381). **Nenhuma começa sem gatilho**: (a) e (c) esperam uma resposta escrita na letra B; (d)
espera pedido. Se nenhuma vier, a próxima etapa sai do mapa do módulo em que o André estiver (Fase 0 da `desenvolver-etapa`).

- **(a) A pergunta do km muito maior nas telas do gestor — só se a B1915 for respondida com "sim".** **Feito na Etapa 388** (30/12/2026, B1915 respondida
  com "sim": `80d6c7c9` servidor, `3dd75c16` tela; plano `2026-12-30-crm-etapa388-reabrir-hora-extra-e-km-do-gestor.md`). O texto abaixo é o que valia antes. Hoje só o portal do motorista pergunta: o
  `conferirMuitoMaiorQueAtual(veiculo, medicao, leitura, confirmar)` de `server/services/frotas/frotasService.js` (limites `KM_SALTO_QUE_PERGUNTA = 2000` e
  `HORAS_SALTO_QUE_PERGUNTA = 200`, fixos) é chamado de `portalService.js` e responde 409 com `code` `KM_MUITO_MAIOR_QUE_ATUAL` /
  `HORIMETRO_MUITO_MAIOR_QUE_ATUAL`; o reenvio com `confirmar_km_menor: true` grava. As telas do gestor perguntam só o menor (Etapa 357, `opcoes.perguntarLeituraMenor`
  nas rotas, só ao criar). **O que fazer:** chamar a mesma função dentro de `conferirLeiturasDoGestor` (mesmo arquivo), onde o gestor já confere o menor (só ao criar, como a RN-357.03), e em
  `client/src/components/frotas/FrotasEntityPage.js` (linha ~236) aceitar os dois `code` novos no mesmo `if` que hoje trata `KM_MENOR_QUE_ATUAL` /
  `HORIMETRO_MENOR_QUE_ATUAL`, reusando o *"Confirmar mesmo assim"*. **Atenção:** o formulário do gestor tem os dois campos (km e horímetro, B39) — cada um
  contra o seu; o `PUT` não pergunta; testes de molde: `frotasKmMuitoMaior.api.test.js` e `FrotasPortalKmHorimetro.test.js`.
- **(c) A B1834 (a baixa de uma conta lança no fluxo de caixa?) — respondida em 30/12/2026 com (a), manter: não se faz.** O texto abaixo é o que valia antes. Hoje pagar uma conta não cria lançamento no fluxo de caixa
  nem muda o saldo do banco. Se vier "sim" (opção (b) da B1834), a proposta (não medida ainda): a baixa cria o lançamento de saída (entrada, no a receber) com o valor pago, a data do
  pagamento e o banco escolhido na janela **Pagar** (campo novo, obrigatório só se houver banco cadastrado), e o **Desfazer baixa** apaga o lançamento que
  ela criou (gravar o id do lançamento no pagamento para não apagar o digitado à mão). **Atenção:** quem lança à mão passaria a ter tudo em dobro — avisar
  na tela; o relatório *Pagamentos do período* não muda (lê os pagamentos, não o caixa).
- **(d) Mostrar na lista de colaboradores a quem cada um está ligado — só se pedido (B1916).** A B1916 foi respondida em 30/12/2026 com "não, por enquanto": não se faz. Hoje o **Usuário do sistema** aparece só no formulário
  (`client/src/components/operacional/ColaboradorForm.js`), e só para quem administra o Operacional. **O que fazer:** uma coluna *Usuário do sistema* na lista
  (`client/src/components/operacional/Colaboradores.js`), com o nome do usuário (o `GET /api/operacional/colaboradores` em `server/index.js` já leva
  `usuario_id` para quem administra; o nome vem da lista de usuários que a tela já carrega para o seletor, `GET /api/usuarios`, B841). **Atenção:** para quem
  não administra a coluna não aparece (o `GET` tira o campo); usuário inativo com *"— inativo"*, como no seletor; teste de tela de molde:
  `ColaboradorForm.test.js`.

## Retro (4 números)

- Rodadas de correção até verde: 0 (todos vermelhos antes da troca e verdes depois, na primeira rodada).
- Achados de revisão própria: 2 — o cenário "abrir o endereço do relatório no navegador" não funciona (a sessão vai no cabeçalho; o roteiro passou a usar o
  console); a linha da transferência de reserva no manual citava *"(status atual: CONSUMIDA)"*, que o código não diz desde a 379.
- Paralelismo: nenhum (uma árvore, sequencial, por pedido).
- Defeito que escapou: preencher na etapa seguinte.
