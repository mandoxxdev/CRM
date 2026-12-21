# Etapa 373 (Financeiro 2) — vencimento da nota, fluxo de caixa e bancos, relatórios

> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-21_financeiro-vencimento-caixa-relatorios.txt`. Specs: `specs/modulo-financeiro/02`, `04` e
> `05` (regras RN-F2.01 a 13 e os contratos). Decisões B1832 a B1837.
> **Fatia visível:** a etapa inteira.

## Fase 0 — medido no código

- `gerarContaPagar` usava a **data de entrada** da nota como vencimento (não o dia do processamento) e ignorava `pedidos_compra.condicao_pagamento`.
- A conta entrava antes do "Processado": se o processamento caísse entre os dois, repetir criava a conta de novo. Já era assim com uma conta só.
- O Financeiro reconhecia a conta de nota por `recebimentos.contas_pagar_id`, que guarda uma só: a 2ª parcela ficaria com o valor editável.
- Cinco testes comparam a resposta do processar por inteiro: as chaves novas só aparecem quando há o que dizer.
- `fluxo_caixa` e `bancos`: nenhuma rota gravava. Exportar Excel no fluxo de caixa gerava um arquivo vazio e sem nome.

## Tasks

- [x] T1 vencimento e parcelas — `0a935f7b`, `1e9b00f5`
- [x] T2 fluxo de caixa e bancos no servidor, listas fora do `index.js` — `f26f8a3f`
- [x] T3 relatório no servidor — `f26f8a3f`
- [x] T4 formulários, tela de Relatórios, planilhas e botão do painel — `fc8f3376`
- [x] T5 integração pela rota: nota com 30/60/90 → três contas → cada uma travada no Financeiro (`financeiroContasDaNota.api.test.js`)
- [x] T6 documentos

## Divergências e achados da revisão própria

- *"12/26"* sem unidade passava como 12 e 26 dias e pode ser dezembro de 2026: com duas partes, a primeira precisa passar de 12 (`1e9b00f5`).
- Ler só a coluna da condição derrubava um teste cujo pedido não a tem: lê a linha inteira. A falha nessa leitura não trava a nota (o material já
  entrou): vira "sem condição", com o aviso.
- Vista a tela de verdade, a tabela do Financeiro só ocupava a largura quando outra tela já tinha sido aberta (o estilo vinha dela): corrigido.
- *Novo Registro* e *Novo Banco* viraram **Novo Lançamento** e **Nova Conta Bancária**: o menu já chama a tela de bancos de outra coisa.

## Verificação

Servidor: `financeiroContasDaNota` 9, `financeiroCaixaERelatorios` 19, `financeiroContasEBaixa` 31, `financeiroContasVencidas` 9,
`vencimentosFrotasFinanceiroNoDiaLocal` 17 (sobe o servidor de verdade), `almoxarifado.test.js` 44, os 21 arquivos que criam `contas_pagar` e os de
portão, busca e log, um a um, sem falha. Tela: `FinanceiroCaixaERelatorios` 20, os do Financeiro e da Etapa 164, os 8 arquivos do Recebimento (70);
build sem aviso. Sabotagens: 10 no servidor e 4 na tela, vermelhas no cenário certo; uma
quinta na tela (carregar a lista também em Relatórios) não derrubou nada porque não muda nada: não há lista para pedir ali. Servidor real em pasta vazia, com a tela aberta sem janela:
lançamento, banco negativo e relatório, no computador e no celular. **A suíte inteira não foi rodada nesta execução** (fica com quem integra).

## Retro

Rodadas até verde: 2 (a coluna da condição). Achados da revisão: 4 reais, 0 ruído. Galhos em paralelo: nenhum. Defeito da etapa anterior que escapou:
nenhum conhecido. Defeito que escapou desta: a preencher na próxima etapa.

## Próxima tarefa detalhada

**Depende da B1834.** Se a baixa deve lançar no fluxo de caixa: a janela **Pagar/Receber** ganha a conta bancária (opcional), `darBaixa` cria o
lançamento com `conta_id` e `desfazerBaixa` o remove; o lançamento de baixa não se edita nem se exclui à mão (mesma ideia da conta de nota). Sem
transação no banco, o lançamento e a baixa precisam de uma gravação que se refaça sozinha (molde: `gerarContasDaNota`, INSERT com NOT EXISTS). Sem
resposta, a próxima é a **baixa parcial** (feature 03): pede uma tabela de pagamentos por conta.

> **Feita na Etapa 378** (`e4603974`, `d2e07d32`): sem resposta à B1834, a baixa parcial (feature 03) foi feita, com a tabela de pagamentos por conta. A
> B1834 continua esperando; se vier "sim", o lançamento nasce no `darBaixa` e sai no desfazer (cada pagamento, agora). Próxima do Financeiro: fim do plano
> `2026-12-21-financeiro-etapa378-baixa-parcial.md`.
