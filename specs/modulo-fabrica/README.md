# Módulo Fábrica (Operacional e Produção) — mapa das features

A Fábrica nasceu antes das specs. O histórico de antes deste mapa (filtros, dia de Brasília, edição de atividade: Etapas 160, 161, 163 e 169) está em
`docs/almoxarifado-novidades-por-etapa.md`, que também recebe as novidades deste módulo.

| # | Feature | Status | Spec |
|---|---|---|---|
| 01 | Hora extra, presença e atividade: corrigir e rejeitar | 🟢 entregue, testado e clicado na tela na Etapa 387 (Etapa 374, `1ad199bb`, `7aacdca1`; Etapa 379, `f1d7a2b3`: aprovar só quem administra, nunca a própria; Etapa 381, `ddb19d0f` e `02fe51f0`: colaborador ligado ao usuário, buscas sem acento); resta só a resposta à B1839 e à B1841 | `01-hora-extra-presenca-atividade/README.md` |
| 02 | OS da ordem de produção, histórico do item, planilha dos relatórios, datas e situações | 🟢 entregue, testado e clicado na tela (Etapa 374, `63196a94`, `7aacdca1`; clique na Etapa 387) | `02-ordem-quadro-e-relatorios/README.md` |
| 03 | Reabrir a hora extra aprovada ou rejeitada | 🔴 não existe (B1839) | — |

**Autorização:** o módulo Operacional (`checkModulePermission('operacional')`) abre as telas e as rotas. Corrigir e rejeitar hora extra, corrigir presença
e ver CPF e salário são do administrador do sistema ou do Operacional (`administraColaboradores`, em `server/services/operacional/comum.js`).
