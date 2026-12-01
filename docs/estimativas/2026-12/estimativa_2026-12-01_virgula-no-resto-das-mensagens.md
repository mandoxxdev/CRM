# Estimativa 01/12/2026 — a virgula no resto das mensagens do almoxarifado (D (301) 1 e 2)

Etapa 302 do almoxarifado. Escolhida pela proxima tarefa detalhada do plano da 301 (D (301) 1) e pela D (301) 2; o objetivo e fechar o tema.

Medido antes (Fase 0, sobre `dfc8186e`, varredura por `perl` das interpolacoes `${...}` que nao passam por `numeroPtBr`, 341 linhas
candidatas em `services/almoxarifado` e `routes/almoxarifado*`, classificadas a mao):
- **Item 1.** `requisitionService.js`: `mensagemSeparadoDeOutras` (:383-399, `r6`), a da propria requisicao (:1845-1850), `fraseLivreDoLote`
  (:1874-1889), `fraseSoLoteSemPrateleiraLivre` (:1898-1902), o critico (:3584), a devolucao a prateleira (:5115), o "informado: q" da serie
  (:2002 e `requisitionCreateService.js:159`).
- **Item 2.** `stockService.js` (~25 frases: ajuste negativo :111/:131/:166, lote :219/:236-241/:252-262, saida da prateleira :1924/:1942,
  terceiro :2268/:2466, bloqueado :2505, reserva :2405/:4937, ajuste :2614, estornos :3236/:3391-3407/:3660/:3682/:4525/:4544/:4548/:4581/:4733),
  `caixaSql.js:133`, `materialService.js` (:526, :532, :644, :787, :797), `nonConformityService.js` (:213, :1111, :1245, :1251, :1761),
  `thirdPartyService.js` (:417, :622), `transformCost.js` (:83, :93), `seriesService.js` (:467, :477).
- **Item 3.** E-mails e avisos: `alertRegistry.js` (~12 linhas), `alertService.js` (texto, HTML e WhatsApp), `notificationQueueService.js`
  (:366-368, :529), `receiptNotificationService.js` (`fmtQtd`), `requisitionNotificationService.js`, `requisitionPurchaseNotifyService.js`,
  `requisitionReminderService.js`, `purchaseService.js:842`, `returnService.js:507`.
- Fica de fora (a registrar no plano, com o porque): textos GRAVADOS (justificativas, motivo e descricao da NC, o "descontou" do pedido),
  `console.*`, numeros de documento e contagens inteiras.
- Licao da 300/301: testes que montam a mensagem com numero interpolado escapam do grep literal — rodar um por um os arquivos que citam as frases.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A virgula na separacao e na entrega por prateleira e por lote | 45min | Etapa 301 (0,6 h o pacote de dois itens) | 45min | Etapa 302, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa302-virgula-no-resto-das-mensagens.md` | horas.js, grupo "Etapa 302" | 0,7 h (pacote, rateado 3:4:3) | 15min | `858b12a0`, `4e065b3f` |
| 2 | A virgula nas demais recusas do estoque | 1h | idem; mais frases e mais testes | 1h | idem | idem | (no pacote) | 15min | `858b12a0`, `88ad6783`, `4e065b3f` |
| 3 | A virgula nos avisos por e-mail | 45min | idem | 45min | idem | idem | (no pacote) | 15min | `858b12a0`, `4e065b3f` |

Minimo de 45min por item (pedido do pacote).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 302=Etapa 302|resto das mensagens|virgula-no-resto"`

## Fechamento (01/12/2026)

Execucao medida 0,7 h pelo horas.js (grupo "Etapa 302", depois do commit de fechamento `4e065b3f`), rateada pela execucao estimada (3:4:3) e
arredondada para cima: 15min por item, 45min no total. Estimado 2h30, realizado 45min: a funcao da virgula ja existia (Etapa 300) e a troca foi
mecanica; o grosso do tempo foi rodar os 279 arquivos de teste e a suite, que o horas.js nao conta como sessao. A regua para "so texto, varias
mensagens" esta alta: proxima vez, 45min o pacote. Conclusao para o WhatsApp: `conclusao_2026-12-01_virgula-no-resto-das-mensagens.txt`.
