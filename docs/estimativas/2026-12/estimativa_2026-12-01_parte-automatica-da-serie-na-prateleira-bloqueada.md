# Estimativa 01/12/2026 — a parte automatica do item com serie e lote entra na conferencia antes da baixa (D (289) 1)

Etapa 292 do almoxarifado: limitacao **D (289) 1** (`docs/almoxarifado-novidades-por-etapa.md`), a "proxima tarefa detalhada" do plano da 289
(as da 290 e da 291 apontam para ela). Feature `specs/modulo-almoxarifado/05-separacao-picking`.

Medido antes (Fase 0, sobre `9c2670a8`, sonda pela rota no scratchpad `e292/repro.js`):
- Material com lote e serie, padrao P-01 livre; L1: S1 em A-01, S2 em B-01. R com um item de 2, separado 1 de A-01 — L1 e 1 numa rodada
  automatica; B-01 bloqueada. `PUT /entregar` `[{item, 2, series S1 S2}]` (sem "Sai de": a planejada vale para a parte, 1) -> **400**
  *"⟨material⟩: Localização B-01 está bloqueada"* com `SAIDA A-01 L1 1` gravada, S1 ENTREGUE, item entregue 1, a origem zerada. A previa da
  287 (`previaDaEntrega`) devolvia null.
- Causa: a passada 0 (a parte da planejada, par exato) esvazia A-01; o pedaco automatico (passada 2) do item com serie vai ao motor com o lote das
  series e sem endereco, e o motor confere o endereco de onde o lote comeca a sair (`validarEnderecoDoLoteNaSaida`) so na hora.
  `soLoteAteABloqueada` (289) simula so a passada 1; a 283 deixa o material com serie de fora.
- O pedaco automatico com serie so existe com a planejada aplicada a parte (primeira rodada com caixa maior que a parte, ou segunda rodada acima
  do separado): sem planejada, as series sem "Sai de" viram so lote inteiro (passada 1, ja coberta).
- Caminho: estender a simulacao aos pedacos automaticos de item com serie com lote (depois de todos os da passada 1, na ordem do laco). O que a
  simulacao nao sabe tirar (a '2p' e o automatico sem serie de outros itens do mesmo material) fica no livre — so tira menos, nunca recusa a mais.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A entrega de item com serie recusa antes de tirar qualquer peca do estoque | 1h15 | fatia no motor ~1h15 a 1h30; a 289 (mesma familia, mesma funcao) 45min a parte do servidor | 1h15 | Etapa 292, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa292-parte-automatica-da-serie-na-prateleira-bloqueada.md` | horas.js, grupo "Etapa 292" | 0,6 h | 45min | `4047e594`, `f53b0815`, `7aa25917`, `ad6d9c91`, `4729f067` |

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 292=Etapa 292|parte automatica da serie|parte-automatica-da-serie"`

## Fechamento (01/12/2026)

Execucao medida 0,6 h pelo horas.js (grupo "Etapa 292", depois do commit de fechamento `4729f067`) -> 45min (arredondado para cima). Estimado
1h15, realizado 45min: abaixo da regua, como a 289 (a simulacao da 289 so ganhou um laco; as revisoes rodaram em paralelo com o codigo e a
documentacao); a espera da suite (~1h, sozinha) e a diferencial nao entram no horas.js. Conclusao para o WhatsApp:
`conclusao_2026-12-01_parte-automatica-da-serie-na-prateleira-bloqueada.txt`.
