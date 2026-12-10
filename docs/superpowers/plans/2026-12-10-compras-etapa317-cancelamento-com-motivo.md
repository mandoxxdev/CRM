# Etapa 317 (Compras) — cancelamento do pedido de compra com motivo, sem apagar

> **Status:** ✅ entregue em 10/12/2026 — código e testes `65650363`. Item 10 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (1h30).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.10). Letra B: **B124** em
> `docs/compras-novidades-por-etapa.md`.

Pedido do Compras (03/12/2026): *"Cancelar pede o motivo e guarda quem cancelou e quando. O pedido cancelado continua na lista para
consulta."* Segue a próxima tarefa detalhada do plano da Etapa 316.

## Medido antes (10/12/2026)

- `cancelado` é um dos 7 status (`STATUS_PEDIDO_COMPRA`, `services/compras/schemas.js`); qualquer usuário do Compras o punha pelo select do
  formulário, `POST`/`PUT` e `PATCH /api/compras/pedidos/:id/status` (`routes/compras.js`), sem motivo; a troca manual deixa a trilha
  `STATUS_MANUAL_ALTERADO` (`alterarStatusPedido`).
- A lixeira da lista (`Compras.js`, `handleDelete` com `window.confirm`) chamava `DELETE /api/compras/pedidos/:id` (`excluirPedido`):
  apaga pedido e linhas, solta as solicitações da Reposição e a cotação; 409 com recebimento.
- O almoxarifado já trata o pedido cancelado com nota (não ressuscita o status, o estorno não reabre, a Reposição tira o cancelado do "a
  caminho" e a solicitação fica `VINCULADO` — D3) — e **13 arquivos de teste** punham `cancelado` pelas três portas.

## Desenho (o menor reversível)

- **Servidor:** colunas `cancelado_motivo TEXT`, `cancelado_por INTEGER`, `cancelado_por_nome TEXT`, `cancelado_em DATETIME` em
  `ALTERS_PEDIDOS_COMPRA` (`server/index.js`, no callback do CREATE) e no stub do harness (`tests/helpers/testApp.js`).
  `pedidoCompraService.cancelarPedido(db, id, motivo, user)` + rota `POST /api/compras/pedidos/:id/cancelar` (validação no serviço: literal
  sem o prefixo do Zod). `assertNaoCancelaSemMotivo(statusNovo, statusAtual)` em `criarPedido`, `atualizarPedido` (que passou a ler
  `status`) e `alterarStatusPedido`.
- **Tela:** `client/src/components/compras/CancelarPedidoModal.js` (janela + `textoDoCancelamento`), `Compras.js` (botão **Cancelar** no
  lugar da lixeira do pedido, *Motivo: …* embaixo do status com `title`), `PedidoCompraForm.js` (estado `cancelamento`, faixa
  `aviso-cancelado`, *Cancelado* fora do select salvo no pedido já cancelado).
- **Decidido (B124):** aceito com recebimento; cotação e solicitação continuam ligadas; `DELETE` fica no servidor sem botão; trilha com a
  mesma ação da troca manual. **Descartado:** recusar com recebimento; soltar cotação/solicitação; apagar o `DELETE`; `PATCH` com motivo;
  motivo no documento impresso.

## Regras

- **RN-317.01 (motivo):** `motivo` texto com ≥ 5 caracteres sem os espaços das pontas; senão 400 *"Informe o motivo do cancelamento (pelo
  menos 5 caracteres)."* e nada muda. A janela confere antes com a mesma frase.
- **RN-317.02 (o que grava):** `status = 'cancelado'`, o motivo aparado, `cancelado_por` (id), `cancelado_por_nome` (nome ou e-mail),
  `cancelado_em` (`CURRENT_TIMESTAMP`, UTC — a tela mostra na hora local), `fechado_automaticamente_de = NULL`; trilha
  `STATUS_MANUAL_ALTERADO` com `dados_novos: { status: 'cancelado', motivo }`. As linhas não são tocadas.
- **RN-317.03 (uma vez):** pedido já cancelado → 409 *"Pedido de compra ⟨número⟩ já está cancelado"*; o `UPDATE` tem
  `AND status <> 'cancelado'` e confere `changes` — dois cancelamentos juntos: um 200 e um 409, o motivo do primeiro fica.
