# Projeção da semana 14 a 19/12/2026

Pedido do André (14/12/2026): estimar a entrega da semana para ver se há tarefa para encher as 30 h. Levantamento só de leitura das specs
(mapas do Compras, do Almoxarifado e da Frota), dos planos 347 e 348 e das letras C/D/E dos documentos de novidades. Respostas às perguntas
abertas pelo caminho reversível (decisão do André, 14/12). Fora: Propostas, menu lateral e Lista de Preços (Matheus).

Régua: cada fatia mediu 0,6 a 1,4 h nas Etapas 334-348; o tempo de cada item é o realizado provável (45 min a 1 h por fatia).

| # | Item | Fonte | Resposta nossa | Informado |
|---|---|---|---|---|
| 1 | Inventário com motivo da lista | plano 348, próxima tarefa | — | 2h |
| 2 | OS de lista na requisição | novidades almox C426 | lista de OS cadastradas; texto antigo só leitura | 1h30 |
| 3 | Aviso de material de cliente sem reserva | C430 | — | 45min |
| 4 | Filtro "Baixo" em Materiais | C398 | regra do selo (até 1,5 x o mínimo) | 45min |
| 5 | Motivo da lista na lista de devoluções | plano 347, B1742 | ler do lançamento, sem coluna | 45min |
| 6 | Motivo no documento da NC | D (348) 1 | — | 45min |
| 7 | Lista obrigatória p/ estorno, bloqueio, desbloqueio, devolução | B1721, B1730 | incluir, desligado | 1h30 |
| 8 | Gestor lê a trilha do inventário | B33 (b) | só leitura | 45min |
| 9 | Contagem dos setores só para quem administra | B41 | esconder | 30min |
| 10 | Validade de uso do EPI | spec 25:82 | dias de uso no cadastro do Compras | 2h30 |
| 11 | Devolução de EPI | spec 25:81, B1167 | volta à Quarentena; ficha marca a data | 2h30 |
| 12 | Botão de entrega apagado com prateleira bloqueada | C570 | — | 45min |
| 13 | Entrega automática pula prateleira bloqueada | C571, D (292) 1 | lote sai em pedaços; senão recusa antes de baixar | 1h45 |
| 14 | "Sai de" desconta o separado de outro item | D (284) 1 | — | 1h30 |
| 15 | Saída por série respeita as separadas | D (284) 2 | — | 1h30 |
| 16 | Reabrir OS reserva de novo | C427 | reserva o livre até o comprado; sem livre, avisa | 1h30 |
| 17 | Reserva de outro dono em lote bloqueado | B141 (3) | — | 1h |
| 18 | Recusar antes de baixar (casos raros) | D (278) 1, D (288) 2, D (325) 1, D (326) 1 | fazer | 3h30 |
| 19 | Quantidade da janela = aceita | D (283) 1, D (285) 1, C569 | fazer | 2h30 |
| 20 | Frota: revisão antiga para de alertar | C412 | vale a mais recente | 45min |
| 21 | Frota: km menor no gestor | B36, D10 | só ao criar | 1h30 |
| 22 | Frota: consumo esperado da máquina | D12 | campo opcional; sem número, sem alerta | 1h30 |
| 23 | Frota: tirar "Novo Checklist" do menu | C5 | sai do menu; registros ficam | 30min |
| 24 | Frota: consumo em "Meus registros" | D13 | mostrar | 45min |
| 25 | Frota: menu sem recarregar | C22 | — | 45min |
| 26 | Financeiro: contas vencidas | C411 | calculado na hora, sem gravar | 45min |
| 27 | Fábrica: OS cancelada fora de vencidas | C424 | tirar (conferir que não é área do Matheus) | 30min |
| 28 | Compras: pedido de cotação | B99 | versão simples, sem convidar fornecedor | 2h30 |
| 29 | Regra de quem configura igual na tela e no servidor | G9 (compras) | — | 30min |

Total: 38h15, mais as 4h30 da estimativa `estimativa_2026-12-14_respostas-das-perguntas-abertas` (realizado provável ~3 h).

Fora, por falta de dado (resposta nossa não resolve): os 4 veículos e a seção 3 do formulário da Frota; os formulários de EPI da empresa;
Engenharia/BOM e Produção/OP (features 21 e 06). B11 (dupla aprovação do ajuste de inventário): resposta "a dupla permissão que existe basta".

Riscos: itens 13 a 19 mexem na entrega e na trava por material (podem passar de 1,4 h por fatia e não aparecem na tela); respostas que mudam a
tela (2, 4, 21, 11) podem precisar voltar atrás; 26 e 27 tocam Financeiro e Fábrica — conferir que não são área do Matheus antes.
Cada item ganha a própria estimativa detalhada quando começar (skill estimativa-de-tarefas).
