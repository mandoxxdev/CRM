# Etapa 377 (Almoxarifado 1) — filtros nas listas, editar o rascunho, as duas prateleiras na Fila, manutenções da ferramenta, EPI em parte, acabamento

> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-21_almoxarifado-buscas-rascunho-acabamento.txt` (7 itens). Decisões **B1862** a **B1877**;
> limitações **D (377)**; verificação **F (377)**. Specs tocadas: 03, 04, 05, 08, 09, 12, 14, 16, 17 e 25 (bloco "+ Etapa 377" no topo de cada uma).
> **Fatia visível:** a etapa inteira.

## Fase 0 — medido no código

- Movimentações filtrava só tipo e data, na tela; o servidor já aceitava `material_id` e `os_id`. Data torta ou período invertido davam lista vazia sem aviso.
- `returnService.listarDevolucoes` só aceitava `material_id`; `inspectionService.listarHistorico` e `thirdPartyService.listarRemessas` (só `status`) idem.
  A devolução não tem fornecedor; a inspeção tem o da nota (`recebimentos_material_almoxarifado.fornecedor_nome`).
- A **D (353) 3** fala do **motivo da lista**, não só de material e período — o pedido apontava para ela; o filtro do motivo entrou (`9040dad4`).
- Não havia `PUT` de rascunho; `/enviar` não passava por `serializarNaRequisicao` e o `UPDATE` não conferia o status: dois envios juntos mandavam duas vezes
  (o teste `requisicaoPosAprovacaoPortas` fixava isso como "corrida esperada").
- A Fila (`requisitionService`, consulta da fila) e `coletaTexto.js` liam só `origem_separacao_codigo`; o detalhe já lia as outras partes (`anotarPartesDaSeparacao`).
- `GET /ferramentas/:id/manutencoes` existia; a tela só o usava para achar a manutenção aberta.
- `devolucoes_epi_almoxarifado.entrega_id` era `UNIQUE` (uma devolução por entrega); as pernas *DEVEPI-* não se estornavam pelo livro (de propósito).
- O cabeçalho fixo das janelas do almoxarifado ficava transparente: `apple-theme.css` põe `background: transparent !important` em `.almox-modal-header`.

## Tasks

- [x] T1 (item 6) devolução de EPI em parte e Desfazer — `4f90c6cc` (renumeração das B nos comentários: `1f85fd8c`)
- [x] T2 (itens 1 e 2) filtros de Movimentações, Devoluções, Inspeções e Remessas; `server/services/periodo.js` e `client/src/utils/periodo.js` — `f49872fc`;
      motivo da lista nas Devoluções — `9040dad4`
- [x] T3 (item 3) editar o rascunho; envio na trava da requisição — `40b67880`
- [x] T4 (item 4) Fila e lista de coleta com todas as prateleiras — `a0043c3d`
- [x] T5 (item 5) histórico de manutenções da ferramenta — `7169f005`
- [x] T6 (item 7) acabamento — `dbaeae26`; a planilha do Compras volta ao status gravado — `0e7e25f9`
- [x] T7 integração EPI parcial × livro filtrado — `83ab357b`
- [x] T8 documentos

## Achados da revisão própria

- **Duplo envio do rascunho** (achado ao escrever o editar): dois `/enviar` juntos refaziam a aprovação automática. Fechado pela trava e pelo `WHERE status='RASCUNHO'`.
- **EPI, sonda executada** (5 sementes, gestos aleatórios devolver/desfazer/bloquear/desbloquear/saída): 0 problemas; o controle positivo sem a trava do material deu 55.
  A primeira versão da sonda só sorteava "devolver" (PRNG) e chamava o BLOQUEIO do motor direto (dava livre < 0 falso) — corrigidas antes de valer.
- **A D (353) 3 não era o que a estimativa dizia** (material e período): é o motivo da lista. Entrou o filtro; a ordenação pelo motivo ficou de fora.
- **Busca com duas letras acentuadas de caixas diferentes** (*"óculos integração"* × *"Óculos Integração"*) não acha: é o limite B1013 do sistema (**B1870**).
- **Status por extenso na planilha** quebraria fórmula de quem já usa o Excel do Compras (precedente B1860): voltou ao valor gravado.
- O comentário dentro do ramo do ternário em JSX quebrava o build: movido para dentro do elemento.

## Verificação

Servidor, um a um: `epiDevolucaoParcial` 15/0 (com corrida e falha no meio), `listasFiltrosPeriodo` 8/0, `rascunhoEdicao` 8/0, `filaSeparadoDeDuasPrateleiras` 2/0,
`almox377Integracao` 2/0; vizinhos rodados um a um, sem falha: 88 arquivos de EPI/estoque, 103 de frota/devolução/inspeção/remessa/terceiro/movimentação/período,
44 de requisição/envio/rascunho/trava, os de fila/separação/entrega/coleta (um ajustado: `filaSugestaoColeta` fixava as chaves do item, + `separado_de`) e os
de devolução/motivo. Ajustados por mudança intencional: `requisicaoPosAprovacaoPortas` (a corrida do envio agora é 0) e `RemessasTerceirosAlmoxarifado.test`
(*Enviada*). Sabotagens: 8 no EPI, 5+1 nos filtros, 3 no rascunho, 1+1 na Fila, 1 nas manutenções, 2 no acabamento, 1 no motivo (servidor e tela), 1 na
integração — todas vermelhas no cenário certo. Tela: as pastas `components/almoxarifado`, `components/compras`, `Compras` e `utils` de uma vez, 212 suítes / 3062 testes, sem falha; build com `CI=true` compilado sem aviso.

## Retro

Rodadas até verde: 2 a 3 por item. Achados da revisão: 6 reais. Galhos em paralelo: nenhum.

## Próxima tarefa detalhada

**A busca de material sem acento nas listas do Almoxarifado (B1870, limite B1013).** Hoje `condicaoDeBusca` (`server/services/buscaSemCaixa.js`) procura o termo
como veio, em MAIÚSCULAS e em minúsculas; *"oculos"* não acha *"Óculos"* e *"óculos integração"* não acha *"Óculos Integração"*. Caminho medido sem coluna
nova (o cadastro é do Compras): uma função `semAcentoSql(expr)` com `REPLACE` encadeado das letras acentuadas do português (á à â ã é ê í ó ô õ ú ç, nas duas
caixas → a letra sem acento) aplicada à coluna e ao termo (normalizado em JS com `normalize('NFD').replace(/\p{M}/gu, '')`), comparando por `LIKE` (que já
ignora a caixa ASCII). Opção `{ semAcento: true }` em `condicaoDeBusca`, ligada primeiro nas quatro listas da 377 (`GET /movimentacoes`, `listarDevolucoes`,
`listarHistorico`, `listarRemessas`); as demais buscas do sistema ficam como estão até medir o custo (o `REPLACE` impede índice; as listas já são limitadas).
Pontos de atenção: `ESCAPE '\'` continua; o termo com `%`/`_` vale como texto; teste com controle positivo (*"oculos"* acha *"ÓCULOS"*, *"Óculos"* e
*"óculos"*; *"acao"* acha *"AÇÃO"*); o texto de **B1870** e da seção 6.11 do manual muda junto.
