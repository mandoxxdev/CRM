# Etapa 319 (Compras) — histórico de alterações do pedido de compra

> **Status:** ✅ entregue em 10/12/2026 — código e testes `257df5cd`. Item 12 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (2h).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.12, nova). Letra B: **B126** em
> `docs/compras-novidades-por-etapa.md`.

Pedido do Compras (03/12/2026): *"Cada pedido mostra o que mudou, quem mudou, a data e a hora."* Segue a próxima tarefa detalhada do plano
da Etapa 318.

## Medido antes (10/12/2026)

- Só `alterarStatusPedido` (troca manual) e `cancelarPedido` (Etapa 317) gravavam trilha em `auditoria_log_almoxarifado`
  (`entidade = 'pedido_compra'`, `STATUS_MANUAL_ALTERADO`); o recebimento grava `STATUS_AUTOMATICO_RECEBIDO`, `RECEBIDO_ESTORNADO` e
  `STATUS_AUTOMATICO_REABERTO`. `criarPedido`, `atualizarPedido` (que apaga e regrava as linhas) e `excluirPedido` não gravavam nada (o
  comentário do `criarPedido` dizia "o core não tem auditoria").
- O vocabulário da Auditoria (`services/almoxarifado/auditLabels.js`) já tem os grupos *Criação* (`CRIACAO`), *Edição* (`EDICAO`) e
  *Exclusão* (`EXCLUSAO`) e o rótulo da entidade `pedido_compra`; o teste de cobertura (`auditLabels.api.test.js`) exige rótulo para todo
  verbo literal.
- `registrarAuditoriaDoAto` (`services/almoxarifado/audit.js`, Etapa 121) é o molde de trilha depois do ato (falha vira `warn`).
- A rota `PUT` não passava `req.user` ao serviço; `DELETE` também não.
- Três arquivos de teste contavam a trilha **inteira** do pedido (fora `STATUS_MANUAL_ALTERADO`) — medido: ficaram vermelhos com a
  trilha nova (`recebimentoFechaPedidoIntegracao` 0/2, `comprasPedidoStatusAutomatico` 8/14, `pedidoReabreNoEstorno` 34/36).

## Desenho (o menor reversível — B126)

- **Servidor:** `services/compras/historicoDoPedido.js` — `fotoDoPedido` (cabeçalho com o fornecedor pelo nome e a OS pelo número, e as
  linhas), `diferencaDoPedido` (cabeçalho em 18 campos e itens casados por material + ordem de aparição), `registrarCriacao`,
  `registrarEdicao`, `registrarExclusao` (por `registrarAuditoriaDoAto`) e `lerHistorico`. `pedidoCompraService`: `criarPedido` chama
  `registrarCriacao` no fim; `atualizarPedido(db, id, dados, user)` fotografa depois das guardas e antes do `UPDATE`, e chama
  `registrarEdicao` depois de `gravarTotais`; `excluirPedido(db, id, user)` fotografa antes do primeiro `DELETE` e chama
  `registrarExclusao` depois do último. Rota `GET /api/compras/pedidos/:id/historico` (gate `authenticateToken +
  checkModulePermission('compras')`), `PUT` e `DELETE` passam `req.user`.
- **Tela:** `client/src/components/compras/HistoricoDoPedido.js` (bloco `<details>` **Histórico de alterações (n)**), montado em
  `PedidoCompraForm.js` só na edição, depois do formulário.
- **Escolhido:** verbos genéricos `CRIACAO`/`EDICAO`/`EXCLUSAO` (rótulos já existentes); diferença gravada **na hora**, com chave e valor
  já em frase (a tela de Auditoria e o painel mostram a mesma coisa).
- **Descartado:** `CRIACAO_PEDIDO`/`EDICAO_PEDIDO`/`EXCLUSAO_PEDIDO` (partiriam o filtro *Criação* da Auditoria); foto inteira e
  diferença na leitura; diferença calculada na tela; reconstruir o histórico antigo.

## Regras

- **RN-319.01 (criar):** `CRIACAO`, `dados_novos = { Número, Fornecedor, Itens, Valor total, Status }`, de quem criou — pela tela, pela
  cotação e pela importação (todas passam por `criarPedido`).
- **RN-319.02 (editar):** `EDICAO` só com o que mudou: `dados_anteriores[campo] = de`, `dados_novos[campo] = para`. Campos: Fornecedor,
  OS, Data do pedido, Previsão de entrega, Status, Observações, as 9 condições, Frete (R$), Desconto (R$), ICMS ST (R$); por item
  (*"Item ⟨código⟩ — campo"*): quantidade, preço unitário, IPI, OS do item, observação, NCM; item novo *"Item ⟨código⟩"* `null →
  "incluído — quantidade …, preço unitário …"`; item tirado `"quantidade …" → "retirado do pedido"`; o mesmo material duas vezes:
  *"(2ª linha)"*. Nada mudou (inclusive só a ordem) → nenhuma linha.
