# Estimativa 01/01/2027 — conferencias da virada do ano (30min)

Achado ao rodar a suite completa depois da Etapa 389 (01/01/2027): 826 antes, 824/828 agora. Falhas que tambem caem com o codigo de antes
da 389 (conferido trocando `requisitionService.js` pela versao de `dad62797`):
- `corrigirValidadeLote.api.test.js` [RN-191.10] "hoje nao e vencido": a validade antiga fixa era '2027-01-01' = hoje -> "Nada a corrigir".
- `financeiroContasVencidas.api.test.js` (2): o teste troca `diaLocal.hojeLocalISO`, mas `inicioDoPeriodoLocalISO` chama a funcao interna
  do modulo (nao a exportada), entao o 'mes' sai do relogio real (janeiro) e a conta de 14/12 fica fora. Em producao os dois usam o mesmo agora.
- `pdfDoDocumentoSozinho` (b) falhou uma vez na suite e passou 3 vezes sozinho (instavel, nao mexido).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Conferencias presas ao calendario | 30min | 82cd5ee6 (~30min) | 30min | — | ajuste de teste | ~0 h | 30min | 586be18c |

Medir no fechamento: `--grupos "Virada=^Virada do ano"`

Fechamento (01/01/2027): horas.js mediu ~0 h (o commit caiu na mesma sessao da 389); realizado pelo minimo de 30 min.
