# 03 — Baixa parcial: pagamentos por conta, juros/multa e desconto

> **Status:** 🟢 entregue em 21/12/2026 (Etapa 378, `e4603974` servidor e `d2e07d32` tela); clique na tela feito na **Etapa 387** (29/12/2026): os passos
> 1 a 7 da 378, o 1 e o 2 da 383 e o 3 da 385 (duas abas) passaram. O que resta é só a resposta à **B1834** (a baixa lança no fluxo de caixa?).

A conta só aceitava a baixa do valor todo (B1828). Agora cada conta a pagar ou a receber tem os seus **pagamentos** (ou recebimentos), cada um com data,
valor (o principal), juros ou multa, desconto, quem lançou e quando. Decisões: **B1893** a **B1899** em `docs/almoxarifado-novidades-por-etapa.md`.

## Regras

- **RN-F3.01** A situação sai da soma do principal: sem pagamento, *pendente*; soma menor que o valor, *parcial*; soma igual ao valor, *pago*/*recebido*,
  com `data_pagamento`/`data_recebimento` = a data do último pagamento (na parcial, vazia). A lista e o detalhe trazem `pago`, `juros`, `desconto`,
  `valor_pago`, `falta` e `pagamentos_qtd`.
- **RN-F3.02** Sem `valor`, o pagamento é do que falta (a baixa total de antes vira um pagamento do restante).
- **RN-F3.03** O valor é maior que zero, até duas casas, e não passa do que falta (*"O valor passa do que falta pagar: R$ 600,00."*, 409).
- **RN-F3.04** Juros/multa e desconto opcionais, de zero para cima, até duas casas; o desconto não passa de valor + juros. Valor pago de fato =
  principal + juros − desconto; o principal é o que abate a conta.
- **RN-F3.05** Somas em **centavos inteiros** (`financeiro_pagamentos.*_centavos`): 0,10 + 0,20 quita a conta de 0,30.
- **RN-F3.06** Dois pagamentos ao mesmo tempo: a soma é conferida no próprio `INSERT … SELECT … WHERE soma + novo <= valor` (sem transação); o segundo
  que estouraria é recusado com o que falta relido.
- **RN-F3.07** Data obrigatória e não futura (dia de Brasília); data de um mês anterior vale.
- **RN-F3.08** Com **qualquer** pagamento: valor e vencimento não mudam e a conta não se exclui (B1825 enquanto houver pagamento, **B1896**), conferido também
  no `WHERE` do UPDATE/DELETE (`NOT EXISTS` de pagamento).
- **RN-F3.09** Desfazer: qualquer pagamento (`DELETE …/pagamentos/:pid`) ou o último (`POST …/desfazer-baixa`); a situação é refeita pelos que ficaram.
  Pagamento de outra conta ou já desfeito: 404 *"Este pagamento não existe mais nesta conta. Atualize a lista."*.
- **RN-385.03** O `desfazer-baixa` recebe `ultimo_pagamento_id` (o último que a lista mostrava; `null` = a lista não via nenhum) e, se outro entrou
  depois, recusa com 409 *"Esta conta recebeu outro pagamento depois que a lista foi aberta. Atualize a lista e confira qual desfazer."* (o `DELETE`
  confere também, com `NOT EXISTS` de um mais novo). Sem a chave no corpo, desfaz o último, como antes. A lista traz `ultimo_pagamento_id`. O id `0`
  não é "o último": 404.
- **RN-F3.10** A conta quitada antes da Etapa 378 (sem linha de pagamento) vale como **um** pagamento do valor todo na data da baixa (sem a data, no
  vencimento) — lido nos dois formatos, nada gravado (**B1894**). O **Desfazer baixa** a devolve a *pendente*, como antes.
- **RN-F3.11** A parcial com vencimento passado é *vencido* na lista (**B1897**, muda a B1771); cancelada não recebe pagamento e não deve nada (`falta` 0).
- **RN-F3.12** Todas as portas exigem o módulo Financeiro.
- **RN-F3.13** A conta da nota fiscal recebe pagamento em parte; valor e fornecedor continuam travados (RN-F1.08).
- **Painel (B1895):** receita, despesas, gráfico e categorias somam o **valor pago de fato** de cada pagamento, no mês da data dele; *em aberto* é o que falta.
- **Relatório (B1898):** cada conta traz `pago`, `juros`, `desconto`, `valor_pago`, `falta`; `totais.vencidas`/`a_vencer` somam o que falta; `total`, o subtotal
  e `baixadas` continuam pelo valor; novos `totais.pago`, `valor_pago` e `falta` (sem as canceladas).

## Contrato

`:lista` = `contas-pagar` ou `contas-receber`. Tudo sob `/api/financeiro`.

| Porta | Corpo | Resposta |
|---|---|---|
| `POST /:lista/:id/baixa` | `data`, `valor?` (principal; sem ele, o que falta), `juros?`, `desconto?`, `updated_at?` | a conta (com `pagamentos`) e `pagamento` (o lançado) |
| `POST /:lista/:id/desfazer-baixa` | `ultimo_pagamento_id?` (Etapa 385) | a conta, sem o último pagamento; 409 se entrou outro depois |
| `DELETE /:lista/:id/pagamentos/:pagamentoId` | | a conta, sem aquele pagamento |
| `GET /:lista/:id` | | a conta, com `pagamentos: [{ id, data, principal, juros, desconto, valor_pago, usuario_nome, created_at }]` |

Recusas e frases em `server/services/financeiro/contas.js` (`M`). Tabela: `financeiro_pagamentos` (criada por `services/financeiro/pagamentos.js`,
idempotente). Registro na aba **Logs**: *"… : pagamento de R$ 400,00 em 01/12/2026; falta R$ 600,00."*, com juros e desconto quando houver.

## Checklist

- [x] Pagamentos por conta, situação pela soma, conferência no INSERT, desfazer qualquer um ou o último — `e4603974`
- [x] Juros/multa e desconto; valor pago de fato — `e4603974`
- [x] Painel e relatório pelo que entrou de fato no mês de cada pagamento; em aberto e vencidas pelo que falta — `e4603974`
- [x] A conta paga antes da etapa lida como um pagamento (sem migração) — `e4603974`
- [x] Tela: janela com valor, juros, desconto, total e os pagamentos com Desfazer; *falta* na lista; cartões; planilhas; formulário travado — `d2e07d32`
- [x] Teste de integração parcial → painel → relatório → desfazer — `e4603974` (`financeiroBaixaParcial.api.test.js`)
- [x] Desfazer baixa pelo pagamento que a lista mostrava — `123e11ed` (Etapa 385)
- [ ] Lançar o pagamento no fluxo de caixa ou no saldo do banco — não lança, de propósito, até a resposta à **B1834**
- [ ] Pagamento só de juros ou multa (sem principal), anexo do comprovante — não pedidos
- [ ] A conta que já era *parcial* antes da etapa: o quanto foi pago não existe no banco; conta como nada pago (**B1894**)