- **RN-319.03 (excluir):** `EXCLUSAO` com o resumo do pedido em `dados_anteriores`.
- **RN-319.04 (não desfaz o ato):** trilha depois da gravação, por `registrarAuditoriaDoAto`; falha da trilha ou da foto → `warn`, a
  resposta segue 201/200 e o ato fica gravado.
- **RN-319.05 (leitura):** `GET /api/compras/pedidos/:id/historico` → 404 *"Pedido de compra não encontrado"* sem pedido; senão
  `[{ id, acao, rotulo, usuario_nome, criado_em, justificativa, mudancas: [{ campo, de, para }] }]`, `ORDER BY id DESC`. Rótulos: *Pedido
  criado*, *Pedido alterado*, *Pedido excluído*, *Status alterado*, *Pedido cancelado* (status cancelado com motivo), *Pedido fechado pelo
  recebimento*, *Pedido reaberto pelo estorno de uma entrada*, *Recebimento estornado*. As chaves cruas `status`, `motivo`,
  `quantidade_recebida` viram *Status* (rótulo), *Motivo*, *Quantidade recebida*; ids internos não saem.
- **RN-319.06 (tela):** bloco recolhível, fechado; título com a contagem; cada linha *"DD/MM/AAAA, HH:MM — rótulo — por ⟨nome⟩"* (hora
  local, `formatarInstanteDoBanco`) e a lista *"campo: de → para"* (*"campo: para"* sem o "de"; *"(vazio)"* no lugar do vazio). Sem linhas:
  *"Nenhuma alteração registrada. O histórico começa a contar a partir desta versão do sistema."*; falha: *"Não foi possível carregar o
  histórico do pedido."*, sem travar o formulário.

## Tasks

- [x] `historicoDoPedido.js`, as três chamadas no serviço, a rota e o `req.user` no `PUT`/`DELETE` — `257df5cd`.
- [x] Tela: `HistoricoDoPedido.js` no formulário de edição — `257df5cd`.
- [x] Testes: `server/tests/api/comprasPedidoHistorico.api.test.js` (7 cenários, (319a) a (319g)); três arquivos passam a ignorar
  `CRIACAO`/`EDICAO`/`EXCLUSAO` na trilha que medem; cliente `HistoricoDoPedido.test.js` ((319a) a (319c)) e a URL do histórico no mock de
  `PedidoCompraForm.test.js` — `257df5cd`.
- [x] Documentação: novidades (seção 319, B126, topo), manual 14b.4c (nova), specs (feature: status, linha Histórico, RN-PC.12; mapa:
  linha 25 → itens 13 a 19, linha 34 nova).

## Verificação (10/12/2026, medida; suítes completas não rodadas — máquina com pouca memória)

| Comando | Resultado |
|---|---|
| `node tests/api/comprasPedidoHistorico.api.test.js` | 7/7 |
| Todos os `tests/api/*.api.test.js` que citam `pedidos_compra`, `/api/compras/pedidos`, `criarPedido`, `gerar-pedido`, `auditLabels` ou `alteracoesDaLinha` + os 14 `auditoria*` + `coordenadaGuardadaMigracao` (99 arquivos) | 96 com saída 0 na primeira rodada (inclui `auditLabels` 14/14, `auditoriaFiltros` 38/38, `comprasPedidoHistorico` 7/7, `coordenadaGuardadaMigracao` 6/6); os 3 que contavam a trilha inteira, depois de adaptados: `recebimentoFechaPedidoIntegracao` 2/2, `comprasPedidoStatusAutomatico` 14/14, `pedidoReabreNoEstorno` 36/36 |
| Jest `--maxWorkers=2 --testPathPattern="PedidoCompraForm\|HistoricoDoPedido\|NovoMaterial\|NovaOs\|Compras.test\|Compras.fornecedores\|compras/"` | 19 suítes, 337/337 |
| `CI=true npx react-scripts build` | compilou |

Sem schema novo (a trilha usa `auditoria_log_almoxarifado`); `coordenadaGuardadaMigracao` rodado assim mesmo (6/6).

### Controle positivo (sabotagem; aplicada sobre a cópia, restauro por cópia, md5 conferido)

| Sabotagem | Ficou vermelho |
|---|---|
| SS1: `criarPedido` sem `registrarCriacao` | (319a) (319b) (319c) (319d) (319e) (319g) |
| SS2: a diferença ignora os itens | (319b) (319c) |
| SS3: grava `EDICAO` mesmo sem mudança | (319c) |
| SS4: compara a foto de depois com ela mesma | (319b) (319c) (319g) |
| SS5: a trilha da edição sem a rede (`registrarAuditoria` direto) | (319g) |
| SS6: histórico da mais antiga para a mais nova | (319b) (319c) (319d) |
| SS7: rota sem `checkModulePermission('compras')` | (319f) |
| SS8: `excluirPedido` sem `registrarExclusao` | (319e) (319g) |
| SS9: as chaves cruas do status sem tradução | (319d) |
| SS10: trilha sem o usuário | (319a) (319b) (319d) (319e) |
| SS11: foto de "antes" tirada depois do `UPDATE` | (319b) (319c) (319g) |
| CS1: a hora lida como local (`new Date(texto)`) | (319a) |
| CS2: frase sem o "de" vira *"campo: → para"* | (319a) (319c) |
| CS3: erro do histórico escondido | (319b) |
| CS4: sem o nome de quem fez | (319a) |