- **RN-317.04 (porta única):** `POST`, `PUT` e `PATCH …/status` que **mudam** para `cancelado` → 400 *"Para cancelar, use o botão Cancelar e
  informe o motivo."*; reescrever o `cancelado` já gravado passa. Desfazer = escolher outro status (os campos do cancelamento ficam).
- **RN-317.05 (recebimento):** pedido com recebimento também cancela (só o cabeçalho muda).
- **RN-317.06 (vínculos):** `cotacoes.pedido_id` e a solicitação `VINCULADO` continuam apontando para o pedido cancelado.
- **RN-317.07 (tela):** a lista não tem lixeira de pedido; **Cancelar** some no cancelado; *Motivo: …* embaixo do status, `title` *"Pedido
  cancelado em ⟨data, hora⟩ por ⟨nome⟩ — Motivo: …"*; o formulário só oferece *Cancelado* no pedido já cancelado, que abre com a faixa.

## Tasks

- [x] Colunas, `cancelarPedido`, a rota, a recusa nas três portas — `65650363`.
- [x] Tela: `CancelarPedidoModal`, lista, formulário — `65650363`.
- [x] Testes: `server/tests/api/comprasPedidoCancelar.api.test.js` (7 cenários, (317a) a (317g)); 13 arquivos adaptados; cliente: bloco
  "Etapa 317" de `PedidoCompraForm.test.js` ((317a) a (317d)) e o (h2) reescrito — `65650363`.
- [x] Documentação: novidades (seção 317, B124, topo), manual 14b.1, 14b.2 (linha Status), 14b.3 (três linhas), 14b.4 (cancelar; excluir saiu
  da tela), 14b.4b, 14b.6 (importação em dobro), 14c (cotação de pedido cancelado), specs (feature: status, linha Cancelamento, RN-PC.10;
  mapa: linha 25 → itens 11 a 19, linha 32 nova).

## Verificação (10/12/2026, medida; suítes completas não rodadas — máquina com pouca memória)

| Comando | Resultado |
|---|---|
| `node tests/api/comprasPedidoCancelar.api.test.js` | 7/7 |
| Os 13 adaptados: `comprasPedidoCriar` 13/13, `comprasPedidoEditarExcluir` 13/13, `comprasPedidoStatus` 7/7, `comprasPedidoStatusAutomatico` 14/14, `pedidoReabreNoEstorno` 36/36, `comprasPedidoAtrasoIntegracao` 9/9, `alertaPedidoParcial` 12/12, `solicitacaoFechaPorMaterial` 17/17, `relatorioSolicitacoesChegou` 4/4, `requisicaoAguardandoCompraVinculada` 10/10, `requisicaoEsperaCompraIntegracao` 6/6, `solicitacaoPorMaterialIntegracao` 7/7, `solicitacaoReabreNoEstorno` 8/8 | todos verdes |
| Outros que tocam pedido e `cancelado` sem mudança: `comprasPedidosRotas` 5, `comprasCotacaoGerarPedido` 13, `comprasPedidoAtraso` 11, `alertaPedidoAtrasado` 10, `comprasUltimosPrecos` 12, `estadoForaDaAuditoriaFase5` 13, `historicoDePrecos` 8, `pedidoFechadoSemTrilha` 9, `pedidoOsPontaAPonta` 3, `recebimentoPedidoOs` 23, `recebimentoReservaChegadaEstorno` 14 | todos verdes |
| `node tests/api/coordenadaGuardadaMigracao.api.test.js` (primeiro boot) | 6/6 |
| Primeiro boot em pasta vazia (`CRM_DATA_DIR`, `node index.js`): `PRAGMA table_info(pedidos_compra)` | as 4 colunas; nenhum erro de `pedidos_compra` no log |
| Jest `--testPathPattern="PedidoCompraForm\|NovoMaterial\|NovaOs\|Compras.test\|Compras.fornecedores\|compras/"` | 18 suítes, 334/334 |
| `CI=true npx react-scripts build` | compilou |

### Controle positivo (sabotagem; restauro por cópia, md5 conferido)

