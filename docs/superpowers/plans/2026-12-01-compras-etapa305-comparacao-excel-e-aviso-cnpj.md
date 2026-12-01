# Compras Etapa 305 — comparação de cotações no Excel e aviso de CNPJ no fornecedor

> Plano da etapa (01/12/2026). Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-01_comparacao-no-excel-e-aviso-de-cnpj.md`
> (`7d5d04bd`, 1h30 = 45min + 45min). Numeração unificada: continua da 304 (Compras).

## Por que esta

- **(1) Exportar a comparação** — a "próxima tarefa detalhada" do plano da 304. Medido (Fase 0, sobre `318be290`):
  `client/src/utils/exportExcel.js` já tem `exportToExcel` e `exportMultipleSheets` (`XLSX.utils.json_to_sheet`: valor `number` vira
  célula numérica). A comparação inteira sai de `montarComparacao` (`comparacaoDeCotacoes.js`); a planilha só **traduz** colunas e linhas,
  sem recalcular o destaque. Só tela, nenhuma rota.
- **(2) Aviso de CNPJ** — ficou abaixo de 1h com o item 1, então entra um candidato da lista de descartados da 304 que não precisa de resposta
  de negócio. A 304 descartou *"validação de formato de CNPJ/e-mail e `UNIQUE` de CNPJ"* porque o **bloqueio** por CNPJ duplicado esbarra
  em cadastros antigos com duplicata (o que fazer com elas é do Compras). Um **aviso** que não bloqueia não precisa dessa resposta (B103).
  Medido: `client/src/utils/cnpj.js` tem `validarCNPJ` (módulo 11); a ficha (`FornecedorFicha.js`) só o usa para decidir a consulta
  automática — salvar com dígito errado passa calado; `GET /api/compras/fornecedores` devolve a lista com `id`, `razao_social`,
  `nome_fantasia`, `cnpj`, `status` (projeção `COLUNAS_FICHA`, sem `planilha_dados` desde G2). A ficha serve a página
  (`FornecedorForm`) e a janela do F2 (`FornecedorModal`, no pedido, na cotação e no grupo) — o aviso aparece nas duas. Só tela.

## Decisões (letra B de `docs/compras-novidades-por-etapa.md`)

- **B103 — CNPJ errado ou repetido só avisa, não bloqueia.** **Descartado:** recusar no salvar (tela ou servidor) e o `UNIQUE` — há
  cadastros antigos com CNPJ em texto livre ("ISENTO", 11 dígitos, estrangeiro) e com duplicata, e travar o salvar deles sem o Compras dizer
  o que fazer com as duplicatas impediria editar outros campos desses fornecedores. Reversível: virar bloqueio é trocar o aviso por
  `setErro` no `handleSubmit` + a recusa no servidor.
- **B104 — a planilha tem duas folhas e 3 colunas por cotação.** "Comparação" (uma linha por material: preço unitário, quantidade e unidade
  de cada cotação, o menor preço e quem o fez) e "Cotações" (o cabeçalho de cada cotação). **Descartado:** uma folha só com o cabeçalho das
  cotações em linhas de título acima da tabela (quebra o filtro/ordenar do Excel, que precisa de uma linha de cabeçalho só) e exportar o
  HTML da tabela (`exportTableToExcel` — o preço sairia como texto "R$ 1,50").

## Regras de negócio

### Item 1 — Excel

- **RN-305.01 — o botão.** Na tela **Comparar cotações**, o botão **"Exportar Excel"** (`data-testid="btn-exportar-comparacao"`,
  `className="btn-secondary"`, ícone `FiDownload`) aparece **só** com a tabela na tela — não aparece com a mensagem de erro (quantidade ou
  falha) nem durante o "Carregando...". Clicar chama `exportMultipleSheets(folhas, nome)` uma vez e mostra o toast
  *"Exportação realizada com sucesso!"*; se a exportação lançar, toast de erro *"Erro ao exportar dados"* (as mesmas literais da aba).
  Nada vai ao servidor.
- **RN-305.02 — o arquivo.** Nome `comparacao-cotacoes-AAAA-MM-DD` (data local de hoje; o helper acrescenta `.xlsx`). Folhas, nesta ordem:
  `Comparação` e `Cotações`.
- **RN-305.03 — o rótulo de cada cotação nos títulos.** `numero` da cotação; vazio → `#<id>`. Se dois rótulos coincidirem, o segundo em diante
  ganha ` (#<id>)` (as chaves do `json_to_sheet` precisam ser únicas, senão uma coluna apaga a outra).
