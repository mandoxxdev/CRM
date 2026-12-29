# Etapas 384 e 385 (Compras, Operacional, Produção e Financeiro) — segurança e revisão de dezembro

> Origem: uma revisão de código só de leitura (dezembro), com os itens A1 a A4, B1, B2 (segurança → Etapa 384) e C1 a C5 (revisão → Etapa 385).
> Cada item foi conferido no código antes de mexer; o que estava errado foi pulado e está dito por quê (C4).
> Decisões **B1920** a **B1923** na letra B de `docs/almoxarifado-novidades-por-etapa.md`.
> **Fatia visível:** a coluna *Valor Total* e o campo *Valor por Hora* somem para quem não administra; o *E-mail* do colaborador travado e o **Excluir** só
> para quem administra; as recusas novas.
> Fora de escopo por pedido: Propostas, `Layout.js`, Lista de Preços e os CSS (nenhum CSS foi tocado).

## Regras (RN)

- **RN-384.01 (A1)** Quem criou o pedido de compra não o aprova. `pedidos_compra.criado_por` (ALTER na subida; o `testApp` também). Nas três portas: o `POST`
  já como *aprovado* (`aprovacaoDoPedido.conferirQuemCriou`) e o `PUT`/`PATCH /status`, no `WHERE` do `UPDATE` (`AND (criado_por IS NULL OR criado_por <> ?)`;
  `changes 0` → `recusarAprovacaoDoProprio`, 404 ou 403). 403 *"Você criou este pedido de compra e não pode aprová-lo. Peça a outra pessoa que aprova pedidos
  no Compras."*. Exceção: administrador do sistema. Rejeitar o próprio passa. O pedido sem `criado_por` segue como antes.
- **RN-384.02 (A2)** `GET /api/operacional/horas-extras` tira `valor_hora_extra` e `valor_total` de quem não passa em `administraColaboradores`; a tela
  (`HorasExtras.js`) esconde a coluna e o `HoraExtraForm` (`veValor`) esconde o campo e não manda o valor.
- **RN-384.03 (A4)** `horas_extras.corrigido_por` = quem fez a última correção que mudou algo; o aprovar dele, depois do `conferirVersao`, recebe 403 *"Quem
  corrigiu a hora extra não pode aprová-la. Peça a outro administrador."*. Sem exceção (como a RN-379.05). **B1920.**
- **RN-384.04 (A3)** Colaborador (rotas no `index.js`): e-mail só quem administra grava (`POST`: vazio para os demais; `PUT`: mantém). `PUT` com `SET`
  dinâmico — ausente mantém, vazio limpa. `DELETE` só quem administra (403 *"Só o administrador do sistema ou do Operacional pode excluir um colaborador."*);
  `FOREIGN KEY` → 409 *"Este colaborador tem horas extras, presença ou atividades registradas e não pode ser excluído. Marque-o como inativo."*; outra
  falha → 500 genérico. Tela: e-mail travado com *"Só o administrador do sistema ou do Operacional muda o e-mail do colaborador."* (`SO_ADM_EMAIL`), sem
  **Excluir** para os demais, toast com a frase do servidor.
- **RN-384.05 (B1)** As listas de contas, fluxo de caixa e bancos do Financeiro (`routes/financeiroContas.js`, `falhaDaLista`): 500 com *"Não foi possível
  concluir. Tente novamente; se continuar, avise o administrador do sistema."*; o texto do banco só no log.
- **RN-384.06 (B2)** Finalizar apontamento/parada de outra pessoa: só o perfil `SUPERVISOR` ou `ADMIN_PRODUCAO` (`finalizaDeOutro`); quem abriu finaliza o seu;
  sem `usuario_id`, livre. No `WHERE`: `data_fim IS NULL AND (usuario_id IS NULL OR usuario_id = ?)`. 403 *"Só quem iniciou o apontamento, o supervisor ou o
  administrador da Produção pode finalizá-lo."* / *"Só quem iniciou a parada, o supervisor ou o administrador da Produção pode finalizá-la."*; 400
  *"Apontamento já finalizado"* / *"Parada já finalizada"*. Antes, dois finalizar juntos somavam a quantidade duas vezes na OP. **B1921.**
- **RN-385.01 (C1)** Atividade: situação só `em_andamento`, `concluida`, `cancelada` (vazio = em andamento); outra → 400 *"Escolha a situação da atividade da
  lista (Em andamento, Concluída ou Cancelada)."*. Da concluída/cancelada, mudar a situação → 409 *"Esta atividade já está concluída e não pode mudar de
  situação. Para continuar o trabalho, registre uma nova atividade."* (ou *cancelada*). **B1922.**
