# Compras — Etapa 331: tela Compras → Departamentos (RN-PC.20)

> Estimativa: item 3 de `docs/estimativas/2026-12/estimativa_2026-12-12_respostas-do-compras-pedido-de-compra.md` (1h30).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md`, RN-PC.20 (seção "Respostas de 12/12/2026", pergunta 5).
> Origem: "próxima tarefa detalhada" do plano da Etapa 330.

## Medido na Fase 0 (12/12/2026)

- A lista é `setores_requisicao_almoxarifado` (`id, nome UNIQUE NOT NULL, codigo, modulo_origem, tipo_setor, ativo, ordem,
  created_at`), criada e semeada por `ensureSetoresRequisicao` (`server/services/almoxarifado/sectorMaterialService.js`). Seed
  `SETORES_MODULO_SEED`: 14 linhas, 9 com `modulo_origem` (Engenharia, Engenharia / Projetos, Produção, Comercial, Compras,
  Financeiro, Administrativo, Almoxarifado, Manutenção→`frota`) e 5 de fábrica sem módulo (Caldeiraria, Usinagem, Elétrica, Montagem,
  Qualidade). **Manutenção (o exemplo do Compras) já existe no seed.**
- A cada chamada (boot e várias rotas) o `ensureSetoresRequisicao`, com a tabela não vazia, faz `UPDATE … SET tipo_setor, modulo_origem
  = COALESCE(modulo_origem, ?), ordem WHERE nome = ?` para cada nome do seed. Não mexe em `ativo`. Se um nome do seed fosse renomeado, o
  boot não o recriaria (só semeia com a tabela vazia) — mas perderia `tipo_setor`/`ordem` e as permissões padrão por nome.
- Leitores (todos só **ativos**): `GET /api/compras/aux/setores` (destino do pedido), `GET /api/almoxarifado/setores-requisicao` e
  `GET /api/requisicoes-material/setores` (`listSetores`, `WHERE s.ativo = 1`). O filtro de material por setor
  (`buildMaterialFilterClause`) só lê `tipo_setor` (`getSetorByNome` exige `ativo = 1`; setor desconhecido/inativo → `1=0`).
- O **nome** é a chave de fato: `requisicoes_almoxarifado.departamento`, `requisicoes_almoxarifado.setor` e
  `itens_pedido_compra_destinos.setor` gravam texto. `destinosDoItem.resolverDestinos` aceita o setor ativo **ou** já gravado neste
  pedido; `EditorDeDivisao` mostra o gravado fora da lista como `"<nome> (gravado)"`.
- Não há rota de gravação de setor. Molde de tela: `TiposMaterialCompras.js` (aviso para quem não cadastra) e as portas
  `criarPortaCompras` (`services/compras/cadastroDeMaterial.js`): `leitura` e `cadastro` = admin do Compras ou do sistema.

## Regras de negócio

- **RN-331.01 (lista):** `GET /api/compras/departamentos` devolve **todos** (ativos e desativados), com a origem de cada um e se já foi
  usado. Ordem `ordem, nome`.
- **RN-331.02 (cadastrar):** o nome é aparado e os espaços internos repetidos viram um. Vazio → recusa. Mais de 60 caracteres → recusa.
  Nome igual a outro **sem diferença de maiúscula/minúscula nem de acento** (ativo ou desativado) → recusa (literal diferente quando o
  igual está desativado: o caminho é reativar). O novo nasce ativo, marcado *cadastrado no Compras* (`extra = 1`), depois dos do sistema
  na ordem, sem módulo e com `tipo_setor = 'ambos'` (não restringe material na requisição — decisão B135).
- **RN-331.03 (renomear):** só o cadastrado no Compras. Ligado a módulo → recusa; do sistema sem módulo → recusa; já usado (requisição —
  `departamento` ou `setor` — ou destino de item de pedido) → recusa, com o caminho "desative e cadastre outro". As mesmas regras de nome
  da RN-331.02 (o próprio não conta como repetido). A condição de "não usado" vai no próprio `UPDATE` (`NOT EXISTS`), não só antes.
- **RN-331.04 (desativar/reativar):** o ligado a módulo não desativa (é o setor padrão da requisição do módulo, `getSetorByModulo`).
  Os do sistema sem módulo e os do Compras desativam e reativam. Pedir o estado que já está → 200 sem gravar.
- **RN-331.05 (efeito):** desativado some das três listas de escolha (pedido, requisição do Almoxarifado, requisição dos módulos); o
  destino já gravado no pedido continua aceito e mostrado como `(gravado)` (comportamento da Etapa 324, sem mudança).
- **RN-331.06 (boot):** o `ensureSetoresRequisicao` não altera departamento do Compras nem reativa o do sistema desativado.
- **RN-331.07 (quem):** leitura e gravação pela porta do cadastro do Compras (`portaCompras.leitura` / `portaCompras.cadastro`: admin
  do módulo Compras ou do sistema); os outros → 403 `Sem permissão para esta operação`. Auditoria em `auditoria_log_almoxarifado`,
  entidade `departamento` (CRIACAO, EDICAO).
- **RN-331.08 (tela):** Compras → Departamentos (menu lateral e Início): campo + **Cadastrar**, tabela Nome / Origem / Situação / ações
  (**Renomear** só no do Compras não usado; **Desativar**/**Reativar** fora os ligados a módulo). Quem não cadastra vê só o aviso, sem
  pedir a lista. Mensagens do servidor aparecem literais.

## Contratos congelados

Todas sob `/api/compras/departamentos`, registradas em `server/routes/compras.js` logo depois de `/api/compras/aux/setores` (nenhuma é
DELETE: o genérico `DELETE /api/compras/:tipo/:id` não interfere). Linha devolvida:
`{ id, nome, modulo_origem, ativo (0|1), extra (0|1), ordem, origem: 'modulo'|'sistema'|'compras', em_uso (bool) }`.

| Método e caminho | Corpo | Sucesso | Recusas (status — literal) |
|---|---|---|---|
| `GET /api/compras/departamentos` | — | 200 `[linha]` | 403 `Sem permissão para esta operação` |
| `POST /api/compras/departamentos` | `{ nome }` | 201 `linha` | 400 `Informe o nome do departamento.`; 400 `O nome do departamento pode ter no máximo 60 caracteres.`; 400 `Já existe um departamento com esse nome.`; 400 `Já existe um departamento desativado com esse nome — reative-o na lista.`; 403 |
| `PUT /api/compras/departamentos/:id` | `{ nome }` | 200 `linha` | 404 `Departamento não encontrado.`; 400 `Este departamento é ligado a um módulo do sistema e não pode ser renomeado nem desativado.`; 400 `Este departamento vem do sistema e não pode ser renomeado.`; 400 `Este departamento já foi usado em requisições ou pedidos de compra e não pode ser renomeado. Desative-o e cadastre um novo com o nome certo.`; as quatro de nome do POST; 403 |
| `PATCH /api/compras/departamentos/:id/ativo` | `{ ativo: true\|false }` (aceita 1/0) | 200 `linha` | 400 `Informe se o departamento fica ativo (true ou false).`; 404 `Departamento não encontrado.`; 400 a literal do ligado a módulo; 403 |

Id não inteiro positivo → 404 `Departamento não encontrado.`. As gravações são serializadas no processo (fila de promessas, premissa de
um processo — C132) para a conferência de nome repetido sem caixa/acento não ser furada por dois cliques.

## Tasks

- [x] **T1 (tronco)** — schema + serviço `server/services/compras/departamentosService.js` + rotas + `tests/api/comprasDepartamentos.api.test.js`
  (RN-331.01..07, pela rota; `coordenadaGuardadaMigracao.api.test.js` porque mexe em schema). Coluna `extra INTEGER DEFAULT 0` por
  `safeAlter` logo depois do `CREATE` em `ensureSetoresRequisicao`.
- [x] **T2 (galho, front)** — `client/src/components/compras/DepartamentosCompras.js` + teste; `lazyModules`, `App.js` (rota
  `departamentos`), `Layout.js` (menu), `ComprasInicio.js` (atalho).
- [x] **T3 (integração)** — no mesmo arquivo de teste da T1: cadastrar extra → usar como destino de item dividido de pedido → renomear
  recusa (usado) → desativar → some de `/api/compras/aux/setores` e de `/api/almoxarifado/setores-requisicao` → editar o pedido com o
  destino gravado continua 200 → reativar volta à lista; e `ensureSetoresRequisicao` entre os passos não mexe no extra.
- [x] **T4** — controles positivos (sabotagem com cópia + md5) de cada regra nova; fechamento (`fechar-etapa`).

## Decisões (vão para a letra B no fechamento)

- B135 — renomear só o departamento do Compras **ainda não usado**; usado → desativar e cadastrar outro. Descartado: propagar o nome novo
  às requisições e destinos (reescreve histórico, irreversível) e renomear deixando os antigos com o nome velho (o destino antigo
  passaria a apontar para um nome que não existe na lista, e o filtro de material da requisição o trataria como desconhecido).
- B135 — do sistema: os ligados a módulo não renomeiam nem desativam; os cinco de fábrica sem módulo desativam/reativam mas não
  renomeiam (o boot e as permissões padrão os acham pelo nome). Descartado: travar os cinco de fábrica por inteiro.
- B135 — nome repetido comparado sem maiúscula/minúscula e sem acento ("Manutencao" = "Manutenção"). Descartado: comparação exata
  (deixaria "Pintura" e "pintura" lado a lado na lista).
- B135 — `tipo_setor = 'ambos'` no departamento do Compras: a requisição com ele não filtra material por tipo de uso. Descartado:
  `getTipoSetor(nome)` (cairia em "administrativo" e bloquearia material industrial sem tela para trocar). A tela de permissões por
  setor do Almoxarifado continua como está.

## Revisão do plano (Fase 2, agente fresco) — achados e o que foi feito

1. **Alta — `portaCompras` não existe em `routes/compras.js`** (só em `routes/almoxarifado.js:348`): a T1 cria a sua com
   `criarPortaCompras({ authenticateToken, checkModulePermission })` dentro de `compras.js` (`portaCadastroCompras`). Feito.
2. **Alta — de onde a tela sabe se mostra o aviso:** `GET /compras/materiais/aux/minhas-permissoes` (o mesmo de Tipos de Material) entra
   no contrato: `criar_material || editar_material` → lista; senão o aviso, sem pedir a lista. Feito.
3. **Média — ordem das recusas do PUT e casos de borda** — congelado: id inválido/inexistente 404 → ligado a módulo → do sistema → já
   usado → nome (vazio, longo, repetido, repetido desativado); `UPDATE` que não grava (o `NOT EXISTS` perdeu na janela) → a literal de
   "já usado". Renomear o do Compras **desativado** é permitido. PUT com o mesmo nome → 200 e audita (EDICAO de/para igual). Mudar só a
   caixa do próprio nome ("Pintura" → "PINTURA") → 200 (o próprio não conta como repetido).
4. **Alta — copiar requisição antiga com departamento desativado** caía em `validateMateriaisParaSetor` → `1=0` → *"Um ou mais materiais
   não são permitidos para este setor"*, culpando o material. **Feito além do plano:** a recusa continua, com a literal nova *"O
   departamento ⟨nome⟩ está desativado. Escolha outro departamento."* (só quando o nome existe desativado; nome desconhecido segue com a
   de sempre). Cenário (331j).
5. **Média — pedido novo/cópia/rascunho com destino desativado** → *"Departamento não cadastrado: X"* enganava (a tela mostrava *"X
   (gravado)"*). **Feito:** `destinosDoItem` distingue o desativado: *"Departamento desativado: ⟨nome⟩. Escolha um da lista."*. (331g)
6. **Média — reserva do departamento desativado (próxima etapa)** — anotado nos pontos de atenção da próxima tarefa.
7. **Baixa — corrida renomear × requisição em gravação** (a requisição confere o nome e grava depois): aceita e registrada na B135.
8. **Correção da Fase 0:** os cinco de fábrica estão `tipo_setor = 'administrativo'` no banco (o boot reaplica `getTipoSetor(nome)`), não
   "industrial". Não muda nada desta etapa.

## Estado das tasks

- [x] **T1** — `f63694f1`. `server/services/compras/departamentosService.js` (novo), rotas em `server/routes/compras.js`, coluna `extra`
  (no `CREATE` e por `safeAlter` logo depois) e o `UPDATE` do boot com `AND COALESCE(extra, 0) = 0` em
  `server/services/almoxarifado/sectorMaterialService.js`; literais novas de desativado em `validateMateriaisParaSetor` e
  `destinosDoItem.js`. Teste `server/tests/api/comprasDepartamentos.api.test.js` **11/11**.
- [x] **T2** — `f63694f1`. `client/src/components/compras/DepartamentosCompras.js` + teste **5/5**; `lazyModules.js`, `App.js` (rota
  `departamentos`), `Layout.js` (menu), `ComprasInicio.js` (atalho).
- [x] **T3** — (331g) e (331j) no mesmo arquivo da T1: extra → destino de pedido → renomear recusa → desativar some de
  `/api/compras/aux/setores` e de `/api/almoxarifado/setores-requisicao` → `PUT` do pedido com o destino gravado 200 → pedido novo recusa com
  a literal → reativar volta; requisição nova com desativado → literal; reativado → 201.
- [x] **T4** — controles positivos (abaixo) e fechamento.

**Divergências do plano:** (a) a porta do Compras foi criada em `compras.js` (achado 1); (b) as duas literais de "desativado" na requisição e
no pedido (achados 4 e 5) não estavam no plano; (c) o `UPDATE` do boot ganhou a guarda `extra = 0` (o plano só dizia "não pode ser
sobrescrito") — provada com um nome futuro do seed igual a um extra (331f).

## Controles positivos (cópia + md5, restaurados e conferidos)

Servidor (24 + 1): S1 boot sem a guarda `extra` → 331f; S2 sem tirar acento → 331b; S3 sem caixa → 331b/b2/c/i; S4 sem a literal de
desativado → 331b2/c; S5 renomear módulo → 331c; S6 renomear sistema → 331c; **S7 sem a pré-conferência de uso → verde** (o `UPDATE … NOT
EXISTS` segura sozinho; S7c, tirando as duas, → 331g/h — a suíte prova o par, não cada metade); S8 sem `requisicoes.setor` → 331h; S9 sem
destinos → 331g; S10 desativar módulo → 331d; S11 sem idempotência → 331d/e; S12 sem a fila → 331i; S13/S14/S21/S22 porta `base` no
GET/POST/PUT/PATCH → 331e (cada uma pela linha do verbo); S15 tipo `industrial` → 331b; S16 `extra = 0` → 331b/c/f/g/h; S17 sem juntar
espaços → 331b; S18 sem limite → 331b; S19 sem vazio → 331b/c; S20 sem `requisicoes.departamento` → 331h; S23 sem a literal da requisição
→ 331j; S24 sem a literal do destino → 331g.
Tela (5): F1 Renomear no usado, F2 Desativar no módulo → teste da lista; F3 sem `confirm` → dois testes; F4 lista para quem não cadastra
→ teste do aviso; F5 erro genérico → teste da literal.

## Testes medidos (12/12/2026)

- `comprasDepartamentos` 11/11. Vizinhos: `coordenadaGuardadaMigracao` 6/6 (schema), `auditoriaExtended` 15/15,
  `comprasPedidoItemDividido` 11/11, `permissoesSetores` 4/4, `permissoesSetorLeitura` 13/13, `requisicaoExigeOS` 12/12, `smoke` 4/4,
  `familiasNoCompras` 9/9, `categoriasETiposNoCompras` 7/7, `cadastroSoNoCompras` 19/19, `comprasPedidosRotas` 5/5, `comprasPedidoCriar`
  13/13, `comprasPedidoUnidadeDeCompra` 10/10, `buscaSemCaixaNasBuscasRestantes` 9/9, `comprasFornecedorCpfMaiusculas` 28/28,
  `comprasPedidoEditarExcluir` 13/13, `comprasPedidoOs` 28/28, `comprasSchemasFornecedorCotacao` 19/19, `imagemUploadFiltros` 26/26,
  `osModeloContratoPortao` 9/9, `produtosGruposVariaveisPortao` 12/12, `propostaModeloPortao` 8/8, `propostaPortaoModulo` 12/12,
  `uploadGrandeDemais` 12/12.
- Tela: `DepartamentosCompras` 5/5, `TiposMaterialCompras` + `CategoriasCompras` (3 suítes, 13/13); `Layout.modulo`, `Layout.avatar`,
  `CompararCotacoes`, `Compras` (4 suítes, 55/55).
- **Não rodados** (pedido desta máquina, pouca memória): a suíte completa `test:api`, `test:almoxarifado`, validation/safealter/sqlite, o
  Jest inteiro do client e o build. ESLint dos arquivos novos limpo; `App.js` e `Layout.js` têm avisos antigos (não desta etapa).

## Retro (4 números)

- Rodadas de correção até verde: 0 (o vermelho do TDD virou verde na primeira implementação; as mudanças depois vieram da revisão).
- Achados da revisão da Fase 2: 8 — 5 viraram mudança (1, 2, 3, 4, 5), 2 registrados (6, 7), 1 correção de leitura (8); ruído 0.
- Paralelismo: 0 galhos em paralelo (front escrito em sequência; a revisão do plano rodou enquanto o teste da T1 era escrito).
- Sabotagem que não derrubou: 1 (S7), explicada — dupla guarda.

## Próxima tarefa detalhada — item 4 da estimativa de 12/12: recebimento do item dividido (RN-PC.18, 1ª parte)

Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md`, RN-PC.18 e "Respostas de 12/12/2026". Estimativa: item 4 de
`docs/estimativas/2026-12/estimativa_2026-12-12_respostas-do-compras-pedido-de-compra.md`. **Mexe no motor do almoxarifado: tronco, sob a
trava por material.** Na entrada de um pedido com item dividido (`itens_pedido_compra_destinos`), repartir o que chegou: **OS primeiro**,
depois **departamento**, depois **estoque livre**.

