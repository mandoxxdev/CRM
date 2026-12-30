# Etapa 387 — Clique na tela do Financeiro (01 a 05) e da Fábrica (01 e 02)

> **Situação:** FEITA em 29/12/2026. Só conferência: nenhum código mudou. Os roteiros das Etapas 372, 373, 374, 378, 380, 383, 384 e 385
> (`docs/almoxarifado-guia-etapas-e-testes.md`) foram clicados no navegador, contra o servidor de desenvolvimento local e o banco local.
> Resultado: **nenhuma falha de tela**. As sete specs passam a 🟢; as que têm decisão B pendente dizem isso no status.

## Como foi feito

- `npm run dev` na raiz; login pela API com o usuário de prints (`.env.local`), a sessão posta no `localStorage` da aba (sem digitar senha na tela).
- Para os passos que pedem outro perfil, foram criados quatro usuários **locais** de teste (e-mail `@crm.test`, só no banco local; as senhas foram
  geradas e guardadas no `.env.local`, que não é versionado): um operador da Fábrica (só o módulo Operacional), uma gestora (administra o Operacional)
  e dois compradores (administram o Compras). Criar usuário não manda e-mail (conferido na rota `POST /api/usuarios`).
- Dados de exemplo com nomes reais de uso (contas *ALUGUEL DO GALPAO 2 DEZEMBRO*, *OBRA DA COBERTURA DO GALPAO 3*, *CALDEIRARIA DO TANQUE TQ-07
  PARCELA FINAL*, banco *CONTA MOVIMENTO SICREDI*, OS-003 e OS-004, OP-2026-0001, pedido 000009 etc.) — ficaram no banco local.
- Fila de avisos do almoxarifado conferida antes, durante e no fim (ver Divergência 1).

## Cenários