| Sabotagem | Ficou vermelho |
|---|---|
| SS1: sem o mínimo do motivo | (317b) |
| SS2: o `PATCH` sem a recusa de `cancelado` | (317d) |
| SS3: a recusa ignora o status gravado (recusa reescrever o cancelado) | (317d) |
| SS4: `UPDATE` sem `AND status <> 'cancelado'` e sem conferir `changes` | (317c) (a corrida dá 200/200) |
| SS5: não grava `cancelado_por_nome` | (317a) |
| SS6: cancelar solta a cotação | (317f) |
| SS7: recusa com recebimento | (317e) |
| SS8: trilha com outra ação | (317a) |
| CS1: janela sem o mínimo do motivo | (317a) |
| CS2: **Cancelar** também no cancelado | (317c) |
| CS3: select sempre com *Cancelado* | (317d) |
| CS4: recusa do servidor fecha a janela | (317b) |
| CS5: lixeira de volta na lista | (h2) |
| CS6: motivo errado na lista | (317c) |

md5 depois do restauro (iguais aos de antes): `pedidoCompraService.js` `7d39ccd1f868da969079c89edeaf798e`, `CancelarPedidoModal.js`
`c77f4fa8d9b6d340f9b45bbf1704e5ad`, `Compras.js` `8e013b6c8109c5e7c8942b84b8fd09a6`, `PedidoCompraForm.js` `1dec9ffa5391c6aa425d139c874f7309`.
Não sabotado: as colunas em `ALTERS_PEDIDOS_COMPRA` (o harness usa o stub; a prova é o primeiro boot acima).

### Limites conhecidos

- O documento impresso do pedido cancelado sai como antes, sem o motivo.
- A cotação de um pedido cancelado não gera outro pedido (fica presa a ele); comprar de novo = **Novo Pedido**.
- Desfazer o cancelamento (outro status) deixa os campos do cancelamento gravados; a tela só os mostra com o status *cancelado*.

## Próxima tarefa detalhada — item 11 da estimativa: numeração só com números (2h)

Pedido do Compras (03/12): *"O pedido passa a ter número sequencial (000001, 000002…), continuando dos pedidos que já existem, sem
repetir."* RN-PC.11 da spec: *"número sequencial de 6 dígitos, único; os existentes recebem número pela ordem de criação; o código antigo
fica guardado e a busca o acha."*

- **Hoje (medido 10/12):** `numero TEXT UNIQUE` em `pedidos_compra`; `gerarNumeroDocumento` (`services/almoxarifado/numeroDoc.js` ~100) faz
  `PC-` + carimbo de tempo + 8 aleatórios em base 36; `inserirComNumeroUnico` (~127) retenta com número novo na colisão do `UNIQUE` — e é
  **compartilhado** com os outros documentos (REQ etc.), então não pode mudar para todos; a chamada do pedido é
  `pedidoCompraService.criarPedido` (~815, `inserirComNumeroUnico(db, 'PC', …)`). O recebimento (`receiptService`, `returnService`,
  `receiptNotificationService`), as buscas (`routes/compras.js` lista por `p.numero LIKE`) e o documento impresso usam `numero`.
- **Desenho proposto (B125):** coluna nova `numero_seq INTEGER UNIQUE` (ALTER no callback do CREATE + stub do harness), preenchida para os
  existentes pela ordem `created_at, id` (backfill idempotente, só onde `numero_seq IS NULL`); o pedido novo pega `MAX(numero_seq)+1` dentro
  do mesmo `INSERT` (`(SELECT COALESCE(MAX(numero_seq),0)+1 …)`) com retry na colisão do `UNIQUE` (o `inserirComNumeroUnico` serve de molde, não
  de chamada); exibir 6 dígitos (`000123`) na lista, no formulário, no documento e no recebimento; `numero` antigo continua gravado e a busca
  acha pelos dois. Decidir: o `numero` dos pedidos novos passa a ser o próprio `000124` (um campo só para o resto do sistema) ou continua
  `PC-…` escondido.
- **Pontos de atenção:** importação por planilha e cotação → pedido chamam `criarPedido` (pegam o número pelo mesmo caminho); o primeiro
  boot (`coordenadaGuardadaMigracao`) tem de ficar limpo; corrida de dois pedidos ao mesmo tempo (teste com `Promise.all`).
- **Testes:** servidor pela rota real (criar dois → 000001/000002 seguidos; backfill pela ordem de criação; busca pelo número antigo e pelo
  novo; corrida), cliente (lista e formulário mostram 6 dígitos), controle positivo.
