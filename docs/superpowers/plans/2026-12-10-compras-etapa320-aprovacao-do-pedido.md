# Etapa 320 (Compras) — aprovação do pedido de compra só por quem aprova

> **Status:** ✅ entregue em 10/12/2026 — código e testes `3519425d`. Item 13 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (2h).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.13, nova). Letra B: **B127**; pergunta **D-320** em
> `docs/compras-novidades-por-etapa.md`.

Pedido do Compras (03/12/2026): *"Só quem tiver a autorização aprova o pedido. Pedido recusado volta para correção."* Fluxo do cliente:
01 criação pelo Compras; 02 rascunho, prévia e conferência; 03 envio para aprovação do responsável autorizado; 04 não aprovado → volta
para correção, aprovado → emissão definitiva; 05 envio ao fornecedor; 06 recebimento parcial ou total. Segue a próxima tarefa detalhada do
plano da Etapa 319.

## Medido antes (10/12/2026)

- `status` tem 7 valores (`STATUS_PEDIDO_COMPRA`); qualquer usuário com o módulo Compras punha `aprovado`/`rejeitado` pelo select do
  formulário (`POST`/`PUT`) e pelo `PATCH /api/compras/pedidos/:id/status`. Nenhum `requirePermission` nas rotas de pedido (B101).
- Régua de "quem pode" que o Compras já tem: `cadastroDeMaterial.pode` = `isModuleAdmin(user, 'compras') || isSystemAdmin(user)`
  (`isModuleAdmin` aceita o superadmin e `admin_modulos` em array ou texto JSON; `isSystemAdmin` = superadmin ou `role` admin).
  `minhasPermissoes` já é lido pelo formulário do pedido (`criar_material`, Etapa 315).
- Portas automáticas: `gerarPedidoDaCotacao` e `importarPedidos` chamam `criarPedido` **sem** `status` (nasce `pendente`); o recebimento
  grava `recebido` com `UPDATE` próprio (`receiptService`), fora de `criarPedido`/`atualizarPedido`/`alterarStatusPedido`.
- Testes que punham `aprovado`/`rejeitado`: quase todos com superadmin (passam). Medido rodando os 84 arquivos que citam o pedido: **um**
  vermelho — `comprasPedidoAtrasoIntegracao` (E.9c) chamava `alterarStatusPedido(db, id, 'rejeitado')` **sem usuário**.
- O documento do pedido (prévia e PDF) já mostra *Situação: ⟨rótulo do status⟩*.

## Desenho (o menor reversível — B127)

- **Servidor:** `services/compras/aprovacaoDoPedido.js` — `podeAprovarPedido(user)` (a régua do cadastro), `assertSoQuemAprova(user,
  novo, atual)` (403 só quando **muda** para `aprovado`/`rejeitado` e o usuário não passa) e a literal `SO_QUEM_APROVA`. Chamada em
  `criarPedido` (antes de qualquer escrita), `alterarStatusPedido` e `atualizarPedido` (logo depois de `assertNaoCancelaSemMotivo`, o
  molde). `minhasPermissoes` devolve `acoes.aprovar_pedido` (fora de `ACOES_DO_CADASTRO`). `historicoDoPedido.rotuloDaLinha`: *Pedido
  aprovado*/*Pedido rejeitado* para `EDICAO` (chave `Status`) e `STATUS_MANUAL_ALTERADO` (chave `status`).
- **Tela:** `PedidoCompraForm.js` — `podeAprovar` (de `minhas-permissoes`, `null` = falha aberta) e `statusGravado`; o select esconde
  *Aprovado*/*Rejeitado* quando `podeAprovar === false`, menos o status gravado; aviso `aviso-so-quem-aprova`; faixa `aviso-rejeitado` no
  pedido gravado como rejeitado.
- **Escolhido:** as portas que já gravam status; reescrever o gravado passa; sair do aprovado/rejeitado passa; motivo da recusa em
  *Observações* (o histórico da 319 já o registra).
- **Descartado:** rotas `POST /:id/aprovar` e `/rejeitar { motivo }` com botões (o desenho sugerido na 319 — maior, e o select é o gesto
  da tela); motivo obrigatório; editar o aprovado devolvê-lo a `pendente` (D-320); marca d'água "não aprovado" na prévia/PDF (a *Situação*
  já aparece; o template tem invariantes de paginação); obrigar a passar pela aprovação antes de *Enviado*.

## Regras