| Roteiro | Passo | Feito | O que apareceu | Resultado |
|---|---|---|---|---|
| 372 | 1 Nova conta a pagar 1500 | sim | campo vira *1.500,00*; *"Conta criada."*; selo vencido | passou |
| 372 | 2 Editar para 1600,50 | sim | *"Conta alterada."* | passou |
| 372 | 3 Pagar | sim | *"Total pago: R$ 1.600,50"*; *"Conta marcada como paga."*; card Pago sobe | passou |
| 372 | 4 Conta paga: lápis e Excluir | sim | *"Esta conta já está paga. Para mudar o valor ou o vencimento, desfaça a baixa na lista."*; *"Esta conta já está paga. Desfaça a baixa antes de excluir."* | passou |
| 372 | 5 Painel conta a despesa | sim | Despesas incluiu a conta | passou |
| 372 | 6 Desfazer baixa e Excluir | sim | *"Baixa desfeita."*; excluir: *"Item excluído com sucesso"* | passou |
| 372 | 7 Conta da nota | sim | *"Conta gerada por nota fiscal: o valor e o fornecedor vêm da nota e não mudam aqui."*; vencimento mudou | passou |
| 372 | 8 Contas a Receber | sim | *"Conta marcada como recebida."*; *"Baixa desfeita."* | passou |
| 372 | 9 Log do Financeiro | sim | linhas *criada*, *alterada: valor de … para …*, *recebimento …*, *Baixa desfeita* | passou |
| 373 | 1 Nota 30/60/90 | sim | *"Nota processada — estoque atualizado e 3 contas a pagar geradas!"*; 256,66 + 256,66 + 256,68, da emissão | passou (ver Divergência 1) |
| 373 | 2 Nota "Boleto" | sim | aviso *"Confira o vencimento da conta a pagar: ficou em 29/12/2026, o dia da entrada…"* | passou |
| 373 | 3 Fluxo de caixa | sim | *"Lançamento criado."*, *"Lançamento alterado."*; saldo vira negativo e volta | passou |
| 373 | 4 Exportar fluxo | sim | *"Exportação realizada com sucesso!"*; Entrada numérica | passou |
| 373 | 5 Conta bancária −1.500 | sim | *"Conta bancária criada."*; painel *Saldo bancário −R$ 1.500,00* | passou |
| 373 | 6 Relatório por vencimento | sim | grupo *Vencidas* abre; planilha com Resumo e Contas | passou (Observação 2) |
| 373 | 7 Exportar Relatório do painel | sim | *"Relatório exportado."*; três folhas | passou (Observação 1) |
| 374 | 1 Hora extra 2h × 30 → 3h | sim | R$ 60,00 → R$ 90,00 | passou |
| 374 | 2 Rejeitar | sim | *"Informe o motivo da rejeição."*; *Rejeitado* com motivo e nome | passou |
| 374 | 3 Presença em duas vezes | sim | uma linha, 8h; saída 19:00 → 10h / 2h | passou |
| 374 | 4 Atividade: trocar colaborador e OS | sim | *"Atividade atualizada"*; Colaboradores: o novo *Trabalhando* | passou |
| 374 | 5 OP com OS vinculada, depois *— Sem OS —* | sim | *"OP criada"*, *"OP atualizada"*; OS gravada vazia | passou |
| 374 | 6 Kanban OS (legado) | sim | *"Apontamento registrado!"*; Histórico: *"Responsável: RICARDO ALVES MOREIRA · Registrado por PRINTS RELATORIO"* | passou |
| 374 | 7 Planilhas dos relatórios | sim | Produção, Eficiência (50) e Paradas exportadas, colunas numéricas | passou |
| 374 | 8 Usuário sem administrar | sim | Horas Extras **sem nenhum botão**; Presença sem Ações | passou — roteiro errado (Divergência 2) |
| 378 | 1 a 7 Baixa parcial | sim | *"Pagamento lançado. Falta pagar R$ 600,00."*; *"O valor passa do que falta pagar: R$ 600,00."*; *"Desfazer o último pagamento de …? Os outros continuam lançados."*; *"Esta conta já tem pagamento lançado. Desfaça os pagamentos antes de excluir."*; receber com as frases de *receber* | passou |
| 378 | 8 Compras: Falta receber / Só atrasados | sim | o recebido inteiro sai; com os dois, só os atrasados | passou |
| 378 | 9 Frota: multas e planilha | não | fora das specs desta etapa | — |
| 378 | 10 Almoxarifado: busca *oculos* | em parte | *oculos* acha *"Óculos de proteção incolor"*; não há variante maiúscula no banco local; Movimentações não clicado | passou no que deu |
| 380 | 2 Cotação com valor negativo | sim | *"Dados inválidos — Valor total: valor total da cotação não pode ser negativo"* (nada gravado) | passou |
| 380 | 3 Pagamentos do período | sim | abre do dia 1 até hoje, por Dia; sem data: *"Informe o período: a data inicial e a data final."* | passou |
| 380 | 4 Exportar pedidos | sim | últimas colunas *Recebido do item* e *Falta do item*; não há linha de frete no banco local | passou no que deu |
| 380 | 1, 5 Almoxarifado (perfis) e Portal da Frota | não | fora das specs desta etapa | — |
| 383 | 1 Pagar e Desfazer baixa lado a lado | sim | os dois na mesma linha, a pagar e a receber | passou |
| 383 | 2 Janela estreita | sim | simulado (o navegador não aceitou redimensionar): a tabela rola e o Desfazer fica alcançável | passou |
| 383 | 3 Painel: cartões e gráficos | sim | eixo 750 / 1,5k / 2,25k; legenda com % | passou |
| 383 | 4 Títulos das listas | sim | *Contas a Pagar*, *Contas a Receber*, *Fluxo de Caixa*, *Conciliação Bancária*, com subtítulo | passou |
| 383 | 5 Frota: status por extenso | sim | *Em andamento*; Status do veículo *Ativo/Manutenção/Inativo/Vendido* | passou |
| 383 | 6 Compras: títulos | sim | *Fornecedores*, *Pedidos de Compra*, *Cotações*, com subtítulo | passou |
| 383 | 7 Ícones do material | sim | 5 + 3 ou 5 + 4 por linha; código sem quebra | passou |
| 383 | 8, 9 Celular e backup | não | fora das specs; o backup pede o token do servidor | — |
| 384 | 1 Pedido: quem cria não aprova | sim | Status sem *Aprovado* e *"Você criou este pedido e não pode aprová-lo. Peça a outra pessoa que aprova pedidos no Compras."*; o outro comprador vê *Aprovado* e aprova (*"Pedido de compra atualizado"*) | passou |
| 384 | 2 Valor da hora extra | sim | operador: sem *Valor Total* e sem *Valor por Hora*; administrador: a dele com R$ 0,00 | passou |
| 384 | 3 Quem corrigiu não aprova | sim | *"Quem corrigiu a hora extra não pode aprová-la. Peça a outro administrador."*; a gestora aprova (*"Horas extras aprovadas"*) | passou |
| 384 | 4 Colaborador para quem não administra | sim | sem **Excluir**; e-mail travado, a frase só no balão do campo | passou |
| 384 | 5 Finalizar apontamento de outro | sim | operador: *"Só quem iniciou o apontamento, o supervisor ou o administrador da Produção pode finalizá-lo."*; a gestora finaliza (*"Apontamento finalizado"*) | passou |
| 385 | 1 Atividade concluída | em parte | a tela não oferece o gesto (sem Editar, sem campo de situação); a recusa do servidor foi conferida pela página: 409 com a frase da B1922 | roteiro errado (Divergência 3) |
| 385 | 2 Valor por hora 0 | sim | *"Hora extra registrada"*; Editar mostra 0 | passou |
| 385 | 3 Duas abas | sim | *"Esta conta recebeu outro pagamento depois que a lista foi aberta. Atualize a lista e confira qual desfazer."*; lista recarrega | passou |

