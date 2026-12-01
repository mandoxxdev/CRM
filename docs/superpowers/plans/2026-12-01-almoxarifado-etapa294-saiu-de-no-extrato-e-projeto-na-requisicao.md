# Etapa 294 — O "Saiu de" no extrato do material e no Historico de movimentacoes (D (261) 4) e o projeto no detalhe da requisicao (D (260) 2)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_saiu-de-no-extrato-e-projeto-na-requisicao.md` (1h45), commit `3a3f07a2`.
> Features `specs/modulo-almoxarifado/03-motor-estoque` (o registro das prateleiras da baixa, Etapas 256/257/261), `21-relatorios-dashboards`
> e `04-requisicoes`. **Fatia visivel:** as duas — o *Saiu de* no extrato e no relatorio (tela e planilha) e o campo *Projeto* no detalhe.
> So leitura: nenhuma gravacao, nenhuma trava, nenhum gate novo.

## Por que esta (Fase 0)

As etapas 283 a 293 foram uma cadeia de recusas da entrega antes da baixa; a que sobra (D (293) 1) acontece em ~5 de 1500 cenarios
aleatorios — retorno decrescente. Criterio: algo que quem usa o almoxarifado **ve** (a empresa quer algo na tela toda semana), sem resposta
de negocio pendente, sem cadastro no Almoxarifado, fora de Propostas, em 1h30 a 3h.

- **Escolhida — D (261) 4 + D (260) 2.** O registro de onde a Saida e o Ajuste tiraram as pecas existe desde as Etapas 256/257, mas so a
  tela Movimentacoes o mostra; o extrato do material (o lugar onde se confere a historia de um material) e o relatorio Historico de
  movimentacoes (a planilha que vai para fora) nao. E o detalhe da requisicao nao mostra o projeto, que o formulario grava desde a 260.
  As duas sao leitura de dado que ja existe.
- **Descartadas:** (1) **D (293) 1** — a cadeia; ~5/1500. (2) **C571** — muda o que a entrega aceita, pede decisao. (3) **D (241) 2** (o livre no
  seletor de lote de Devolucoes e de Sobras) — em Devolucoes a peca volta ao estoque (nao ha livre a conferir) e em Sobras ninguem pediu
  (B1548). (4) Os itens 24 a 26 da estimativa de 18/11 (feature 01) — esperam a compradora. (5) **C202** (fracao de material com serie na
  criacao) — **ja resolvido na Etapa 101** (o mapa da feature 04 ainda tinha o item desmarcado: corrigido no fechamento desta etapa, dito).

## Fase 0 — medido (sobre `ce6cc46c`)

- `anexarPrateleirasDaBaixa(rows)` (`server/routes/almoxarifado.js:1439`, Etapa 261) e chamado so pelo `GET /api/almoxarifado/movimentacoes`
  (`:1424`). O `GET /api/almoxarifado/materiais/:id/extrato` (`routes/almoxarifado/extended.js:1072`) le as ultimas 100 movimentacoes sem ele;
  `reportService.relatorioHistoricoMovimentacoes` (chave `historico-movimentacoes`, `reportRegistry.js:147`, 500 linhas, `cancelado = 0`)
  tambem. A planilha projeta pelas `colunas` do registro (`/relatorios/:tipo/export`); coluna montada em JS vai na lista
  `COLUNAS_MONTADAS_EM_JS` da varredura (`relatoriosRegistro.api.test.js`, molde da Etapa 227).
- O texto da tela Movimentacoes (`MovimentacoesAlmoxarifado.js:889`): `Saiu de: ` + partes `"<codigo> <qtd pt-BR>"` unidas por `" · "`; a parte da
  posicao padrao do Ajuste e `"posição padrão"`, linha sem endereco `"sem endereço"`.
- `GET /api/almoxarifado/requisicoes/:id` (`routes/almoxarifado.js:4059`) e `GET /api/requisicoes-material/:id` (`routes/requisicoesMaterial.js:290`,
  a tela dos modulos, `apiPrefix`) devolvem `SELECT *` (com `projeto_id`, `os_id`), sem nome do projeto. O detalhe (`RequisicoesList.js:2091`) nao
  tem Projeto. A regua "o projeto da requisicao; sem ele, o da OS cadastrada" ja existe: `lerProjetosDaFila` (`requisitionService.js:1402`, Etapa
  255, a Fila de separacao) — tabelas core conferidas por PRAGMA.

## Decisoes (B1698)