- **RN-320.01 (quem aprova):** mudar para `aprovado` ou `rejeitado` pelo `POST`, `PUT` ou `PATCH /status` exige `podeAprovarPedido`
  (`admin_modulos` com `compras`, superadmin, role admin). Senão → **403** *"Só quem aprova pedidos de compra (administrador do Compras)
  pode aprovar ou recusar."*, nada gravado (nem cabeçalho, nem linhas, nem trilha). Serviço chamado sem usuário também recusa.
- **RN-320.02 (o que passa):** reescrever o status gravado (o formulário do aprovado manda `aprovado`), sair de `aprovado`/`rejeitado` para
  outro status (o rejeitado volta a `pendente` = "volta para correção"), e todos os outros status, como antes.
- **RN-320.03 (tela):** `GET /api/compras/materiais/aux/minhas-permissoes` → `acoes.aprovar_pedido`. Quem não aprova não vê *Aprovado*/
  *Rejeitado* no select (a não ser o gravado) e vê *"Aprovar ou rejeitar é só para quem aprova pedidos de compra (administrador do
  Compras)."*; falha da consulta mostra tudo. Pedido gravado `rejeitado` abre com *"Pedido rejeitado — corrija o que for preciso e volte o
  status para Pendente para pedir nova aprovação."*
