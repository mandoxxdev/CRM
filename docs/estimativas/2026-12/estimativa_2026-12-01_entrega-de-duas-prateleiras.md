# Estimativa 01/12/2026 — a entrega do item separado de duas prateleiras confere antes de baixar (C568)

Etapa 288 do almoxarifado: **C568** (`docs/almoxarifado-novidades-por-etapa.md`), a "proxima tarefa detalhada" do plano da 287. Feature
`specs/modulo-almoxarifado/05-separacao-picking`.

Medido antes (Fase 0, sobre `8e2bc3b8`, sondas pela rota no scratchpad):
- C568 com lote: L0 3 em A-01, L1 2 em B-02; item de 5 separado 3 de (A-01, L0) e 2 de (B-02, L1); B-02 bloqueada depois -> o um clique responde
  400 *"⟨material⟩: Localização B-02 está bloqueada"* com `SAIDA A-01 L0 3` ja gravada. Com o L1 tambem em X-09 bloqueada: a mesma recusa nomeando
  X-09, A-01 baixada. A previa da 287 (`previaDaEntrega`) devolve null nos dois (ela e a porta ate antes da primeira baixa).
- C568 sem lote (mesma familia, nao registrado antes): material sem lote com padrao P-01 bloqueada, A-01 3 e B-02 2 separados, B-02 bloqueada
  depois -> 400 *"⟨material⟩: Localização P-01 está bloqueada"* com A-01 3 baixada. Com B-02 livre: 200.
- A causa: `entregarSemTrava` deixa fora das duas conferencias antes da baixa (a do lote so em prateleira bloqueada, Etapa 283
  `foraDaPreviaDoLote`; a da padrao bloqueada, Etapas 277/278 `semPreviaDaPadrao`) todo material com um item de outras prateleiras ('2p',
  Etapa 270), porque a sub-passada '2p' tira por endereco antes do automatico. O teto do detalhe (`tetoAteABloqueada`) tambem devolve null
  para esse item: a janela oferece a caixa inteira.
- Caminho: simular a '2p' (o livre de cada parte pela mesma regua de `livreDaParteNaEntrega`, menos o que as passadas 0/1 e as '2p' anteriores
  tiram) e alimentar as duas conferencias com o resto; o teto do item pela mesma simulacao.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A entrega recusa antes de tirar qualquer peca do estoque | 1h30 | fatia no motor ~1h15 a 1h30; a 283 (mesma conferencia) e a 287 (1 h o pacote) | 1h30 | Etapa 288, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa288-entrega-de-duas-prateleiras.md` | horas.js, grupo "Etapa 288" | 0,67 h (rateio do pacote) | 45min | `a295dd54`, `ea304a0e`, `44e7c754`, `0472e1a2`, `4e6d17e3` |
| 2 | A janela de entrega sugere para essa peca so o que sai | 45min | fatia de tela/leitura ~45 min, mesma simulacao | 45min | idem | horas.js, grupo "Etapa 288" | 0,33 h (rateio do pacote) | 30min | `ea304a0e`, `0472e1a2`, `4e6d17e3` |

As duas rodam no mesmo pacote (mesma simulacao); no fechamento a execucao do pacote e rateada pela estimada.

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 288=Etapa 288|duas prateleiras|entrega-de-duas-prateleiras"`

## Fechamento (01/12/2026)

Execucao medida 1 h pelo horas.js (o pacote inteiro, grupo "Etapa 288", depois do commit de fechamento `4e6d17e3`), rateada pela estimada
(1h30 : 45min) -> 0,67 h e 0,33 h -> 45min e 30min (arredondado para cima). Estimado 2h15, realizado 1h15: abaixo da regua, como a 287 (mesmo
pacote: a simulacao reusou a conta da entrega, e as revisoes rodaram em paralelo com a documentacao); a espera das suites (~1h, sozinhas) nao entra no
horas.js. Conclusao para o WhatsApp: `conclusao_2026-12-01_entrega-de-duas-prateleiras.txt`.
