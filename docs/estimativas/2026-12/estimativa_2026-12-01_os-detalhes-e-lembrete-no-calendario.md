# Estimativa 01/12/2026 — o Salvar dos detalhes da OS que nao grava (C563) e o lembrete de proposta no calendario de Atividades (C564)

Etapa 290 (nucleo/Comercial e Fabrica; registrada no documento de novidades do almoxarifado, como a 280 e a 282). Avisos **C563** (da 280)
e **C564** (da 282) de `docs/almoxarifado-novidades-por-etapa.md`.

Medido antes (Fase 0, sobre `39e3917f`, lido no codigo):
- **C563:** `client/src/components/OSDetalhesForm.js` `handleSalvar` (`:212-223`) so mostra *"Alteracoes salvas com sucesso"*, sem chamada.
  A tela ja LE as especificacoes salvas em `os_itens.observacoes` (JSON `{codigo_produto, especificacoes_tecnicas, descritivo_original}`,
  gravado pela criacao da OS no Comercial, `OSComercialForm.js:245`) e o PDF da OS tambem (`index.js` gerar-pdf, `parsed.especificacoes_tecnicas`
  tem prioridade sobre as do produto). Falta a gravacao: o `PUT /api/operacional/os-itens/:id` substitui o item inteiro e so aceita o modulo
  Operacional (a tela abre tambem pelo Comercial). Caminho: rota nova que grava so `especificacoes_tecnicas` dentro do JSON do item, com o portao
  da tela (Comercial ou Operacional); OS sem `os_itens` (itens so da proposta) -> leitura, sem editar.
- **C564:** `CalendarioAtividades.js:203` abre o editor para todo evento; `Atividades.js:303` abre a janela do lembrete. Lembrete da proposta
  chega com `origem: 'lembrete'` e id `lembrete_<n>` (`GET /api/atividades`, `index.js:15646`). Atividade de verdade pode ter tipo `lembrete`
  (opcao do editor) e `origem: 'atividade'` — o filtro tem de ser pela origem, nao pelo tipo.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | O Salvar da tela de detalhes da OS passa a gravar | 1h15 | mudanca de tela + rota pequena com regra ~1h a 1h30 (a 280: 1h30 estimado) | 1h15 | Etapa 290, `docs/superpowers/plans/2026-12-01-crm-etapa290-os-detalhes-e-lembrete-no-calendario.md` | horas.js, grupo "Etapa 290" | 0,44 h (rateio do pacote) | 30min | `1221dd82`, `5d553a0e`, `013db878`, `8645d2e6`, `6c646f90` |
| 2 | O lembrete de proposta no calendario abre so o lembrete | 45min | fatia de tela so ~45 min (o plano da 282 dizia 30-45 min) | 45min | idem | horas.js, grupo "Etapa 290" | 0,26 h (rateio do pacote) | 30min | `6a1ab9d9`, `6c646f90` |

As duas rodam no mesmo pacote; no fechamento a execucao do pacote e rateada pela estimada.

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 290=Etapa 290|os-detalhes-e-lembrete"`

## Fechamento (01/12/2026)

Execucao medida 0,7 h pelo horas.js (o pacote inteiro, grupo "Etapa 290", depois do commit de fechamento `6c646f90`), rateada pela estimada
(1h15 : 45min) -> 0,44 h e 0,26 h -> 30min e 30min (arredondado para cima, minimo 30min). Estimado 2h, realizado 1h: abaixo da regua — a
gravacao ja tinha lugar pronto (a tela e o PDF ja liam), e as duas revisoes rodaram em paralelo com o teste e a documentacao; a espera das suites
(~1h, sozinhas) nao entra no horas.js. Conclusao para o WhatsApp: `conclusao_2026-12-01_os-detalhes-e-lembrete-no-calendario.txt`.
