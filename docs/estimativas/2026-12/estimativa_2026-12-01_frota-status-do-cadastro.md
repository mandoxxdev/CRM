# Estimativa 01/12/2026 — Frota: salvar o cadastro do veiculo nao volta mais o Status

Etapa 13 da Frota. Item C29 de `docs/frotas/novidades-por-etapa.md` e "proxima tarefa detalhada" 1 do plano da Etapa 12
(`docs/superpowers/plans/2026-11-30-frotas-etapa12-km-datas-e-cep-conferidos.md`, ~45 min).

Regua: horas.js (tempo medido, sem parte fixa). Minimo de 45 min por item. Referencias: Etapa 11 da Frota (C15, o km pelo mesmo caminho,
servidor + tela, junto com a foto vencida) mediu 0,8 h para 2h30 estimadas; Etapa 12 (tres validacoes) mediu 0,7 h. Esta e uma fatia so,
que reaproveita o mecanismo das leituras lidas da Etapa 11 com um ramo de texto.

Medido antes (Fase 0, leitura do codigo, 01/12):
- `frotasService.updateVeiculo` grava `status = data.status ?? current.status`: a pagina generica (`FrotasEntityPage.handleSave`) manda o
  formulario inteiro, entao o Status lido ao abrir sempre volta.
- Quem muda o Status no meio: `createManutencao` com `status: 'em_andamento'` (`UPDATE frotas_veiculos SET status = 'manutencao'`).
- `planoDasLeituras`/`lerLeiturasLidas` sao numericos (`numeroDaLeituraLida` recusa texto com 400 `Leituras lidas inválidas`); o 409
  `LEITURA_MUDOU` traz `leituras_atuais` so com km e horimetro; a tela (`aoMudarLeitura`) compara com `Number`.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Salvar o cadastro do veiculo mantem o Status que mudou com o cadastro aberto (C29) | 45min | servidor + tela, molde da Etapa 11 | 45min | Etapa 13 Frota, `docs/superpowers/plans/2026-12-01-frotas-etapa13-status-do-cadastro.md` | horas.js, grupo "Frota Etapa 13" | 0,6 h | 45min | `d2609b48`, `d4e545d5`, `f3f622ef`, `4b28a337`, `e72122c3`, `52a5a58e` |

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-01 --grupos "Frota Etapa 13=Frota Etapa 13|status do cadastro|status-do-cadastro"`

## Fechamento (01/12/2026)

Execucao medida 0,6 h pelo horas.js (`--desde 2026-12-01 --ate 2026-12-01 --grupos "Frota Etapa 13=..."`, depois do commit de
fechamento `52a5a58e`) -> 45min (arredondado para cima, minimo 45 min). Estimado 45min, realizado 45min: a regua "uma fatia pelo molde
de uma etapa anterior" acertou. Conclusao para o WhatsApp: `conclusao_2026-12-01_frota-status-do-cadastro.txt`.