md5 depois do restauro (iguais aos de antes): `historicoDoPedido.js` (servidor) `fe4a0273cc8d7ffda9e9a08bfdf01eb3`,
`pedidoCompraService.js` `6c2318d6c20d3140004282d711b556a5`, `routes/compras.js` `d3d387942a5aff5dbbe113f7706e1d57`,
`HistoricoDoPedido.js` (cliente) `c66b5de4492cc20f032b796709c1e428`.

**Achado do harness:** a primeira rodada guardou as cópias numa pasta só, pelo nome do arquivo — `historicoDoPedido.js` (servidor) e
`HistoricoDoPedido.js` (cliente) são o **mesmo nome** no Windows, e a cópia do cliente sobrescreveu a do servidor (o restauro pôs o
componente React no lugar do serviço). O serviço foi regravado e o md5 voltou ao de antes; o harness passou a guardar servidor e cliente em
pastas separadas e a aplicar a sabotagem numa cópia (um `perl -i` que morre no meio truncava o arquivo).

### Limites conhecidos

- Não há histórico de antes desta etapa (só a troca de status e o cancelamento, que já eram gravados).
- Ordem dos itens, peso, código do fornecedor e o retrato fiscal do fornecedor não entram na diferença.
- O pedido excluído não tem tela: a `EXCLUSAO` aparece só na Auditoria do almoxarifado.
- A foto de antes e o `UPDATE` não são atômicos (o módulo não tem transação): duas edições simultâneas do mesmo pedido podem atribuir a
  mudança de uma à outra no histórico; o pedido gravado não é afetado.

## Próxima tarefa detalhada — item 13 da estimativa: aprovação só por quem tem autorização (2h)

Pedido do Compras (03/12): *"Só quem tiver a autorização aprova o pedido. Pedido recusado volta para correção."* Depende de saber **quem
aprova** (resposta da empresa) — sem ela, o caminho reversível já está escrito na spec (seção Decisões, "Aprovação (13)"): uma ação nova
dada ao administrador do Compras.

- **Hoje (medido 10/12):** não há fluxo de aprovação. `status` tem 7 valores (`STATUS_PEDIDO_COMPRA` em `services/compras/schemas.js`:
  `pendente`, `aprovado`, `rejeitado`, `em_analise`, `enviado`, `recebido`, `cancelado`); qualquer usuário com o módulo Compras põe qualquer
  um (exceto `cancelado`, Etapa 317) pelo select do formulário (`POST`/`PUT`) e pelo `PATCH /api/compras/pedidos/:id/status`. O módulo
  core Compras tem **uma** camada de autorização (gate do módulo; B101 da Etapa 38) — nenhum `requirePermission` nas rotas de pedido.
- **Molde de "quem pode" no Compras:** `services/compras/cadastroDeMaterial.js` — `pode(user, acao)` = `isModuleAdmin(user, 'compras') ||
  isSystemAdmin(user)` (`services/systemPermissions.js`; `admin_modulos` com `'compras'`), `criarPortaCompras` (`base`/`leitura`/escrita)
  e `minhasPermissoes` (a tela esconde o botão antes; o servidor decide). Reusar a mesma régua para "aprovar pedido".
- **Desenho proposto:** `aprovado` (e `rejeitado`) só por quem passa na régua — `POST /api/compras/pedidos/:id/aprovar` e
  `/rejeitar { motivo }` (molde do cancelar da 317: literal própria, `WHERE status` no `UPDATE`, trilha `APROVACAO`/`REJEICAO`, que já
  têm rótulo); as outras portas (`POST`, `PUT`, `PATCH /status`) recusam **mudar** para `aprovado`/`rejeitado` (como fazem com
  `cancelado`, `assertNaoCancelaSemMotivo` é o molde) — reescrever o gravado passa. "Recusado volta para correção": `rejeitado` reabre a
  edição; salvar um pedido rejeitado o devolve a `pendente` (decidir e registrar em B127). Tela: botões **Aprovar**/**Recusar** no formulário
  e/ou na lista só para quem pode (`minhas-permissoes` do Compras ganha a ação); o histórico da 319 já mostra *Aprovação*/*Rejeição* se
  `rotuloDaLinha` ganhar os dois verbos.
- **Pontos de atenção:** pedidos já `aprovado` hoje (feitos sem a regra) ficam como estão; a cotação → pedido e a importação passam por
  `criarPedido` (decidir se podem nascer `aprovado`); o recebimento do almoxarifado não olha `aprovado` hoje (não mudar isso nesta etapa);
  13 arquivos de teste punham `cancelado` pelas portas na 317 — medir quantos põem `aprovado`/`rejeitado` antes de recusar.
- **Testes:** pela rota real — comprador sem a régua → 403 ao aprovar e 400 ao pôr `aprovado` pelo `PUT`/`PATCH`; admin do Compras →
  200 e trilha; rejeitar com motivo → volta para correção; cliente (botões só para quem pode); controle positivo.
