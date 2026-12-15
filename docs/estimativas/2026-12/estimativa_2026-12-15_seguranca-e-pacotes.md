# Estimativa — análise de segurança e pacotes (15/12/2026)

Pedido do André (15/12/2026): só a estimativa, sem começar.
Medido: ~990 rotas (279 em `server/index.js` + 711 em 17 arquivos de rotas), ~217 mil linhas de JS fora de testes; server 15 dependências (express 4, jsonwebtoken 9, multer 2, sqlite3 5, puppeteer 24), client 24 (react 18, react-scripts 5.0.1, sem manutenção — troca é grande e fica listada, não feita).
Régua: revisão por agentes em paralelo por módulo, uma suíte por vez (memória baixa); correções pequenas dentro; achados grandes com estimativa própria.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | npm audit/outdated nos 3 package.json, atualizar o seguro, suítes | 1h30 | — | 1h30 | — | — | — | — | — |
| 2 | Autenticação e autorização das ~990 rotas, JWT, senha, storage | 2h | — | 2h | — | — | — | — | — |
| 3 | Injeção SQL, XSS, uploads/PDF, segredos, cabeçalhos/CORS | 2h | — | 2h | — | — | — | — | — |

Medir: `horas.js ... --grupos "Pacotes=pacotes|npm;Seguranca=seguranca"` (ajustar quando começar).
