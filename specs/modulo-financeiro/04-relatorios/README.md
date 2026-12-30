# 04 — Relatórios do Financeiro

> **Status:** 🟢 entregue em 21/12/2026 (Etapa 373, `f26f8a3f` servidor e `fc8f3376` tela; Etapa 380, `e4754413`: o relatório pelo dia do pagamento).
> 🟢 desde a **Etapa 387** (29/12/2026): clique na tela feito — relatório de contas por vencimento, exportação, *Pagamentos do período* e
> *Exportar Relatório* do painel passaram. Nenhuma decisão pendente. Duas observações sem falha (o gráfico do painel soma a receber vencido; o grupo
> *Vencidas* soma o valor e o cartão soma o que falta) estão no plano da 387.

A tela **Relatórios** e o botão **Exportar Relatório** do painel diziam "em desenvolvimento".

## Regras

- **RN-F2.09** Agrupado por vencimento, a partir do hoje de Brasília: *Vencidas*, até 7 dias (hoje entra), 8 a 30, 31 a 60, depois de 60, sem data;
  as pagas (ou recebidas) e as canceladas, quando pedidas, têm grupo próprio.
- **RN-F2.10** Agrupado por fornecedor (ou cliente) ou por categoria: pelo nome escrito na conta, sem diferença entre maiúscula e minúscula; o maior
  total primeiro e o *Sem …* no fim.
- **RN-F2.11** Situação: em aberto (padrão), vencidas, a vencer, pagas/recebidas, canceladas, todas menos as canceladas. O período é pelo
  **vencimento**, com as duas pontas; com período, a conta sem vencimento fica de fora. *Vencida* segue o painel: conta a parcial (B1836).
- **RN-F2.12** Totais somados em centavos. A planilha leva o que está na tela: aba *Resumo* (grupos e TOTAL) e aba *Contas*.
  *(Desde a Etapa 378, B1898: `vencidas` e `a_vencer` somam o que falta; novos `pago`, `valor_pago` e `falta`; a aba *Contas* ganha pago, juros/multa,
  desconto, total pago e falta, e o *Resumo* termina com *Falta* e *Total pago*.)*
- **RN-F4.01 a F4.06** (Etapa 380) O relatório pelo **dia do pagamento**: *Pagamentos do período* e *Recebimentos do período*. Cada pagamento da baixa em
  parte no dia dele; a conta quitada antes da Etapa 378 vale um pagamento do valor todo no dia da baixa (sem a data, no vencimento — B1894); a conta em
  aberto sem pagamento não entra. Período obrigatório, as duas pontas; agrupa por dia (padrão), pessoa ou categoria. Desfazer um pagamento o tira do
  relatório, também de mês fechado (B1912). Detalhe e frases: plano `docs/superpowers/plans/2026-12-21-crm-etapa380-continuacoes-2.md`.
- **RN-F2.13** Painel: a planilha traz os números do mês escolhido, os meses do ano e as despesas por categoria.

## Contrato

`GET /api/financeiro/relatorios/contas-pagar` e `/contas-receber`, com `?agrupar=pessoa|vencimento|categoria`,
`&situacao=aberto|vencidas|a_vencer|baixadas|canceladas|todas`, `&de` e `&ate` (AAAA-MM-DD). Resposta: `{ hoje, situacao, agrupar, de, ate, totais,
grupos: [{ nome, quantidade, total, contas }] }`.

`GET /api/financeiro/relatorios/pagamentos-pagar` e `/pagamentos-receber` (Etapa 380), com `?de&ate` (obrigatórios) e `?agrupar=dia|pessoa|categoria`.
Resposta: `{ hoje, agrupar, de, ate, totais: { quantidade, principal, juros, desconto, valor_pago }, grupos: [{ nome, quantidade, total, pagamentos: [{ id,
conta_id, dia, descricao, pessoa, categoria, principal, juros, desconto, valor_pago, antiga }] }] }`. Recusas 400: *"Informe o período: a data inicial e a data
final."*, *"Data inicial inválida."*, *"A data inicial não pode ser depois da final."*, *"Agrupamento inválido."*. Motor: `server/services/financeiro/relatorio.js`; planilhas: `client/src/components/financeiro/planilhas.js`.

## Checklist

- [x] Relatório no servidor — `f26f8a3f`
- [x] Tela, planilhas e o botão do painel — `fc8f3376`
- [x] Período pela data do pagamento — `e4754413` (Etapa 380), como relatório próprio (*Pagamentos do período*): o de contas continua pelo vencimento
  (B1836). *(Esta linha dizia "não feito: o combinado foi o vencimento"; a data de cada pagamento só existiu com a Etapa 378.)*
- [ ] PDF ou impressão — não pedido
