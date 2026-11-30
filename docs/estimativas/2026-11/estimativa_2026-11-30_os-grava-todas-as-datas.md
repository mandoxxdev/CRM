# Estimativa 30/11/2026 — a OS da Fabrica grava as datas e o resto do formulario (C423)

Etapa 280 (nucleo/Fabrica). Era a "proxima tarefa detalhada" do plano da Etapa 170 (C423). Anunciada ao grupo como 1h30.
Regua: horas.js (tempo medido, sem parte fixa); "media (campo + validacao + documento)" 30-45 min e "alteracao de cadastro" 1h-1h30.

Medido antes (Fase 0):
- `server/index.js:21124-21161` (PUT) grava so 16 colunas; o `INSERT` do POST (`:21082`, e o da retentativa `:21099`) so 14.
- A tela da Fabrica (`client/src/components/operacional/OSForm.js`, aberta pela lista `OrdensServico.js:60-66` no Editar e no Nova OS)
  manda 32 colunas a mais, todas existentes na tabela (`index.js:19748-19778`, ALTERs `:19803-19836`) — nenhuma e gravada, nem na
  criacao nem na edicao: as 4 datas da C423 + revisao, vendedor, orcamento, contrato, pedido, frete, montagem, nivel, equipamento,
  quantidade, 12 campos do equipamento, os 3 JSON (documentacoes, configuracoes, checklist), teste final (2), conferente, assinatura.
- O PDF (`gerarHTMLOS`) le data_entrega, data_conferencia, data_entrada_pedido, revisao, vendedor, conferente_nome, responsavel_assinatura.
- O Editar do Comercial (`OSDetalhesForm`) nao chama servidor nenhum no Salvar (registrar, outra classe).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Editar e criar a OS gravam as datas e o resto do formulario | 1h30 | cadastro no Compras 1h-1h30 (Etapas 211-216) | 1h30 | Etapa 280, `docs/superpowers/plans/2026-11-30-almoxarifado-etapa280-os-grava-as-datas-e-o-formulario.md` | — | — | — | — |

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-11-30 --ate 2026-11-30 --grupos "OS grava=Etapa 280|OS grava|datas da OS"`
