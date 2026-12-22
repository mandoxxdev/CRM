# Estimativa — regras de acesso e senhas (21/12/2026)

Itens "em aberto" da análise de segurança de 21/12 que o caminho reversível resolve sem a área do Matheus (Propostas, Layout.js, Lista de Preços). Detalhes só no relatório reservado, fora do repositório.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Usuário novo sem acesso | 45min | regra + tela + aviso | 45min | Acesso 1 | pacote | 0,26 h (rateio de 1,2 h) | 30min | 0e1e929b, 6ebb7b3e |
| 2 | Aprovação de hora extra | 45min | regra + tela | 45min | Acesso 1 | pacote | 0,26 h (rateio de 1,2 h) | 30min | f1d7a2b3 |
| 3 | Comprador não aprova a própria | 30min | regra | 30min | Acesso 1 | pacote | 0,17 h (rateio de 1,2 h) | 30min | 3cd3dc74 |
| 4 | Senha mínima 8 | 30min | regra + telas | 30min | Acesso 1 | pacote | 0,17 h (rateio de 1,2 h) | 30min | 823dce1a, 6ebb7b3e |
| 5 | Rascunho do pedido apagado ao sair | 30min | tela | 30min | Acesso 1 | pacote | 0,17 h (rateio de 1,2 h) | 30min | fef013d8 |
| 6 | Mensagens de recusa sem termo interno | 30min | varredura | 30min | Acesso 1 | pacote | 0,17 h (rateio de 1,2 h) | 30min | eda73702, ee9e17fe |

Medir: `horas.js --desde 2026-12-20 --ate 2026-12-26 --autor "Andre Melo" --grupos "Acesso 1=^Acesso 1"`

Fechamento (21/12/2026): o horas.js mediu 1,2 h para o pacote (Etapa 379, com a correcao dos testes que a suite pegou); cada tarefa fecha em 30 min. Realizado: 3h de 3h30. Verificacao: test:api 817/819 (a de Propostas e a corrida dos supers, corrigida no teste em seguida: 8/8), almoxarifado 44/44, telas 4225/4225, build ok.
