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
| 1 | Concluir a manutencao devolve o veiculo para Ativo (quatro portas, so de/para ativo) | 1h15 | servidor com regra e corrida, molde da Etapa 13 | 1h15 | Etapa 14 Frota, `docs/superpowers/plans/2026-12-01-frotas-etapa14-fim-da-manutencao.md` | horas.js, grupo "Frota Etapa 14" (rateio 1h15:45) | 0,44 h | 30min | `4ae311f8`, `10ee838d`, `75fc4862`, `c36ea96c`, `7af29144` |
| 2 | Status na lista de Manutencoes e aviso do veiculo ao salvar | 45min | tela pequena | 45min | idem | idem | 0,26 h | 30min | `7f945514`, `7af29144` |

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-01 --grupos "Frota Etapa 14=Frota Etapa 14|fim da manutencao|fim-da-manutencao"`
(pacote: ratear pela execucao estimada, 1h15 : 45min)

## Fechamento (01/12/2026)

Execucao medida 0,7 h pelo horas.js (`--desde 2026-12-01 --ate 2026-12-01 --grupos "Frota Etapa 14=..."`, depois do commit de fechamento
`7af29144`), rateada pela execucao estimada (1h15 : 45min) -> 0,44 h e 0,26 h -> 30min cada (multiplo de 15 para cima, minimo 30 min).
Estimado 2h, realizado 1h. A regua "fatia do Frota pelo molde de uma etapa anterior" ficou alta de novo (Etapa 13: 45 min para 0,6 h;
aqui 2 h para 0,7 h, com duas revisoes e uma rodada de correcao): para fatias do Frota sem motor, estimar o pacote em ~45 min a 1h.
Conclusao para o WhatsApp: `conclusao_2026-12-01_frota-fim-da-manutencao.txt`.