- **RN-320.04 (histórico):** a linha que põe `aprovado`/`rejeitado` se chama *Pedido aprovado*/*Pedido rejeitado*, com quem e quando.
- **RN-320.05 (portas automáticas):** cotação → pedido e importação nascem `pendente` (o `status` da planilha não é lido); o recebimento
  fecha o pedido aprovado em `recebido` sem passar pela régua.

## Tasks

- [x] `aprovacaoDoPedido.js`, as três chamadas no serviço, `aprovar_pedido` em `minhasPermissoes`, rótulos do histórico — `3519425d`.
- [x] Tela: select, aviso de quem aprova e faixa do rejeitado em `PedidoCompraForm.js` — `3519425d`.
- [x] Testes: `server/tests/api/comprasPedidoAprovacao.api.test.js` (8 cenários, (320a) a (320h)); `aprovar_pedido` nos três testes de
  `minhas-permissoes` (`comprasCadastroMaterial`, `comprasAdminCadastraMaterial`, `cadastroSoNoCompras`); `comprasPedidoAtrasoIntegracao`
  (E.9c) passa o usuário ao rejeitar pelo serviço; cliente `PedidoCompraForm.test.js` (320a) a (320d) — `3519425d`.
- [x] Documentação: novidades (seção 320, B127, D-320, topo), manual 14b.3 (linha da recusa), 14b.4c (rótulos), 14b.4d (nova), 14b.8;
  specs (feature: status, linha Aprovação, RN-PC.13, decisão 13; mapa: linha 25 → itens 14 a 19, linha 35 nova).

## Verificação (10/12/2026, medida; suítes completas não rodadas — máquina com pouca memória)

| Comando | Resultado |
|---|---|
| `node tests/api/comprasPedidoAprovacao.api.test.js` | 8/8 |
| Todos os `tests/api/*.api.test.js` que citam `/api/compras/pedidos`, `pedidoCompraService`, `historicoDoPedido` ou `minhas-permissoes` (84 arquivos, em laço) | 83 com saída 0; `comprasPedidoAtrasoIntegracao` 8/9 → adaptado (usuário no serviço) → 9/9 |
| `comprasCadastroMaterial` / `comprasAdminCadastraMaterial` / `cadastroSoNoCompras` (com `aprovar_pedido`) | 12/12, 7/7, 19/19 |
| `coordenadaGuardadaMigracao` (sem schema novo; rodado assim mesmo) | 6/6 |
| Jest `PedidoCompraForm` + `HistoricoDoPedido` | 2 suítes, 100/100 |
| Jest `--maxWorkers=2 --testPathPattern="PedidoCompraForm\|HistoricoDoPedido\|NovoMaterial\|NovaOs\|Compras.test\|Compras.fornecedores\|compras/"` | 19 suítes, 341/341 |
| `CI=true npx react-scripts build` | compilou |

### Controle positivo (sabotagem; cópias do servidor e do cliente em pastas separadas, restauro por cópia, md5 conferido)

| Sabotagem | Ficou vermelho |
|---|---|
| SS1: `criarPedido` sem `assertSoQuemAprova` | (320c) |
| SS2: `alterarStatusPedido` sem a guarda | (320d) (320e) |
| SS3: `atualizarPedido` sem a guarda | (320d) |
| SS4: reescrever o mesmo status também recusa | (320e) |
| SS5: régua só com o admin do sistema (sem `admin_modulos`) | (320a) (320b) (320e) (320f) (320h) |
| SS6: todo mundo aprova | (320c) (320d) (320e) (320f) |
| SS7: `rejeitado` fora da régua | (320c) (320d) |
| SS8: rótulo do `PUT` volta a *Pedido alterado* | (320a) |
| SS9: rótulo do `PATCH` volta a *Status alterado* | (320a) |
| SS10: `minhasPermissoes` sem `aprovar_pedido` | (320f) |
| CS1: select sem o filtro | (320a) (320b) (320d) |
| CS2: o status gravado também some | (320b) (320d) |
| CS3: falha fechada (`podeAprovar === true`) | (320c) |
| CS4: sem a faixa do rejeitado | (320d) |

md5 depois do restauro (iguais aos de antes): `pedidoCompraService.js` `948c5ad994e7239dac52e2fe9f65a573`, `aprovacaoDoPedido.js`
`20c3d35b5db7bafd56e656701a558ef2`, `historicoDoPedido.js` (servidor) `e94173baa2ba3c4408793de2be2b6069`, `cadastroDeMaterial.js`
`e6e60b8513bb8f6f16206066314c5d56`, `PedidoCompraForm.js` `2305797487c55cb05ab4fa76157a4912`.

(320g) e (320h) — cotação, importação e recebimento automático — são guardas de regressão (provam que a régua **não** os alcança); não
há sabotagem que os isole sem mudar outra regra.

### Limites conhecidos

- Quem aprova é provisório (D-320). Trocar é mudar `podeAprovarPedido`.
- Editar o pedido aprovado (preço, quantidade) não pede nova aprovação; o pedido pode ir de *Pendente* a *Enviado* sem aprovação (D-320).
- Pedidos aprovados antes desta etapa continuam aprovados.
- Não há botão próprio de aprovar/recusar nem motivo obrigatório; o motivo vai em *Observações*.

## Próxima tarefa detalhada — item 14 da estimativa: rascunho salvo sozinho (1h30)

Pedido do Compras (03/12): *"O pedido em preenchimento fica guardado enquanto se digita e volta se a tela for fechada sem querer."*

- **Hoje (medido 10/12):** `PedidoCompraForm.js` guarda tudo em `useState` (fornecedor, OS, datas, status, observações, condições,
  encargos, itens); fechar a aba ou navegar perde o que foi digitado. Não há rascunho no servidor nem no navegador.
- **Desenho proposto (sem servidor):** só para pedido **novo** (`/compras/pedidos/novo`); a edição já tem o pedido gravado. Guardar no
  `localStorage` com chave por usuário (`rascunho-pedido-compra:<id do usuário>` — o usuário vem do contexto de autenticação do cliente)
  um JSON `{ versao: 1, salvo_em, fornecedorId, osId, dataPedido, previsaoEntrega, status, observacoes, condicoes, encargos, itens }`, com
  `debounce` (~1 s) a cada mudança; ao abrir *Novo Pedido* com rascunho, perguntar na própria tela (faixa com **Continuar rascunho** e
  **Descartar**), nunca restaurar calado; apagar no **Salvar pedido** bem-sucedido e no **Descartar**. Todo acesso ao `localStorage` em
  `try/catch` (navegador privado ou cheio = sem rascunho, a tela segue). Itens restaurados têm de ser os mesmos objetos que a tela monta ao
  escolher material (código, descrição, unidade, ncm), para o salvar não mandar item sem `material_id`.
- **Pontos de atenção:** o `status` restaurado não pode trazer *Aprovado*/*Rejeitado* para quem não aprova (a régua da 320 recusaria —
  filtrar pelo `podeAprovar` ou não guardar o status); OS e fornecedor do rascunho podem ter ficado inativos/fechados (o servidor recusa com
  a literal de sempre — não validar de novo na tela); o rascunho é por navegador, não segue o usuário para outra máquina (dizer no manual).
- **Testes:** só cliente (Jest): digitar → `localStorage` gravado (com fake timers); reabrir → faixa → **Continuar** repõe os campos e os
  itens; **Descartar** limpa; salvar com sucesso limpa; erro de `localStorage` não derruba a tela; outro usuário não vê o rascunho do
  primeiro; controle positivo.