- **Onde a chegada distribui hoje:** `receiptService.js:98` chama `reservaChegadaService.reservarChegadaParaQuemEspera(db, user,
  recebimentoId, { sobTrava: true, pendencia })` **dentro** da seção da trava por material (desde a Etapa 248 a liberação/recriação das
  reservas da chegada rodam dentro dela). Lá: `itensNota` (itens com `entrada_estoque_em`, fora os em inspeção), `livrePorMaterial`;
  `os = reservaDaOs.osAbertaDoRecebimento(db, recebimentoId)` — **só a OS do cabeçalho do pedido** (`osDoRecebimento` → `osIdDoPedido`);
  com OS → `distribuirParaOs(db, user, materialId, teto, rotulos, acc, os, tetoFila)` (fila das requisições da OS, depois
  `reservaDaOs.reservarParaOsSobTrava`, que limita pelo livre de caixa, confere o dono e nunca lança); sem OS → `distribuirSemLock` (fila
  geral). A inspeção e a NC liberam por portas próprias (`reservarLiberacaoParaQuemEspera`), que também teriam de seguir a divisão.
- **Ligação nota → linha do pedido:** `recebimentos_material_itens_almoxarifado.pedido_item_id` (Etapa 37, inteiro solto). Os destinos
  são de `itens_pedido_compra_destinos.item_id` = essa linha (`tipo` os|setor|estoque, `os_id`, `os_numero`, `setor` = NOME, `quantidade`,
  `ordem`). **Atenção:** o `PUT` do pedido apaga e regrava linhas e destinos (`apagarDestinosDoPedido`) — conferir se o pedido com
  recebimento ainda aceita `PUT` de itens; se aceitar, o `pedido_item_id` da nota aponta para linha que não existe mais (cair no
  comportamento de hoje, sem divisão, e registrar).
