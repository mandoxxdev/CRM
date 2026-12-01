# Estimativa 01/12/2026 — a padrao bloqueada na entrega: material com lote que aceita saldo negativo (D (289) 3) e o segundo automatico (D (278) 2)

Etapa 293 do almoxarifado: limitacoes **D (289) 3** (a "proxima tarefa detalhada" do plano da 292) e **D (278) 2** (`docs/almoxarifado-novidades-por-etapa.md`).
Feature `specs/modulo-almoxarifado/05-separacao-picking`.

Medido antes (Fase 0, sobre `86f4ca34`, sonda pela rota no scratchpad `e293/repro.js`):
- **D (289) 3:** material com lote que aceita saldo negativo (cadastro), padrao P-01 bloqueada; L1 2 em A-01, L2 2 em B-01. Um item de 2 separado
  1 de A-01 — L1 e 1 numa rodada automatica, entregue 2 -> **400** *"⟨material⟩: Localização P-01 está bloqueada"* com `SAIDA A-01 L1 1` gravada;
  o mesmo com dois itens ("Sai de" A-01 — L1 + automatico). A previa devolve null. Sem lote (o mesmo, material sem controle de lote) ja recusa
  antes (Etapa 278).
- **Causa:** no material que aceita saldo negativo o motor confere a **padrao** em toda saida sem endereco; a parte automatica de material com lote
  sai por fatias de lote sem endereco (Etapa 197) e cai nessa conferencia so na hora, depois da passada 0. A 278 deixa o material com lote de fora;
  a 283 deixa o que aceita saldo negativo; a 289/292 so cobrem o so lote e o automatico com serie.
- **D (278) 2:** material sem lote, padrao P-01 bloqueada; A-01 6 (3 guardados por outra requisicao), B-01 5. Item 1 automatico 4, item 2
  automatico 1 -> **400** *"… P-01 está bloqueada"* com `SAIDA A-01 3` e `SAIDA B-01 1` gravadas (o 1o sai por prateleira, o 2o sem). A 278
  confere so o primeiro automatico do material. Mesmo codigo (a conferencia da 278) — tamanho pequeno, entra junto.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Material que aceita saldo negativo: a entrega recusa antes de tirar qualquer peca | 1h | fatia no motor ~1h15 a 1h30; 289 e 292 (mesma familia) mediram 45min cada | 1h | Etapa 293, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa293-saldo-negativo-e-segundo-automatico-na-padrao-bloqueada.md` | horas.js, grupo "Etapa 293" | 0,9 h (pacote, rateado 4:3) | 45min | `bf5ae64e`, `bb0df276`, `e9f56877`, `b6a4aefb`, `3e18b3b4` |
| 2 | Dois itens automaticos do mesmo material: a recusa vem antes da baixa | 45min | mesma conferencia, um laco a mais | 45min | idem | idem (rateado) | (no pacote) | 30min | `e9f56877`, `b6a4aefb`, `3e18b3b4` |

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 293=Etapa 293|saldo negativo e segundo automatico|saldo-negativo-e-segundo-automatico"`

## Fechamento (01/12/2026)

Execucao medida 0,9 h pelo horas.js (grupo "Etapa 293", depois do commit de fechamento `3e18b3b4`), rateada pela execucao estimada (1h : 45min) e
arredondada para cima: 45min + 30min = 1h15. Estimado 1h45, realizado 1h15: abaixo da regua, como a 289 e a 292 (as revisoes rodaram em paralelo com o
codigo e a documentacao; a espera da suite, ~1h sozinha, e a diferencial nao entram no horas.js). Conclusao para o WhatsApp:
`conclusao_2026-12-01_saldo-negativo-e-segundo-automatico-na-padrao-bloqueada.txt`.