- **(1)** Um helper so: `anexarPrateleirasDaBaixa` sai da rota para `services/almoxarifado/prateleirasDaBaixa.js` (`anexarPrateleirasDaBaixa(db,
  rows)` + `textoSaiuDe(prateleiras)`), e o `GET /movimentacoes`, o extrato e o relatorio usam o mesmo — os tres numeros nao podem divergir.
- **(2)** No relatorio, uma coluna de **texto** `saiu_de` (rotulo *Saiu de*), sem o prefixo: `"A-01 3 · B-01 3"`; sem registro, `null` (celula
  vazia na planilha, *—* na tela). Descartado: colunas por prateleira (numero variavel) e o JSON cru (ilegivel na planilha).
- **(3)** No extrato, o mesmo `prateleiras` do `GET /movimentacoes` em cada movimentacao e a mesma frase da tela Movimentacoes.
- **(4)** O detalhe ganha `projeto_nome` e `projeto_da_os` (aditivos); `projeto_id` do `SELECT *` fica como esta (contrato intacto). Regua (corrigida na Fase 2, achado 1 — o plano dizia "a da Fila, `lerProjetosDaFila`"): o projeto gravado na requisicao; sem ele, o da OS cadastrada
  **so quando e do mesmo cliente da OS** (`projetosAux.projetoDaOsSql`, a regua da 260). A tela: *Projeto* = nome, com *" (da OS)"* quando
  veio da OS; sem projeto, *—*. Descartado: trocar `projeto_id` pelo da OS (mudaria o que a entrega e a conversao da reserva leem do JSON).

## Regras de negocio

Cenario base: material sem lote, posicao padrao A-01; Entrada 3 em A-01 e 5 em B-01; Saida automatica de 6 (tira A-01 3 e B-01 3).

- **RN-294.01** (extrato, servidor) — `GET /materiais/:id/extrato` → cada item de `movimentacoes` tem `prateleiras`; a Saida: `[{codigo: 'A-01',
  quantidade: 3}, {codigo: 'B-01', quantidade: 3}]`; as Entradas: `[]`. Ajuste do total que drenou B-01: `[B-01 …, {padrao: true, …}]` (a regua da
  261, RN-261.04). Igual, campo a campo, ao `GET /movimentacoes` do mesmo material.
- **RN-294.02** (extrato, tela) — na tabela *Movimentações* do extrato, embaixo da quantidade da Saida: *"Saiu de: A-01 3 · B-01 3"*; a parte da padrao
  *"posição padrão 3"*; linha sem endereco *"sem endereço 2"*; sem registro, nada.
- **RN-294.03** (relatorio) — *Histórico de movimentações* ganha a coluna *Saiu de*: a Saida *"A-01 3 · B-01 3"*, o Ajuste *"B-01 3 · posição padrão 3"*,
  a Entrada vazia (null). Na planilha (`/export`), a coluna *Saiu de* com o mesmo texto. Fracao em pt-BR (*"A-01 1,5"*).
- **RN-294.04** (paridade) — para o mesmo movimento, `textoSaiuDe(GET /movimentacoes .prateleiras)` = `saiu_de` do relatorio = o texto do extrato.
- **RN-294.05** (detalhe, servidor) — `GET /almoxarifado/requisicoes/:id` e `GET /requisicoes-material/:id` devolvem `projeto_nome` e
  `projeto_da_os` (o da OS so do mesmo cliente — Fase 2): (a) requisicao com `projeto_id` P (*Ponte*) → `'Ponte'`, `false`; (b) sem projeto, com OS cadastrada cujo projeto e Q (*Galpão*) →
  `'Galpão'`, `true`; (c) sem os dois (so a OS digitada) → `null`, `false`; (d) OS do cliente 1 com projeto do cliente 2 → `null`, `false` (Fase 2); projeto gravado que nao existe mais → `null`, `false`. `projeto_id` continua
  o gravado (null em (b)). Erro ao ler o projeto (ou o helper rejeitando): 200 sem projeto (Fase 5).
- **RN-294.06** (detalhe, tela) — o detalhe mostra *Projeto*: *"Ponte"*; *"Galpão (da OS)"*; *"—"*.
- **RN-294.07** (sem gate novo) — extrato (`auth` + acesso ao modulo), relatorio (`acao: null`) e detalhe (dono ou admin, nos modulos) como antes.

## Contrato (congelado)

- `GET /api/almoxarifado/materiais/:id/extrato` → `movimentacoes[i].prateleiras: Array<{ localizacao_id: number|null, codigo: string|null,
  quantidade: number, padrao?: true }>` (aditivo).