## Divergências

1. **Um aviso por e-mail foi enfileirado pelo teste e cancelado antes de sair.** O passo 1 da 373 recebeu 20 de 40 rolamentos do pedido; ao processar a
   nota, o alerta de divergência de recebimento entrou na fila de avisos do almoxarifado como *PENDENTE*, para os e-mails do Compras cadastrados no banco
   local (o SMTP está configurado nele). A linha foi marcada *CANCELADO* na hora, com o motivo *"Cancelado: gerado no teste local da Etapa 387"*: zero
   tentativas, sem data de envio — não saiu. Nenhuma outra linha nova até o fim. Decisão **B1929**. Não é defeito: o alerta faz o que a spec manda.
2. **O passo 8 da 374 estava errado desde a Etapa 379.** Dizia que quem não administra o Operacional vê só **Aprovar**; desde a 379 (RN-379.04) aprovar
   também é de quem administra, então ele não vê botão nenhum. Corrigido no guia, com a nota de que estava errado.
3. **O passo 1 da 385 não se faz pela tela.** A atividade concluída não tem **Editar** e o formulário não tem campo de situação; a única saída na tela é
   **Finalizar**. A recusa é do servidor, para integração ou tela antiga — conferida pela página (`PUT` com `em_andamento` → 409). Corrigido no guia.

## Observações (sem falha, por spec)

1. O gráfico e a folha *Meses* do painel somam à receita do mês o a receber vencido em aberto (regra da Etapa 164); por isso dezembro mostra 1.610,50 no
   gráfico e 410 no cartão.
2. No relatório por vencimento, o total do grupo *Vencidas* soma o valor das contas; o cartão *Vencidas* soma o que falta (RN-F2.12).
3. O filtro de situação de Contas a Receber oferece *Pago* e *Recebido*.
4. O campo Combustível do veículo mostra as palavras como guardadas (*gasolina*, *eletrico*). Fora das specs desta etapa.
5. Os downloads do Chrome caíram em Downloads com extensão `.tmp` (conteúdo xlsx certo) — é do navegador desta máquina.

## Próxima tarefa detalhada

Nada ficou pendente nesta etapa. A fila menor continua a do fim de `docs/superpowers/plans/2026-12-29-crm-etapa386-resto-das-mensagens.md`, e **nenhuma
começa sem gatilho**: (a) a pergunta do km muito maior nas telas do gestor só se a **B1915** for respondida "sim"; (c) a baixa lançar no fluxo de caixa
só se a **B1834** for respondida; (d) a coluna *Usuário do sistema* na lista de colaboradores só se pedida (B1916). Sem gatilho, a próxima etapa sai do
mapa do módulo em que o André estiver (`specs/<modulo>/README.md`, Fase 0 da `desenvolver-etapa`). Os passos de roteiro não clicados aqui (378.9, 380.1,
380.5, 383.8, 383.9) são de Frota, Almoxarifado e núcleo, e entram quando o clique dessas specs for a etapa.