- **RN-385.02 (C2)** `HoraExtraForm`: `valor_hora_extra ?? ''` (0 abre 0).
- **RN-385.03 (C3)** `POST …/desfazer-baixa` com `ultimo_pagamento_id` (a lista traz o campo) → 409 *"Esta conta recebeu outro pagamento depois que a lista
  foi aberta. Atualize a lista e confira qual desfazer."* (*recebimento* em Contas a Receber) se entrou outro; o `DELETE` com `NOT EXISTS` de um mais novo.
  Sem a chave, como antes. O id de pagamento da rota é `^[1-9]\d{0,14}$`: `0` → 404.
- **RN-385.04 (C5)** `POST /api/operacional/ordens-servico`: `INSERT … SELECT … WHERE NOT EXISTS (… TRIM(numero_os) = TRIM(?) COLLATE NOCASE)`
  (`numeroDaOs.SO_SE_NAO_REPETIDO`), nos dois `INSERT` (o normal e o da nova tentativa); `changes 0` → a recusa de sempre com o próximo livre. A leitura
  separada (`numeroJaExiste`) saiu.
- **C4 — pulado.** O pedido *rejeitado* liberar a solicitação do setor: a revisão estava errada para esta base — o rejeitado volta para correção (RN-PC.13,
  Etapa 320) e pode ser aprovado de novo; liberar deixaria a solicitação gerar um segundo pedido vivo. Fica como está. **B1923.**

## Tasks

- [x] A1 — `47d5c979` (Seguranca 1)
- [x] A2 — `927f2fc6` (Seguranca 1)
- [x] A4 — `7b4688ca` (Seguranca 1)
- [x] A3 — `4e5a5095` (Seguranca 1)
- [x] B1 — `4ad29b83` (Seguranca 2)
- [x] B2 — `42d4bd94` (Seguranca 2)
- [x] C2 — `27914c88` (Revisao dezembro)
- [x] C1 — `5c15b45f` (Revisao dezembro)
- [x] C3 — `123e11ed` (Revisao dezembro)
- [x] C5 — `9c264721` e `33d63cdf` (Revisao dezembro). **Atenção:** o `9c264721` saiu sem a parte do `server/index.js` (o arquivo foi restaurado por fora
  entre o teste e o commit, por outra sessão no mesmo diretório) e deixava a criação de OS chamando uma função que não existia mais; o `33d63cdf` completa.
- [ ] C4 — pulado, sem código (B1923)
- [x] Documentação — fechamento
- [x] Resto da RN-384.02 — o `POST` de hora extra ignora o valor por hora de quem não administra — `252417d7` (Seguranca 1)
- [x] Resto da RN-384.01 — a tela do pedido tira *Aprovado* de quem criou — `928ea256` (Seguranca 1)

## Testes (rodados um a um, sem a suíte inteira, por pedido)

Servidor: `comprasPedidoAprovacao` 11/0 (3 novos; o (320b) passou a criar o pedido com o SUPER), e os outros do pedido de compra sem falha (`Status` 7,
`Reaprovacao` 14, `Criar` 13, `Historico` 7, `EditarExcluir` 13, `Rotas` 5, `Cancelar` 7, `Cotacao` 13, `Importar` 13, `StatusAutomatico` 14);
`fabricaHoraExtraPresencaAtividade` 24/0; `colaboradorUsuarioDoSistema` 6/0; `financeiroCaixaERelatorios` 20/0, `financeiroContasEBaixa` 31/0,
`financeiroContasVencidas` 9/0, `financeiroBaixaParcial` 30/0, `financeiroRelatorioPagamentos` 11/0; `producaoFinalizarDeOutro` 5/0 (novo),
`respostasVelhasEDiaLocal` 10/0; `atividadeEditadaGuardaOFim` 7/0 (dois casos da Etapa 163 reescritos), `fabricaPeloServidorReal` 6/0;
`comprasPeloServidorReal` 5/0 (rodado de novo com o `index.js` do `33d63cdf`); `osOrigem` 9/0, `osGravaFormularioDetalhado` 13/0, `osEHoraExtraPorQuemPode` 2/0.
Tela: `Etapa374Fabrica` (A2 e C2), `Etapa384Colaboradores` (novo) + `ColaboradorForm` + `Etapa161Fabrica` + `Etapa160Fabrica` 68/68,
`FinanceiroContasEBaixa` + `FinanceiroBaixaParcial` 45/45. Controle positivo em cada regra (a regra desligada, o teste vermelho, restaurado por cópia).
A suíte inteira não foi rodada aqui (pouca memória; quem pediu roda).

