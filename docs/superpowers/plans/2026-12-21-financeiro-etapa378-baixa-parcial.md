# Financeiro — Etapa 378: baixa em parte, juros/multa e desconto (plano e fechamento)

> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-21_baixa-parcial-e-continuacoes.txt` (itens 1 e 2). Spec: `specs/modulo-financeiro/03-baixa-parcial/README.md`.
> A mesma etapa levou as continuações do Compras (plano da 375), da Frota (plano da 376) e do Almoxarifado (plano da 377), cada uma registrada no seu plano.

## Regras de negócio

RN-F3.01 a RN-F3.13 na spec (situação pela soma do principal; sem valor = o que falta; não passa do que falta; juros/multa e desconto; centavos inteiros;
dois pagamentos juntos; data não futura; travas enquanto houver pagamento; desfazer qualquer um ou o último; a conta paga antes vale como um pagamento;
parcial vencida; portão do módulo; conta da nota). Painel (B1895) e relatório (B1898) na mesma spec. Decisões **B1893** a **B1899**.

## Contratos

Na spec, seção *Contrato*. Mensagens literais em `server/services/financeiro/contas.js` (`M`) e, com o cenário, na seção da Etapa 378 de
`docs/almoxarifado-novidades-por-etapa.md`.

## Tasks

- [x] **T1 (tronco)** — tabela `financeiro_pagamentos` (criada no serviço), resumo por conta, `INSERT … SELECT` com a soma no `WHERE`, recálculo da situação,
  desfazer, travas com `NOT EXISTS`, conta antiga lida sem migração, painel e relatório pelos pagamentos, parcial vencida — `e4603974`
- [x] **T2 (galho)** — tela: janela com valor/juros/desconto/total e os pagamentos com Desfazer; *falta* na lista; cartões; planilhas; formulário e exclusão
  travados na parcial — `d2e07d32`
- [x] **T3 (integração)** — `financeiroBaixaParcial.api.test.js`, cenário *parcial → painel → relatório → desfazer* nas duas listas — `e4603974`
- [x] Testes que mudaram de propósito: `financeiroContasVencidas` (a parcial atrasada passa a *vencido*, B1897 muda a B1771), `financeiroCaixaERelatorios`
  (os totais ganham `pago`, `valor_pago`, `falta`), `financeiroContasEBaixa` (o gancho da corrida pega também o `INSERT` do pagamento), e na tela
  `FinanceiroCaixaERelatorios.test.js` (a planilha do relatório ganha as colunas novas).

**Divergências do previsto.** A estimativa deixava aberto "pagamento sintético ou o painel lê os dois": ficou o painel lendo os dois (B1894). "Desfazer o último
ou qualquer?": qualquer, pela janela; o da lista, o último (B1896). A B1771 foi revertida (a parcial atrasada é *vencido*), porque a estimativa pedia "vencido
continua para pendente e parcial".

## Verificação (rodada, não presumida)

Servidor, um a um: `financeiroBaixaParcial` 28/0, `financeiroContasEBaixa` 31/0, `financeiroContasVencidas` 9/0, `financeiroCaixaERelatorios` 19/0,
`financeiroContasDaNota` 9/0, `vencimentosFrotasFinanceiroNoDiaLocal` 17/0, `buscaSemCaixaNasBuscasRestantes` 10/0. Tela: `FinanceiroBaixaParcial`,
`FinanceiroContasEBaixa`, `FinanceiroCaixaERelatorios`, `FinanceiroContasVencidas` e `Etapa164FrotasFinanceiro` juntos, 75/75. Build com `CI=true`: limpo.
A suíte inteira não foi rodada aqui (fica com o fechamento do André).

**Controle positivo** (cada sabotagem restaurada com md5): sem a soma no `INSERT` → caem os dois RN-F3.06; o painel pelo principal em vez do valor pago → caem
as duas integrações (400 em vez de 410); sem *parcial* na régua do vencido → RN-F3.11 e as integrações; sem o `NOT EXISTS` na edição → os dois RN-F3.08 (o
gancho grava o pagamento entre a leitura e o UPDATE); vencidas do relatório pelo valor → as integrações; sem a conta antiga no resumo → os dois RN-F3.10. Na tela:
sem a recusa de passar do que falta, sem o valor omitido quando é o que falta, sem o *falta* na linha, sem a trava da exclusão e sem a trava do formulário — cada
uma derrubou os dois cenários dela.

## Retro (4 números)

- Rodadas de correção até verde: 1 (os testes antigos que mudaram de propósito, acima; nenhum defeito do código novo).
- Achados de revisão: a revisão própria pegou o espaço não separável do `Intl` nas frases da tela (a recusa da tela tem de ser igual à do servidor).
- Paralelismo: 3 galhos em worktree (Compras, Frota, busca sem acento) junto com o Financeiro; nenhum retrabalho, nenhum conflito no cherry-pick.
- Defeito que escapou: preencher na etapa seguinte.

## Próxima tarefa detalhada (feita na Etapa 380, `e4754413` — plano `2026-12-21-crm-etapa380-continuacoes-2.md`)

**Relatório pelo dia do pagamento: "quanto paguei (ou recebi) em dezembro".** O relatório da 04 é pelo **vencimento** (B1836) e o checklist dela deixou de
fora "Período pela data do pagamento". Agora que cada pagamento tem a data dele, a pergunta do caixa tem resposta exata.

- **Servidor:** `GET /api/financeiro/relatorios/pagamentos-pagar` e `…-receber`, `?de&ate` (obrigatórios, AAAA-MM-DD, as duas pontas; a régua `lerData` de
  `relatorio.js`), `?agrupar=pessoa|categoria|dia`. Fonte: `pagamentosEfetivos(t)` de `services/financeiro/pagamentos.js` (já junta os pagamentos e a conta
  paga antes da 378) — falta trazer `p.id`, `descricao`, a pessoa e juros/desconto separados; para a conta antiga, juros e desconto zero. Totais em centavos:
  principal, juros, desconto, valor pago.
- **Tela:** em **Relatórios**, um terceiro tipo *Pagamentos do período* (ou *Recebimentos*), com a mesma janela de grupos e a planilha (`planilhas.js`).
- **Pontos de atenção:** a conta antiga sem data de baixa cai no vencimento (como o painel) — dizer isso na tela; o desfazer apaga a linha, então o relatório de
  um mês fechado pode mudar (registrar como decisão B); a **B1834** (lançar no fluxo de caixa) continua esperando resposta — se vier "sim", o lançamento nasce
  no `darBaixa` e o desfazer o apaga, no mesmo lugar do `recalcular`.
