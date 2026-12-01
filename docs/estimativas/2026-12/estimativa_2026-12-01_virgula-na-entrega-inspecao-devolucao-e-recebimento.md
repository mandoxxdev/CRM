# Estimativa 01/12/2026 — a virgula na entrega, na inspecao, na devolucao e no recebimento (D (300) 1)

Etapa 301 do almoxarifado. Escolhida pela proxima tarefa detalhada do plano da 300 (D (300) 1).

Medido antes (Fase 0, sobre `80b901e4`):
- **Item 1.** A recusa da entrega (`requisitionService.js` :3957 previa e :4023 leitura fresca) interpola `${qty}` cru e `Q.qtd(max)`; os finais
  `sufixoDisponivelNegativo` (:472), `sufixoInspecaoNaEntrega` (:497) e as frases do lote `fraseEntregaLoteImpedido` (:2906) e
  `fraseEntregaGuardaDeOutra` (:2953) usam `Q.qtd`. A separacao (:2154) ja usa `numeroPtBr` (Etapa 300). Testes que citam a frase:
  21 arquivos com "não é possível entregar", 9 com "em lote que pode sair", 2 com "está negativo", 1 com "só saem depois de decidida a inspeção".
- **Item 2.** "Informe o lote" (`stockService.js:2180`, lista `lotes_texto` usada pela NC em `nonConformityService.js:1098-1101`) e a frase da
  devolucao pela NC (:1701-1703); "Aprovado + reprovado" (`inspectionService.js:236`); "Devolução acima do entregue" (`returnService.js:101-102`, com
  `porFora`/`pelaExclusaoTexto`); "maior que a esperada" e "maior que o saldo do pedido" (`receiptService.js:717-732`). Testes: 2, 1, 2, 1, 7, 1, 3.
- O helper `numeroPtBr` do servidor ja existe (`quantidadeDoMovimento.js`, Etapa 300). So texto: nenhum campo do JSON (`sem_lote` etc.).
- Licao da 300: testes que montam a mensagem com numero interpolado escapam do grep literal — rodar um por um os arquivos que citam as frases.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A virgula na recusa da entrega | 1h | Etapa 300 (a virgula nas recusas de saldo): 0,7 h o pacote de dois itens | 1h | Etapa 301, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa301-virgula-na-entrega-inspecao-devolucao-e-recebimento.md` | horas.js, grupo "Etapa 301" | 0,6 h (pacote, rateado 1:1) | 30min | `82107453`, `6f9b12d4` |
| 2 | A virgula na inspecao, na nao conformidade, na devolucao e no recebimento | 1h | idem; mais arquivos de teste citando as frases | 1h | idem | idem | (no pacote) | 30min | `9e3aa3f7`, `6f9b12d4` |

Minimo de 45min por item (pedido do pacote). Os testes das recusas que a Etapa 300 mudou sem teste proprio (inspecao, terceiro, consumir reserva,
lote ao bloquear, estornar desbloqueio) entram dentro do item 2 se couberem.

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 301=Etapa 301|virgula na entrega|virgula-na-entrega"`

## Fechamento (01/12/2026)

Execucao medida 0,6 h pelo horas.js (grupo "Etapa 301", depois do commit de fechamento `6f9b12d4`), rateada 1:1 pela execucao estimada e arredondada
para cima: 30min por item, 1h no total. Estimado 2h (o minimo pedido), realizado 1h: a funcao da virgula ja existia (Etapa 300) e a revisao final nao
achou nada a corrigir. Conclusao para o WhatsApp: `conclusao_2026-12-01_virgula-na-entrega-inspecao-devolucao-e-recebimento.txt`.
