# Estimativa 01/12/2026 — a virgula nas Requisicoes, nos Recebimentos e nas telas que faltavam (D (298) 1)

Etapa 299 do almoxarifado. Escolhida pela proxima tarefa detalhada do plano da 298.
So tela (cliente): nenhuma gravacao, nenhuma trava, nenhuma rota.

Medido antes (Fase 0, sobre `68801bd1`):
- **Requisicoes** (`RequisicoesList.js`): numero cru no texto em `rotuloOrigem` (:227, :230 — `s.quantidade` e `r6(...)`), `sufixoDoLote` (:196-198),
  `fraseLotePresoNoAutomatico` (:215-216), `fraseEntregaDiretaNaoCobre` (:322-323), o saldo do item (:2164), Solicitado/Separado/Entregue/Pendente
  (:2179-2198), *"separou X de Y"* (:2265), substituicoes (:2304, :2307), devolvido a prateleira (:2342), *"Dá para separar agora"* (:2463),
  *"Na caixa"* (:2815), a linha do item na separacao (:2922, :2926) e na entrega (:3087), *"Será entregue / Permanecerá pendente"* (:3096). O que ja usa
  `fmtQtd` (virgula, ate 3 casas) fica. `RequisicaoForm.js`: *"Saldo:"* (:556, :611).
- **Recebimentos** (`RecebimentosAlmoxarifado.js`): *"Divergência: X a mais que o esperado (Y)"* (:915-919), *"Acima do saldo: X a mais que o saldo
  do pedido (Y)"* (:961-964), *"Esperada:"* (:1255-1256), *"Saldo pendente:"* (:1664). `RecebimentosAlmoxarifado.test.js:1125` le *"0.001"*.
- **Conferencia** (`ConferenciaEstoque.js`): sistema (:437), contada (:455), divergencia `toFixed(2)` (:461), acuracidade `toFixed(2)%` (:306);
  `ConferenciaEstoque.test.js:669, :682` leem *"92.31%"*, *"98.50%"*.
- **Inspecoes** (`InspecoesAlmoxarifado.js` :518, :558, :567, :727), **Historico** (`HistoricoInspecoes.js` :171, :174), **Remessas**
  (`RemessasTerceirosAlmoxarifado.js` :625, :661, :767, :939).
- A faixa de tolerancia das inspecoes (*"[10.005 ; 10.021]"*) fica fora: e medida digitada com ponto (o campo pede *"ponto decimal"*).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A virgula nas Requisicoes | 1h | Etapa 298 mediu 0,8 h para duas fatias de virgula; as Requisicoes tem dezenas de testes que leem o texto | 1h | Etapa 299, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa299-virgula-nas-requisicoes-e-recebimentos.md` | horas.js, grupo "Etapa 299" | 0,4 h (pacote, rateado 4:3) | 15min | `cf0c6149`, `641323fb`, `6d6b6487` |
| 2 | A virgula no Recebimento, na Conferencia, nas Inspecoes e nas Remessas | 45min | idem (fatia de tela) | 45min | idem | idem | (no pacote) | 15min | `064a7977`, `641323fb`, `6d6b6487` |

Minimo de 45min por item (pedido do pacote).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 299=Etapa 299|virgula nas requisicoes|virgula-nas-requisicoes"`

## Fechamento (01/12/2026)

Execucao medida 0,4 h pelo horas.js (grupo "Etapa 299", depois do commit de fechamento `6d6b6487`), rateada 4:3 pela execucao estimada e
arredondada para cima: 15min por item, 30min no total. Estimado 1h45 (o minimo de 45min por item pedido para o pacote, e 1h para as Requisicoes),
realizado 30min: so tela, com as funcoes das etapas 296 a 298 prontas e o mesmo molde de teste. As revisoes acharam mais cinco pontos (Fase 2) e um
plural (Fase 5), absorvidos dentro do tempo. Conclusao para o WhatsApp: `conclusao_2026-12-01_virgula-nas-requisicoes-e-recebimentos.txt`.