- **RN-305.04 — folha Comparação.** Uma linha por linha de `montarComparacao(...).linhas`, **na mesma ordem da tela**. Colunas, nesta ordem:
  `Material` (o rótulo da tela); para cada cotação, na ordem das colunas da tela: `Preço unit. <rótulo>`, `Qtd <rótulo>`, `Un <rótulo>`;
  depois `Menor preço` e `Fornecedor do menor preço`. **Toda linha tem toda chave, nesta ordem** (célula vazia = `''`, nunca ausente): o
  `json_to_sheet` tira os títulos da 1ª linha e joga para o fim a chave que só aparece depois (Fase 2, 2). Nenhum material (todas sem itens)
  → uma linha só, `Material` = *"Nenhuma das cotações tem itens"* e o resto vazio (Fase 2, 3).
  - `Preço unit.`: o preço como **número**; célula sem preço → texto `sem preço`; material que a cotação não tem → texto `não cotado`.
  - `Qtd`: a quantidade como **número**; não cotado ou unidade mista (B101 da 304, `quantidade` null) → vazio.
  - `Un`: a unidade da célula (na mista, as unidades juntas como na tela); com mais de uma linha do material na cotação, acrescenta
    ` (<n> linhas)`; não cotado → vazio.
  - `Menor preço`: o preço (número) das células com destaque `menor`; nenhuma → vazio.
  - `Fornecedor do menor preço`: o `fornecedor_nome` (vazio → o rótulo da cotação) de cada célula com destaque, juntos por ` / ` (empate);
    linha com `unidadesDiferentes` → o texto `Unidades diferentes — compare com cuidado`; nenhum destaque → vazio.
  - O destaque vem de `cel.menor` — **não** é recalculado na planilha.
- **RN-305.05 — folha Cotações.** Uma linha por cotação, na ordem das colunas: `Cotação` (o rótulo da RN-305.03), `Fornecedor`
  (`fornecedor_nome` ou vazio), `Data` e `Validade` em DD/MM/AAAA (vazias → vazio), `Vencida` (`Sim`/`Não`), `Situação`
  (`em_analise` → `Em análise`, `aprovado` → `Aprovado`, `rejeitado` → `Rejeitado`, `cancelado` → `Cancelado`, outro → como veio, vazio →
  `Em análise`), `Itens cotados` (número, `cotados`), `Materiais na comparação` (número, total de linhas), `Valor total` (número; vazio/inválido
  → 0, como o rodapé da tela).
- **RN-305.06 — número fica número.** Preço, quantidade, menor preço, itens e valor total são `number` no objeto passado ao helper, e o
  `json_to_sheet` real os grava com tipo `n` (cenário com o `xlsx` de verdade, sem mock).

### Item 2 — aviso de CNPJ

- **RN-305.07 — dígitos que não conferem.** Na ficha do fornecedor (página e F2), abaixo do campo CNPJ, o aviso
  (`data-testid="aviso-cnpj-invalido"`, `role="status"` — **não** `alert`, que é o erro de salvar) *"CNPJ inválido. Verifique os dígitos."*
  (a mesma frase do toast da lupa — Fase 2, 7) aparece quando o campo tem **14 dígitos** e `validarCNPJ` é falso (na hora, inclusive ao abrir a edição de um cadastro antigo),
  ou quando tem **de 1 a 13 dígitos** e o usuário **saiu do campo** (no meio da digitação não aparece; voltar a digitar o esconde até sair de
  novo). Campo vazio ou sem dígito nenhum ("ISENTO") → sem aviso. **Fase 2 (5):** valor com **letra** (o cadastro antigo aceitava texto livre —
  estrangeiro "DE12345678901234", "ISENTO 123") → sem aviso: só se confere o que, tirando `.`, `/`, `-` e espaço, é só dígito.