- `GET /api/almoxarifado/relatorios/historico-movimentacoes` e `/export` → coluna `saiu_de: string|null`, rotulo *Saiu de*, depois de *Saldo após*.
- `GET /api/almoxarifado/requisicoes/:id`, `GET /api/requisicoes-material/:id` → `projeto_nome: string|null`, `projeto_da_os: boolean` (aditivos).
- Sem recusa nova: nenhuma mensagem nova (404 e 403 de antes).

## Tasks (um tronco so — tudo leitura, arquivos pequenos)

- [x] **T1 (tronco)** — `458262f2` — helper `prateleirasDaBaixa.js`; `GET /movimentacoes` passa a usa-lo (sem mudar nada); extrato com `prateleiras`; relatorio
  com `saiu_de` + registro + `COLUNAS_MONTADAS_EM_JS`. Teste `server/tests/api/saiuDeNoExtratoEHistorico.api.test.js` (RN-294.01, .03, .04, .07).
- [x] **T2** — `aa92e277` (com a regua do mesmo cliente, Fase 2 achado 1) — detalhe com `projeto_nome`/`projeto_da_os` nas duas rotas. Teste `server/tests/api/projetoNoDetalheDaRequisicao.api.test.js`
  (RN-294.05, .07; entra pela rota das duas telas).
- [x] **T3 (tela)** — `04f0c2dc` (extrato), `00ecd1c7` (detalhe) — `ExtratoMaterialModal.js` (RN-294.02) e `RequisicoesList.js` (RN-294.06), testes Jest
  `ExtratoMaterialSaiuDe.test.js` e `RequisicoesDetalheProjeto.test.js`.
- [x] **Integracao** — `458262f2` (RN-294.04 pelas tres portas) — no teste do T1, o mesmo movimento pelas tres portas (RN-294.04): Movimentacoes, extrato e relatorio.

## Pontos de atencao

- A varredura do registro roda a `fn` com um `db` espiao (`all/get/run`) — o helper usa `dbAll(db, ...)`, que chama `db.all`; com linhas vazias nao
  consulta.
- `mascararMovimentacoes` copia a linha (`{...linha}`) — anexar antes ou depois tanto faz; anexar antes, como o `GET /movimentacoes`.
- O relatorio exclui estornados (`cancelado = 0`); o extrato mostra todos (a Saida estornada continua dizendo de onde saiu, como em Movimentacoes).

## Fase 2 (revisor fresco, uma passada, com sondas)

1. **[Medio, absorvido em `aa92e277`]** A regua da Fila (`lerProjetosDaFila`) nao confere o cliente: com a OS do cliente A apontando um projeto do
   cliente B, o detalhe diria *"⟨projeto de B⟩ (da OS)"* — o formulario (aux de OS, `projetoDaOsSql`) e a entrega (`resolverClienteDoVinculo`) o
   ignoram. O detalhe usa a regua da 260; a Fila fica com a dela (D (294) 2, B1698).
2. **[Baixo, absorvido]** `projeto_da_os` sem nome resolvido: `!!nome && !projeto_id`; projeto apagado → null (teste proprio).
3. **[Nada]** `instanteDoBancoNoFuso` so mexe em `AAAA-MM-DD HH:MM:SS` (sonda: o texto passa intacto); `formatCelula` da tela tambem.
4. **[Baixo, absorvido]** O literal da padrao (*"posição padrão"*) e o formato (pt-BR, 6 casas) congelados nos tres lugares; o Jest usa as mesmas frases.
5. **[Baixo, absorvido]** O relatorio nao leva `prateleiras` (o codigo apagava; a Fase 5 achou que nenhum teste notava — assercao nova).
6. **[Baixo]** T1 e T2 no mesmo `routes/almoxarifado.js` — rodaram em sequencia (sem paralelo).
7. **[Info]** Nenhuma tela depois do gesto recusa ou desenha errado; 8: a Saida estornada no extrato continua dizendo de onde saiu (Jest proprio);
   9: os dois tetos de 500 nao interagem.

## Fase 5 (revisor fresco, adversarial, sondas executadas no scratchpad `e294-f5`, fora do repositorio)

1. **[Reproduzido, corrigido em `835ca5b6`]** O helper do projeto rejeitando deixava as duas rotas de detalhe penduradas (`.then` sem `.catch` nos
   modulos; `await` fora do `try` no almoxarifado — sonda P1c: TIMEOUT nas duas). Agora viram "sem projeto". Testes: erro do banco em `FROM projetos`
   e o helper rejeitando (prazo de 5 s). Controle: tirar o `.catch` de cada rota derruba o arquivo (rejeicao nao tratada, saida 1). O `catch` dentro do
   helper fica **coberto** pelo das rotas — sabota-lo sozinho nao derruba nada, de proposito (duas camadas; declarado).