## Resto da Etapa 384 — feito (Seguranca 1)

**(1) RN-384.02 no servidor — `252417d7`.** `POST /api/operacional/horas-extras` (`routes/operacionalPessoas.js`): quem não passa em
`administraColaboradores` tem `valor_hora_extra` apagado do corpo antes de `horasExtras.criar` — ignorado, sem 403 (a régua do CPF, do salário e do
e-mail do colaborador). Grava `valor_hora_extra` nulo e `valor_total` 0; quem administra completa no `PUT` (que já era só dele, não mudou). Medido antes: o
colaborador não tem valor de hora extra padrão (só `salario_base`), então não há o que herdar — calcular pelo salário seria regra nova de folha,
descartado. O negativo de quem não administra também não recusa mais (o campo nem é lido).
Testes: `fabricaHoraExtraPresencaAtividade` 25/0 (caso novo: Comum e líder de outro módulo mandam 999 → nulo/0; líder do Operacional e admin → 999/1998; o
ajudante `he()` põe 30,5 direto no banco quando quem lança não administra, e o RN-FB.01 lança com o líder para provar o total pela rota);
`fabricaPeloServidorReal` 6/0 (confere o nulo pelo `index.js` de verdade; o líder manda o valor na correção); `osEHoraExtraPorQuemPode` 2/0,
`colaboradorUsuarioDoSistema` 6/0, `acessoSemPermissao` 6/0. **Controle positivo:** a linha do `delete` trocada por `if (false)` → o caso novo vermelho
(24/1) e o do servidor real vermelho (5/1); restaurado por cópia → 25/0.

**(2) RN-384.01 na tela — `928ea256`.** `PedidoCompraForm.js`: `criouEsteNaoAprova` = usuário logado, não administrador do sistema (`isSystemAdmin` de
`utils/systemPermissions`), status gravado diferente de `aprovado`, e (edição: `criado_por` do `GET /:id` igual ao id logado; novo: sempre). Tira
*Aprovado* do select e mostra `aviso-criou-nao-aprova` (*"Você criou este pedido e não pode aprová-lo. Peça a outra pessoa que aprova pedidos no Compras."*)
quando o `aviso-so-quem-aprova` não está na tela. Pedido sem `criado_por` (antigo) segue como antes. O detalhe já trazia `criado_por` (`SELECT p.*`); o
`comprasPedidoAprovacao` (11/0) ganhou a conferência desse contrato. A lista do Compras (`Compras.js`) não muda status — só filtra —, então não há outro lugar.
Testes: `PedidoCompraForm.test.js` 140/140 (4 novos S1a–S1d; o (320c) passou a abrir o pedido de outra pessoa e o (n) escolhe *Em Análise*, porque
escolhia *Aprovado* num pedido novo); `FornecedorF2` + `UltimoPreco` + `Etapa375Compras` + `ReposicaoAlmoxarifado` 94/94; `Compras` +
`datasDasOsEDasTarefasNoDiaLocal` 60/60. **Controles positivos:** o filtro de *Aprovado* desligado → S1a e S1c vermelhos; a regra sempre ligada → S1b, S1c
e S1d vermelhos; restaurado por cópia → 140/140. O build com `CI=true` não foi rodado (o eslint do arquivo: 0 erros, 1 aviso que já existia na linha do
rascunho).

## Próxima tarefa detalhada

As Etapas 384 e 385 estão fechadas (C4 pulado de propósito, **B1923**). A próxima vem da fila: o cabeçalho de `docs/almoxarifado-guia-etapas-e-testes.md`
("fila da estimativa de 14/12 em andamento") e, se ela estiver vazia, a feature 🔴/🟡 de maior valor no `specs/<modulo>/README.md` do módulo em que se está
trabalhando — medindo antes de prometer (Fase 0 da `desenvolver-etapa`), com a estimativa gravada antes do código.

**Pontos de atenção (valem para a próxima):** outras sessões editam o mesmo diretório ao mesmo tempo (entre os dois commits desta, entrou o `7cbc35b2` de
outra) — conferir `git diff --cached --stat` e commitar com `git commit -- <caminhos>`. A suíte inteira não foi rodada aqui; antes de juntar, rode
`npm run test:api` e o `CI=true npx react-scripts build`.