- **RN-305.08 — CNPJ já cadastrado.** Com 14 dígitos válidos — digitados, colados, vindos da consulta ou **já gravados ao abrir a edição** (Fase 2, 6) —, a ficha lê
  `GET /compras/fornecedores` (sem parâmetros) e procura **outro**
  fornecedor (id diferente do que está sendo editado, comparado como texto — o id da rota é string e o da lista é número, Fase 2 (1); no cadastro
  novo, qualquer um) cujo `cnpj`, só os dígitos, seja igual. Achou →
  aviso (`data-testid="aviso-cnpj-duplicado"`, `role="status"`) *"CNPJ já cadastrado em outro fornecedor: <nomes>. Confira antes de salvar."*,
  `<nomes>` = `razao_social` (vazia → `nome_fantasia`, vazio → `Fornecedor #<id>`) de cada um, com ` (inativo)` quando `status` é
  `inativo`, juntos por `, `. Ativos e inativos entram (o inativo ainda é o mesmo CNPJ). Falha da leitura → sem aviso, calado (o aviso é
  ajuda, não trava). Resposta que chega depois de o CNPJ mudar é ignorada; mudar o CNPJ esconde o aviso na hora.
- **RN-305.09 — nada bloqueia.** Com qualquer um dos dois avisos, o Salvar continua habilitado e o corpo do POST/PUT é o mesmo de antes.
  Servidor inalterado.

## Contratos

- Nenhuma rota nova; servidor inalterado. Consome `GET /api/compras/fornecedores` (portão do Compras; a lista devolve `id`, `razao_social`,
  `nome_fantasia`, `cnpj`, `status`, …).
- `comparacaoDeCotacoes.js` ganha `planilhaDaComparacao(comparacao) → [{ name: 'Comparação', data: [...] }, { name: 'Cotações', data: [...] }]`
  (pura; recebe o retorno de `montarComparacao`) e passa a **exportar** as literais `LITERAL_NAO_COTADO`, `LITERAL_SEM_PRECO`,
  `LITERAL_UNIDADES_DIFERENTES` (movidas de `CompararCotacoes.js`, que as importa e **re-exporta** — os testes que as importam da tela continuam
  valendo).
- `utils/cnpj.js` ganha `AVISO_CNPJ_INVALIDO` e `avisoCnpjDuplicado(nomes)` (a literal com os nomes) e `fornecedoresComMesmoCnpj(lista, cnpj,
  idAtual)` (pura).

## Fluxo até o último gesto (pergunta 4 da Fase 2)

- Excel: aba Cotações → marcar → **Comparar cotações** → tabela → **Exportar Excel** → arquivo. Nada depois disso: o arquivo não volta ao
  sistema. Trocar de comparação (URL nova) → o botão some no "Carregando..." e volta com a tabela nova. ~~nunca de um estado anterior~~ (Fase 2, 4:
  o 1º render depois da troca ainda tinha a lista antiga, porque o `setCotacoes(null)` roda no efeito) — agora a lista lida guarda os ids
  que a pediram e a tela só monta a comparação quando eles batem com os da URL.
- CNPJ: digitar 14 dígitos válidos já cadastrados → aviso → Salvar → grava (POST/PUT como antes, 201/200) → a página navega / o F2 fecha. Na
  edição do próprio fornecedor, o CNPJ dele não se acusa. A lupa/consulta automática do CNPJ continua igual (o aviso não muda o `onBlurCNPJ`).

## Tasks

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | `planilhaDaComparacao` + literais movidas (`comparacaoDeCotacoes.js`); botão na `CompararCotacoes.js`; testes em `comparacaoDeCotacoes.test.js` (RN-305.03 a 06, `xlsx` real) e `CompararCotacoes.test.js` (RN-305.01/02 pela URL, mock de `exportMultipleSheets`) | tronco | feita `9c48dc53` (Fase 5 `979e3960`) |
| T2 | `cnpj.js` (literal, `fornecedoresComMesmoCnpj`) + avisos na `FornecedorFicha.js`; testes em `cnpj.test.js` e `FornecedorForm.test.js` (RN-305.07 a 09, pela página) | galho (arquivos e regra disjuntos de T1) — rodou em sequência, executor único | feita `60fe851e` |
| T3 | Fechamento (novidades de compras, spec/mapa, manual, guia, plano, estimado × realizado) | — | feita (commit de fechamento) |

