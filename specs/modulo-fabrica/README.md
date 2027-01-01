# Módulo Fábrica (Operacional e Produção) — mapa das features

A Fábrica nasceu antes das specs. O histórico de antes deste mapa (filtros, dia de Brasília, edição de atividade: Etapas 160, 161, 163 e 169) está em
`docs/almoxarifado-novidades-por-etapa.md`, que também recebe as novidades deste módulo.

| # | Feature | Status | Spec |
|---|---|---|---|
| 01 | Hora extra, presença e atividade: corrigir e rejeitar | 🟢 entregue, testado e clicado na tela na Etapa 387 (Etapa 374, `1ad199bb`, `7aacdca1`; Etapa 379, `f1d7a2b3`: aprovar só quem administra, nunca a própria; Etapa 381, `ddb19d0f` e `02fe51f0`: colaborador ligado ao usuário, buscas sem acento; Segurança 1, `252417d7`: o servidor ignora o valor por hora mandado por quem não administra — o checklist da spec ainda dava este item, o reabrir e a B1841 como pendentes até a Etapa 393); a B1839 foi respondida (reabrir, feature 03) e a B1841 também (os antigos ficam como estão) | `01-hora-extra-presenca-atividade/README.md` |
| 02 | OS da ordem de produção, histórico do item, planilha dos relatórios, datas e situações | 🟢 entregue, testado e clicado na tela (Etapa 374, `63196a94`, `7aacdca1`; clique na Etapa 387); **+ Etapa 392 (`3dc783e9`): tirar a máquina da ordem** — testado e clicado na tela (Etapa 396) | `02-ordem-quadro-e-relatorios/README.md` |
| 03 | Reabrir a hora extra aprovada ou rejeitada | 🟢 entregue, testado e clicado na tela em 30/12/2026 (Etapa 388, `239c0849` servidor, `ca746adf` tela; **B1839** opção (b)). *Dizia "🔴 não existe (B1839)" até a 388 e "🟡 falta só o clique" até o clique* | `03-reabrir-hora-extra/README.md` |

**Autorização:** o módulo Operacional (`checkModulePermission('operacional')`) abre as telas e as rotas. Corrigir, aprovar, rejeitar e (desde a Etapa 388) reabrir hora
extra, corrigir presença e ver CPF e salário são do administrador do sistema ou do Operacional (`administraColaboradores`, em `server/services/operacional/comum.js`).