2. **[Reproduzido, corrigido em `835ca5b6`]** Tirar o `delete l.prateleiras` do relatorio passava verde — assercao nova, a sabotagem fica vermelha.
3. Nao reproduzidos: o helper movido e identico ao de antes (diff do corpo); desempenho (relatorio de 500 linhas 54 ms, extrato 9 ms, planilha 49 ms);
   nenhuma exposicao nova (a aux de projetos ja lista os nomes com o mesmo `auth`; o detalhe dos modulos continua do dono); OS apagada, sem colunas.

## Divergencias do plano

- A regua do projeto da OS (Fase 2): o plano dizia a da Fila; ficou a da 260 (mesmo cliente). Corrigido acima, dito.
- As expectativas numericas do Ajuste no teste do T1 foram escritas de cabeca e estavam erradas (o Ajuste do total tira primeiro a padrao); trocadas
  pelas medidas, com a paridade contra a tela Movimentacoes no mesmo cenario.
- O `catch` do helper nao tem controle positivo proprio (coberto pelo das rotas) — declarado na Fase 5.

## Retro (4 numeros)

- Rodadas de correcao ate verde: 2 (Fase 2 — a regua do cliente, antes do commit do T2; Fase 5 — `835ca5b6`).
- Achados: Fase 2 — 9 itens (1 medio e 3 baixos absorvidos, 5 confirmacoes). Fase 5 — 2 reproduzidos e corrigidos, 6 nao reproduzidos. Ruido: 0.
- Paralelismo: um tronco so; a Fase 2 rodou em paralelo com os testes do T1, a Fase 5 com a documentacao.
- Defeito que escapou: (preencher na etapa seguinte). Da 293: nenhum apontado.

## Proxima tarefa detalhada — D (294) 2: a Fila de separacao com a regua do projeto do mesmo cliente

- **O defeito (medido na Fase 2 da 294, por leitura; reproduzir pela rota antes):** `lerProjetosDaFila` (`requisitionService.js`, Etapa 255) le
  `ordens_servico.projeto_id` sem conferir o cliente. Com a OS do cliente A apontando um projeto do cliente B, a Fila diz *"Projeto: ⟨projeto de B⟩"*
  e o filtro **Projeto** a poe nesse projeto — enquanto o formulario, a criacao, a entrega e (desde a 294) o detalhe consideram "sem projeto".
- **Caminho provavel:** na consulta das OS de `lerProjetosDaFila`, trocar `SELECT id, projeto_id` por `SELECT os.id, ${await projetoDaOsSql(db, 'os')}
  AS projeto_id FROM ordens_servico os` (a regua da 260). So leitura; o teste `filaSeparacaoFiltros.api.test.js` cria `ordens_servico` sem `cliente_id`
  em parte das suites — `projetoDaOsSql` ja trata (compara com 0).
- **Prova:** cenario da Fila com a OS de outro cliente (antes: o projeto; depois: sem projeto), e o controle (mesmo cliente: o projeto).
- **Ja pronto, nao reabrir:** `projetoDoDetalhe` (a regua do detalhe), o *"Saiu de"* nas tres telas.
- Candidatos depois: o *"Saiu de"* no painel inicial (D (294) 1), **D (293) 1** (a cadeia da entrega, ~5/1500), **D (289) 2**, **D (287) 1**.

## Verificacao (rodada depois de `835ca5b6`, o ultimo commit de codigo, cada suite sozinha)

- `npm run test:api` (`NODE_OPTIONS=--max-old-space-size=4096`): **704/711 arquivos OK**. Dos 7: os 4 aceitos, de outro desenvolvedor
  (`listasNotificacoesPortao`, `propostaBilingueTemplate`, `propostaModeloPortao`, `propostaPdfExigeLogin`), e 3 por `ENOBUFS` (`compraContextoMaterial`,
  `frotasAnexos`, `reservaIdSoEmSaida`) — rodados sozinhos: 14/0, 19/0, 11/0. `saiuDeNoExtratoEHistorico` 7/7, `projetoNoDetalheDaRequisicao` 7/7,
  `relatoriosRegistro` 20/20 e `movimentacoesPrateleirasDaSaida` 8/8 dentro dela.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**. `test:validation` 4/0, `test:safealter` 3/0, `test:sqlite` 16/0.
- Cliente: Jest **279/279 suites, 3566/3566 testes**; build `CI=true` **Compiled successfully**.
