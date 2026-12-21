# 04 — Relatórios do Financeiro

> **Status:** 🟡 entregue em 21/12/2026 (Etapa 373, `f26f8a3f` servidor e `fc8f3376` tela). Falta o clique na tela.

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
- **RN-F2.13** Painel: a planilha traz os números do mês escolhido, os meses do ano e as despesas por categoria.

## Contrato

`GET /api/financeiro/relatorios/contas-pagar` e `/contas-receber`, com `?agrupar=pessoa|vencimento|categoria`,
`&situacao=aberto|vencidas|a_vencer|baixadas|canceladas|todas`, `&de` e `&ate` (AAAA-MM-DD). Resposta: `{ hoje, situacao, agrupar, de, ate, totais,
grupos: [{ nome, quantidade, total, contas }] }`. Motor: `server/services/financeiro/relatorio.js`; planilhas: `client/src/components/financeiro/planilhas.js`.

## Checklist

- [x] Relatório no servidor — `f26f8a3f`
- [x] Tela, planilhas e o botão do painel — `fc8f3376`
- [ ] Período pela data do pagamento — não feito: o combinado foi o vencimento (B1836)
- [ ] PDF ou impressão — não pedido
