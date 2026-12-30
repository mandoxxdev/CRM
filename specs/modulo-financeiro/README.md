# Módulo Financeiro — mapa das features

O Financeiro nasceu antes das specs. O histórico de antes deste mapa: Etapa 164 (datas no dia de Brasília) e Etapa 358 (contas vencidas), em
`docs/almoxarifado-novidades-por-etapa.md`, que também recebe as novidades deste módulo.

| # | Feature | Status | Spec |
|---|---|---|---|
| 01 | Contas a pagar e a receber: criar, editar e dar baixa | 🟢 entregue, testado e clicado na tela (Etapa 372, `24260a72` a `55f21c92`; clique na Etapa 387); resta só a resposta às decisões B1825 a B1831 | `01-contas-e-baixa/README.md` |
| 02 | Fluxo de caixa e bancos: criar e editar | 🟢 entregue, testado e clicado na tela (Etapa 373, `f26f8a3f`, `fc8f3376`; clique na Etapa 387); resta só a resposta à B1834 (a baixa lança no fluxo de caixa?) | `02-fluxo-de-caixa-e-bancos/README.md` |
| 03 | Baixa parcial: pagamentos por conta, juros/multa e desconto | 🟢 entregue, testado e clicado na tela (Etapa 378, `e4603974`, `d2e07d32`; clique na Etapa 387); resta só a resposta à B1834. A 01 passa a ter a baixa em parte; o painel (01) e o relatório (04) contam cada pagamento no mês dele | `03-baixa-parcial/README.md` |
| 04 | Relatórios do Financeiro e *Exportar Relatório* do painel | 🟢 entregue, testado e clicado na tela (Etapa 373, `f26f8a3f`, `fc8f3376`; Etapa 380, `e4754413`: pelo dia do pagamento; clique na Etapa 387) | `04-relatorios/README.md` |
| 05 | Vencimento e parcelas da conta que nasce da nota | 🟢 entregue, testado e clicado na tela (Etapa 373, `0a935f7b`, `1e9b00f5`; clique na Etapa 387); resta só a resposta à B1832 | `05-contas-da-nota/README.md` |

**Autorização:** uma camada só — o módulo Financeiro (`checkModulePermission('financeiro')`) em todas as rotas. Não há perfis dentro do módulo.
