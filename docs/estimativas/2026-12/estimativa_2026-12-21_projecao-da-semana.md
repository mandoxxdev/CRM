# Projeção da semana 20 a 26/12/2026

Pedido do André (21/12/2026): plano da semana com 30 h. Levantamento só de leitura, item a item no código (28 candidatos). Fora: Propostas, menu lateral e Lista de Preços (Matheus). As conferências de autoria: o Financeiro não tem commit do Matheus desde 13/02; a Produção teve o último em 24/11.

Régua recalibrada em 21/12: na semana de 14 a 19/12, 47h15 estimadas viraram 22h45 realizadas (48%), média de ~35 min por item. Os tempos daqui são o realizado provável, não a régua antiga de 1h15 a 1h45 por fatia de motor.

| Itens | Fonte no código | Resposta nossa (reversível) |
|---|---|---|
| 1, 2 | `Financeiro.js` (Novo/Editar levam à própria lista), `App.js` sem rota, `financeiroContas.js` só GET | campos = colunas atuais; categoria de lista editável |
| 3 | nenhum UPDATE em contas_pagar/receber | baixa total primeiro; quem tem o Financeiro dá baixa |
| 4 | `receiptService.js:2126` grava data de entrada como vencimento | condição de pagamento do pedido; sem ela, campo na nota; parcelas = uma conta por parcela |
| 5 | `index.js` fluxo/bancos só GET | saldo digitado |
| 6, 7 | `Financeiro.js` "em desenvolvimento"; sem caso fluxo_caixa | fornecedor, vencimento e categoria |
| 8, 9, 10 | formulários chamam rota que não existe | rejeitar pede motivo; quem corrige = administrador do Operacional |
| 11 a 14 | OrdemProducaoFormPage, rota de apontamentos sem tela, RelatoriosProducao | — |
| 15 | servidor já devolve o recebido por linha | — |
| 16 | `index.js` decisão só muda status | item sem material do cadastro entra como texto a completar pelo Compras |
| 17 | B133, D-320 | avisa, não bloqueia |
| 18, 19 | plano 367; B1820 | — |
| 20 a 24 | C4, C19, C34 da Frota; `frotasEntityConfigs.js` | saída sem retorno em 24 h |
| 25 a 29 | servidor já filtra; D(353) 3, D(354) 4, D(270) 3, D(177) 1 | — |
| 30 | D(362) 1 e 4 | desfazer só pelo administrador |
| 31 | vistos ao tirar os prints de 14-19/12 | — |

Reserva, se sobrar tempo: trocas grandes de pacotes (versão do Node na publicação, leitor de planilhas, ferramenta que monta as telas).
