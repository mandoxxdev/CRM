# Etapa 327 (Frota) — o status da manutencao conferido ao salvar (D21)

> Estimativa: item 5 de `docs/estimativas/2026-12/estimativa_2026-12-09_proximos-desenvolvimentos.md` (45min, informada em 09/12).
> Ponto de partida: a "proxima tarefa detalhada" da Etapa 326 e o item 2 da proxima tarefa do plano da Frota 14
> (`2026-12-01-frotas-etapa14-fim-da-manutencao.md`). Numeracao: a unica do projeto (a Frota estava na 14; esta e a 327).

## Medido antes (Fase 0)

- `frotasService.createManutencao` gravava `data.status || 'concluida'`; `updateManutencao`, `data.status ?? current.status` (o `''`
  gravava vazio). Nenhuma outra porta grava `frotas_manutencoes` (`grep "INSERT INTO frotas_manutencoes"`: so o servico).
- Valores: `agendada`, `em_andamento`, `concluida` (a tela, `STATUS_MANUTENCAO` de `frotasEntityConfigs.js`, mostra Planejada / Em
  andamento / Concluida; a planilha, `exportacaoService.js`, os mesmos nomes). O banco local tem 0 manutencoes; o de producao, nao medido
  (consulta A10).
- A estimativa diz "Agendada"; a tela diz **Planejada** para o valor `agendada` desde a Etapa 14 — os documentos usam Planejada.
- O `UPDATE` condicional da RN-F14.13 (`WHERE status IS ? AND veiculo_id IS ?`) compara o **gravado**; nao foi mexido.

## Contrato

- `POST /api/frotas/manutencoes` e `PUT /api/frotas/manutencoes/:id`: `status` fora de `agendada|em_andamento|concluida` (aparado) →
  **400** `{ error: "Status da manutenção inválido. Use agendada (Planejada), em_andamento (Em andamento) ou concluida (Concluída).",
  code: "STATUS_MANUTENCAO_INVALIDO" }`, nada gravado.
- POST vazio → `concluida`. PUT vazio → o gravado. PUT igual ao gravado (aparado) → o gravado, mesmo fora da lista (B115).
- Tela: `statusForaDaLista` / `avisoStatusForaDaLista` em `frotasEntityConfigs.js`; o select ganha a opcao `"(texto) (fora da lista)"` e
  o `aviso` do campo (o mecanismo `field.aviso` da Etapa 2) — B116.

## Tasks

- [x] **T1 (servidor + tela)** — `c3cf0193` — `lerStatusDaManutencao` e `statusDoPutDaManutencao` em `frotasService.js`; a opcao e o aviso
  em `frotasEntityConfigs.js`. Testes: `server/tests/api/frotasStatusDaManutencao.api.test.js` **5/5** (sobre HEAD **0/5**),
  `client/src/components/frotas/FrotasStatusDaManutencao.test.js` **3/3**.
  **Sabotagens (perl, ancora contada = 1, copias em pastas separadas do scratchpad para servidor e tela, md5 antes/sabotado/restaurado):**
  S1 servidor: a regua aceita qualquer texto (`if (!s) throw`) (`cba1ea14…` → `390c8ecb…` → `cba1ea14…`) → 4 de 5 vermelhos: .01a (o
  `201` de "em andamento" no lugar do 400), .02 (o 400 do PUT), .03 (a ultima asserção, "trocar para outro texto fora da lista
  recusa") e .04 (o POST do motorista com "pendente"); o .01b (os tres da lista e o aparado) fica verde — ele nao testa recusa.
  S2 servidor: sem o "igual ao gravado passa" (`cbb69f08…`) → so o .03, pela primeira asserção (400 em vez de 200 ao editar o custo).
  S3 tela: `statusForaDaLista` devolve sempre null (`0b8df33b…` → `720d8ec7…` → `0b8df33b…`) → `● RN-327.05 … › o select mostra o
  gravado…` (linha 101, a lista de opcoes) e `● … › escolher um da lista…` (linha 114, o aviso); o terceiro (a recusa do servidor) verde.
- [x] **T2** — suites (abaixo) e fechamento.

## Divergencias do plano

- A proxima tarefa da 326 sugeria a mensagem *"Status inválido"* (a do veiculo). Ficou uma frase propria com os tres aceitos (o pedido
  da estimativa: "aviso quando vier outro valor"), com codigo e nome — quem recebe a recusa e quem chama a API direto.
- "Aviso" da estimativa: a tela nunca manda outro valor (select). O aviso virou o do **gravado** fora da lista (B116).
- Sem Fase 2/Fase 5 por agente fresco (fatia de 45min da fila de 09/12).

## Retro (4 numeros)

- Rodadas de correcao ate verde: 0 no codigo (o teste da tela perdeu o `*/` do cabecalho na montagem; corrigido antes do primeiro verde).
- Achados de revisao: nenhuma revisao por agente fresco.
- Paralelismo: nenhum.
- Defeito que escapou (da 326): nenhum medido.

## Verificacao

Rodada sobre `c3cf0193` (arvore identica antes do commit), cada suite sozinha:

- Os 34 arquivos de Frota de `server/tests/api` (`frotas*.api.test.js` e `vencimentosFrotasFinanceiroNoDiaLocal`), laco um a um com o
  codigo de saida: **34/34 OK**.
- Tela: `src/components/frotas` + `Etapa164FrotasFinanceiro` (`--maxWorkers=2`): **26 suites / 325 testes**, 0 falhas.
  `CI=true npx react-scripts build`: **Compiled successfully**.
- `npm run test:api` completo, `test:validation`, `test:safealter`, `test:sqlite`: **nao rodados** (pouca memoria; sem schema tocado).

## Proxima tarefa detalhada — item 6 da estimativa de 09/12: Frota D22 (o portal le os veiculos de novo ao abrir a Saida)

Fila: `docs/estimativas/2026-12/estimativa_2026-12-09_proximos-desenvolvimentos.md`, item 6 (30min, informada): *"Ao abrir a saída no
portal do motorista, a lista de veículos é lida de novo, para não oferecer um veículo que entrou em manutenção com a tela aberta."*

- **Onde:** `client/src/components/frotas/FrotasPortalMotorista.js` (o seletor que mostra "(em manutenção — indisponível)"); a lista vem
  de `GET /api/frotas/portal/inicio` (`portalService`). Medir se ela e lida so ao montar a pagina.
- **Contrato provavel:** abrir a **Saida** (o botao do menu do portal) pede o `/portal/inicio` de novo e troca a lista; falha da leitura
  nao trava o formulario (fica a lista de antes). O servidor ja recusa a saida de veiculo em manutencao com *"Veículo em manutenção. Fale
  com o gestor da frota."* — conferir pela rota (`POST /api/frotas/portal/registros`) e travar a frase num teste.
- **Pontos de atencao:** Jest com a fronteira HTTP mockada; o portal tem varios formularios (Saida, Retorno, Inspecao, Abastecimento) —
  so a Saida esta no pedido; o painel tem cache de 30 s (nao e o portal).
