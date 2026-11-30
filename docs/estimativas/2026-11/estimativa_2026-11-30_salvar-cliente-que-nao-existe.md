# Estimativa 30/11/2026 — salvar um cliente ou uma oportunidade que nao existe passa a avisar

Etapa 282 (nucleo/Comercial; numeracao do almoxarifado). Pendencia declarada em `docs/almoxarifado-novidades-por-etapa.md`, D (138):
"Salvar um cliente ou uma oportunidade que nao existe continua respondendo sucesso sem gravar nada". Anunciada ao grupo como 45 min.
Regua: horas.js (tempo medido, sem parte fixa); "mudanca pequena com regra" 20-30 min de execucao + teste com controle positivo e
fechamento (Etapa 281: 0,2 h no todo; o fechamento da Etapa 280 sozinho ~27 min).

Medido antes (Fase 0), pelo teste novo `server/tests/api/salvarCadastroQueNaoExiste.api.test.js` contra o index.js de verdade:
- `PUT /api/clientes/999282` -> 200 "Cliente atualizado com sucesso" (nada gravado). Mesmo em `PUT /api/oportunidades/:id`,
  `DELETE /api/clientes/:id` (desativar), `PUT /api/atividades/:id` (4 de 5 cenarios vermelhos; o 5o, a ordem 400 antes do 404, ja verde).
- Vizinhos do mesmo grupo com o mesmo conserto de uma linha (`this.changes === 0` -> 404): `DELETE /api/oportunidades/:id`,
  `DELETE /api/atividades/:id`. Rotas de contatos do cliente nao existem no servidor (nada a incluir).
- Telas: `ClienteForm.js:424` e `OportunidadeForm.js:76` mostram `error.response.data.error` num alert; `Clientes.js:62` e `Atividades.js:330/344`
  mostram toast de erro. O interceptor do `api.js` so trata 401/403/503. Nenhuma tela quebra com 404.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Salvar ou excluir um cadastro que nao existe mais avisa | 45min | mudanca pequena com regra 20-30 min + fechamento (Etapas 280/281) | 45min | Etapa 282, `docs/superpowers/plans/2026-11-30-almoxarifado-etapa282-salvar-cliente-ou-oportunidade-que-nao-existe.md` | horas.js, grupo "Cadastro que nao existe" | 0,5 h | 30min | `b9e14e0f`, `766509c4`, `08697bc0`, `8b5d2899`, `d11d8bd7` |

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-11-30 --ate 2026-11-30 --grupos "Cadastro que nao existe=Etapa 282|cliente que nao existe|oportunidade que nao existe"`

## Fechamento (30/11/2026)

Execucao medida 0,5 h pelo horas.js (linha acima, medida depois do commit de fechamento `d11d8bd7`) -> realizado 30min. Abaixo dos 45 min:
o conserto foi o previsto (uma linha por rota) e o fechamento mediu ~22 min. A suite test:api nao terminou (a maquina ficou sem memoria);
esta registrado no plano. Conclusao para o WhatsApp: `conclusao_2026-11-30_salvar-cliente-que-nao-existe.txt`.
