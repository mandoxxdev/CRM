# Estimativa 01/12/2026 — o "Sai de" so pelo lote, num lote so em prateleira bloqueada, entra na conferencia antes da baixa (C567)

Etapa 289 do almoxarifado: **C567** (`docs/almoxarifado-novidades-por-etapa.md`), a "proxima tarefa detalhada" do plano da 288. Feature
`specs/modulo-almoxarifado/05-separacao-picking`.

Medido antes (Fase 0, sobre `584b1751`, sonda pela rota no scratchpad `e289/sonda-c567.js`):
- C567 como registrado: L2 2 em A-01, L1 1 so em B-01 (bloqueada); itens de 2 (separado de A-01 — L2) e 1; entregar os dois com o segundo em
  `lote_id` L1 sem endereco -> 400 *"⟨material⟩: Localização B-01 está bloqueada"* com `SAIDA A-01 L2 2` ja gravada.
- **O caminho da tela (nao registrado antes):** a janela de entrega nunca manda lote sem endereco no "Sai de" (as opcoes sao pares
  endereco+lote, a prateleira bloqueada ja vem apagada). O lote sem endereco nasce das **series**: material com serie e lote, "Sai de" no
  automatico, serie S3 do L1 marcada -> o lote das series vira o lote do item (passada 1, so lote). Mesmo cenario com series: 400 com A-01 baixada.
  A lista de series (`GET /materiais/:id/series?status=EM_ESTOQUE`) mostra S3 em B-01 sem aviso.
- Causa: o pedaco da passada 1 (so lote) vai ao motor sem endereco; o motor confere o endereco de onde o lote comeca a sair
  (`validarEnderecoDoLoteNaSaida`, RN-239.01) — so na hora, depois das passadas 0 baixadas. As conferencias antes da baixa (283, 278) olham so
  a parte automatica.
- Caminho: simular, antes da primeira baixa, o livre nao bloqueado de cada lote da passada 1 (menos o que as passadas 0 e os so lote anteriores
  tiram) e recusar com a frase do motor quando ele chega a zero com saldo bloqueado; a lista de series marca a serie do lote so em prateleira
  bloqueada, e a janela a apaga.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A entrega recusa antes de tirar qualquer peca do estoque | 1h30 | fatia no motor ~1h15 a 1h30; a 288 (mesma familia) 1h15 o pacote | 1h30 | Etapa 289, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa289-sai-de-pelo-lote-na-prateleira-bloqueada.md` | horas.js, grupo "Etapa 289" | 0,53 h (rateio do pacote) | 45min | `65940ab6`, `f786441b`, `0bcff529`, `444441f9`, `c4261255` |
| 2 | A janela de entrega avisa a serie que nao sai | 45min | fatia de tela ~45 min (campo aditivo + checkbox apagado, molde da 232) | 45min | idem | horas.js, grupo "Etapa 289" | 0,27 h (rateio do pacote) | 30min | `33301bd6`, `c4261255` |

As duas rodam no mesmo pacote; no fechamento a execucao do pacote e rateada pela estimada.

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 289=Etapa 289|pelo lote|sai-de-pelo-lote"`

## Fechamento (01/12/2026)

Execucao medida 0,8 h pelo horas.js (o pacote inteiro, grupo "Etapa 289", depois do commit de fechamento `c4261255`), rateada pela estimada
(1h30 : 45min) -> 0,53 h e 0,27 h -> 45min e 30min (arredondado para cima). Estimado 2h15, realizado 1h15: abaixo da regua, como a 287 e a 288 (a
simulacao reusou a conta do motor; as revisoes rodaram em paralelo com a tela e a documentacao); a espera das suites (~1h, sozinhas) e a diferencial
nao entram no horas.js. Conclusao para o WhatsApp: `conclusao_2026-12-01_sai-de-pelo-lote-na-prateleira-bloqueada.txt`.