Integração: T1 entra pela URL com `AppRoutes` (rota real → tela → botão → helper); T2 pela página real `/compras/fornecedores/editar/:id` e
`/novo` (GET da lista → aviso → POST/PUT inalterado). Os dois itens não se cruzam (nenhuma regra comum), então não há cenário que cruze T1 e T2.

## Fase 2 (revisor fresco, as quatro perguntas) — achados incorporados

1. **Importante — a edição acusaria o próprio fornecedor:** o id de `useParams()` é string (`"7"`) e o da lista é número; `!==` direto
   acusava o CNPJ dele mesmo. Fica: comparar como texto, cenário pela rota `/editar/7`.
2. **Importante — célula vazia tem de manter a chave:** o `json_to_sheet` tira os títulos da 1ª linha; uma chave ausente nela (material
   não cotado pela cotação A) iria para o fim da folha. Fica: toda linha com toda chave, vazio = `''`; cenário com o `xlsx` real lendo
   A1…I1 (305p6).
3. **Menor — folha sem material sairia sem título:** uma linha que explica (305p7).
4. **Menor — "nunca de um estado anterior" era falso** por um render; consertado guardando os ids junto da lista lida. **Declarado:** não há
   cenário que pegue esse render (o efeito roda dentro do mesmo `act`); sabotar a guarda não derrubou nada — o defeito não é alcançável pelo
   teste nem, na prática, por um clique.
5. **Menor — CNPJ estrangeiro do cadastro antigo** ("DE…" com 14 dígitos) seria acusado ao abrir. Fica: com letra, sem aviso.
6. **Menor — quando a lista é lida:** também ao abrir a edição; cenário da resposta atrasada depois de trocar o CNPJ.
7. **Menor — duas frases para o mesmo erro:** o aviso usa a do toast da lupa, *"CNPJ inválido. Verifique os dígitos."*.
8. **Informativo:** `FornecedorForm.test.js` recusa GET inesperado (a leitura nova cai calada nos cenários antigos); `FornecedorF2.test.js`
   serve a lista e não conta chamadas; nenhum teste conta todas as chamadas de `api.get`.

## Execução (2026-12-01)

- **T1** — `planilhaDaComparacao` e as literais em `comparacaoDeCotacoes.js`; botão **Exportar Excel** em `CompararCotacoes.js`. Testes
  (305p1)–(305p7) e (305t1)–(305t4). Passaram de primeira (implementação junto); **13 sabotagens** por `perl` com âncora contada
  (`grep -cF` = 1; as duas de duas linhas contadas por `perl`) e `md5sum` antes/depois/restaurado por cópia, **todas vermelhas** no cenário
  certo: preço como texto, rótulo repetido, destaque recalculado, unidades diferentes, chaves do não cotado, folha sem material, valor total,
  situação, vencida, "(2 linhas)", botão sempre, nome do arquivo, toast de sucesso antes de exportar.
- **T2** — `utils/cnpj.js` (`AVISO_CNPJ_INVALIDO`, `avisoCnpjDuplicado`, `cnpjSoComDigitos`, `fornecedoresComMesmoCnpj`, `nomeNoAvisoCnpj`)
  e os dois avisos na `FornecedorFicha.js` (página e F2), classe `.fornecedor-aviso-cnpj`. Testes (305c1)–(305c4) e (305f1)–(305f6), vermelhos
  antes da implementação. **11 sabotagens**; 9 vermelhas de primeira, **2 pegaram furo de teste**, corrigido antes do commit: tirar o
  "limpa na hora" não derrubava nada (o (305f5) ganhou a troca de CNPJ com o aviso na tela) e tirar a guarda de letra na ficha também não
  (o "DE…" do (305f6) tinha dígitos que não conferem, então nem chegava a procurar — ganhou o "DE11222333000181", de um CNPJ válido e
  cadastrado). Rodadas de novo, as duas vermelhas. Suítes de Compras da tela: 17/17, 293/293.
