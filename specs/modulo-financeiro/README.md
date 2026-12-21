# Módulo Financeiro — mapa das features

O Financeiro nasceu antes das specs. O histórico de antes deste mapa: Etapa 164 (datas no dia de Brasília) e Etapa 358 (contas vencidas), em
`docs/almoxarifado-novidades-por-etapa.md`, que também recebe as novidades deste módulo.

| # | Feature | Status | Spec |
|---|---|---|---|
| 01 | Contas a pagar e a receber: criar, editar e dar baixa | 🟡 entregue e testado (Etapa 372, `24260a72` a `55f21c92`); para 🟢 falta o clique na tela e a resposta às decisões B1825 a B1831 | `01-contas-e-baixa/README.md` |
| 02 | Fluxo de caixa e bancos: criar e editar | 🔴 as listas existem, mas **Novo Registro**, **Novo Banco** e **Editar** não abrem formulário; hoje nada grava nas duas tabelas | — |
| 03 | Baixa parcial | 🔴 não existe (B1828) | — |
| 04 | Relatórios do Financeiro e *Exportar Relatório* do painel | 🔴 as telas dizem "em desenvolvimento" | — |

**Autorização:** uma camada só — o módulo Financeiro (`checkModulePermission('financeiro')`) em todas as rotas. Não há perfis dentro do módulo.
