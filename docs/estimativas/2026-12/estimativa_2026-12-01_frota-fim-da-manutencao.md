# Estimativa 01/12/2026 — Frota: concluir a manutencao libera o veiculo

Etapa 14 da Frota. Limitacao declarada na Etapa 13 (`docs/frotas/novidades-por-etapa.md`, "O que esta etapa nao cobre": *Concluir a
manutencao nao devolve o veiculo a ativo*) e "proxima tarefa detalhada" 2 do plano da Etapa 13
(`docs/superpowers/plans/2026-12-01-frotas-etapa13-status-do-cadastro.md`), que ja sugeria o caminho reversivel.

Regua: horas.js (tempo medido, sem parte fixa). Minimo de 45 min por item. Referencias: Frota Etapa 13 (C29, servidor + tela) mediu 0,6 h
para 45 min estimados; Etapa 11 mediu 0,8 h; Etapa 12 0,7 h. Aqui sao duas fatias: a regra do servidor (quatro portas: criar, editar,
trocar de veiculo, excluir) e a tela (coluna, nomes, aviso).

Medido antes (Fase 0, leitura do codigo, 01/12, sobre `a253f850`):
- `createManutencao` (`server/services/frotas/frotasService.js`) poe o veiculo em `manutencao` com `status: 'em_andamento'` — sem olhar o
  Status de agora (um veiculo `vendido`/`inativo` vira `manutencao`).
- `updateManutencao` grava `status` da manutencao e nao toca no veiculo (nem ao concluir, nem ao passar para em andamento, nem ao trocar
  de veiculo); `deleteManutencao` apaga e nao toca no veiculo.
- `portalService.js:269`: a saida do portal recusa veiculo em `manutencao` com *"Veículo em manutenção. Fale com o gestor da frota."* —
  o motorista fica travado ate o gestor trocar o Status a mao.
- Tela: `frotasEntityConfigs.manutencoes` sem coluna Status; o select mostra `agendada`, `em andamento`, `concluida` (sem acento);
  `FrotasEntityPage` mostra so "Registro atualizado"/"Registro criado"/"Registro excluído".

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Concluir a manutencao devolve o veiculo para Ativo (quatro portas, so de/para ativo) | 1h15 | servidor com regra e corrida, molde da Etapa 13 | 1h15 | Etapa 14 Frota, `docs/superpowers/plans/2026-12-01-frotas-etapa14-fim-da-manutencao.md` | — | — | — | — |
| 2 | Status na lista de Manutencoes e aviso do veiculo ao salvar | 45min | tela pequena | 45min | idem | — | — | — | — |

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-01 --grupos "Frota Etapa 14=Frota Etapa 14|fim da manutencao|fim-da-manutencao"`
(pacote: ratear pela execucao estimada, 1h15 : 45min)
