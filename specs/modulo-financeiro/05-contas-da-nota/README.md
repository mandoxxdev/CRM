# 05 — Vencimento e parcelas da conta que nasce da nota

> **Status:** 🟢 entregue em 21/12/2026 (Etapa 373, `0a935f7b`, `1e9b00f5`); clique na tela feito na **Etapa 387** (29/12/2026): a nota 30/60/90 virou
> três parcelas contadas da emissão, e a nota "Boleto" virou uma conta no dia da entrada com o aviso para conferir. O que resta é só a resposta à
> **B1832**.

Processar a nota no Recebimento lançava uma conta só, com o vencimento no dia da entrada: no dia seguinte ela já aparecia vencida.

## Regras

- **RN-F2.01** A condição de pagamento do pedido é texto livre; o reconhecedor aceita só formas claras: `28 DDL`, `45 D.D.L.`, `30 dias`,
  `28/56 DDL`, `30, 60 e 90 dias`, `30/60/90`, `Boleto 28 DDL`, `À vista`. Sem a unidade, só com barra e quando não se lê como data (`10/12`,
  `12/26` ficam de fora). Não viram data: `30`, `Boleto`, `PIX`, `3x`, `30 dias da entrega`, qualquer desconto ou entrada, mais de 365 dias, mais
  de 24 parcelas, ou parcelas fora de ordem.
- **RN-F2.02** Os dias contam da **emissão** da nota; *à vista* vence no dia da **entrada** (B1832).
- **RN-F2.03** Uma conta por parcela, *(1/3)* na descrição; a sobra dos centavos vai na última; a soma é sempre o valor da nota.
- **RN-F2.04** Sem pedido, pedido sem condição, condição não reconhecida, ou emissão depois da entrada: uma conta no dia da entrada, com
  *Conferir o vencimento* na observação e o aviso na tela (B1833).
- **RN-F2.05** As parcelas entram juntas ou nenhuma entra, e ficam ligadas ao recebimento. Se o processamento cair depois delas, repetir encontra as
  mesmas. As contas antigas não mudam.

## Contrato

`POST /api/almoxarifado/recebimentos/:id/processar`: `contas_pagar_id` continua (a primeira parcela). Só quando há o que dizer: `contas_pagar`
(`[{ id, valor, data_vencimento }]`, com mais de uma) e `aviso_vencimento` (o texto). `GET /recebimentos/:id` ganha `contas_pagar_quantidade` quando há
mais de uma. Coluna nova: `contas_pagar.recebimento_id`. Código: `server/services/financeiro/condicaoPagamento.js` e `contasDaNota.js`.

## Checklist

- [x] Reconhecedor, parcelas, ligação e aviso — `0a935f7b`; `12/26` fora do reconhecedor — `1e9b00f5`
- [ ] Estornar a nota cancelar as contas — não muda: quem relança avisa o Financeiro (manual, 21e)
- [ ] Usar os vencimentos escritos na própria nota (o arquivo XML) — não pedido