- **Reserva do departamento:** `reservas_material_almoxarifado` não tem coluna de setor (tem `os_id`, `os_referencia`, `projeto_id`,
  `cliente_id`, `observacoes`). Coluna nova (ex.: `setor_destino TEXT`, o NOME, como os destinos) por `safeAlter` no callback do CREATE
  (`schema.js:1664`) + `coordenadaGuardadaMigracao`; criar por `stockService.criarReservaSemTrava(db, user, {...}, { sistema: true,
  recebimento_id, motivo, semExpiracao: true })` como a da OS. Quem consome a reserva do departamento: a requisição do mesmo departamento
  (`requisicoes_almoxarifado.departamento`) — molde `reservaDaOs.reservasDaOsParaRequisicao`/conversão na aprovação; sem isso a reserva só
  prende saldo.
- **Parcial:** a nota parcial (50 de 100) — a ordem da RN é OS → departamento → estoque; dentro de cada tipo, a `ordem` dos destinos.
  Retomada da nota: descontar o que a nota já reservou por destino (molde `jaReservadoDaNotaParaOs`, pela quantidade ORIGINAL da
  movimentação RESERVA).
- **Departamento desativado (Etapa 331):** reservar para departamento desativado prende saldo que nenhuma requisição nova pode usar
  (requisição nova com ele é recusada). Decidir: reservar mesmo assim (o pedido é anterior) ou mandar a parte dele para o estoque livre
  — o reversível é o estoque livre, registrado na letra B.
- **OS do destino fechada:** como a OS do cabeçalho fechada (`osFechada` → fila geral), a parte vai ao livre.
- **Fatia visível:** a nota/entrada mostra para onde foi cada parte ("40 reservados para a OS 1897, 30 para Pintura, 30 livres").