- **Fase 5** — um revisor adversarial com sondas executadas (workbook escrito e relido com `XLSX.write`/`XLSX.read`; cópia da tela com a
  guarda tirada). Achados:
  1. **Médio, reproduzido e corrigido — o sufixo ` (#id)` podia cair num rótulo que já existia** (cotação de número *"X (#3)"* e duas *"X"*,
     a segunda de id 3): a folha perdia uma coluna de preço e a cotação 1 ficava com os preços da 3. Agora o sufixo se repete até ficar livre
     (*"X (#3-2)"*). Cenário (305p8); a sabotagem (só uma tentativa) o derruba.
  2. **Baixo, reproduzido — o (305t4) não prova a guarda da troca de URL** (passa sem ela). Já estava declarado na Fase 2 (4); o título do
     cenário agora diz o que ele prova (depois de carregar, exporta a nova).
  3. **Baixo — asserção vazia no (305t4)** (`LITERAL_SEM_PRECO` comparada consigo mesma): tirada.
  Conferido e certo pelo revisor: números como tipo `n` mesmo com preço em texto vindo do servidor, nomes das folhas, ordem dos títulos,
  largura de coluna com número, F2 sem `fornecedorId` (cadastro novo, todo igual conta), lista sem paginação e com inativos, leitura só ao
  completar um CNPJ válido (não a cada tecla), `role="status"` sem colisão.

- **Verificação final** (depois do último conserto, `979e3960`, cada suíte sozinha): client `CI=true npx react-scripts test --watchAll=false
  --maxWorkers=2` **289/289 suítes, 3682/3682 testes**; `CI=true npx react-scripts build` **Compiled successfully**. **Servidor não rodado:**
  esta etapa não mexeu em nada de `server/` (`git diff 318be290 -- server` vazio), então `test:api`, `test:almoxarifado`, `test:validation`,
  `test:safealter` e `test:sqlite` ficaram como na 304 (718/722 com as 4 aceitas de outro desenvolvedor; 44/44; 4/4; 3/3; 16/16).

## Próxima tarefa detalhada

A fila do Compras (`specs/modulo-compras/README.md`) segue sem item pedido executável: o **9** espera a compradora. Candidatos sem resposta de
negócio, medir antes de prometer (Fase 0):
- **Aviso de e-mail com formato errado na ficha do fornecedor** — o mesmo molde do aviso de CNPJ desta etapa (`role="status"`, classe
  `.fornecedor-aviso-cnpj` — renomear para algo genérico se for reaproveitar —, só aviso, servidor inalterado). Pequeno (~30 a 45 min);
  sozinho não fecha 1h — juntar com outro.
- **Imprimir a comparação de cotações** — a tela já tem tudo (`montarComparacao`); uma folha de impressão (CSS `@media print` ou janela) com
  as colunas da tela. Ponto de atenção: até 6 colunas cabem em paisagem; a tabela tem `overflowX: auto`.
- **Recusa de CNPJ (B103 virar bloqueio)** **não** é executável sem o Compras dizer o que fazer com as duplicatas antigas; antes dela, a
  consulta de duplicatas em produção (`SELECT` por dígitos) entraria na letra A.
- Pontos de atenção herdados: a planilha é `planilhaDaComparacao(montarComparacao(...))` em `comparacaoDeCotacoes.js` — qualquer mudança de
  regra do destaque mora em `montarComparacao` e a planilha acompanha sozinha. O aviso de CNPJ lê a lista inteira de fornecedores uma vez
  por CNPJ válido completado (não a cada tecla); se a lista crescer para milhares, trocar por `?search=` (busca no servidor) + o mesmo filtro
  por dígitos de `fornecedoresComMesmoCnpj`.

### Retro

- Rodadas de correção até verde: 1 (Fase 5).
- Achados da revisão: Fase 2, 8 (2 importantes — id da rota como texto e chave vazia na planilha —, 6 menores; 1 deles, o render da troca de
  URL, consertado sem cenário possível, declarado); Fase 5, 1 real (colisão do sufixo) + 2 de teste, 0 ruído.
- Paralelismo: nenhum galho em paralelo (T2 independente, mas curto; um executor só). Os revisores rodaram enquanto o executor escrevia.
- Sabotagens: 13 (T1) + 11 (T2, 2 delas acharam furo de teste) + 1 (Fase 5) — todas vermelhas no fim.
- Defeito que escapou: — (preencher na próxima etapa). Da 304: nenhum conhecido.
