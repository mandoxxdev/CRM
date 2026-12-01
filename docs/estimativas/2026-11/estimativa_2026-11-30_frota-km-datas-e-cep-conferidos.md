# Estimativa 30/11/2026 — Frota: km, datas dos relatorios e CEP conferidos

Etapa 12 da Frota. Item 10 do andamento de 30/11 (`andamento_2026-11-30_proximos-passos.txt`, 2h): E11 (km do gestor aceita texto),
E15 (periodo dos relatorios fora do formato / invertido) e C28 (CEP da empresa aparece como foi digitado) de
`docs/frotas/novidades-por-etapa.md`.

Regua: horas.js (tempo medido, sem parte fixa). Tres validacoes pequenas no mesmo pacote; a Etapa 11 da Frota (duas correcoes com
servidor + tela) mediu 0,8 h para 2h30 estimadas. Porte "media (campo + validacao + documento)" 30-45 min cada.

Medido antes (Fase 0, sonda com o harness `frotasTestApp`, 30/11):
- E11: `POST /veiculos` com `km_atual: 'abc'` -> 201 km 0; `POST /abastecimentos` `km_abastecimento: '130,5'` -> 201 km nulo;
  `POST /viagens` `km_saida: 'abc'` -> 201 km nulo; `PUT /viagens/:id` `km_saida: ''` -> 200 km **0**; `POST /manutencoes`
  `km_manutencao: 'abc'`, `proxima_revisao_km: '-5'` -> 201 nulo e -5; `POST /checklists` `km: 'abc'` -> 201 nulo; `PUT /veiculos/:id`
  `km_atual: 'abc'` -> 200 e o km do veiculo vira **NULL** (apaga a leitura).
- E15: `custos-por-veiculo`, `consumo` e `exportar.xlsx` com `data_inicio=2026-11-30&data_fim=2026-11-01`, `data_inicio=outubro` ou
  `data_inicio=2026-02-30` -> 200 (tabelas vazias ou inteiras, sem aviso).
- C28: `enderecoDaOrigem` (frotasService) mostra o CEP cru quando nao tem 8 digitos; Configuracoes -> Empresa -> CEP e texto livre e
  salva a cada tecla.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | O km das telas do escritorio recusa texto que nao e numero (E11) | 45min | validacao no servidor, varias rotas | 45min | Etapa 12 Frota, `docs/superpowers/plans/2026-11-30-frotas-etapa12-km-datas-e-cep-conferidos.md` | horas.js, grupo "Frota Etapa 12" (rateio 45:45:30) | 0,3 h | 30min | `25ca98f1`, `151446bf`, `34270890`, `693d7289`, `b03ac320` |
| 2 | Relatorios recusam periodo invertido (E15) | 45min | validacao servidor + aviso na tela | 45min | idem | horas.js, grupo "Frota Etapa 12" (rateio 45:45:30) | 0,3 h | 30min | `34270890`, `d91bd389`, `693d7289`, `b03ac320` |
| 3 | CEP da empresa conferido (C28) | 30min | mascara na tela + linha da origem | 30min | idem | idem | 0,2 h | 30min | `34270890`, `d91bd389`, `693d7289`, `b03ac320` |

Pacote: os tres itens rodam na mesma etapa; no fechamento, rateio da execucao medida pela estimada (45 : 45 : 30).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-11-30 --ate 2026-11-30 --grupos "Frota Etapa 12=Frota Etapa 12|km, datas e CEP|km-datas-e-cep"`

## Fechamento (01/12/2026)

Execucao medida 0,7 h pelo horas.js (`--desde 2026-11-30 --ate 2026-12-01 --grupos "Frota Etapa 12=..."`, depois do commit de
fechamento `b03ac320`); rateio pela estimada (45:45:30) -> 0,27 h, 0,27 h e 0,18 h -> 30min cada (minimo 30 min). Total realizado 1h30
contra 2h estimadas. A regua "media (campo + validacao + documento)" de 30-45 min por item superestimou de novo para validacoes sem
tela nova num pacote (Etapa 11: 0,8 h para 2h30). Conclusao para o WhatsApp: `conclusao_2026-11-30_frota-km-datas-e-cep-conferidos.txt`.
