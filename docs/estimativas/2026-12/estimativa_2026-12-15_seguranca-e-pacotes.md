# Estimativa — análise de segurança e pacotes (15/12/2026)

Pedido do André (15/12/2026): só a estimativa, sem começar.
Medido: ~990 rotas (279 em `server/index.js` + 711 em 17 arquivos de rotas), ~217 mil linhas de JS fora de testes; server 15 dependências (express 4, jsonwebtoken 9, multer 2, sqlite3 5, puppeteer 24), client 24 (react 18, react-scripts 5.0.1, sem manutenção — troca é grande e fica listada, não feita).
Régua: revisão por agentes em paralelo por módulo, uma suíte por vez (memória baixa); correções pequenas dentro; achados grandes com estimativa própria.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | npm audit/outdated nos 3 package.json, atualizar o seguro, suítes | 1h30 | — | 1h30 | Seguranca e pacotes | pacote | 0,52 h (rateio de 1,9 h) | 45min | c4f35ba7 |
| 2 | Autenticação e autorização das ~990 rotas, JWT, senha, storage | 2h | — | 2h | Seguranca e pacotes | pacote | 0,69 h (rateio de 1,9 h) | 45min | 05dcf545, acf60ca5, 143d6542, 74e173cb, 1b5d2ca1, 43ddb880, 06ea571f |
| 3 | Injeção SQL, XSS, uploads/PDF, segredos, cabeçalhos/CORS | 2h | — | 2h | Seguranca e pacotes | pacote | 0,69 h (rateio de 1,9 h) | 45min | a5a684d5, 2ba0f6b9, 44581999, 8260bf60, de4ce2a8, 5d65d168 |

Medir: `horas.js ... --grupos "Pacotes=pacotes|npm;Seguranca=seguranca"` (ajustar quando começar).

Fechamento: feito em 21/12/2026, como complemento da semana de 14 a 19/12 (pedido do Andre). O horas.js mediu 1,9 h (`--desde 2026-12-20 --ate 2026-12-26 --grupos "Pacotes=^Pacotes;Seguranca=^Seguranca"`), rateadas pela estimativa e arredondadas para cima. Realizado: 2h15 de 5h30. Verificacao: test:api 793/794 (a de Propostas), almoxarifado 44/44, telas 4047/4047, build ok. Rotas de fato: 785 (a estimativa dizia cerca de 990: contava registros repetidos).
