# Etapa 383 (Financeiro, Compras, Almoxarifado, Frota e núcleo) — revisão de telas, acabamento visual, backup e desempenho

> Origem: itens da fila de dezembro (revisão de telas, acabamento visual, prova de backup, pacotes e desempenho). O código foi entregue antes desta
> documentação, em commits separados por assunto; este plano registra o que foi feito, a divergência e a próxima tarefa.
> Decisões **B1924** a **B1927** na letra B de `docs/almoxarifado-novidades-por-etapa.md`.
> **Fatia visível:** os botões **Pagar** e **Desfazer baixa** lado a lado, os títulos das listas, os cartões e gráficos do Painel Financeiro, o status da
> Frota por extenso, os ícones da lista de materiais, a caixinha dos filtros no celular.

## Tasks

- [x] **T1 — Botões com texto na coluna de ações (Financeiro)** — `c26c010d`. A regra geral do tema espremia todo botão da coluna de ações num quadrado de
  30 px (pensada para os ícones); **Pagar/Receber** e **Desfazer baixa** se sobrepunham e o clique em **Pagar** caía no **Desfazer baixa**. Botão com texto
  leva `.btn-acao-texto` e fica fora da regra (altura de 30 px). Na janela **Pagar conta** com pagamentos, `maxWidth` 700 e a tabela dentro de
  `.baixa-pagamentos-rolagem`. Descartado: mexer na regra geral (mudaria todas as tabelas). Teste: `FinanceiroBaixaParcial.test.js` (RN-F3.01 e RN-F3.09,
  nas duas listas); controle positivo: sem a classe, os dois caem.
- [x] **T2 — Lista de materiais (Almoxarifado e Compras)** — `7d41e3ea`. Ícones em grade de 5 colunas (2 linhas) e código sem quebra; a regra geral de
  quebra da `.almox-actions` continua. Achado por varredura automática de 106 telas (botão cortado, botões sobrepostos, rolagem lateral) e olhando as telas;
  a varredura só achou o Contas a Pagar (T1) e um falso alarme no botão com brilho das Aprovações do Comercial.
- [x] **T3 — Painel Financeiro, gráficos, títulos do Financeiro, status da Frota** — `0bdc6b54`. Partes de dentro do cartão sem sombra nem fundo
  (`glass-override.css`); `eixoEmMil` (1,5k, 2,5k); pizza com `Legend` e a porcentagem na fatia; `TITULOS_DA_SECAO` (Contas a Pagar, Contas a Receber,
  Fluxo de Caixa, Conciliação Bancária); `rotuloDoSelo` na Frota (lista e selects). Teste novo `RevisaoDeTelas.test.js`; controle positivo: com o
  arredondamento antigo e o código cru, os 3 casos caem.
- [x] **T4 — Títulos das listas do Compras** — `dc7b1bb0`. Fornecedores, Pedidos de Compra, Cotações. `Compras.test.js` e `CotacaoForm.test.js` usavam o
  subtítulo antigo como marca da lista de cotações e passaram a usar o novo.
- [x] **T5 — Caixinha de marcar dos filtros no celular** — `0ae998d4` (`apple-celular.css`, 18 px ao lado do texto).
- [x] **T6 — Backup provado restaurando o zip** — `cc8aff5e`. Teste novo `backupVoltaInteiro.api.test.js` (servidor real, `GET /api/backup`, zip aberto
  numa pasta limpa, comparação tabela por tabela, registro marcado e anexo byte a byte). **Divergência:** a tarefa era só provar; ao escrever o teste
  apareceu o defeito do zip com os arquivos vivos (download pendurado com muita gravação, 3 de 3) e do erro do archiver engolido. A rota passou a tirar a
  foto com `VACUUM INTO` (500 *"Não foi possível gerar o backup agora. Tente de novo em instantes."*; erro no meio do zip → log e `res.destroy`). Roteiro
  `docs/backup-como-restaurar.md`; o guia de treinamento (7.5.3) dizia que havia botão Restaurar e estava errado. **B1924.** Controle positivo: com a rota
  antiga, o caso de carga cai por tempo esgotado.
- [x] **T7 — Pacotes 3** — `99912dbb`. axios 1.22 → 1.23 nas telas (audit 0). Os 4 avisos do servidor (`tar` ×3, `minimatch` ×1) ficam. **B1925.**
- [x] **T8 — Desempenho** — `7cbc35b2`. Medido com carga (20 mil contas a pagar, 10 mil a receber, 20 mil no caixa, 10 mil materiais, 100 mil
  movimentações, 10 mil pedidos, 20 mil requisições). Índice em `created_at` das movimentações (60 ms → 25 ms); teste `indiceListaMovimentacoes.api.test.js`
  (índice e plano; controle positivo: sem o índice, os 2 casos caem). Paginação das listas inteiras (contas a pagar 8 MB, materiais 19 MB) não feita.
  **B1927.**
- [x] **T9 — Levantamento da troca para o Postgres** — `4dceac82`, `docs/postgres/levantamento-troca-sqlite-postgres_2026-12-29.md` (nada de código).
- [x] **T10 — Documentação** — novidades (seção da Etapa 383, **B1924** a **B1927**), guia (seção da Etapa 383 com roteiro), manual (backup: o que vai no
  zip, a recusa, a restauração pelo roteiro; o backup não é baixado pela tela), este plano. A pasta `backend/` ficou (**B1926**).

**Não verificado no fechamento da documentação:** a suíte inteira não foi rodada (máquina com pouca memória; os testes acima foram rodados nos commits de
código, segundo as mensagens deles); nenhum clique do roteiro do guia foi dado.

## Próxima tarefa detalhada

Não repetida aqui: é a mesma do fim de `docs/superpowers/plans/2026-12-29-crm-etapa384-385-seguranca-e-revisao.md` (seção "Próxima tarefa detalhada") —
a fila do cabeçalho de `docs/almoxarifado-guia-etapas-e-testes.md` e, vazia, a feature 🔴/🟡 de maior valor do mapa do módulo, medindo antes de prometer e
com a estimativa gravada antes do código.

**Pontos de atenção que esta etapa acrescenta:** se o volume crescer (centenas de contas ou milhares de materiais), a paginação de contas a pagar e de
materiais (**B1927**) muda o contrato das rotas — a tela hoje filtra a lista inteira; o backup pede espaço livre no temporário do servidor do tamanho do
banco (**B1924**); o `npm audit` do servidor continua com 4 avisos conhecidos (**B1925**) — não usar `--force`.
