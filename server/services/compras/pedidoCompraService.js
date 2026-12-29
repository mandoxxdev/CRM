/**
 * Servico do PEDIDO DE COMPRA — o modulo core Compras passa a conseguir criar um (Etapa 38, T2).
 *
 * ── O FURO QUE ISTO FECHA, medido na Fase 0 contra o dump de producao de 161 MB ───────────────
 * `COUNT(pedidos_compra) = 0` e **nao existia codigo de aplicacao que inserisse um pedido**:
 * `server/index.js:20002` era `app.get`, sem `app.post`/`app.put` para `/api/compras/pedidos` em
 * lugar nenhum, e o botao "Novo Pedido" da tela caia no `path="*"` do `App.js`. O unico escritor de
 * producao de `itens_pedido_compra` era o acumulador da Etapa 37 (`receiptService.js:1246`), que so
 * sabe SUBTRAIR de uma linha que ninguem criava. Resultado: a Etapa 37 inteira — recebimento contra
 * pedido, saldo, excedente autorizado — era **inalcancavel por um clique em qualquer ambiente**.
 *
 * ── A ROTA NAO FAZ SQL ─────────────────────────────────────────────────────────────────────────
 * Tudo aqui, por dois motivos concretos: a Task 6 (botao "Gerar pedido" da Reposicao) e a Task 4
 * (importacao de planilha) chamam `criarPedido` **direto**, sem passar por HTTP, e a Task 7 exige o
 * roteiro rodando pelas DUAS pontas — pela rota e pelo servico. Handler com SQL dentro nao tem como
 * ser chamado das duas.
 *
 * ── AS QUATRO DECISOES QUE ESTA FUNCAO CONGELA ────────────────────────────────────────────────
 *
 * 1. **`numero` e GERADO, nunca digitado** — `inserirComNumeroUnico(db, 'PC', …)` da Etapa 31. O
 *    comentario daquele helper avisava que embrulhar `pedidos_compra.numero` nele seria errado
 *    PORQUE o numero do pedido era digitado pelo comprador (e o retry reescreveria em silencio a
 *    escolha de uma pessoa). Este servico satisfaz a condicao que o aviso exige: **nao ha campo de
 *    numero na entrada**, entao nao ha escolha humana a reescrever. O comentario de `numeroDoc.js`
 *    foi corrigido nesta mesma passada dizendo que a afirmacao era verdadeira **ate esta etapa** —
 *    apagar em silencio faria o proximo leitor confiar nela de novo.
 *    Descartado: `numero` digitado com 409 na colisao (devolve ao comprador um erro que ele nao
 *    tem como resolver sozinho e reintroduz a colisao que a Etapa 31 fechou).
 *    ⚠️ Etapa 318: o numero continua GERADO, mas deixou de vir de `inserirComNumeroUnico` (era `PC-` +
 *    carimbo + aleatorios ate aqui): agora e a sequencia de 6 digitos de `inserirComNumeroSequencial` (abaixo).
 *
 * 2. **`valor_total` e DERIVADO**, num `UPDATE` apos os itens. A lista de Compras mostra esse
 *    numero em destaque; aceita-lo do payload faria a tela exibir um total que nao bate com item
 *    nenhum. Descartado: confiar no payload.
 *    ⚠️ Esta frase dizia "da soma `quantidade × valor_unitario`" ate a Etapa 39 — era verdade e
 *    DEIXOU de ser: a conta agora e a de `pedidoTotais.js` (RN-39.02: linha arredondada a 2 casas
 *    ANTES de somar, IPI por linha, ICMS-ST + frete − desconto) e `valor_total` e o espelho de
 *    `total_geral`. Para pedido sem IPI e sem encargos o numero e o mesmo ate o centavo.
 *
 * 3. **`quantidade_recebida` NAO e escrita aqui — nem como `0`.** E a coluna da Etapa 37, que so se
 *    move dentro do claim de `darEntradaEstoque` (decisao 5 de la). Ela nasce `0` pelo DEFAULT do
 *    DDL. ⚠️ Medido pela sabotagem 6 desta task: escrever `0` explicitamente **nao derruba nenhuma
 *    assercao** (o valor e o mesmo), entao a protecao real e esta proibicao escrita — a suite nao
 *    distingue "nao escreve" de "escreve 0". Nao "simplifique" o INSERT incluindo a coluna.
 *
 * 4. **O vinculo com a solicitacao de reposicao e NAO-FATAL** (RN-C13): `vincularPedidoCompra` roda
 *    DEPOIS do INSERT, em `try/catch`, e uma falha vira `vinculo_solicitacao: 'falhou'` + `warn`,
 *    com **201 assim mesmo**. O pedido ja existe no banco quando o vinculo e tentado; derrubar a
 *    resposta faria o comprador ver um erro e criar o pedido de novo — duplicando pedido real por
 *    causa de uma solicitacao que alguem cancelou no meio.
 *
 * 5. **O vinculo tem GATE DE PERFIL, e ele e CONDICIONAL** (fix 1 da Task 2, decisao do
 *    controlador revertendo a decisao 10 do design). Escrever em
 *    `solicitacoes_compra_almoxarifado` e operacao que o almoxarifado gateia por
 *    `gerenciar_reposicao` (`extended.js:1743`) — mas aquele gate vive na **rota** daquele modulo,
 *    e este servico chama `purchaseService.vincularPedidoCompra` **direto**. Sem checagem,
 *    qualquer usuario do modulo `compras` — inclusive o `PRODUCAO` do fallback de
 *    `getPerfilFromUser` — virava uma solicitacao para `VINCULADO` pela porta de Compras, e o
 *    caminho era alcancavel pela UI (botao "Gerar pedido" da Reposicao, Task 6). Medido pelo
 *    cenario (11): antes do fix, **201 com a solicitacao em `VINCULADO`**.
 *    A checagem e `can(user, 'gerenciar_reposicao')` e roda **ANTES de qualquer escrita, cabecalho
 *    incluido** — recusar depois do INSERT deixaria pedido gravado por uma chamada que foi negada.
 *    ⚠️ **Condicional de proposito:** so vale quando veio `solicitacao_id`. `POST` sem vinculo
 *    continua com a camada do modulo apenas — o modulo core Compras **nao ganha** camada de perfil
 *    propria aqui, e essa parte da decisao 10 continua de pe. Descartado: inventar perfis de
 *    Compras (`ACAO_PERFIS` proprio) para gatear a porta inteira — decidir os perfis do modulo e
 *    etapa propria, e gatear a criacao do pedido por perfil do **almoxarifado** barraria o
 *    comprador no seu proprio modulo.
 *
 * ── AS DUAS PERNAS DA REGUA DE EDICAO E EXCLUSAO (Task 3, RN-C07 e RN-C08) ────────────────────
 *
 * `atualizarPedido` e `excluirPedido` **perguntam ao recebimento** antes de mexer no pedido, e a
 * pergunta tem DUAS pernas, porque elas medem coisas diferentes:
 *
 * - **Perna 1** — alguma linha com `COALESCE(quantidade_recebida, 0) > 0`: material que JA ENTROU
 *   no estoque. Reinserir as linhas apagaria essa conta (perda de dado de estoque, irreversivel
 *   sem SQL na mao), e apagar o pedido jogaria fora o documento que explica o saldo.
 *
 * - **Perna 2** — existe `recebimentos_material_almoxarifado WHERE pedido_compra_id = ?`: o
 *   recebimento **criado e nao processado**. Pela RN-23 da Etapa 37 criar documento **nao consome
 *   saldo**, entao esse recebimento tem `quantidade_recebida` ainda **0** na linha do pedido e
 *   **passa pela perna 1**.
 *
 * ⚠️ **A perna 2 no `PUT` e o achado mais caro da revisao desta etapa, e foi MEDIDO por sonda
 * executada antes de existir codigo:** o `PUT` apaga e reinsere as linhas, e os ids novos nao sao
 * os antigos. O recebimento aberto guarda `pedido_item_id` (`schema.js:1306`, INTEGER **sem FK**
 * de proposito) apontando para a linha **antiga**. Ao processar, o acumulador da 37 e
 * `UPDATE itens_pedido_compra … WHERE id = ?` (`receiptService.js:1261-1268`) e **0 linhas
 * alteradas nao e erro em SQLite**: nao ha excecao, o `catch` nao dispara e nao sai nem `warn`. A
 * sonda mediu o fim da historia com o `PUT` de uma perna so: `processar` respondeu **200**, o
 * estoque do material foi para **6** e a linha do pedido ficou `quantidade_recebida = 0` com
 * `saldo_pendente = 10` — o pedido **ABERTO com o saldo cheio, para sempre**, oferecendo de novo
 * ao operador um material que ja chegou. Por isso o `PUT` tem as **duas** pernas, nao so a
 * primeira. Cenario (4b) de `comprasPedidoEditarExcluir.api.test.js`.
 *
 * As duas portas dao a **MESMA** frase ("ja teve recebimento") porque o fato e um so; o sufixo
 * difere porque a acao recusada difere ("nao pode mais ser editado" / "nao pode ser excluido"), e
 * o status difere por contrato: **400** no `PUT`, **409** no `DELETE`.
 *
 * Descartado: medir **so** a perna 1 (deixa apagar/editar o pedido debaixo de um recebimento
 * aberto — os dois danos acima); e `ON DELETE CASCADE` no DDL de `itens_pedido_compra` (e tabela
 * **core**, mexer no DDL dela e migration de outro modulo, e a Etapa 37 deixou `pedido_item_id`
 * sem FK **de proposito** — o recebimento continua historico valido depois de o Compras apagar a
 * linha). `excluirPedido` apaga os **filhos primeiro** e em codigo de aplicacao.
 *
 * Testes: `server/tests/api/comprasPedidoCriar.api.test.js` (Task 2),
 *         `server/tests/api/comprasPedidoEditarExcluir.api.test.js` (Task 3)
 * Plano:  `docs/superpowers/plans/2026-09-16-crm-etapa38-pedido-de-compra.md` (Tasks 2 e 3)
 */
const { dbRun, dbGet, dbAll } = require('../almoxarifado/db');
const {
  extrairDoRow, normalizarChavesDaLinha, valorCruDoRow, numeroDaPlanilha, dataDaPlanilha,
} = require('./planilhaCompras');
const { RE_COLISAO_NUMERO, NUMERO_TENTATIVAS } = require('../almoxarifado/numeroDoc');
const purchaseService = require('../almoxarifado/purchaseService');
const { can, getPerfilFromUser } = require('../almoxarifado/permissions');
const { registrarAuditoria } = require('../almoxarifado/audit');
// Etapa 319 (RN-319.01 a 05, B126): a trilha de criar, editar e excluir o pedido — o historico da tela.
const historicoDoPedido = require('./historicoDoPedido');
// Etapa 324 (RN-324.01 a .06, B131): os destinos de cada item (item dividido entre OS, departamento e estoque geral).
const destinosDoItem = require('./destinosDoItem');
// Etapa 320 (RN-320.01, B127): aprovar/rejeitar so por quem aprova - a regua e a literal moram em `aprovacaoDoPedido.js`.
const { assertSoQuemAprova, conferirQuemCriou, erroProprio } = require('./aprovacaoDoPedido');
// Etapa 329 (RN-PC.13b): o pedido aprovado que muda valor, quantidade ou fornecedor volta para aprovacao.
const reaprovacaoDoPedido = require('./reaprovacaoDoPedido');
// Etapa 330 (RN-PC.19, B134): a unidade de compra (kg, pç, m) e o peso total do item.
const { aplicarUnidadeDeCompra } = require('./unidadeDeCompra');
// Etapa 39 (RN-39.02): a conta do documento e a de `pedidoTotais.js` — implementador UNICO da
// RN-03/04/05 da Etapa 32, restaurado IGUAL de `b3abc723` com os 22 testes. Ninguem soma por fora.
const { calcularTotaisPedido } = require('./pedidoTotais');
const { resumirRecebido } = require('./recebidoDoPedido');
const { avisoDeAprovacao } = require('./avisoDeAprovacao');
// Etapa 171 (I6): a MESMA literal e a MESMA normalizacao da porta HTTP, para quem chama o servico direto.
const { OS_INVALIDA, normalizarOsIdBruto } = require('./schemas');
// Etapa 210 (RN-210.05): a busca de material acha a letra acentuada em qualquer caixa
const { condicaoDeBusca } = require('../buscaSemCaixa');

/** Molde de erro traduzido (mesmo `erro()` dos servicos do almoxarifado: a rota le `.status`). */
const erro = (msg, status = 400) => Object.assign(new Error(msg), { status });

/**
 * Etapa 318 (item 11 da estimativa de 10/12; B125) — NUMERO DO PEDIDO SO COM DIGITOS, sequencial: `000001`,
 * `000002`… Pedido do Compras (03/12): trocar o `PC-` + carimbo base36 + 8 aleatorios (da Etapa 31, via
 * `inserirComNumeroUnico`) por um numero que a pessoa le e dita.
 *
 * - RN-318.01 (formato): `padStart(6, '0')` — 6 digitos com zeros a esquerda; passou de 999999, vira 7 digitos
 *   (nada fatia o numero por posicao).
 * - RN-318.02 (de onde parte): `n = 1 + MAIOR( maior numero so de digitos ja gravado, quantos pedidos tem numero
 *   antigo )`. "Numero so de digitos" = so `0-9`, com 6 ou mais (o `GLOB`); o `PC-…` nao conta como numero, conta
 *   como pedido que ja existe — assim a sequencia CONTINUA depois dos pedidos antigos (com 40 `PC-…` o primeiro
 *   novo e `000041`) e os numeros 1..40 ficam livres para numerar os antigos pela ordem de criacao, se o Compras
 *   pedir (B125: descartado renumerar agora, porque `recebimentos_material_almoxarifado.pedido_compra_numero`
 *   guarda o `numero` como TEXTO e o papel de quem ja recebeu ficaria com outro numero).
 * - RN-318.03 (sem repetir, nem depois de apagar): o ultimo numero entregue fica guardado em
 *   `numeracao_sequencial` (`chave = 'pedido_compra'`, tabela criada aqui na primeira vez, `CREATE TABLE IF NOT
 *   EXISTS` — molde do `ensureSetoresRequisicao`), e o proximo sai de UM `UPDATE … RETURNING` (um comando SQLite e
 *   atomico: dois pedidos juntos nunca levam o mesmo). O `MAIOR(…)` da RN-318.02 entra no mesmo `UPDATE`, entao o
 *   contador nunca fica abaixo do que ja esta gravado. Sem o contador (so `MAX(numero)+1`), apagar pelo `DELETE` o
 *   pedido de numero mais alto devolvia o numero dele ao proximo — medido: 3 arquivos de teste que excluem e geram
 *   de novo da cotacao ficaram vermelhos.
 * - RN-318.04 (cinto): o `UNIQUE` de `numero` segue valendo; colisao -> pega o proximo, ate `NUMERO_TENTATIVAS`, com a
 *   regua estreita da Etapa 31 (`RE_COLISAO_NUMERO`). Se o `INSERT` falhar por outro motivo, o numero e devolvido ao
 *   contador quando ninguem pegou outro depois (`WHERE ultimo = n`) — senao fica um buraco, nunca repeticao.
 * - O `numero` antigo dos `PC-…` NAO muda: a busca, o recebimento e os avisos continuam achando-os como antes.
 */
const CHAVE_NUMERACAO = 'pedido_compra';
const NUMERO_SO_DIGITOS_SQL = `(numero GLOB '[0-9][0-9][0-9][0-9][0-9][0-9]*' AND numero NOT GLOB '*[^0-9]*')`;
const PISO_DA_SEQUENCIA_SQL = `MAX(
    COALESCE((SELECT MAX(CAST(numero AS INTEGER)) FROM pedidos_compra WHERE ${NUMERO_SO_DIGITOS_SQL}), 0),
    (SELECT COUNT(*) FROM pedidos_compra WHERE numero IS NULL OR NOT ${NUMERO_SO_DIGITOS_SQL})
  )`;
const tabelasDeNumeracaoProntas = new WeakSet();

async function proximoNumeroDoPedido(db) {
  if (!tabelasDeNumeracaoProntas.has(db)) {
    await dbRun(db, `CREATE TABLE IF NOT EXISTS numeracao_sequencial (
      chave TEXT PRIMARY KEY,
      ultimo INTEGER NOT NULL DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    tabelasDeNumeracaoProntas.add(db);
  }
  await dbRun(db, 'INSERT OR IGNORE INTO numeracao_sequencial (chave, ultimo) VALUES (?, 0)', [CHAVE_NUMERACAO]);
  const linha = await dbGet(db, `UPDATE numeracao_sequencial
    SET ultimo = MAX(ultimo, ${PISO_DA_SEQUENCIA_SQL}) + 1, updated_at = CURRENT_TIMESTAMP
    WHERE chave = ? RETURNING ultimo`, [CHAVE_NUMERACAO]);
  return Number(linha.ultimo);
}

/** Insere o cabecalho com o proximo numero da sequencia; devolve `{ numero, resultado }` (o numero que FICOU). */
async function inserirComNumeroSequencial(db, colunas, valores) {
  const sql = `INSERT INTO pedidos_compra (${colunas.join(', ')}) VALUES (${colunas.map(() => '?').join(', ')})`;
  for (let tentativa = 1; tentativa <= NUMERO_TENTATIVAS; tentativa += 1) {
    const n = await proximoNumeroDoPedido(db);
    const numero = String(n).padStart(6, '0');
    try {
      const resultado = await dbRun(db, sql, [numero, ...valores.slice(1)]); // colunas[0] e `numero` (criarPedido)
      return { numero, resultado };
    } catch (e) {
      if (RE_COLISAO_NUMERO.test(String((e && e.message) || ''))) continue;
      await dbRun(db, 'UPDATE numeracao_sequencial SET ultimo = ultimo - 1 WHERE chave = ? AND ultimo = ?', [CHAVE_NUMERACAO, n])
        .catch(() => {});
      throw e;
    }
  }
  throw erro('Não foi possível gerar um número único para o pedido de compra', 500);
}

/**
 * 403 no MESMO shape de `requirePermission` (`permissions.js`): `{ error, acao, perfil }`.
 *
 * Reusar o shape nao e cosmetica — a tela do almoxarifado ja sabe ler `acao` e `perfil` para dizer
 * ao usuario QUAL permissao falta e com que perfil ele entrou. Um 403 so com `error` obrigaria o
 * client a tratar duas formas para o mesmo fato, e a segunda seria a mais pobre.
 */
const erroPermissao = (user, acao) => Object.assign(
  new Error('Sem permissão para esta operação'),
  { status: 403, acao, perfil: getPerfilFromUser(user) },
);

/**
 * Colunas do cabecalho que o payload pode preencher — `numero` e `valor_total` NAO estao aqui.
 * Etapa 39 (RN-39.01): as 9 condicoes comerciais do documento da Etapa 32 entram na MESMA lista e
 * pela MESMA regra de `camposDoCabecalho` (ausente nao mexe; `''` grava vazio; `null` nao mexe).
 */
const CONDICOES_COMERCIAIS = [
  'condicao_pagamento', 'frete_modalidade', 'transportadora', 'transportadora_telefone',
  'via_transporte', 'tabela_preco', 'contato', 'local_entrega', 'local_cobranca',
];
const COLUNAS_CABECALHO = ['data_pedido', 'previsao_entrega', 'status', 'observacoes', ...CONDICOES_COMERCIAIS];

/**
 * Etapa 39 (RN-39.02) — os 3 encargos que entram na conta de `pedidoTotais` e sao gravados como
 * colunas. Numericos, `Number(x) || 0` (o schema ja converteu `''`/`null` em 0 na porta HTTP; quem
 * chama o servico direto — cotacao, importacao — nao os manda e cai em 0).
 */
const ENCARGOS = ['total_icms_st', 'valor_frete', 'total_desconto'];
const encargosDoPayload = (dados, atual = {}) => Object.fromEntries(ENCARGOS.map((c) => [
  c,
  // AUSENTE no `PUT` mantem o gravado (mesma regra de `camposDoCabecalho`); presente sobrescreve.
  dados[c] === undefined ? (Number(atual[c]) || 0) : (Number(dados[c]) || 0),
]));

/**
 * Etapa 39 (RN-39.04, B21) — o SNAPSHOT fiscal do fornecedor: 10 colunas `snap_fornecedor_*`
 * gravadas a partir de `fornecedores` no momento da emissao. Pedido e DOCUMENTO: mudar o cadastro
 * em 2027 nao pode reescrever o pedido de 2025. Mapa `coluna do pedido -> coluna do fornecedor`.
 * `celular` e novo em relacao a 32 (la vinha do JOIN vivo mesmo com snapshot — um pedido impresso
 * depois da troca de celular do vendedor mostraria o numero novo).
 */
const SNAPSHOT_FORNECEDOR = {
  snap_fornecedor_nome: 'razao_social',
  snap_fornecedor_cnpj: 'cnpj',
  snap_fornecedor_ie: 'inscricao_estadual',
  snap_fornecedor_endereco: 'endereco',
  snap_fornecedor_municipio: 'cidade',
  snap_fornecedor_uf: 'estado',
  snap_fornecedor_cep: 'cep',
  snap_fornecedor_telefone: 'telefone',
  snap_fornecedor_celular: 'celular',
  snap_fornecedor_email: 'email',
  // Etapa 192 (RN-192.04): fornecedor pessoa fisica — o documento imprime CPF no lugar do CNPJ.
  snap_fornecedor_cpf: 'cpf',
};
const COLUNAS_SNAPSHOT = Object.keys(SNAPSHOT_FORNECEDOR);

/** Le o fornecedor e devolve `{ snap_fornecedor_nome: …, … }` pronto para o INSERT/UPDATE. */
async function lerSnapshotFornecedor(db, fornecedorId) {
  const f = await dbGet(db, `SELECT ${[...new Set(Object.values(SNAPSHOT_FORNECEDOR))].join(', ')}
    FROM fornecedores WHERE id = ?`, [fornecedorId]);
  const snap = {};
  for (const [col, origem] of Object.entries(SNAPSHOT_FORNECEDOR)) snap[col] = (f && f[origem]) || null;
  return snap;
}

/** Um pedido "tem snapshot" quando nome OU cnpj foram gravados (mesma regua da leitura). */
const temSnapshot = (p) => !!(p && (p.snap_fornecedor_nome || p.snap_fornecedor_cnpj));

/** As duas colunas `DATE` do cabecalho — ver `camposDoCabecalho`. */
const COLUNAS_DATA = ['data_pedido', 'previsao_entrega'];

/**
 * Os campos do cabecalho que ESTA chamada escreve, com uma regra a mais para as colunas `DATE`.
 *
 * ── POR QUE `''` NAO PODE CHEGAR AO `INSERT` (onda de correcao, F3: achados I1/UX e I2/RN) ────
 * A guarda original pulava `undefined` e `null` e **nao** pulava `''` — e o formulario manda `''`
 * SEMPRE (`PedidoCompraForm.js:85` nasce vazio e o payload inclui o campo sem condicao). Sonda
 * executada: gravava TEXT `''` numa coluna declarada `DATE`, e o efeito nao e cosmetico:
 * `WHERE previsao_entrega < date('now')` **inclui** `''` (o alerta de atraso, que e etapa propria,
 * nasceria acusando justamente os pedidos SEM previsao) e `WHERE previsao_entrega IS NULL` **nao**
 * o pega. Na migracao para Postgres do roadmap, `date` recusa `''` com erro de sintaxe.
 *
 * `''` numa coluna de data vira **NULL** (e nao "campo ausente") de proposito: no `PUT` e assim que
 * o comprador LIMPA a previsao pela tela. Para `observacoes`/`status`, `''` continua sendo valor
 * presente — limpar um texto e apaga-lo, e essa parte do contrato da Task 3 nao muda.
 *
 * O schema (`schemas.js`) ja faz `'' -> null` na porta HTTP; esta e a mesma regra para quem chama o
 * SERVICO direto (importacao da T4, Reposicao da T6). Duas entradas, duas guardas.
 */
function camposDoCabecalho(dados) {
  const campos = [];
  for (const col of COLUNAS_CABECALHO) {
    const bruto = dados[col];
    // AUSENTE nunca mexe na coluna — e o que permite ao chamador de servico com payload parcial
    // (Reposicao, importacao) nao apagar o que ele nao conhece.
    if (bruto === undefined) continue;
    const ehData = COLUNAS_DATA.includes(col);
    // ⚠️ NUMA COLUNA DE DATA, `''` e `null` significam a MESMA coisa — LIMPAR —, e as duas gravam
    // NULL. E o gesto da tela: o schema converte o `''` do `<input type="date">` vazio em `null`
    // (`schemas.js`), entao se `null` fosse tratado como "ausente" o comprador NAO CONSEGUIRIA
    // apagar uma previsao pelo `PUT` — o campo voltaria com o valor antigo e ninguem entenderia.
    if (ehData) { campos.push([col, bruto === '' ? null : bruto]); continue; }
    // Revisao da Etapa 39 (M3): nas condicoes comerciais, '' (campo limpo na tela) e NULL (nunca
    // tocado) significam a MESMA coisa — a -aux e o distinct das opcoes tratavam os dois, mas o
    // dado ficava inconsistente. '' (e so espacos) grava NULL; null continua "nao mexe".
    if (CONDICOES_COMERCIAIS.includes(col) && bruto !== null) {
      const t = String(bruto).trim();
      campos.push([col, t === '' ? null : t]);
      continue;
    }
    // Fora das datas, `null` continua sendo "nao mexe": `status = NULL` sobrescreveria o
    // `DEFAULT 'pendente'` do DDL, e a tela de Compras filtra por essa coluna.
    if (bruto === null) continue;
    campos.push([col, bruto]);
  }
  return campos;
}

/**
 * Etapa 171 (RN-171.01 a 03, emenda I6) — a OS do cabecalho do pedido.
 *
 * `os_id` NAO entra em `COLUNAS_CABECALHO`: la `null` e "nao mexe", e aqui `null` no `PUT` TIRA a OS (o comprador
 * que volta o `<select>` para "Estoque (sem OS)" tem de conseguir desvincular). Ausente continua nao mexendo.
 *
 * As guardas de existencia e de OS fechada moram NO SERVICO, nao so no Zod: a cotacao (`gerarPedidoDaCotacao`), a
 * reposicao e a importacao chamam `criarPedido` direto. `STATUS_OS_FECHADA` e o conjunto congelado da RN-171.03
 * (comparado com `LOWER(TRIM())`); a T3 o reusa para decidir quando a OS "encerrou".
 */
const STATUS_OS_FECHADA = ['cancelado', 'cancelada', 'concluido', 'concluida', 'encerrada'];
const osFechada = (status) => STATUS_OS_FECHADA.includes(String(status || '').trim().toLowerCase());
const osNaoEncontrada = (id) => `OS #${id} não encontrada`;
const osNaoAceitaCompra = (numero, status) => `A OS ${numero} está ${String(status || '').trim()} — não aceita compra nova`;

/** `undefined` = nao mexe; `null` = sem OS; inteiro positivo = a OS; o resto -> 400 `OS inválida`. */
function normalizarOsId(valor) {
  const v = normalizarOsIdBruto(valor);
  if (v === undefined || v === null) return v;
  if (typeof v !== 'number' || !Number.isInteger(v) || v <= 0) throw erro(OS_INVALIDA);
  return v;
}

/**
 * RN-171.02/03 — confere a OS que o pedido vai passar a ter. `osIdAtual` e a do pedido gravado (so no `PUT`):
 * manter a MESMA OS nao e compra nova e passa sem consulta — inclusive se ela fechou ou sumiu depois (sem isso o
 * pedido de uma OS cancelada nao poderia mais ser editado em nada, nem para tirar a OS seria preciso, e o `<select>`
 * da tela manda a OS atual em todo `PUT`).
 */
/**
 * Etapa 192 (RN-192.07/08) — a OS DIGITADA (`os_texto`), para a OS que nao esta cadastrada. E so texto: nao passa por
 * `assertOsAceitaCompra`, nao reserva nada no recebimento e nao entra no encerramento nem na trava de exclusao da OS
 * (todos leem `os_id`). Mora no SERVICO, e nao no Zod, pelo mesmo motivo da OS: cotacao e importacao chamam
 * `criarPedido` direto — e para a literal sair inteira, sem o prefixo `Dados inválidos — os_texto:` do `validate()`.
 * `undefined` = nao mexe; `null`/`''`/so espacos = sem texto. Numero vira texto (planilha); outro tipo -> 400.
 *
 * Etapa 311 (RN-311.01/02, pedido do cliente de 03/12/2026: "utilizar exclusivamente as OS cadastradas") — a OS digitada
 * NAO ENTRA MAIS: texto novo -> 400 `OS_TEXTO_RECUSADA`, no `POST` (`gravado` = null) e no `PUT` (texto diferente do
 * gravado). So o pedido ANTIGO que ja tem texto pode mante-lo (o mesmo texto, aparado, passa) ou limpa-lo (`null`/`''`).
 * O teto de 60 caracteres saiu junto: o unico texto aceito e o que ja esta gravado, que nasceu dentro dele (Etapa 192).
 * Descartado: apagar os textos antigos (o cliente pediu que o pedido antigo continue mostrando o que foi digitado).
 */
const OS_TEXTO_MAX = 60; // so a OS do item usa (RN-193.07)
const OS_DOIS = 'Escolha a OS da lista ou digite, não os dois.';
const OS_TEXTO_INVALIDA = 'OS digitada inválida.';
const OS_TEXTO_RECUSADA = 'A OS digitada não é mais aceita: escolha uma OS cadastrada ou Estoque (sem OS).';
function normalizarOsTexto(valor, gravado = null) {
  if (valor === undefined) return undefined;
  if (valor === null) return null;
  if (typeof valor !== 'string' && !(typeof valor === 'number' && Number.isFinite(valor))) throw erro(OS_TEXTO_INVALIDA);
  const t = String(valor).trim();
  if (t === '') return null;
  if (gravado == null || t !== String(gravado).trim()) throw erro(OS_TEXTO_RECUSADA);
  return t;
}

/**
 * Etapa 193 (RN-193.07) — a OS de CADA ITEM (`itens_pedido_compra.os_texto`): texto livre, so a justificativa da compra. Nao e a
 * OS do cabecalho (essa continua `os_id`/`os_texto`, 171/192) e ninguem do almoxarifado a le: nao reserva no recebimento, nao
 * entra no encerramento nem na trava de exclusao da OS. A mesma regua da OS digitada (aparada, ate 60 por caractere, numero vira
 * texto, outro tipo -> 400), com literais proprias para o comprador saber que o erro e de um ITEM. Sem indice na mensagem: as
 * outras recusas de item deste servico (`Material não encontrado`) tambem nao levam. Aqui `undefined` = SEM OS (e nao "nao
 * mexe"): o `PUT` substitui as linhas, entao nao ha linha antiga de onde herdar.
 */
const OS_ITEM_LONGA = 'OS do item: no máximo 60 caracteres.';
const OS_ITEM_INVALIDA = 'OS do item inválida.';
function normalizarOsDoItem(valor) {
  if (valor === undefined || valor === null) return null;
  if (typeof valor !== 'string' && !(typeof valor === 'number' && Number.isFinite(valor))) throw erro(OS_ITEM_INVALIDA);
  const t = String(valor).trim();
  if (t === '') return null;
  if ([...t].length > OS_TEXTO_MAX) throw erro(OS_ITEM_LONGA);
  return t;
}

/**
 * Etapa 312 (RN-312.01/02, item 5 do pedido do Compras de 03/12/2026: a OS de cada item "so entre as cadastradas") — a OS do
 * item continua TEXTO (`itens_pedido_compra.os_texto` = o `numero_os` da OS), para documento, lista, busca, export e importacao
 * seguirem lendo o mesmo campo, sem migracao. O que muda e a porta: texto que vai ser gravado tem de ser o `numero_os` (aparado,
 * igual) de uma OS de `ordens_servico` ABERTA (a regua da lista `GET /api/compras/aux/ordens-servico`, `STATUS_OS_FECHADA`) — ou
 * da OS do CABECALHO deste pedido, mesmo fechada (a lista da tela a inclui por `?incluir`, e o cabecalho mantem a OS fechada,
 * RN-171.03) — ou um texto que JA ESTAVA gravado num item deste pedido (`textosGravados`, so no `PUT`: o pedido antigo com OS
 * digitada no item continua salvando, como o cabecalho da 311). O `PUT` substitui as linhas, entao "ja gravado" e por PEDIDO, nao
 * por linha (descartado: casar por `item_numero` — reordenar ou apagar um item mudaria a posicao e recusaria o texto antigo).
 * Sem tabela `ordens_servico` (banco sem o modulo operacional) nenhuma OS e cadastrada: so passa o que ja estava gravado.
 * Descartado: coluna `os_id` no item (migracao, e o documento/lista/importacao teriam de mudar junto — o pedido do cliente e
 * so que a escolha venha da lista).
 */
const osDoItemNaoCadastrada = (texto) => `OS do item não cadastrada: ${texto}. Escolha uma OS da lista.`;
async function numerosDeOsAceitos(db, textos, osIdDoCabecalho = null) {
  const unicos = [...new Set(textos.filter((t) => t != null && t !== ''))];
  if (unicos.length === 0) return new Set();
  let linhas;
  try {
    linhas = await dbAll(db, `SELECT id, TRIM(numero_os) AS numero_os, status FROM ordens_servico
      WHERE TRIM(numero_os) IN (${unicos.map(() => '?').join(', ')})`, unicos);
  } catch (e) {
    if (!/no such table/i.test(String(e && e.message))) throw e;
    linhas = [];
  }
  const cabecalho = osIdDoCabecalho == null ? null : Number(osIdDoCabecalho);
  return new Set(linhas
    .filter((l) => !osFechada(l.status) || (cabecalho !== null && Number(l.id) === cabecalho))
    .map((l) => l.numero_os));
}
async function assertOsDosItensCadastradas(db, itensResolvidos, osIdDoCabecalho = null, textosGravados = []) {
  const jaGravados = new Set(textosGravados.filter((t) => t != null).map((t) => String(t).trim()));
  const novos = itensResolvidos.map((i) => i.os_texto).filter((t) => t != null && !jaGravados.has(t));
  if (novos.length === 0) return;
  const aceitos = await numerosDeOsAceitos(db, novos, osIdDoCabecalho);
  const recusado = novos.find((t) => !aceitos.has(t));
  if (recusado !== undefined) throw erro(osDoItemNaoCadastrada(recusado));
}

/**
 * RN-192.07 — `os_id` e `os_texto` sao EXCLUSIVOS, e no ESTADO FINAL: no `PUT` a chave ausente herda o gravado, entao
 * mandar so `os_id` num pedido de OS digitada tambem recusa (descartado: limpar o outro calado — trocaria a OS do pedido
 * sem o payload dizer). O formulario manda as duas chaves sempre, uma delas vazia.
 */
function assertOsExclusiva(osId, osTexto) {
  if (osId !== null && osId !== undefined && osTexto !== null && osTexto !== undefined) throw erro(OS_DOIS);
}

async function assertOsAceitaCompra(db, osId, osIdAtual = null) {

  if (osId === undefined || osId === null) return;
  if (osIdAtual !== null && osIdAtual !== undefined && Number(osIdAtual) === osId) return;
  const os = await dbGet(db, 'SELECT id, numero_os, status FROM ordens_servico WHERE id = ?', [osId]);
  if (!os) throw erro(osNaoEncontrada(osId));
  if (osFechada(os.status)) throw erro(osNaoAceitaCompra(os.numero_os, os.status));
}

/**
 * RN-171.05 (M2) — a OS lida VIVA: `{ os_numero, os_status }` da OS gravada, `null` nos dois sem OS ou com a OS
 * sumida (quem mostra cai em `OS #<id>`). Consulta separada e SO quando ha `os_id` — e nao um `LEFT JOIN` no
 * `SQL_PEDIDO` — porque `ordens_servico` e tabela core que o harness nao tem: um JOIN incondicional derrubaria
 * com "no such table" todo teste de Compras que le pedido (o efeito para o usuario e o mesmo do JOIN vivo).
 */
async function lerOsDoPedido(db, osId) {
  if (osId === null || osId === undefined) return { os_numero: null, os_status: null };
  const os = await dbGet(db, 'SELECT numero_os, status FROM ordens_servico WHERE id = ?', [osId]);
  return { os_numero: os ? os.numero_os : null, os_status: os ? os.status : null };
}

/** A mesma leitura viva para N pedidos de uma vez (a lista): `Map(os_id -> numero_os)`. */
async function numerosDasOs(db, osIds) {
  const ids = [...new Set(osIds.filter((id) => id !== null && id !== undefined).map(Number))];
  if (ids.length === 0) return new Map();
  const linhas = await dbAll(db, `SELECT id, numero_os FROM ordens_servico WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
  return new Map(linhas.map((l) => [Number(l.id), l.numero_os]));
}

/**
 * As literais da regua, UMA por fato (contratos 3 e 4 do plano).
 *
 * `PEDIDO_NAO_ENCONTRADO` e a MESMA frase de `routes/almoxarifado/extended.js` (rota de itens da
 * Etapa 37) e de `purchaseService:62` — inventar uma segunda ("Pedido nao existe") daria duas
 * frases para um fato so, e a tela teria de tratar as duas.
 */
const PEDIDO_NAO_ENCONTRADO = 'Pedido de compra não encontrado';
const jaTeveRecebimentoEdicao = (numero) => `Pedido de compra ${numero} já teve recebimento — não pode mais ser editado`;
const jaTeveRecebimentoExclusao = (numero) => `Pedido de compra ${numero} já teve recebimento — não pode ser excluído`;

/**
 * Etapa 317 (RN-317.01 a 06, B124) — CANCELAR o pedido com motivo, sem apagar.
 *
 * O pedido do Compras (03/12): "cancelar pede o motivo e guarda quem cancelou e quando; o cancelado continua na lista para
 * consulta". Ate aqui `cancelado` era so um dos 7 status, posto por qualquer porta (select do formulario, POST/PUT, PATCH) sem
 * motivo, e a lixeira da lista apagava o pedido de vez. Agora:
 *  - `cancelarPedido` (rota `POST /api/compras/pedidos/:id/cancelar`) e a UNICA porta que poe `cancelado`: exige o motivo
 *    (`MOTIVO_CANCELAMENTO_MINIMO` caracteres sem os espacos das pontas), grava `cancelado_motivo/_por/_por_nome/_em` e a
 *    trilha `STATUS_MANUAL_ALTERADO` (a mesma da troca manual: a Auditoria mostra as duas juntas);
 *  - as outras portas recusam MUDAR para `cancelado` (`CANCELAR_PELO_BOTAO`) — reescrever `cancelado` num pedido ja cancelado
 *    passa (o formulario de um pedido cancelado manda o status que leu);
 *  - COM recebimento o cancelamento e aceito, como a troca manual de status sempre foi (ele so escreve o cabecalho; o
 *    almoxarifado ja trata pedido cancelado com nota, `receiptService`, e os testes do estorno o exercitam);
 *  - a solicitacao da Reposicao e a cotacao continuam ligadas ao pedido cancelado (o pedido existe; a Reposicao ja tira o
 *    cancelado do "a caminho", D3 da solicitacao) — ao contrario do DELETE, que as soltava porque o pedido sumia.
 */
const MOTIVO_CANCELAMENTO_MINIMO = 5;
const MOTIVO_CANCELAMENTO_OBRIGATORIO = `Informe o motivo do cancelamento (pelo menos ${MOTIVO_CANCELAMENTO_MINIMO} caracteres).`;
const CANCELAR_PELO_BOTAO = 'Para cancelar, use o botão Cancelar e informe o motivo.';
const jaCancelado = (numero) => `Pedido de compra ${numero} já está cancelado`;
const ehCancelado = (status) => String(status || '').trim().toLowerCase() === 'cancelado';
/** Mudar PARA `cancelado` fora do `cancelarPedido` → 400. Reescrever o `cancelado` que ja estava gravado passa. */
function assertNaoCancelaSemMotivo(statusNovo, statusAtual = null) {
  if (ehCancelado(statusNovo) && !ehCancelado(statusAtual)) throw erro(CANCELAR_PELO_BOTAO);
}

/** Perna 1 da regua: alguma linha deste pedido com material JA RECEBIDO (entrada fisica feita). */
async function linhaComRecebimento(db, pedidoId) {
  return dbGet(db, `SELECT id FROM itens_pedido_compra
    WHERE pedido_id = ? AND COALESCE(quantidade_recebida, 0) > 0 LIMIT 1`, [pedidoId]);
}

/**
 * Perna 2 da regua: existe documento de recebimento apontando para este pedido — inclusive o
 * CRIADO E NAO PROCESSADO, que pela RN-23 da Etapa 37 nao mexeu em `quantidade_recebida` nenhuma.
 *
 * ⚠️ A GUARDA DE TABELA AUSENTE NAO E PARANOIA: `recebimentos_material_almoxarifado` e do
 * ALMOXARIFADO e este e o modulo CORE Compras. Num banco que nunca subiu o modulo do almoxarifado
 * (o `initSchema` dele e que cria a tabela) a consulta morreria com `no such table` e **todo**
 * `DELETE`/`PUT` de pedido responderia 500. E o mesmo `SELECT name FROM sqlite_master` que
 * `listarPedidosCompraAux` faz do lado de la (`receiptService.js:1475`) para o caso simetrico.
 *
 * UMA funcao para as duas portas de proposito: duas copias da mesma pergunta divergiriam na
 * primeira edicao (e a re-revisao da Etapa 37 apontou justamente duplicacao de agregado como
 * smell). Quem quiser provar que as pernas medem coisas diferentes derruba o `if` de CADA porta —
 * e e assim que as sabotagens 3 e 5 da Task 3 foram feitas.
 */
async function recebimentoVinculadoAoPedido(db, pedidoId) {
  const tabela = await dbGet(db,
    "SELECT name FROM sqlite_master WHERE type='table' AND name='recebimentos_material_almoxarifado'");
  if (!tabela) return null;
  return dbGet(db,
    'SELECT id FROM recebimentos_material_almoxarifado WHERE pedido_compra_id = ? LIMIT 1', [pedidoId]);
}

/**
 * TERCEIRA PONTA DO `DELETE`, e ela foi criada por esta etapa: a SOLICITACAO da reposicao.
 *
 * ── O QUE ESTAVA FURADO (achado I1 da revisao final, reproduzido por sonda executada) ─────────
 * `criarPedido` com `solicitacao_id` poe a solicitacao em `VINCULADO` com `pedido_compra_id = N`.
 * `excluirPedido` apagava o pedido N e **nao tocava** na solicitacao: ela ficava `VINCULADO`
 * apontando para um id que nao existe mais. Consequencias tracadas nas duas pontas:
 * - `ReposicaoAlmoxarifado.js:849` so oferece "Gerar pedido" em `status === 'PENDENTE'`, entao a
 *   solicitacao pendurada **nao tinha mais como virar outro pedido**;
 * - `:839` pinta o badge VERDE para `VINCULADO` — a tela AFIRMAVA que ela tem pedido, e nao tinha;
 * - `purchaseService.fecharSolicitacoesDoPedido` nunca dispara para um pedido inexistente, entao
 *   ela **nunca** chegaria a `RECEBIDA`;
 * - a unica recuperacao era o almoxarife CANCELAR a solicitacao e esperar a reposicao regerar, e
 *   nada na tela dizia isso.
 *
 * ── A DECISAO: liberar, nao recusar ───────────────────────────────────────────────────────────
 * O `DELETE` devolve a solicitacao ao pipeline (`PENDENTE`, `pedido_compra_id = NULL`) e a resposta
 * conta quantas (`solicitacoes_liberadas`). Descartado: uma TERCEIRA perna de 409 recusando o
 * `DELETE` — forcaria o comprador a cancelar a solicitacao do almoxarifado para poder desfazer um
 * pedido que ele acabou de criar errado, e cancelar e ato de outro modulo e de outro perfil.
 *
 * ⚠️ `AND status NOT IN ('RECEBIDA','CANCELADA')`: estado TERMINAL nao ressuscita. Uma solicitacao
 * `CANCELADA` que aponte para este pedido voltaria a `PENDENTE` e a reposicao ofereceria de novo
 * um pedido que o almoxarife tinha cancelado a mao. `RECEBIDA` e inalcancavel por aqui (para
 * chegar la houve recebimento processado, e a perna 2 da regua recusa o `DELETE` para sempre) —
 * a clausula cobre as duas pelo mesmo motivo: o ponteiro pendurado de uma linha terminal e
 * HISTORICO, e o que esta perna conserta e o ciclo travado, nao a coluna.
 *
 * ⚠️ A GUARDA DE TABELA AUSENTE, pelo mesmo motivo de `recebimentoVinculadoAoPedido`: este e o
 * modulo CORE e `solicitacoes_compra_almoxarifado` e do almoxarifado. Num banco que nunca subiu o
 * modulo, todo `DELETE` de pedido responderia 500 `no such table`.
 */
async function liberarSolicitacoesDoPedido(db, pedidoId) {
  const tabela = await dbGet(db,
    "SELECT name FROM sqlite_master WHERE type='table' AND name='solicitacoes_compra_almoxarifado'");
  if (!tabela) return 0;
  const r = await dbRun(db, `UPDATE solicitacoes_compra_almoxarifado
    SET status = 'PENDENTE', pedido_compra_id = NULL
    WHERE pedido_compra_id = ? AND status NOT IN ('RECEBIDA','CANCELADA')`, [pedidoId]);
  return r.changes || 0;
}

const FORNECEDOR_NAO_ENCONTRADO = 'Fornecedor não encontrado';
/** Guarda de banco compartilhada pelo `POST` e pelo `PUT` (e, desde a Etapa 40, pela cotacao): o fornecedor tem de existir. */
async function assertFornecedor(db, fornecedorId) {
  const fornecedor = await dbGet(db, 'SELECT id FROM fornecedores WHERE id = ?', [fornecedorId]);
  if (!fornecedor) throw erro(FORNECEDOR_NAO_ENCONTRADO);
}

// Etapa 303 (RN-303.01/02/05): a literal do pedido. A da cotacao mora em `cotacaoService` (RN-303.03).
const FORNECEDOR_INATIVO_PEDIDO = 'Fornecedor inativo — reative-o em Compras → Fornecedores antes de usá-lo no pedido';
/**
 * Etapa 303 — o fornecedor tem de existir (`assertFornecedor`, a mesma literal e a mesma precedencia de antes) e, se
 * for NOVO no documento, estar ativo. `idGravado` e o fornecedor que o pedido/cotacao ja tem: manter o MESMO passa
 * mesmo inativo (B97 — o pedido antigo de quem ficou inativo depois continua salvando; molde do grupo, Etapa 103).
 * `status` NULL (legado anterior a coluna) conta como ativo, como em todo o resto do Compras. Comparacao por
 * `Number`: o schema manda numero, o banco devolve inteiro, e quem chama por dentro (importacao) tambem manda numero.
 * Ate a Etapa 303 o pedido e a cotacao aceitavam inativo (D5 da Etapa 40, declarado); so o "Gerar pedido" recusava.
 */
async function assertFornecedorAtivo(db, fornecedorId, mensagem, idGravado = null) {
  await assertFornecedor(db, fornecedorId);
  if (idGravado != null && Number(idGravado) === Number(fornecedorId)) return;
  const f = await dbGet(db, 'SELECT status FROM fornecedores WHERE id = ?', [fornecedorId]);
  if (f && String(f.status || '').trim().toLowerCase() === 'inativo') throw erro(mensagem);
}

/**
 * O `SELECT` do cabecalho com o cadastro VIVO do fornecedor em aliases `forn_*` (Etapa 39).
 * Prefixo de proposito: `f.razao_social AS fornecedor_nome` continua (contrato afirmado em
 * `comprasPedidoEditarExcluir:194` e lido por `PedidoCompraForm.js:200`), mas os demais campos do
 * JOIN NAO podem colidir com as colunas `snap_fornecedor_*` que vem em `p.*`.
 */
const SQL_PEDIDO = `SELECT p.*, f.razao_social AS fornecedor_nome,
    f.razao_social       AS forn_razao_social,
    f.cnpj               AS forn_cnpj,
    f.cpf                AS forn_cpf,
    f.inscricao_estadual AS forn_ie,
    f.endereco           AS forn_endereco,
    f.cidade             AS forn_cidade,
    f.estado             AS forn_estado,
    f.cep                AS forn_cep,
    f.telefone           AS forn_telefone,
    f.celular            AS forn_celular,
    f.email              AS forn_email
  FROM pedidos_compra p
  LEFT JOIN fornecedores f ON p.fornecedor_id = f.id
  WHERE p.id = ?`;

/**
 * RN-39.03/RN-39.04 — o bloco `fornecedor` da leitura: o SNAPSHOT vence; ausente (pedido anterior a
 * esta etapa, nunca editado) cai no cadastro vivo com `origem: 'cadastro'`. Resolvido AQUI, uma
 * vez, para os DOIS leitores (`relerPedido` do comprador e `lerPedidoParaRecebimento` do
 * almoxarife): quem consome recebe o bloco pronto e nao decide nada. Esta funcao e o UNICO
 * implementador da resolucao snapshot x cadastro — revisao do plano: T3 nao pode criar um segundo.
 */
function montarFornecedor(p) {
  if (temSnapshot(p)) {
    return {
      id: p.fornecedor_id,
      nome: p.snap_fornecedor_nome,
      cnpj: p.snap_fornecedor_cnpj,
      cpf: p.snap_fornecedor_cpf,
      ie: p.snap_fornecedor_ie,
      endereco: p.snap_fornecedor_endereco,
      municipio: p.snap_fornecedor_municipio,
      uf: p.snap_fornecedor_uf,
      cep: p.snap_fornecedor_cep,
      telefone: p.snap_fornecedor_telefone,
      celular: p.snap_fornecedor_celular,
      email: p.snap_fornecedor_email,
      origem: 'snapshot',
    };
  }
  return {
    id: p.fornecedor_id,
    nome: p.forn_razao_social || null,
    cnpj: p.forn_cnpj || null,
    cpf: p.forn_cpf || null,
    ie: p.forn_ie || null,
    endereco: p.forn_endereco || null,
    municipio: p.forn_cidade || null,
    uf: p.forn_estado || null,
    cep: p.forn_cep || null,
    telefone: p.forn_telefone || null,
    celular: p.forn_celular || null,
    email: p.forn_email || null,
    origem: 'cadastro',
  };
}

/** Tira do cabecalho as colunas cruas de JOIN (`forn_*`) e de snapshot (`snap_fornecedor_*`). */
function semColunasCruas(p) {
  const limpo = {};
  for (const k of Object.keys(p)) {
    if (!k.startsWith('forn_') && !k.startsWith('snap_fornecedor_')) limpo[k] = p[k];
  }
  return limpo;
}

/**
 * Le o pedido com o `fornecedor_nome` e as linhas, no formato que a rota devolve e a tela consome.
 *
 * Etapa 39 (RN-39.03): alem do que ja devolvia, cada linha ganha `item_numero`, `ncm`,
 * `peso_unitario`, `ipi_percentual`, `observacao` e os DERIVADOS `valor_linha`/`ipi_linha`; o
 * pedido ganha `totais{…}` (recalculados por `pedidoTotais` sobre as linhas lidas — a mesma conta
 * que gravou, entao um pedido legado sem totais gravados nao sai com NaN) e `fornecedor{…}`
 * (`montarFornecedor`). As 10 colunas cruas `snap_fornecedor_*` NAO saem na resposta.
 * `ORDER BY item_numero, id`: a posicao que o comprador digitou; pedido legado sem `item_numero`
 * (NULL ordena primeiro no SQLite, todos iguais) cai no `id`, que era a ordem de antes.
 */
async function relerPedido(db, pedidoId) {
  const pedido = await dbGet(db, SQL_PEDIDO, [pedidoId]);
  if (!pedido) return null;
  const linhas = await dbAll(db, `SELECT id, material_id, codigo, descricao, quantidade,
      valor_unitario, unidade, quantidade_recebida,
      item_numero, ncm, peso_unitario, ipi_percentual, observacao, os_texto, codigo_fornecedor,
      unidade_compra, peso_total
    FROM itens_pedido_compra WHERE pedido_id = ? ORDER BY item_numero, id`, [pedidoId]);
  const { itens, totais } = calcularTotaisPedido(linhas, encargosDoPayload({}, pedido));
  // Etapa 324 (RN-324.04): os destinos de cada item, com o custo de cada parte (quantidade x preco unitario do item) calculado aqui.
  const destinos = await destinosDoItem.lerDestinosDoPedido(db, pedidoId);
  const precoDaLinha = new Map(linhas.map((l) => [Number(l.id), l.valor_unitario]));
  const itensComDestinos = itens.map((it) => ({
    ...it,
    destinos: (destinos.get(Number(it.id)) || [])
      .map((d) => ({ ...d, custo: destinosDoItem.custoDaParte(d.quantidade, precoDaLinha.get(Number(it.id))) })),
  }));
  return {
    ...semColunasCruas(pedido),
    // Etapa 171 (RN-171.05): `os_id` ja vem no `p.*`; numero e status lidos vivos (M2).
    ...(await lerOsDoPedido(db, pedido.os_id)),
    fornecedor: montarFornecedor(pedido),
    itens: itensComDestinos,
    totais,
  };
}

/**
 * Etapa 39 (RN-39.08, B22/B23) — a PROJECAO do pedido para o painel do RECEBIMENTO:
 * `{ id, numero, status, data_pedido, previsao_entrega, fornecedor{…}, condicoes{…} }`.
 *
 * SEM `valor_unitario`, SEM `totais`, SEM `observacoes`, de proposito e com dono: a rota que a
 * consome (`GET /almoxarifado/recebimentos-aux/pedidos-compra/:id`) tem so o gate do modulo, que
 * alcanca PRODUCAO/CONSULTA — a Etapa 42 tirou o preco das `-aux` exatamente por isso, e
 * `alertRegistry.js:751-760` classifica `observacoes` do pedido como negociacao com fornecedor,
 * mesma classe. Quem recebe precisa saber de QUEM e COMO chega (fornecedor fiscal, transportadora,
 * condicao, local de entrega), nao QUANTO custa. `null` quando o pedido nao existe — a rota
 * responde o 404 com a literal existente.
 */
async function lerPedidoParaRecebimento(db, pedidoId) {
  const p = await dbGet(db, SQL_PEDIDO, [pedidoId]);
  if (!p) return null;
  // Etapa 176 (M3): a OS do pedido — a tela de Recebimentos mostra e TRAVA a OS do recebimento de pedido (RN-176.02). Leitura
  // viva separada; `OS #<id>` se a OS sumiu (a mesma regua da lista e do detalhe do recebimento, RN-176.08) — ao contrario
  // da leitura do comprador (`lerOsDoPedido`, null), porque a tela do recebimento mostra este texto direto.
  const osId = p.os_id === null || p.os_id === undefined || p.os_id === '' ? null : Number(p.os_id);
  let osNumero = null;
  if (osId !== null) {
    try {
      osNumero = (await lerOsDoPedido(db, osId)).os_numero;
    } catch (e) {
      if (!/no such table/i.test(String(e && e.message))) throw e;
    }
    osNumero = osNumero || `OS #${osId}`;
  }
  return {
    id: p.id,
    numero: p.numero,
    status: p.status,
    // Etapa 375 (B1851): o aviso do pedido que o Compras nao aprovou, ou null. Nao bloqueia o recebimento.
    aviso_aprovacao: await avisoDeAprovacao(db, p.status),
    data_pedido: p.data_pedido,
    previsao_entrega: p.previsao_entrega,
    os_id: osId,
    os_numero: osNumero,
    fornecedor: montarFornecedor(p),
    condicoes: Object.fromEntries(CONDICOES_COMERCIAIS.map((c) => [c, p[c] == null ? null : p[c]])),
  };
}

/**
 * Resolve TODOS os materiais ANTES de qualquer INSERT.
 *
 * A ordem importa e nao e estilo: SQLite aqui roda sem transacao, entao descobrir na quarta linha
 * que o material nao existe deixaria o cabecalho e tres itens gravados, com o pedido visivel na
 * tela do comprador e incompleto. Recusar antes de escrever e o que faz o cenario (7) poder afirmar
 * `COUNT(pedidos_compra)` inalterado.
 *
 * Os campos copiados sao os que a Etapa 37 LE: `codigo`/`descricao` aparecem na linha da tela de
 * recebimento e `unidade` na conferencia. `descricao` vem de `materiais_almoxarifado.nome` (a
 * coluna `NOT NULL`), com fallback para `descricao` — nunca o contrario: `descricao` e quase sempre
 * nula no cadastro e a linha do pedido sairia em branco.
 */
async function resolverItens(db, itens, fornecedorId = null, { sugerirUnidadeDeCompra = false } = {}) {
  const resolvidos = [];
  // Etapa 213 (RN-213.01): o codigo do fornecedor do cabecalho, pelo vinculo material x fornecedor da Etapa 212. Foto no
  // salvar: o pedido impresso diz o codigo com que foi emitido; editar e salvar refaz. Sem vinculo (ou sem codigo), NULL.
  const codigoDoFornecedor = async (materialId) => {
    if (fornecedorId == null) return null;
    const v = await dbGet(db, 'SELECT codigo FROM itens_fornecedor WHERE material_id = ? AND fornecedor_id = ?', [materialId, fornecedorId]);
    return v && v.codigo != null && String(v.codigo).trim() !== '' ? String(v.codigo).trim() : null;
  };
  for (const item of itens) {
    const material = await dbGet(db,
      'SELECT id, codigo, nome, descricao, unidade, ncm, peso_unitario FROM materiais_almoxarifado WHERE id = ?', [item.material_id]);
    if (!material) throw erro('Material não encontrado');
    // Etapa 39 (RN-39.01): `ncm` e `peso_unitario` NASCEM do material; so valor PREENCHIDO na linha
    // sobrescreve (`''`/`null`/ausente = o do cadastro). `ipi_percentual` e 0 por padrao e
    // `observacao` e texto livre da linha. `item_numero` NAO e resolvido aqui: e a POSICAO, atribuida
    // por `inserirLinhasDoPedido` — um `item_numero` vindo do payload e ignorado por construcao.
    // A cotacao reusa esta funcao e o INSERT dela lista colunas explicitas, entao as chaves novas
    // nao a alcancam (conferido: `cotacaoService.gravarItens`).
    const ncmInformado = item.ncm != null && String(item.ncm).trim() !== '';
    const pesoInformado = item.peso_unitario != null && item.peso_unitario !== '' && Number.isFinite(Number(item.peso_unitario));
    resolvidos.push({
      material_id: material.id,
      codigo: material.codigo || null,
      descricao: material.nome || material.descricao || null,
      unidade: material.unidade || 'UN',
      quantidade: item.quantidade,
      valor_unitario: item.valor_unitario == null ? 0 : item.valor_unitario,
      ncm: ncmInformado ? String(item.ncm).trim() : (material.ncm || null),
      peso_unitario: pesoInformado ? Number(item.peso_unitario) : (material.peso_unitario == null ? null : material.peso_unitario),
      ipi_percentual: Number(item.ipi_percentual) || 0,
      observacao: item.observacao == null || item.observacao === '' ? null : String(item.observacao),
      // Etapa 193 (RN-193.07): a OS do item. A cotacao reusa esta funcao, mas o INSERT dela (`gravarItens`) lista colunas
      // explicitas e nao a leva; o pedido gerado da cotacao monta os itens sem a chave (nasce sem OS).
      os_texto: normalizarOsDoItem(item.os_texto),
      codigo_fornecedor: await codigoDoFornecedor(material.id),
    });
  }
  // Etapa 330 (RN-330.01 a 03): unidade de compra e peso total, pela posicao do corpo. Item em pç/m sem peso -> 400 que nomeia os itens,
  // ANTES de qualquer escrita (quem chama resolve os itens antes do primeiro INSERT/UPDATE). A cotacao reusa esta funcao, mas os itens
  // dela nao tem unidade de compra (regime antigo) e o INSERT dela lista colunas explicitas.
  // Etapa 339 (RN-339.01/02, B143): a cotacao e a planilha pedem a unidade SUGERIDA (pç/m sem exigir o peso) — por argumento, nunca pelo corpo.
  aplicarUnidadeDeCompra(itens, resolvidos, erro, { sugerida: sugerirUnidadeDeCompra });
  return resolvidos;
}

/**
 * Etapa 39 — grava as linhas do pedido com `item_numero` = POSICAO (1..n), nunca do payload.
 * UMA funcao para o `POST` e o `PUT` de proposito: duas listas de colunas divergiriam na primeira
 * edicao (e foi assim que `ncm`/`ipi` sumiram no merge B18 sem ninguem notar).
 *
 * ⚠️ `quantidade_recebida` NAO esta na lista de colunas (decisao 3 do cabecalho): nasce 0 pelo
 * DEFAULT do DDL da Etapa 37. Nao "simplifique" o INSERT incluindo a coluna.
 */
async function inserirLinhasDoPedido(db, pedidoId, itensResolvidos, destinosPorItem = []) {
  for (let i = 0; i < itensResolvidos.length; i++) {
    const item = itensResolvidos[i];
    const r = await dbRun(db, `INSERT INTO itens_pedido_compra
      (pedido_id, material_id, codigo, descricao, quantidade, valor_unitario, unidade,
       item_numero, ncm, peso_unitario, ipi_percentual, observacao, os_texto, codigo_fornecedor, unidade_compra, peso_total)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [pedidoId, item.material_id, item.codigo, item.descricao, item.quantidade, item.valor_unitario, item.unidade,
      i + 1, item.ncm, item.peso_unitario, item.ipi_percentual, item.observacao, item.os_texto == null ? null : item.os_texto, item.codigo_fornecedor == null ? null : item.codigo_fornecedor,
      item.unidade_compra == null ? null : item.unidade_compra, item.peso_total == null ? null : item.peso_total]);
    // Etapa 324 (RN-324.03): os destinos vao com a linha (o `PUT` substitui as linhas, e os destinos junto).
    if (destinosPorItem[i] && destinosPorItem[i].length) await destinosDoItem.gravarDestinos(db, r.lastID, destinosPorItem[i]);
  }
}

/**
 * Etapa 39 (RN-39.02, RN-10 da 32) — grava os 5 totais e `valor_total` = `total_geral`.
 * `valor_total` continua sendo a coluna que a lista de Compras (`Compras.js`) le; sem o espelho todo
 * pedido novo apareceria como R$ 0,00 la. Devolve os totais para quem quiser afirmar.
 */
async function gravarTotais(db, pedidoId, itensResolvidos, encargos) {
  const { totais } = calcularTotaisPedido(itensResolvidos, encargos);
  await dbRun(db, `UPDATE pedidos_compra
    SET total_produtos = ?, total_ipi = ?, total_icms_st = ?, total_desconto = ?, valor_frete = ?, valor_total = ?
    WHERE id = ?`,
  [totais.total_produtos, totais.total_ipi, totais.total_icms_st, totais.total_desconto, totais.valor_frete,
    totais.total_geral, pedidoId]);
  return totais;
}

/**
 * Cria o pedido de compra com as linhas. Entrada JA validada pelo `PedidoCompraCreateSchema`
 * (`validate()` na rota) — aqui ficam so as guardas que o Zod nao pode dar, porque dependem do
 * banco: fornecedor e material existirem.
 *
 * @param {object} db     sqlite3.Database
 * @param {object} dados  `req.body` parseado: { fornecedor_id, itens[], status?, data_pedido?,
 *                        previsao_entrega?, observacoes?, solicitacao_id? }
 * @param {object} user   usuario autenticado (o `warn` do vinculo e, desde a Etapa 319, quem criou na trilha `CRIACAO`)
 * @returns {Promise<object>} o pedido relido, com `itens` e — se veio `solicitacao_id` —
 *                            `vinculo_solicitacao: 'ok' | 'falhou'`
 */
async function criarPedido(db, dados, user, { sugerirUnidadeDeCompra = false } = {}) {
  // ⚠️ ANTES DE QUALQUER ESCRITA, cabecalho incluido (decisao 5 do cabecalho deste arquivo). Nao e
  // detalhe de ordem: recusar o vinculo depois do INSERT deixaria um pedido gravado por uma
  // chamada que foi NEGADA, e o cenario (11) afirma `COUNT(pedidos_compra)` inalterado.
  const querVincular = dados.solicitacao_id !== undefined && dados.solicitacao_id !== null;
  if (querVincular && !can(user, 'gerenciar_reposicao')) throw erroPermissao(user, 'gerenciar_reposicao');
  // Etapa 317 (RN-317.04): pedido nao nasce cancelado — cancelar e pelo `cancelarPedido`, com motivo.
  assertNaoCancelaSemMotivo(dados.status);
  // Etapa 320 (RN-320.01): pedido so nasce aprovado/rejeitado por quem aprova - antes de qualquer escrita.
  assertSoQuemAprova(user, dados.status);
  // Etapa 384 (RN-384.01): quem cria e quem esta logado — o pedido nao nasce aprovado por ele (o administrador do sistema pode).
  if (conferirQuemCriou(user, dados.status)) throw erroProprio();

  await assertFornecedorAtivo(db, dados.fornecedor_id, FORNECEDOR_INATIVO_PEDIDO);
  // Etapa 171 (RN-171.02/03): a OS conferida ANTES de qualquer escrita, como o fornecedor.
  const osId = normalizarOsId(dados.os_id);
  // Etapa 192 (RN-192.07): a OS digitada, exclusiva com a da lista — conferida antes da consulta da OS.
  // Etapa 311 (RN-311.01): pedido NOVO nao tem texto gravado — qualquer OS digitada recusa.
  const osTexto = normalizarOsTexto(dados.os_texto, null);
  assertOsExclusiva(osId, osTexto);
  await assertOsAceitaCompra(db, osId);

  const itensResolvidos = await resolverItens(db, dados.itens, dados.fornecedor_id, { sugerirUnidadeDeCompra });
  // Etapa 312 (RN-312.01): a OS de cada item tem de ser uma OS cadastrada — ANTES de qualquer escrita.
  await assertOsDosItensCadastradas(db, itensResolvidos, osId);
  // Etapa 324 (RN-324.02): os destinos de cada item, conferidos ANTES de qualquer escrita.
  const destinosPorItem = await destinosDoItem.resolverDestinos(db, dados.itens, itensResolvidos, { osIdDoCabecalho: osId });

  // `status` so entra na lista de colunas quando VEIO: bindar `null` sobrescreveria o
  // `DEFAULT 'pendente'` do DDL com NULL, e a tela de Compras filtra por essa coluna.
  const colunas = ['numero', 'fornecedor_id'];
  const valores = [null, dados.fornecedor_id];
  for (const [col, valor] of camposDoCabecalho(dados)) { colunas.push(col); valores.push(valor); }
  // Etapa 384 (RN-384.01): quem criou (a cotacao e a importacao tambem chamam por aqui, com quem esta logado)
  if (user && user.id != null) { colunas.push('criado_por'); valores.push(user.id); }
  // Etapa 171 (RN-171.01): so quando HA OS — sem ela a coluna fica no NULL do DDL (pedido de estoque).
  if (osId) { colunas.push('os_id'); valores.push(osId); }
  if (osTexto) { colunas.push('os_texto'); valores.push(osTexto); }
  // Etapa 39 (RN-39.04): o SNAPSHOT fiscal entra no MESMO INSERT do cabecalho — e no SERVICO, nao
  // na rota como a 32 fazia, para que a cotacao (`gerarPedidoDaCotacao`) e a importacao por
  // planilha, que chamam `criarPedido` direto, tambem emitam pedido com o fiscal congelado.
  for (const [col, valor] of Object.entries(await lerSnapshotFornecedor(db, dados.fornecedor_id))) {
    colunas.push(col); valores.push(valor);
  }

  // Etapa 318 (RN-318.01 a .04): o `numero` e o proximo da sequencia de 6 digitos, tirado do contador
  // `numeracao_sequencial` por um `UPDATE … RETURNING` (um comando so: dois pedidos juntos nunca levam o mesmo). O retry
  // segue repetindo APENAS o INSERT do cabecalho: repetir os itens aqui gravaria linha duplicada.
  const { numero, resultado } = await inserirComNumeroSequencial(db, colunas, valores);
  const pedidoId = resultado.lastID;

  // ⚠️ O LACO QUE A ETAPA INTEIRA EXISTE PARA GARANTIR (vive em `inserirLinhasDoPedido` desde a
  // Etapa 39, compartilhado com o `PUT`). O modo de falha desta etapa e o `201 ok` com o pedido
  // VAZIO: sem estas linhas a porta responde criado e o recebimento nao encontra nada para
  // receber. `quantidade_recebida` NAO esta na lista de colunas, de proposito (decisao 3 do
  // cabecalho) — ela nasce 0 pelo DEFAULT do DDL da Etapa 37.
  await inserirLinhasDoPedido(db, pedidoId, itensResolvidos, destinosPorItem);

  // `valor_total` DERIVADO — nunca o do payload. Etapa 39 (RN-39.02): a conta e a de
  // `pedidoTotais` (linha arredondada ANTES de somar, IPI por linha, encargos) e `valor_total` e o
  // espelho de `total_geral`. Pedido sem IPI e sem encargos (cotacao, importacao) da o MESMO
  // numero de antes ate o centavo — o que muda e so alem da 2a casa (ex. 49 x 0.1063).
  await gravarTotais(db, pedidoId, itensResolvidos, encargosDoPayload(dados));

  const pedido = await relerPedido(db, pedidoId);

  if (querVincular) {
    try {
      await purchaseService.vincularPedidoCompra(db, dados.solicitacao_id, pedidoId);
      pedido.vinculo_solicitacao = 'ok';
    } catch (e) {
      // NAO-FATAL por decisao (item 4 do cabecalho): o pedido JA existe, e derrubar a resposta
      // faria o comprador cria-lo de novo. O `warn` leva os tres ids porque e a unica pista que
      // sobra de uma solicitacao que ficou sem pedido.
      console.warn(`[compras] vinculo da solicitacao ${dados.solicitacao_id} ao pedido ${numero} `
        + `(id ${pedidoId}, usuario ${user?.nome || user?.email || 'desconhecido'}) falhou: ${e.message}`);
      pedido.vinculo_solicitacao = 'falhou';
    }
  }

  // Etapa 319 (RN-319.01/04): a trilha `CRIACAO` com o resumo, DEPOIS de tudo gravado — falhar nao desfaz o pedido (so `warn`).
  await historicoDoPedido.registrarCriacao(db, pedidoId, user);

  return pedido;
}

/** Etapa 375 (B1848): a solicitacao do setor (material de escritorio) que gerou o pedido, ou null. */
async function solicitacaoDoPedido(db, pedidoId) {
  try {
    return await dbGet(db, 'SELECT id, setor FROM solicitacoes_compra WHERE pedido_id = ?', [pedidoId]) || null;
  } catch (e) {
    if (/no such table/i.test(e.message)) return null; // banco so com as tabelas do almoxarifado (os testes de servico)
    throw e;
  }
}

/**
 * RN-C06 — le UM pedido, com o fornecedor resolvido e as linhas. E o que a tela de edicao carrega.
 *
 * ⚠️ OS DERIVADOS NAO SAO DAQUI. `saldo_pendente` e `situacao_recebimento` sao calculados por
 * `derivarRecebimentoDoPedido` (`services/almoxarifado/receiptService.js`), que **nao e exportada**
 * — e aquele arquivo e contrato de NAO-TOQUE nesta etapa. Recalcular a conta aqui daria uma segunda
 * formula de saldo do pedido, que divergiria da do almoxarifado na primeira edicao; quem precisa do
 * derivado consulta a rota que ja o publica
 * (`GET /api/almoxarifado/recebimentos-aux/pedidos-compra/:id/itens`), e o cenario (1) do teste
 * cruza as duas leituras pelo `id` da linha para provar que e o MESMO objeto. O que esta porta
 * devolve por linha inclui `quantidade_recebida` crua, que e o que a tela precisa para saber se o
 * pedido ainda e editavel.
 */
async function obterPedido(db, pedidoId) {
  const pedido = await relerPedido(db, pedidoId);
  if (!pedido) throw erro(PEDIDO_NAO_ENCONTRADO, 404);
  // Etapa 39, onda de correcao F4 — `teve_recebimento` e o que a TELA precisa saber ANTES de
  // montar o formulario de edicao. Ate aqui ela so tinha `quantidade_recebida` por linha, que e a
  // perna 1 da regua e NAO cobre a perna 2 (documento de recebimento criado e ainda nao
  // processado, que pela RN-23 da Etapa 37 nao mexeu em `quantidade_recebida` nenhuma): o
  // comprador preenchia o formulario inteiro, clicava em Salvar e so entao levava o 400.
  //
  // ⚠️ DERIVADO das MESMAS duas funcoes que a guarda do `PUT`/`DELETE` chama, nunca uma terceira
  // consulta parecida — se as pernas divergissem, a tela habilitaria o que o servidor recusa (ou
  // o contrario, que e pior: campo desabilitado sem motivo). Quem decide continua sendo o backend.
  // 0|1 NUMERO, nao boolean: e o mesmo contrato de `atrasado`/`dias_atraso` da rota de listagem, e
  // o SQLite nao tem boolean.
  const linhaRecebida = await linhaComRecebimento(db, pedido.id);
  const documentoVinculado = await recebimentoVinculadoAoPedido(db, pedido.id);
  // Etapa 322 (RN-322.04, B129): `material_ativo` (0|1) por item — o "Copiar" da tela deixa de fora o material desativado (ou
  // apagado) desde o pedido de origem. Lido vivo do cadastro (`COALESCE(ativo, 1)`, como a busca de material); material que nao
  // existe mais = 0. Aditivo: o pedido em si nao muda, e o `criarPedido` continua sem recusar material inativo.
  const itens = Array.isArray(pedido.itens) ? pedido.itens : [];
  const idsMateriais = [...new Set(itens.map((it) => Number(it.material_id)).filter((v) => Number.isFinite(v)))];
  const ativos = new Map();
  if (idsMateriais.length) {
    const linhas = await dbAll(db, `SELECT id, COALESCE(ativo, 1) AS ativo FROM materiais_almoxarifado
      WHERE id IN (${idsMateriais.map(() => '?').join(', ')})`, idsMateriais);
    linhas.forEach((m) => ativos.set(Number(m.id), Number(m.ativo) === 1 ? 1 : 0));
  }
  return {
    ...pedido,
    itens: itens.map((it) => ({ ...it, material_ativo: ativos.get(Number(it.material_id)) === 1 ? 1 : 0 })),
    teve_recebimento: (linhaRecebida || documentoVinculado) ? 1 : 0,
    // Etapa 375 (B1846): o mesmo resumo da lista.
    recebido: resumirRecebido(itens),
    solicitacao_setor: await solicitacaoDoPedido(db, pedido.id),
  };
}

/**
 * Etapa 39, onda de correcao F4 (achado I1 da revisao de regra de negocio) — a ÚNICA saida do beco
 * da RN-D12: escrever `status` sem tocar em NENHUMA linha de item.
 *
 * ── O BECO ────────────────────────────────────────────────────────────────────────────────────
 * Todo pedido recebido pelo almoxarifado depois da data prometida fica "Atrasado" PARA SEMPRE: o
 * `processar` da Etapa 37 nao escreve `pedidos_compra.status` (decisao 4 da E37, RN-24), entao o
 * CORE continua `pendente`, o badge cresce sem teto, o pedido mora dentro de `?atrasados=1` (que e
 * a feature-titulo da etapa) e o cartao da central nunca esvazia. E o usuario NAO tinha gesto de
 * tela que corrigisse: o `PUT` com `status:'recebido'` bate na guarda da Etapa 38 e volta 400.
 *
 * ── POR QUE UMA PORTA NOVA E NAO AFROUXAR A GUARDA ────────────────────────────────────────────
 * `atualizarPedido` faz, incondicionalmente e DEPOIS da guarda, `DELETE FROM itens_pedido_compra`
 * + `INSERT` das linhas — e o `INSERT` omite `quantidade_recebida`, que e `REAL DEFAULT 0`. Um
 * `PUT` que apenas pulasse a guarda, mesmo com corpo "so status", zeraria o recebido: o
 * `?pendentes=1` da Etapa 37 voltaria a mostrar o pedido ABERTO com o saldo inteiro, o operador
 * receberia o mesmo material DUAS vezes (estoque dobrado, conta a pagar duplicada) e os ids de
 * linha novos deixariam o acumulador da 37 fazendo `UPDATE … WHERE id = ?` em 0 linhas — que em
 * SQLite nao e erro, nao lanca e nao loga. Reproduzido pelo revisor; e o achado C1 da Etapa 38
 * voltando inteiro.
 *
 * Havia ainda um obstaculo de contrato: o `PUT` usa o `PedidoCompraCreateSchema`, que exige
 * `fornecedor_id` e `itens.min(1)` — "corpo que muda so o status" NAO e detectavel por quais
 * chaves vieram. Seria codigo novo de comparacao de multiconjunto, nao um relaxamento.
 *
 * ── O CONTRATO DESTA FUNCAO ───────────────────────────────────────────────────────────────────
 * UM `UPDATE` de UMA coluna (mais `updated_at`), permitido COM ou SEM recebimento — e essa
 * permissao e o ponto: o pedido preso no beco e, por definicao, um pedido COM recebimento.
 * `itens_pedido_compra` nao e lida nem escrita aqui, e e isso que torna a saida reversivel.
 * 404 `Pedido de compra não encontrado` (a MESMA literal das outras portas). Resposta enxuta
 * `{ id, numero, status }`: quem precisa do pedido inteiro ja tem o `GET /:id`, e devolver o
 * `relerPedido` daria a impressao de que esta porta escreve mais do que escreve.
 *
 * ⚠️ A VALIDACAO DO `status` E DA PORTA (Zod, `STATUS_PEDIDO_COMPRA`), nao daqui — mesma divisao
 * do `criarPedido`/`atualizarPedido`. Nao ha segunda lista de 7 status neste arquivo de proposito:
 * duas listas divergiriam na primeira edicao e a literal do 400 sairia diferente em cada porta.
 */
/** O UPDATE nao gravou: o pedido sumiu no meio (404) ou quem esta logado o criou (403, RN-384.01). */
async function recusarAprovacaoDoProprio(db, pedidoId) {
  const agora = await dbGet(db, 'SELECT id FROM pedidos_compra WHERE id = ?', [pedidoId]);
  if (!agora) throw erro(PEDIDO_NAO_ENCONTRADO, 404);
  throw erroProprio();
}

async function alterarStatusPedido(db, pedidoId, status, user = null) {
  const pedido = await dbGet(db, 'SELECT id, numero, status FROM pedidos_compra WHERE id = ?', [pedidoId]);
  if (!pedido) throw erro(PEDIDO_NAO_ENCONTRADO, 404);
  // Etapa 317 (RN-317.04): o PATCH nao cancela — so o `cancelarPedido`, com motivo.
  assertNaoCancelaSemMotivo(status, pedido.status);
  // Etapa 320 (RN-320.01/02): o PATCH so aprova/rejeita por quem aprova; reescrever o mesmo status passa.
  assertSoQuemAprova(user, status, pedido.status);
  // Etapa 122 (C255a, B788 — o core muda por decisao reversivel, letra B): a mudanca manual que MUDA o status limpa
  // `fechado_automaticamente_de` no mesmo UPDATE — o `recebido` (ou o que vier) passa a ser do comprador, e o estorno da nota
  // nao o desfaz. Reescrever o mesmo status mantem a coluna (o mesmo criterio da trilha abaixo: nao e decisao nova). Antes o
  // estorno lia a trilha STATUS_MANUAL_ALTERADO, que e nao-fatal e pode faltar.
  // Fase 5 (r2 M1): compara o status LIDO acima (o mesmo criterio da trilha), nao o da linha — um fechamento automatico entre
  // a leitura e este UPDATE deixava a coluna "automatico" com a trilha "manual", e o estorno desfazia o fechamento do comprador.
  // Etapa 384 (RN-384.01): aprovar, so quem nao criou o pedido — conferido no proprio UPDATE.
  const conferir = conferirQuemCriou(user, status, pedido.status);
  const r = await dbRun(db, `UPDATE pedidos_compra SET status = ?,
      fechado_automaticamente_de = CASE WHEN LOWER(COALESCE(?, '')) = LOWER(?) THEN fechado_automaticamente_de ELSE NULL END,
      updated_at = CURRENT_TIMESTAMP WHERE id = ?${conferir ? ' AND (criado_por IS NULL OR criado_por <> ?)' : ''}`,
  [status, pedido.status, status, pedido.id, ...(conferir ? [user.id] : [])]);
  if (!r.changes) await recusarAprovacaoDoProprio(db, pedido.id);
  // Etapa 71, Fase 5 (decisao reversivel, letra B) — a porta manual passa a DEIXAR TRILHA. Ate aqui
  // ela nao auditava (assimetria deliberada da Etapa 42: o autor era o proprio ato humano), e por
  // isso o estorno da 71 nao tinha como saber que o `recebido` era do comprador: reabria o pedido
  // fechado a mao (contra a RN-E03). Agora o estorno so reabre quando o ULTIMO registro de status do
  // pedido e o fechamento automatico (`receiptService.destinoDaReabertura`). Grava so quando o status
  // MUDA (o PATCH que reescreve o mesmo valor nao e decisao nova). Nao-fatal: a trilha nao vale
  // derrubar a correcao do comprador — o `warn` e a pista. Mesma tabela/verbo-literal das trilhas
  // automaticas do pedido, para a `GET /almoxarifado/auditoria` mostrar as tres juntas.
  if (String(pedido.status || '').toLowerCase() !== String(status || '').toLowerCase()) {
    try {
      await registrarAuditoria(db, {
        entidade: 'pedido_compra',
        entidade_id: pedido.id,
        acao: 'STATUS_MANUAL_ALTERADO',
        usuario_id: user?.id,
        usuario_nome: user?.nome || user?.email,
        dados_anteriores: { status: pedido.status },
        dados_novos: { status },
        justificativa: 'Status alterado pelo comprador',
      });
    } catch (e) {
      console.warn(`[compras] trilha STATUS_MANUAL_ALTERADO do pedido ${pedido.numero || pedido.id} falhou: ${e.message}`);
    }
  }
  return { id: pedido.id, numero: pedido.numero, status };
}

/**
 * Etapa 317 (RN-317.01 a 03) — cancela o pedido com motivo: status `cancelado` + quem, quando e por que, sem apagar nada.
 * Ver o bloco das literais (`MOTIVO_CANCELAMENTO_MINIMO`). O `UPDATE` so pega pedido AINDA nao cancelado (`WHERE`): dois
 * cancelamentos ao mesmo tempo nao sobrescrevem o motivo do primeiro — o segundo leva o 409. Limpa `fechado_automaticamente_de`
 * como a troca manual de status (o `cancelado` e decisao do comprador; o estorno de nota nao o desfaz).
 */
async function cancelarPedido(db, pedidoId, motivo, user = null) {
  const pedido = await dbGet(db, 'SELECT id, numero, status FROM pedidos_compra WHERE id = ?', [pedidoId]);
  if (!pedido) throw erro(PEDIDO_NAO_ENCONTRADO, 404);
  const texto = typeof motivo === 'string' ? motivo.trim() : '';
  if (texto.length < MOTIVO_CANCELAMENTO_MINIMO) throw erro(MOTIVO_CANCELAMENTO_OBRIGATORIO);
  if (ehCancelado(pedido.status)) throw erro(jaCancelado(pedido.numero), 409);
  const nome = (user && (user.nome || user.email)) || null;
  const r = await dbRun(db, `UPDATE pedidos_compra SET status = 'cancelado', cancelado_motivo = ?, cancelado_por = ?,
      cancelado_por_nome = ?, cancelado_em = CURRENT_TIMESTAMP, fechado_automaticamente_de = NULL, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND LOWER(TRIM(COALESCE(status, ''))) <> 'cancelado'`,
  [texto, (user && user.id) || null, nome, pedido.id]);
  if (!r.changes) throw erro(jaCancelado(pedido.numero), 409);
  try {
    await registrarAuditoria(db, {
      entidade: 'pedido_compra',
      entidade_id: pedido.id,
      acao: 'STATUS_MANUAL_ALTERADO',
      usuario_id: user?.id,
      usuario_nome: nome,
      dados_anteriores: { status: pedido.status },
      dados_novos: { status: 'cancelado', motivo: texto },
      justificativa: `Pedido cancelado: ${texto}`,
    });
  } catch (e) {
    console.warn(`[compras] trilha do cancelamento do pedido ${pedido.numero || pedido.id} falhou: ${e.message}`);
  }
  const gravado = await dbGet(db, `SELECT id, numero, status, cancelado_motivo, cancelado_por, cancelado_por_nome, cancelado_em
    FROM pedidos_compra WHERE id = ?`, [pedido.id]);
  return gravado;
}

/**
 * RN-C07 — edita o pedido e SUBSTITUI as linhas, se e somente se o recebimento permitir.
 *
 * A ORDEM DAS OPERACOES E A REGRA, nao estilo (nao ha transacao neste modulo):
 *   1. 404 se o pedido nao existe;
 *   2. as DUAS pernas da regua (cabecalho deste arquivo) — recusa ANTES de qualquer escrita;
 *   3. fornecedor e materiais resolvidos — tambem antes, senao um material inexistente na quarta
 *      linha deixaria o pedido com o cabecalho novo e as linhas velhas apagadas;
 *   4. UPDATE do cabecalho, DELETE + INSERT das linhas, UPDATE do `valor_total` derivado.
 *
 * SO OS CAMPOS PRESENTES no payload sao escritos no cabecalho — quem decide e `camposDoCabecalho`:
 * `undefined` nunca mexe na coluna (e o que protege o chamador de servico com payload parcial, como
 * a Task 6), `''` num campo de TEXTO grava vazio (limpar a observacao pela tela), e `''`/`null`
 * numa coluna de DATA gravam **NULL**.
 *
 * ⚠️ Esta ultima frase CORRIGE o que este comentario dizia ate a onda de correcao ("`undefined`/
 * `null` nao mexem na coluna"): virou falsa no F3 e a diferenca e visivel na tela. Com `null`
 * tratado como ausente, o comprador NAO conseguiria apagar uma previsao de entrega — o
 * `<input type="date">` vazio manda `''`, o schema o converte em `null`, e o `PUT` devolveria o
 * valor ANTIGO sem erro nenhum. `numero` **nao** e editavel (e do servidor desde a Task 2) e
 * `solicitacao_id`, se vier, e IGNORADO: vincular solicitacao e ato da criacao, e e la que vive o
 * gate de `gerenciar_reposicao` (fix 1 da Task 2) — aceitar o vinculo aqui abriria a mesma escrita
 * em tabela do almoxarifado por uma porta sem gate.
 *
 * ⚠️ `quantidade_recebida` NAO e escrita: as linhas novas nascem 0 pelo DEFAULT do DDL. Isso e
 * seguro exatamente porque a regua acima ja garantiu que **nao havia** recebimento nenhum.
 */
async function atualizarPedido(db, pedidoId, dados, user = null) {
  // Etapa 39 (RN-39.04): o `SELECT` passa a ler `fornecedor_id` atual, o snapshot e os encargos —
  // e o que decide se o snapshot e reescrito e o que preserva um encargo ausente no payload.
  const pedido = await dbGet(db, `SELECT id, numero, fornecedor_id, snap_fornecedor_nome, snap_fornecedor_cnpj,
    total_icms_st, valor_frete, total_desconto, os_id, os_texto, status FROM pedidos_compra WHERE id = ?`, [pedidoId]);
  if (!pedido) throw erro(PEDIDO_NAO_ENCONTRADO, 404);

  const linhaRecebida = await linhaComRecebimento(db, pedido.id);
  const documentoVinculado = await recebimentoVinculadoAoPedido(db, pedido.id);
  if (linhaRecebida || documentoVinculado) throw erro(jaTeveRecebimentoEdicao(pedido.numero));
  // Etapa 317 (RN-317.04): o PUT nao cancela; o pedido ja cancelado, editado com o mesmo status, passa.
  assertNaoCancelaSemMotivo(dados.status, pedido.status);
  // Etapa 320 (RN-320.01/02): o PUT so MUDA para aprovado/rejeitado por quem aprova; o aprovado reescrito passa (B127).
  assertSoQuemAprova(user, dados.status, pedido.status);

  await assertFornecedorAtivo(db, dados.fornecedor_id, FORNECEDOR_INATIVO_PEDIDO, pedido.fornecedor_id);
  // Etapa 171 (RN-171.04): colocar, trocar ou tirar a OS e por aqui, DEPOIS da guarda de recebimento acima (a OS nao
  // ganha excecao). Manter a mesma OS passa mesmo fechada (RN-171.03).
  const osId = normalizarOsId(dados.os_id);
  // Etapa 192 (RN-192.08): ausente nao mexe, `''`/`null` limpa; a exclusividade vale para o que FICA gravado.
  // Etapa 311 (RN-311.02): so o MESMO texto gravado passa (pedido antigo mantido); texto diferente recusa.
  const osTexto = normalizarOsTexto(dados.os_texto, pedido.os_texto);
  assertOsExclusiva(osId === undefined ? pedido.os_id : osId, osTexto === undefined ? pedido.os_texto : osTexto);
  await assertOsAceitaCompra(db, osId, pedido.os_id);
  const itensResolvidos = await resolverItens(db, dados.itens, dados.fornecedor_id);
  // Etapa 312 (RN-312.02): OS do item nova tem de ser cadastrada; a que ja estava gravada num item deste pedido passa
  // (lida ANTES do `DELETE` das linhas, abaixo).
  const textosGravados = (await dbAll(db, 'SELECT os_texto FROM itens_pedido_compra WHERE pedido_id = ?', [pedido.id]))
    .map((l) => l.os_texto);
  await assertOsDosItensCadastradas(db, itensResolvidos, osId === undefined ? pedido.os_id : osId, textosGravados);
  // Etapa 324 (RN-324.02): OS e departamento que ja estavam num destino deste pedido passam (lidos antes do `DELETE`).
  const destinosPorItem = await destinosDoItem.resolverDestinos(db, dados.itens, itensResolvidos,
    { osIdDoCabecalho: osId === undefined ? pedido.os_id : osId, pedidoId: pedido.id });

  // Etapa 319 (RN-319.02): a foto de ANTES, depois de todas as guardas e antes da primeira escrita — a diferenca e calculada no
  // servidor contra o que estava gravado. Falha ao fotografar so tira a linha do historico.
  const fotoAntes = await historicoDoPedido.fotografar(db, pedido.id);
  // Etapa 329 (RN-329.01/02): o pedido aprovado (ou depois) que muda fornecedor, itens, quantidade ou valor total volta a `pendente`.
  // Decidido ANTES da primeira escrita, contra o total RECALCULADO do gravado, e gravado no MESMO `UPDATE` do cabecalho.
  const encargos = encargosDoPayload(dados, pedido);
  const motivoDaVolta = reaprovacaoDoPedido.motivoDaVolta(
    await reaprovacaoDoPedido.retratoDoGravado(db, pedido, encargosDoPayload({}, pedido)),
    dados.status === undefined ? pedido.status : dados.status, dados.fornecedor_id, itensResolvidos, encargos);

  const sets = ['fornecedor_id = ?'];
  const valores = [dados.fornecedor_id];
  for (const [col, valor] of camposDoCabecalho(dados)) { sets.push(`${col} = ?`); valores.push(valor); }
  if (motivoDaVolta) {
    const i = sets.indexOf('status = ?');
    if (i >= 0) valores[i] = 'pendente'; else { sets.push('status = ?'); valores.push('pendente'); }
  }
  // Etapa 171 (I6): ausente nao mexe; `null` TIRA a OS (por isso fora de `camposDoCabecalho`).
  if (osId !== undefined) { sets.push('os_id = ?'); valores.push(osId); }
  if (osTexto !== undefined) { sets.push('os_texto = ?'); valores.push(osTexto); }
  // Etapa 39 (B21): o snapshot e REESCRITO se o fornecedor mudou (a 32 nunca reescrevia — um pedido
  // editado para outro fornecedor imprimiria o fiscal do antigo) OU se esta nulo (pedido legado
  // editado deixa de ficar `origem:'cadastro'` para sempre). Editar sem trocar o fornecedor NAO
  // toca o snapshot: renomear o fornecedor entre a emissao e a edicao nao altera o documento.
  if (Number(dados.fornecedor_id) !== Number(pedido.fornecedor_id) || !temSnapshot(pedido)) {
    for (const [col, valor] of Object.entries(await lerSnapshotFornecedor(db, dados.fornecedor_id))) {
      sets.push(`${col} = ?`); valores.push(valor);
    }
  }
  sets.push('updated_at = CURRENT_TIMESTAMP');
  valores.push(pedido.id);
  // Etapa 384 (RN-384.01): aprovar, so quem nao criou o pedido — conferido no proprio UPDATE, a primeira escrita desta porta.
  const statusFinal = motivoDaVolta ? 'pendente' : (dados.status === undefined ? pedido.status : dados.status);
  const conferir = conferirQuemCriou(user, statusFinal, pedido.status);
  if (conferir) valores.push(user.id);
  const gravou = await dbRun(db, `UPDATE pedidos_compra SET ${sets.join(', ')} WHERE id = ?${conferir ? ' AND (criado_por IS NULL OR criado_por <> ?)' : ''}`, valores);
  if (!gravou.changes) await recusarAprovacaoDoProprio(db, pedido.id);

  // SUBSTITUICAO, nao merge: a tela manda a lista inteira e um `UPDATE` linha a linha exigiria que
  // o client mandasse os ids e acertasse o que sumiu — e um item removido na tela ficaria no banco.
  await destinosDoItem.apagarDestinosDoPedido(db, pedido.id);
  await dbRun(db, 'DELETE FROM itens_pedido_compra WHERE pedido_id = ?', [pedido.id]);
  await inserirLinhasDoPedido(db, pedido.id, itensResolvidos, destinosPorItem);
  // Etapa 39 (RN-39.02): os totais pela mesma conta do `POST`; encargo AUSENTE no payload mantem o
  // gravado (`encargosDoPayload`), presente sobrescreve.
  await gravarTotais(db, pedido.id, itensResolvidos, encargos);
  // Etapa 319 (RN-319.02/04): `EDICAO` so com o que mudou (nada mudou -> nenhuma linha); depois da gravacao, sem derrubar o 200.
  await historicoDoPedido.registrarEdicao(db, fotoAntes, pedido.id, user);
  // Etapa 329 (RN-329.03): a linha "Pedido voltou para aprovacao" com o motivo (nao-fatal), depois da EDICAO (que leva o de/para).
  if (motivoDaVolta) await reaprovacaoDoPedido.registrarVolta(db, pedido, motivoDaVolta, user);

  // Etapa 329 (RN-329.04): a tela avisa no toast que o pedido voltou.
  return { ...(await relerPedido(db, pedido.id)), voltou_para_aprovacao: Boolean(motivoDaVolta) };
}

/**
 * RN-C08 — exclui o pedido, se e somente se o recebimento permitir, e leva as LINHAS junto — e
 * LIBERA a solicitacao da reposicao (`liberarSolicitacoesDoPedido`, achado I1 da revisao final:
 * antes disso a solicitacao ficava `VINCULADO` apontando para o pedido apagado e nunca mais virava
 * pedido nenhum) — e, desde a Etapa 41 (RN-F12), LIBERA a cotacao que o gerou (`cotacoes.pedido_id`
 * volta a NULL; `cotacoes_liberadas` na resposta).
 *
 * ⚠️ OS FILHOS PRIMEIRO, e por dois motivos, nao um: no harness (`foreign_keys = 0`) apagar so a
 * cabeca deixa **linha orfa** — medido por sonda contra o codigo de hoje: o `DELETE` generico
 * respondeu `200 'Item excluído com sucesso'` e sobrou `itens_pedido_compra` apontando para pedido
 * inexistente. Em PRODUCAO a FK esta **ON** (`sqliteConcurrency.js:50`) e `itens_pedido_compra`
 * declara `FOREIGN KEY (pedido_id)` (`schema.js:1319`): la o mesmo `DELETE` **falha** com
 * `FOREIGN KEY constraint failed` -> 500 `'Erro ao excluir item'` e o pedido nao sai nunca. Dois
 * sintomas do mesmo defeito, um conserto.
 *
 * Sem transacao (o modulo nao tem): se o `DELETE` do cabecalho falhasse depois do dos itens, o
 * pedido ficaria sem linhas. Assumido de propósito — o inverso (cabeca apagada, filhos vivos) e o
 * que corrompe a leitura do almoxarifado, e a regua acima ja garantiu que **nada** foi recebido
 * contra este pedido, entao nao ha conta de estoque a perder.
 */
async function excluirPedido(db, pedidoId, user = null) {
  const pedido = await dbGet(db, 'SELECT id, numero FROM pedidos_compra WHERE id = ?', [pedidoId]);
  if (!pedido) throw erro(PEDIDO_NAO_ENCONTRADO, 404);

  const linhaRecebidaNoDelete = await linhaComRecebimento(db, pedido.id);
  const documentoVinculadoNoDelete = await recebimentoVinculadoAoPedido(db, pedido.id);
  if (linhaRecebidaNoDelete || documentoVinculadoNoDelete) throw erro(jaTeveRecebimentoExclusao(pedido.numero), 409);
  // Etapa 319 (RN-319.03): o resumo do que vai ser apagado, para a trilha `EXCLUSAO` (gravada depois do `DELETE`).
  const fotoAntes = await historicoDoPedido.fotografar(db, pedido.id);

  // Etapa 324: os destinos antes das linhas (FK ligada em producao).
  await destinosDoItem.apagarDestinosDoPedido(db, pedido.id);
  await dbRun(db, 'DELETE FROM itens_pedido_compra WHERE pedido_id = ?', [pedido.id]);
  // ⚠️ AS SOLICITACOES ANTES DO CABECALHO, e a ordem e a mesma regra dos filhos: em PRODUCAO a FK
  // esta ON e a sequencia itens -> solicitacoes -> cabecalho e a unica que nao deixa nada
  // apontando para um pedido que ja nao existe no meio do caminho.
  const solicitacoesLiberadas = await liberarSolicitacoesDoPedido(db, pedido.id);
  // Etapa 41 (RN-F12): a cotacao que gerou este pedido volta a poder gerar outro — sem isto ela
  // ficava num beco (nem regenera, nem se exclui: `cotacoes.pedido_id` e guarda das duas portas), o
  // inverso do que a Etapa 38 fez com a solicitacao. E ANTES do cabecalho pelo mesmo motivo das
  // solicitacoes: em producao `cotacoes.pedido_id` e FK e a linha nao pode apontar para pedido
  // apagado nem por um instante. `cotacoes` e do core (nasce em `index.js`), entao nao precisa da
  // guarda de tabela ausente que `liberarSolicitacoesDoPedido` tem. A ordem UPDATE -> DELETE e afirmada com a
  // FK LIGADA em `comprasCotacaoFkProducao.api.test.js` (onda de correcao da 41, F2): no harness
  // (`foreign_keys = 0`) inverte-la nao derruba nada — foi medido.
  const cotacoesLiberadas = (await dbRun(db,
    'UPDATE cotacoes SET pedido_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE pedido_id = ?', [pedido.id])).changes || 0;
  await dbRun(db, 'DELETE FROM pedidos_compra WHERE id = ?', [pedido.id]);
  await historicoDoPedido.registrarExclusao(db, fotoAntes, user);
  return {
    message: 'Pedido de compra excluído com sucesso',
    // A contagem sai na resposta porque apagar um pedido MUDA o estado de outro modulo: quem clicou
    // na lixeira precisa saber que a solicitacao da reposicao voltou para a fila.
    solicitacoes_liberadas: solicitacoesLiberadas,
    // Etapa 41: idem para a cotacao de origem (0 ou 1 — o vinculo e 1:1).
    cotacoes_liberadas: cotacoesLiberadas,
  };
}

/**
 * RN-C09 — a BUSCA DE MATERIAL do modulo core Compras. Somente leitura, quatro colunas.
 *
 * ⚠️ POR QUE ELA EXISTE EM COMPRAS, tendo o almoxarifado uma igual: `app.use('/api/almoxarifado',
 * authenticateToken, checkModulePermission('almoxarifado'))` (`routes/almoxarifado.js:282-285`)
 * barra o PREFIXO INTEIRO antes de qualquer handler. Um comprador com o modulo `compras` e sem o
 * modulo `almoxarifado` toma 403 em `GET /api/almoxarifado/materiais` sem nunca chegar na rota, e
 * o formulario de pedido (Task 5) nao teria como escolher material. Descartado: alargar a permissao
 * do modulo almoxarifado para o comprador — daria a ele o modulo INTEIRO (estoque, movimentacao,
 * requisicao, inventario) para resolver um `<select>`.
 *
 * ⚠️ `descricao` e `COALESCE(nome, descricao)`, nesta ordem (contrato 6): em
 * `materiais_almoxarifado` quem e `NOT NULL` e **`nome`** (`schema.js:298-299`) e `descricao` e
 * quase sempre nula no cadastro real. Selecionar `descricao` crua devolveria opcoes EM BRANCO no
 * `<select>`. E a mesma ordem que `resolverItens` usa ao copiar a linha do pedido, e a mesma que o
 * resto do modulo le (`m.nome as material_nome`, `receiptService.js:100`).
 *
 * `LIMIT 50` porque o destino e um `<select>`/autocomplete: sem ele a tela carregaria o cadastro
 * inteiro. `ativo = 1` porque material desativado nao deve entrar em pedido novo — e a importacao
 * (abaixo) aplica a MESMA regra, senao a planilha compraria o que a tela nao oferece.
 */
async function buscarMateriais(db, search) {
  const termo = search == null ? '' : String(search);
  // Etapa 210 (RN-210.05): pela regua sem caixa (o nome novo vem em maiusculas com acento, o legado em minusculas). Sem termo,
  // nenhuma condicao: os 50 primeiros, como antes.
  const busca = condicaoDeBusca(['codigo', 'nome', 'descricao'], termo);
  // Etapa 192 (RN-192.09): `ncm` e `peso_unitario` para o item novo do pedido nascer com eles (antes nasciam vazios e
  // so o servidor completava ao salvar — a tela mostrava o placeholder "o do cadastro do material").
  // Etapa 323 (RN-323.03): `ipi_percentual` do cadastro, para o item novo nascer com ele (NULL = o IPI do pedido).
  return dbAll(db, `SELECT id, codigo, COALESCE(nome, descricao) as descricao, unidade, ncm, peso_unitario, ipi_percentual
    FROM materiais_almoxarifado
    WHERE COALESCE(ativo, 1) = 1${busca.sql ? ` AND ${busca.sql}` : ''}
    ORDER BY codigo
    LIMIT 50`, busca.params);
}

/**
 * ── RN-C10 e RN-C11 — A IMPORTACAO DE PEDIDOS POR PLANILHA (Task 4) ──────────────────────────
 *
 * O FURO: producao tem `COUNT(pedidos_compra) = 0`, 10 fornecedores e 3 materiais. A Task 2 deu a
 * porta de criacao de **um** pedido; carregar o que ja existe em planilha por digitacao nao vai
 * acontecer. Esta funcao recebe a planilha inteira (ja em JSON) e cria **um pedido por ordem**.
 *
 * ⚠️ CADA GRUPO PASSA PELO MESMO `criarPedido` DA TASK 2, nunca por `INSERT` direto. E exigencia
 * de escopo e tem consequencia medida: e `criarPedido` quem gera o `numero` (`000123`; `PC-…` ate a 318), deriva
 * `valor_total`, copia `codigo`/`descricao`/`unidade` do material e deixa `quantidade_recebida`
 * nascer 0 pelo DEFAULT. Um `INSERT` na rota daria uma SEGUNDA regra de criacao de pedido, e a
 * primeira edicao as separaria — com a importada sendo a que ninguem olha. O cenario (2) do teste
 * afirma o numero de 6 digitos (era `/^PC-/` ate a Etapa 318) e `valor_total` = soma justamente para que essa separacao derrube a suite.
 *
 * ⚠️ A ENTRADA E JSON, NAO `.xlsx` — e o precedente medido desta base: quem le o arquivo e o
 * NAVEGADOR (`XLSX.read` em `client/src/components/ItensFornecedor.js`, que monta `{ linhas }` e
 * faz o POST) e o servidor recebe objetos com o cabecalho em qualquer grafia, como ja faz
 * `POST /api/compras/fornecedores/:fornecedorId/itens/importar`. A literal do 400 e **copiada
 * verbatim** dela. Descartado: multer + parse de planilha no servidor (dependencia nova, e o
 * precedente ja tem um consumidor de client funcionando).
 *
 * ⚠️ LINHA RUIM VIRA `ignorados`, NUNCA linha com `material_id NULL`. As duas leituras da Etapa 37
 * (`listarPedidosCompraAux` e `carregarItensPedidoCompra`) filtram `material_id IS NOT NULL`: uma
 * linha sem material resolvido ficaria INVISIVEL ao recebimento e o pedido apareceria `ABERTO` com
 * saldo 0, sem ninguem entender por que. Melhor recusar a linha na cara do operador.
 *
 * ⚠️ NAO HA IDEMPOTENCIA (contrato 5, decisao 8 do design): `numero` e GERADO e o agrupador e da
 * planilha, entao nao existe chave para reconhecer o reenvio — **reimportar a mesma planilha cria
 * pedidos novos e duplicados**. Descartado: idempotencia por `numero` (incompativel com numero
 * gerado — o servidor nunca recebe o numero) e por hash das linhas (invisivel ao operador: o
 * segundo envio responderia "0 importados" e ele nao saberia se falhou ou se ja estava lá). O que
 * existe em troca: a resposta LISTA o que criou, e o cenario (7) do teste AFIRMA a duplicacao, para
 * que a documentacao seja verdadeira e para que um "conserto" silencioso derrube um teste.
 * O custo aceito: um duplo-clique no botao cria a planilha duas vezes, e quem reimportar tera de
 * excluir os pedidos a mao (o `DELETE` da Task 3 existe, e recusa o que ja teve recebimento).
 *
 * ⚠️ MAIS DE 50 PEDIDOS NUMA IMPORTACAO NAO APARECEM TODOS no `<select>` do recebimento:
 * `listarPedidosCompraAux` termina em `ORDER BY p.created_at DESC LIMIT 50`
 * (`receiptService.js:1518`) e `created_at` tem resolucao de 1 segundo, entao uma importacao
 * inteira EMPATA no `ORDER BY`. Esta e a primeira porta da base capaz de criar 60 pedidos num
 * clique. **Nao se conserta aqui** (a paginacao e porta da Etapa 37, arquivo de nao-toque desta
 * etapa): esta declarado no guia, na letra G do doc de novidades e o roteiro manual usa planilha
 * pequena.
 *
 * @param {object} db     sqlite3.Database
 * @param {object} corpo  `req.body`: `{ linhas: [...] }` ou `{ rows: [...] }`
 * @param {object} user   usuario autenticado (repassado a `criarPedido`)
 * @returns {Promise<{pedidos: Array<{id:number,numero:string,itens:number}>, itens:number,
 *                    ignorados: Array<{linha:number,motivo:string}>,
 *                    avisos: Array<{linha:number,campo:string,motivo:string}>}>}
 *          `ignorados` = a linha NAO entrou; `avisos` = a linha entrou com um campo em branco
 *          (onda de correcao, F3).
 */

/** Literal do 400, COPIADA VERBATIM do precedente (`routes/compras.js`, importacao de itens). */
const CORPO_PLANILHA_INVALIDO = 'Envie "linhas" ou "rows" com array de objetos (qualquer formato de planilha)';

/** Os quatro motivos de `ignorados` (contrato 5), UM por fato. Cada um tem cenario proprio. */
const MOTIVO_QUANTIDADE_INVALIDA = 'quantidade inválida';
const MOTIVO_SEM_CODIGO = 'linha sem código de material';
const MOTIVO_FORNECEDOR_NAO_ENCONTRADO = 'fornecedor não encontrado';

/**
 * ── `avisos`: A LINHA ENTROU, MAS UM CAMPO NAO FOI ENTENDIDO (onda de correcao, F3) ────────────
 *
 * Terceiro array da resposta, ao lado de `pedidos` e `ignorados`, e a separacao e a regra: a data e
 * INFORMATIVA. Recusar a linha porque a celula de previsao veio `'a combinar'` jogaria fora o item
 * comprado — e mandar a celula crua para a coluna `DATE` era o defeito que o F3 conserta. Entao a
 * linha entra, o campo vira `null`, e o operador **sabe qual celula arrumar**.
 *
 * Um motivo por CAMPO, e o `campo` vem na entrada: a tela lista `{linha, campo, motivo}` e o
 * comprador acha a celula na planilha dele sem adivinhar.
 */
const AVISO_PREVISAO_NAO_RECONHECIDA = 'previsão de entrega não reconhecida (use AAAA-MM-DD ou DD/MM/AAAA)';
const AVISO_DATA_PEDIDO_NAO_RECONHECIDA = 'data do pedido não reconhecida (use AAAA-MM-DD ou DD/MM/AAAA)';
/**
 * Etapa 100 (G13, RN-100.09/10) — IPI e encargos: tambem AVISO, nunca recusa (B48). A linha entra
 * com IPI 0 (ou sem contribuir com o encargo) e o operador sabe qual celula arrumar. Recusar a linha
 * jogaria fora o item comprado por causa de uma celula fiscal.
 */
const AVISO_IPI_NAO_RECONHECIDO = 'IPI % não reconhecido (use número de 0 a 100)';
const avisoEncargoNaoReconhecido = (rotulo) => `${rotulo} não reconhecido (use número maior ou igual a 0)`;
const avisoEncargoDivergente = (rotulo) => `${rotulo} diferente do da primeira linha do pedido (vale o da primeira)`;

/**
 * HOJE, no FUSO DO NEGOCIO (`America/Sao_Paulo`) — o `data_pedido` de quem importa sem coluna de
 * data, e o `hoje` da regua de atraso (`derivarAtraso`).
 *
 * ⚠️ NAO e `new Date().toISOString().slice(0,10)` e nao e o `date('now')` do SQLite: os dois dao
 * **UTC**, e no fuso do Brasil (UTC-3) uma importacao feita depois das 21h gravaria o pedido com a
 * data de AMANHA. A coluna e lida por gente (a aba Pedidos mostra `Data Pedido`), entao o dia tem
 * de ser o dia de quem clicou.
 *
 * ⚠️ ESTA FUNCAO NAO USA MAIS OS GETTERS LOCAIS (`getFullYear`/`getMonth`/`getDate`), e o motivo e
 * medido, nao estetico (achado C1 da revisao final da Etapa 39). O comentario antigo dizia "data
 * LOCAL do servidor" e a premissa era que o servidor roda no fuso do Brasil — **em producao ele nao
 * roda**: o runtime e `node:20-alpine` (`Dockerfile:24`) **sem `tzdata` e sem `ENV TZ`**, e a
 * `DEPLOY_COOLIFY.md:137` diz com todas as letras que nao ha variavel de ambiente a configurar.
 * Sem base de fusos e sem `TZ`, o Node resolve o fuso local como **UTC** — e ai os getters locais
 * viravam, caractere por caractere, o `toISOString().slice(0,10)` que o paragrafo acima proibe.
 * Consequencia reproduzida: as 21:30 BRT de 16/09 o contêiner ja acha que e 17/09, e um pedido que
 * vence HOJE aparece "Atrasado ha 1 dia" na aba, entra no filtro `Só atrasados`, sai no Excel que
 * vai para o fornecedor e dispara e-mail — que, pelo dedupe, e o UNICO que aquele pedido geraria.
 *
 * O recorte agora e por `Intl.DateTimeFormat` com `timeZone: FUSO_PADRAO`, cuja base de fusos vem
 * do **ICU embutido no Node**, nao do sistema de arquivos: a regua passa a independer do relogio e
 * do `TZ` do processo. `en-CA` porque e o locale cujo formato numerico ja e `AAAA-MM-DD`.
 * O `ENV TZ=America/Sao_Paulo` + `tzdata` do `Dockerfile` continua sendo feito (belt-and-braces,
 * para logs e para qualquer outro `new Date()` do processo), mas esta funcao nao depende dele.
 *
 * ⚠️ `require` LAZY de `auditFiltros`: mesma convencao do `alertRegistry`, e aqui ha um motivo a
 * mais — este e o modulo CORE Compras requerendo uma constante do ALMOXARIFADO. Medido hoje o ciclo
 * NAO fecha (`auditFiltros` nao requer nada), mas o require de topo e que congelaria a ordem de
 * carga entre os dois modulos. O custo do lazy e o cache do `require`, ou seja, nenhum.
 */
// Etapa 161: a implementacao mudou de casa para `services/diaLocal.js` (o dia local da Fabrica e das Movimentacoes usa a mesma);
// esta delega, sem segunda copia. Mesmo comportamento.
function hojeLocalISO(agora = new Date()) {
  return require('../diaLocal').hojeLocalISO(agora);
}

/** `AAAA-MM-DD` -> instante UTC de meia-noite, para subtrair data-only de data-only. */
const meiaNoiteUTC = (iso) => {
  const [ano, mes, dia] = iso.split('-').map(Number);
  return Date.UTC(ano, mes - 1, dia);
};

/**
 * Etapa 39 (D3, RN-D04/RN-D05/RN-D11) — a régua ÚNICA de atraso do sistema.
 *
 * DOIS consumidores, e é por isso que ela mora aqui e não na rota: `GET /api/compras/pedidos`
 * (routes/compras.js) e a entrada PEDIDO_COMPRA_ATRASADO do `alertRegistry` do almoxarifado.
 * Escrever a lista de status duas vezes é o erro que a RN-D11 existe para pegar — a tela diria
 * "atrasado" para um conjunto e o e-mail sairia para outro, e ninguém cruzaria os dois.
 *
 * ⚠️ `hoje` vem de `hojeLocalISO`, que recorta o dia em `America/Sao_Paulo` por `Intl` — NUNCA
 * `date('now')` do SQLite, nem `toISOString()`, nem os getters locais de `Date` (o contêiner de
 * produção não tem `TZ`: ver o cabeçalho de `hojeLocalISO`). Os três dão UTC lá, e no fuso do
 * Brasil acusariam atraso ~3h antes da meia-noite local. As 4 varreduras
 * da feature 20 que ainda usam `date('now')` estão nomeadas no design (seção 8) e NÃO são
 * consertadas aqui — esta entrada apenas não as imita.
 *
 * ⚠️ `<` e não `<=`: "vence hoje" NÃO está atrasado (RN-D05b). Mesmo precedente de
 * `FerramentasAlmoxarifado.js:416-422` (achado F4 da revisão de branch).
 *
 * `dias_atraso` é `null` — nunca 0 — quando não há atraso: "0 dias de atraso" e "não atrasado"
 * não podem ser o mesmo valor, ou o badge da tela renderiza "Atrasado há 0 dias".
 *
 * ⚠️ O guarda de `previsao_entrega` é a REGEX, e não um `IS NOT NULL`: a base tem linhas com a
 * string VAZIA gravada numa coluna `DATE` (até a onda F3 da Etapa 38 o formulário mandava `''`
 * sempre). `''` e `null` são o mesmo caso aqui — sem previsão, sem atraso.
 */
const STATUS_PEDIDO_FORA_DO_ATRASO = ['recebido', 'cancelado', 'rejeitado'];

function derivarAtraso(pedido, hoje = hojeLocalISO()) {
  const semAtraso = { atrasado: 0, dias_atraso: null };
  if (!pedido) return semAtraso;
  const previsao = String(pedido.previsao_entrega || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(previsao)) return semAtraso;
  if (STATUS_PEDIDO_FORA_DO_ATRASO.includes(String(pedido.status || '').toLowerCase())) return semAtraso;
  if (!(previsao < hoje)) return semAtraso;
  return {
    atrasado: 1,
    dias_atraso: Math.round((meiaNoiteUTC(hoje) - meiaNoiteUTC(previsao)) / 86400000),
  };
}

/**
 * As grafias de cabecalho aceitas, por campo (contrato 5, com as variantes de acento/caixa que o
 * `normalizarChavesDaLinha` do chamador ja resolve em minuscula).
 *
 * `CHAVES_CODIGO` NAO inclui `material`/`descricao` de proposito: a resolucao aqui e por CODIGO
 * (`materiais_almoxarifado.codigo` e UNIQUE) e aceitar a coluna de descricao faria a importacao
 * casar material por texto livre — exatamente o erro que o `material_id IS NOT NULL` da Etapa 37
 * pune depois, e em silencio.
 */
const CHAVES_GRUPO = ['pedido', 'numero', 'número', 'oc', 'ordem', 'ordem de compra', 'pedido de compra'];
const CHAVES_FORNECEDOR_ID = ['fornecedor_id', 'fornecedor id', 'id do fornecedor'];
const CHAVES_FORNECEDOR_TEXTO = ['cnpj', 'fornecedor', 'razao_social', 'razao social', 'razão social', 'fornecedor_nome'];
const CHAVES_CODIGO = ['codigo', 'código', 'cod', 'sku', 'codigo_material', 'codigo do material'];
const CHAVES_QUANTIDADE = ['quantidade', 'qtd', 'qtde', 'quant', 'qtd.'];
const CHAVES_VALOR = ['valor_unitario', 'valor unitario', 'valor unitário', 'preco', 'preço',
  'preco unitario', 'preço unitario', 'preco unitário', 'preço unitário', 'preco_unitario',
  'valor', 'valor unit', 'preco unit', 'vlr'];
// ⚠️ `'previsão entrega'`/`'previsao entrega'` estao aqui por causa do F6: e a grafia EXATA do
// cabecalho que o "Exportar Excel" da aba Pedidos produz (`Compras.js`), e sem elas o proprio
// export do CRM nao se reimportaria com a previsao — o arquivo que o operador tem em maos.
/**
 * ── A COLUNA DE DATA DO PEDIDO (onda de correcao, F7 — achado I4/UX) ──────────────────────────
 *
 * `data_pedido` NAO era passada no `criarPedido` da importacao e nao havia lista de grafias para
 * ela: o DDL nao tem DEFAULT (`index.js:19235`: `data_pedido DATE`), entao a coluna ficava **NULL**
 * e `Compras.js:273` renderizava `'-'`. Uma importacao de 60 pedidos produzia 60 linhas com
 * "Data Pedido: -" na aba e no Excel — no caso que a Task 4 existe para atender (carga do acervo),
 * onde a data ANTIGA de cada ordem e justamente o que importa saber. A unica ordenacao da lista e
 * `created_at DESC`, que o operador nao ve.
 *
 * `emissao`/`emissão` estao na lista porque e como a planilha de compras costuma chamar a coluna.
 */
const CHAVES_DATA_PEDIDO = ['data', 'data_pedido', 'data do pedido', 'data pedido',
  'emissao', 'emissão', 'data de emissao', 'data de emissão'];
const CHAVES_PREVISAO = ['previsao', 'previsão', 'previsao_entrega', 'previsão_entrega',
  'entrega', 'data de entrega', 'previsao de entrega', 'previsão de entrega',
  'previsao entrega', 'previsão entrega'];

/**
 * Etapa 100 (G13) — as colunas fiscais que o "Exportar Excel" da aba Pedidos passou a levar
 * (`Compras.js`, `linhaExportPedido`: `'IPI %'`, `'Frete'`, `'ICMS-ST'`, `'Desconto'`). Ate a 99 o
 * export trazia so `Quantidade`/`Valor Unitário` e um pedido com IPI ou frete, exportado e
 * reimportado, nascia com `valor_total` = so os produtos (divida G13).
 *
 * `'ipi'` sozinho nao colide com nenhuma outra lista (conferido: `CHAVES_VALOR` tem `'valor'`, mas
 * a chave e comparada INTEIRA, entao `'valor total'` nunca casa). O IPI e POR LINHA; os tres
 * encargos sao do CABECALHO e o export os repete em cada linha do pedido — vale a primeira linha
 * do grupo que trouxer numero valido (mesma regra da previsao).
 */
// `'ipi'` SOZINHO fica de fora de proposito (revisao do plano): planilha de fornecedor costuma ter
// uma coluna "IPI" em REAIS (15,30), que seria lida como 15,3%.
const CHAVES_IPI = ['ipi %', '% ipi', 'ipi (%)', 'ipi_percentual', 'ipi percentual'];

/**
 * Etapa 193 (RN-193.09) — a OS do ITEM na importacao. Duas familias, e a ordem e a regra:
 * - `OS do item` (e variantes) e a coluna que o "Exportar Excel" da aba Pedidos produz (`Compras.js`, `linhaExportPedido`). Se a
 *   planilha TEM essa coluna (a chave existe na linha — o client le com `defval: ''`, entao a celula vazia tambem chega), ela
 *   manda, mesmo vazia: o export do CRM tambem traz `OS`, que la e a OS do CABECALHO, e copia-la para cada item reimportado
 *   inventaria uma justificativa por linha que o pedido original nao tinha.
 * - Sem ela, `OS` (planilha de fora: uma coluna "OS" por linha e a OS daquele item). Fase 5 (R5): sem ela e com as colunas que so o
 *   export do CRM tem (`CHAVES_SO_DO_EXPORT_DO_CRM`), e um export antigo: sem OS no item.
 * A OS do cabecalho NAO e importada (nunca foi, desde a 171). Mais de 60 caracteres -> AVISO e a linha entra sem OS (a OS e so
 * justificativa; perder o item inteiro por ela seria pior), como o IPI nao reconhecido.
 */
const CHAVES_OS_DO_ITEM = ['os do item', 'os item', 'os_item', 'os_texto', 'os por item'];
const CHAVES_OS_PLANILHA = ['os', 'o.s.', 'ordem de servico', 'ordem de serviço'];
// Etapa 193 Fase 5 (R5): as colunas que SO o "Exportar Excel" do CRM produz (Etapa 39, `linhaExportPedido`) — existem desde
// antes da `OS` do cabecalho (171). Planilha sem `OS do item` mas com uma delas e um export ANTIGO (171-192): ali `OS` era a do
// cabecalho, e copia-la para cada item inventaria a justificativa por linha. Descartado: exigir todas as colunas do export
// (o operador apaga colunas antes de reimportar) e olhar `Status`/`Valor Total` (planilha de fornecedor tambem as tem).
const CHAVES_SO_DO_EXPORT_DO_CRM = ['atrasado', 'dias de atraso'];
const AVISO_OS_ITEM_LONGA = 'OS do item com mais de 60 caracteres — a linha entrou sem OS';
const avisoOsDoItemNaoCadastrada = (texto) => `OS do item não cadastrada: ${texto} — a linha entrou sem OS`;
function osDaLinhaDaPlanilha(row) {
  const temColunaDoItem = CHAVES_OS_DO_ITEM.some((k) => Object.prototype.hasOwnProperty.call(row, k));
  const exportDoCrm = CHAVES_SO_DO_EXPORT_DO_CRM.some((k) => Object.prototype.hasOwnProperty.call(row, k));
  if (!temColunaDoItem && exportDoCrm) return { os: null };
  const cru = temColunaDoItem ? valorCruDoRow(row, ...CHAVES_OS_DO_ITEM) : valorCruDoRow(row, ...CHAVES_OS_PLANILHA);
  if (cru == null) return { os: null };
  try {
    return { os: normalizarOsDoItem(typeof cru === 'number' ? cru : String(cru)) };
  } catch (e) {
    return { os: null, aviso: AVISO_OS_ITEM_LONGA };
  }
}

/**
 * Leitor ESTRITO para IPI e encargos (revisao do plano, achado alto 2). `numeroDaPlanilha` e
 * leniente de proposito para quantidade/preco (`'isento, ver NF'` vira 0 por `parsePrecoBackend` e
 * `'12abc'` vira 12 por `parseFloat`) — aqui isso gravaria um valor fiscal inventado SEM aviso.
 * Aceita: `number` finito; texto com sinal e o numero em pt-BR (`1.234,50`, `5,5`, `1.500`) ou com
 * ponto decimal (`12.5`). O SIMBOLO tem de bater com a coluna (revisao final, achado 1): `%` so no
 * IPI e `R$` so nos encargos — `'10%'` no Desconto viraria R$ 10 e `'R$ 15,30'` no IPI viraria 15,3%,
 * os dois em silencio. Ponto seguido de exatamente 3 digitos e MILHAR (`'1.500'` = 1500), a mesma
 * convencao de `parsePrecoBackend` na coluna de preco da mesma linha (achado 3). Qualquer outra
 * coisa -> `null` (aviso).
 *
 * @param {*} valor
 * @param {'percentual'|'valor'} tipo
 */
const RE_NUMERO_PT = /^-?\d{1,3}(\.\d{3})+(,\d+)?$|^-?\d+,\d+$/;
const RE_NUMERO_PONTO = /^-?\d+(\.\d+)?$/;
function numeroFiscalDaPlanilha(valor, tipo) {
  if (valor == null) return null;
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  let texto = String(valor).trim();
  if (tipo === 'percentual') texto = texto.replace(/\s*%$/, '');
  else texto = texto.replace(/^R\$\s*/i, '');
  texto = texto.replace(/\s/g, '');
  if (RE_NUMERO_PT.test(texto)) return Number(texto.replace(/\./g, '').replace(',', '.'));
  if (RE_NUMERO_PONTO.test(texto)) return Number(texto);
  return null;
}
const ENCARGOS_DA_PLANILHA = [
  { campo: 'valor_frete', rotulo: 'Frete', chaves: ['frete', 'valor_frete', 'valor frete', 'valor do frete'] },
  { campo: 'total_icms_st', rotulo: 'ICMS-ST', chaves: ['icms-st', 'icms st', 'icms_st', 'total_icms_st'] },
  { campo: 'total_desconto', rotulo: 'Desconto', chaves: ['desconto', 'total_desconto', 'total desconto'] },
];

/**
 * Etapa 350 (RN-350.01 a 05, B145/B1750, D-339 respondida pelo Andre em 14/12/2026, caminho reversivel) — as colunas OPCIONAIS de
 * unidade de compra e peso total (kg). Cabecalho sem caixa (o `normalizarChavesDaLinha` ja apara e poe em minuscula).
 *
 * - `unidade` sozinha NAO entra: no "Exportar Excel" da aba Pedidos (`linhaExportPedido`) ela e a unidade do ESTOQUE — le-la aqui faria
 *   o reimport do export trocar PC do estoque por unidade de compra pç e exigir o peso.
 * - `peso unitario`/`peso un (kg)` NAO entram: e o peso de uma peca, nao o total do item.
 * - Valor invalido RECUSA A LINHA (`ignorados`), nao vira aviso: unidade e peso mudam o que se paga e o que se recebe (a conversao da 349).
 *   Descartado: aviso com a unidade sugerida (o pedido nasceria numa unidade que a planilha disse que nao era).
 * - pç/m sem peso: a linha e recusada AQUI, por linha — no `criarPedido` o 400 `Itens sem peso` derrubaria o grupo inteiro.
 * - Celula vazia ou coluna ausente: a Etapa 339 (unidade sugerida, peso nao exigido).
 */
const CHAVES_UNIDADE_COMPRA = ['unidade de compra', 'unidade compra', 'unidade_compra', 'un compra', 'un. compra', 'unid compra', 'unid. compra'];
const CHAVES_PESO_TOTAL = ['peso', 'peso total', 'peso_total', 'peso (kg)', 'peso total (kg)', 'peso kg'];
const UNIDADE_DA_PLANILHA = {
  kg: 'kg',
  'pç': 'pc', pc: 'pc', 'pç.': 'pc', 'pc.': 'pc', 'peça': 'pc', peca: 'pc', 'peças': 'pc', pecas: 'pc',
  m: 'm', mt: 'm', metro: 'm', metros: 'm',
};
const motivoUnidadeDeCompraInvalida = (v) => `unidade de compra não reconhecida: "${v}" (use kg, pç ou m)`;
const motivoPesoInvalido = (v) => `peso não reconhecido: "${v}" (informe o peso total em kg, maior que zero)`;
const motivoSemPeso = (unidade) => `unidade de compra ${unidade === 'pc' ? 'pç' : unidade} sem peso — informe o peso total (kg) na coluna Peso`;

/** O peso da celula, ESTRITO (o molde e `numeroFiscalDaPlanilha`): numero > 0, ou texto `12,5`, `12.5`, `1.500` (milhar), com `kg` no fim
 * opcional. Qualquer outra coisa -> `null` (a linha e recusada). */
function pesoDaPlanilha(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) && valor > 0 ? valor : null;
  const texto = String(valor).trim().replace(/\s*kg$/i, '').replace(/\s/g, '');
  let n = null;
  if (RE_NUMERO_PT.test(texto)) n = Number(texto.replace(/\./g, '').replace(',', '.'));
  else if (RE_NUMERO_PONTO.test(texto)) n = Number(texto);
  return n != null && n > 0 ? n : null;
}

/** `{ unidade_compra?, peso_total? }` para o item, ou `{ motivo }` (a linha vai para `ignorados`). */
function unidadeEPesoDaLinha(row) {
  const unidadeCrua = valorCruDoRow(row, ...CHAVES_UNIDADE_COMPRA);
  const pesoCru = valorCruDoRow(row, ...CHAVES_PESO_TOTAL);
  let unidade = null;
  if (unidadeCrua != null) {
    const texto = String(unidadeCrua).trim();
    unidade = UNIDADE_DA_PLANILHA[texto.toLowerCase()] || null;
    if (!unidade) return { motivo: motivoUnidadeDeCompraInvalida(texto) };
  }
  let peso = null;
  if (pesoCru != null) {
    peso = pesoDaPlanilha(pesoCru);
    if (peso == null) return { motivo: motivoPesoInvalido(String(pesoCru).trim()) };
  }
  if ((unidade === 'pc' || unidade === 'm') && peso == null) return { motivo: motivoSemPeso(unidade) };
  const campos = {};
  if (unidade) campos.unidade_compra = unidade;
  if (peso != null) campos.peso_total = peso;
  return { campos };
}

/**
 * ⚠️ A CHAVE DO GRUPO E O PAR (ORDEM DA PLANILHA, FORNECEDOR RESOLVIDO) — achado C1 da revisao
 * final desta etapa, reproduzido por sonda executada DUAS vezes.
 *
 * Ate a onda de correcao a chave era SO o agrupador da planilha e o fornecedor do grupo era "a
 * primeira linha que conseguisse resolver": duas linhas da MESMA OC (ou de uma planilha sem coluna
 * de ordem, que caia toda no `SEM_AGRUPADOR`) com fornecedores DIFERENTES viravam **um** pedido, do
 * fornecedor da primeira, com `ignorados: []` — sucesso total na cara do operador. E o erro
 * PROPAGAVA para o financeiro: `receiptService.js:376` grava o `fornecedor_id` do pedido no
 * cabecalho do recebimento e a conta a pagar da Etapa 8/37 nasce dele, entao material da BETA era
 * recebido e lancado a pagar PARA A ACME, sem um sinal em nenhuma das duas telas.
 *
 * Mapa de mapas, e nao chave de texto concatenada (`ordem|id`), pelo MESMO motivo que o
 * `SEM_AGRUPADOR` abaixo e `Symbol`: a ordem vem da planilha e uma ordem chamada `'OC-1|3'`
 * colidiria com o par (OC-1, fornecedor 3). O mapa externo guarda a ordem de aparicao das ORDENS
 * (que e a ordem da resposta, afirmada pelo cenario 2) e o interno a dos fornecedores dentro dela.
 *
 * Descartado: recusar a planilha inteira com 400 quando houver mistura (perde 300 linhas boas por
 * causa de uma), e manter a heranca de fornecedor do grupo com aviso (o dano e no dado gravado, nao
 * na mensagem).
 *
 * ⚠️ O CUSTO ACEITO, declarado: a planilha que traz o CNPJ **so na primeira linha da ordem** deixa
 * as outras em `ignorados` com `fornecedor não encontrado`, porque linha nenhuma herda o fornecedor
 * de outra. Era o caso que a heranca servia — e nao ha como distinguir "celula em branco" de
 * "fornecedor divergente" sem adivinhar qual das duas o operador quis. Recusar a linha e visivel e
 * reversivel (ele preenche a coluna e reimporta); gravar o pedido no fornecedor errado, nao.
 */

/**
 * Planilha sem coluna de ordem: TUDO vira um pedido so (e a observacao diz isso).
 *
 * `Symbol` e nao string porque a chave do `Map` de grupos vem da PLANILHA: qualquer sentinela de
 * texto (`''`, `'__sem__'`) poderia colidir com uma ordem chamada assim e juntar duas ordens numa.
 * (E a primeira forma tentada foi um escape de NUL dentro da string, que o editor gravou como BYTE
 * NUL DE VERDADE no arquivo: o `grep` passou a tratar o fonte como BINARIO e a regra de ancoragem
 * das sabotagens desta base — `grep -cF '<ancora>'` — deixa de ser confiavel. Registrado aqui, em
 * palavras e sem o escape, para ninguem tentar de novo.)
 */
const SEM_AGRUPADOR = Symbol('sem-agrupador');

/**
 * O material e resolvido pelo CODIGO, e so se estiver ATIVO — a mesma regra de `buscarMateriais`.
 * Material desativado da o MESMO motivo de "nao encontrado": para o comprador o fato e um so (esse
 * codigo nao entra em pedido novo), e duas frases para um fato e o que esta base aprendeu a nao
 * fazer. `COALESCE(ativo, 1)` porque a coluna e `DEFAULT 1` e linhas antigas podem ter NULL.
 */
async function resolverMaterialPorCodigo(db, codigo) {
  return dbGet(db, `SELECT id FROM materiais_almoxarifado
    WHERE UPPER(codigo) = UPPER(?) AND COALESCE(ativo, 1) = 1`, [codigo]);
}

/**
 * Resolve o fornecedor de UMA linha: por `fornecedor_id` se vier numero, senao pelo CNPJ (somente
 * digitos dos dois lados — a planilha traz mascara e o cadastro nem sempre) ou pela razao
 * social/nome fantasia exatos, sem distincao de caixa.
 *
 * `ORDER BY id LIMIT 1` resolve o empate (dois fornecedores com a mesma razao social) pelo mais
 * antigo, de proposito e declarado: recusar a linha por ambiguidade travaria a importacao inteira
 * de quem tem cadastro duplicado, e o pedido importado e editavel (Task 3) enquanto nao houver
 * recebimento.
 */
async function resolverFornecedorDaLinha(db, row) {
  const idDaPlanilha = numeroDaPlanilha(valorCruDoRow(row, ...CHAVES_FORNECEDOR_ID));
  if (idDaPlanilha != null && Number.isInteger(idDaPlanilha) && idDaPlanilha > 0) {
    const porId = await dbGet(db, 'SELECT id FROM fornecedores WHERE id = ?', [idDaPlanilha]);
    if (porId) return porId;
  }
  const texto = extrairDoRow(row, ...CHAVES_FORNECEDOR_TEXTO);
  if (!texto) return null;
  const digitos = texto.replace(/\D/g, '');
  // Etapa 192: a ficha passou a gravar a razao/fantasia em maiusculas COM acento (RN-192.05), e o UPPER do
  // SQLite so sobe ASCII ("aços" -> "AçOS" nao bate com "AÇOS"): a planilha tambem e comparada ja subida pelo
  // JS. E o fornecedor pessoa fisica (RN-192.01) e achado pelo CPF na mesma coluna do documento.
  const textoMaiusculo = texto.toLocaleUpperCase('pt-BR');
  // Etapa 303 (B98, achado da Fase 2): com dois cadastros do mesmo CNPJ/nome — o antigo inativado e o novo ativo —, o ATIVO vem
  // primeiro. Era `ORDER BY id` (o mais antigo): depois da RN-303.05 a linha iria para Ignorados mandando reativar o cadastro
  // errado. Sem duplicata nada muda; o inativo sozinho continua achado (e recusado com a literal do pedido).
  return dbGet(db, `SELECT id FROM fornecedores
    WHERE (? <> '' AND REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(cnpj, ''), '.', ''), '/', ''), '-', ''), ' ', '') = ?)
       OR (? <> '' AND REPLACE(REPLACE(COALESCE(cpf, ''), '.', ''), '-', '') = ?)
       OR UPPER(razao_social) = UPPER(?)
       OR UPPER(COALESCE(nome_fantasia, '')) = UPPER(?)
       OR razao_social = ?
       OR COALESCE(nome_fantasia, '') = ?
    ORDER BY CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'inativo' THEN 1 ELSE 0 END, id LIMIT 1`, [digitos, digitos, digitos, digitos, texto, texto, textoMaiusculo, textoMaiusculo]);
}

async function importarPedidos(db, corpo, user) {
  // A MESMA guarda e a MESMA literal do precedente: corpo sem `linhas`/`rows`, com valor que nao e
  // array, ou com array vazio -> 400. Zod ficou FORA desta porta de proposito: o payload e uma
  // planilha de forma desconhecida (e por isso ha 7 listas de grafias acima), e um schema aqui
  // responderia `'Dados inválidos — …'` no lugar da literal congelada que o client ja mostra.
  const linhas = (corpo && (corpo.linhas || corpo.rows)) || null;
  if (!Array.isArray(linhas) || linhas.length === 0) throw erro(CORPO_PLANILHA_INVALIDO);

  const ignorados = [];
  // `avisos` e IRMAO de `ignorados`, nao substituto: a linha do aviso ENTROU no pedido (ver o
  // comentario de AVISO_PREVISAO_NAO_RECONHECIDA).
  const avisos = [];
  // `Map` e nao objeto: a ordem de insercao e a ordem das ORDENS na planilha, e e ela que a
  // resposta devolve (o cenario (2) afirma `pedidos[0]` = OC-A, a primeira que apareceu).
  const grupos = new Map();

  for (let i = 0; i < linhas.length; i++) {
    const numeroDaLinha = i + 1; // 1-based: a linha 1 e a PRIMEIRA DE DADOS — o cabecalho foi
    // consumido pelo `XLSX` do navegador e nunca chega aqui. E o numero que a resposta devolve em
    // `ignorados`, e o guia diz ao operador que ele conta a partir da primeira linha de dados.
    const row = normalizarChavesDaLinha(linhas[i]);

    // ⚠️ O AGRUPADOR E A COLUNA DA PLANILHA, nunca o `numero` gerado: o `PC-…` sai do servidor
    // DEPOIS, um por grupo — agrupar por ele daria um pedido por LINHA (e a sabotagem 2 desta task
    // mede exatamente isso: `pedidos.length` iria de 2 para 5). Ele e METADE da chave: a outra e o
    // fornecedor resolvido DA LINHA (achado C1 — ver o comentario da chave de grupo acima).
    const chaveGrupo = extrairDoRow(row, ...CHAVES_GRUPO) || SEM_AGRUPADOR;

    const codigo = extrairDoRow(row, ...CHAVES_CODIGO);
    if (!codigo) { ignorados.push({ linha: numeroDaLinha, motivo: MOTIVO_SEM_CODIGO }); continue; }

    // ⚠️ QUANTIDADE LIDA CRUA (`valorCruDoRow` + `numeroDaPlanilha`), NUNCA por `extrairDoRow` +
    // `parsePrecoBackend`: aqueles dois sao de PRECO em pt-BR e transformariam `1.5` em **15** na
    // coluna que a Etapa 37 le como `quantidade_pedida`. Cenario (6) do teste.
    const quantidade = numeroDaPlanilha(valorCruDoRow(row, ...CHAVES_QUANTIDADE));
    if (quantidade == null || !(quantidade > 0)) {
      ignorados.push({ linha: numeroDaLinha, motivo: MOTIVO_QUANTIDADE_INVALIDA }); continue;
    }

    const material = await resolverMaterialPorCodigo(db, codigo);
    if (!material) {
      ignorados.push({ linha: numeroDaLinha, motivo: `material não encontrado pelo código ${codigo}` });
      continue;
    }

    // Preco AUSENTE nao recusa a linha (pedido sem preco fechado e caso real, decisao da Task 2) —
    // vira 0, e a tela avisa que sem preco o custo medio do material nao e alimentado no
    // recebimento. Negativo tambem vira 0: `PedidoCompraItemSchema` recusaria o grupo INTEIRO por
    // uma celula, e perder 30 linhas boas por um sinal de menos e pior que zerar uma.
    const valorLido = numeroDaPlanilha(valorCruDoRow(row, ...CHAVES_VALOR));
    const valorUnitario = valorLido != null && valorLido > 0 ? valorLido : 0;

    // ⚠️ FORNECEDOR POR LINHA, nunca herdado do grupo (achado C1 — ver o comentario da chave de
    // grupo acima). Fica DEPOIS da resolucao do material de proposito: a precedencia dos motivos
    // de `ignorados` e a mesma de antes da correcao (codigo, quantidade, material, fornecedor), e
    // o cenario (4) a congela linha por linha.
    const fornecedor = await resolverFornecedorDaLinha(db, row);
    if (!fornecedor) {
      ignorados.push({ linha: numeroDaLinha, motivo: MOTIVO_FORNECEDOR_NAO_ENCONTRADO });
      continue;
    }

    // Etapa 350 (RN-350.02 a 04): unidade de compra e peso da planilha — DEPOIS do fornecedor (a precedencia antiga fica congelada).
    const unidadeEPeso = unidadeEPesoDaLinha(row);
    if (unidadeEPeso.motivo) { ignorados.push({ linha: numeroDaLinha, motivo: unidadeEPeso.motivo }); continue; }

    // ⚠️ A DATA E LIDA CRUA e convertida aqui (`dataDaPlanilha`), nunca por `extrairDoRow`: aquele
    // devolve String, e a celula de data do `.xlsx` chega como SERIAL NUMERICO (45000) porque o
    // client le a planilha com `raw` no default. `'45000'` na coluna `DATE` era o achado I2.
    // Nao reconhecida -> `null` + AVISO (a linha entra: a data e informativa).
    const previsaoCrua = valorCruDoRow(row, ...CHAVES_PREVISAO);
    const previsaoDaLinha = dataDaPlanilha(previsaoCrua);
    if (previsaoCrua != null && previsaoDaLinha == null) {
      avisos.push({ linha: numeroDaLinha, campo: 'previsao_entrega', motivo: AVISO_PREVISAO_NAO_RECONHECIDA });
    }

    // A DATA DO PEDIDO, pela mesma regra (F7): a planilha do acervo traz a data ANTIGA da ordem, e
    // e ela que o operador precisa ver na lista. Nao reconhecida -> AVISO e a linha entra.
    const dataPedidoCrua = valorCruDoRow(row, ...CHAVES_DATA_PEDIDO);
    const dataPedidoDaLinha = dataDaPlanilha(dataPedidoCrua);
    if (dataPedidoCrua != null && dataPedidoDaLinha == null) {
      avisos.push({ linha: numeroDaLinha, campo: 'data_pedido', motivo: AVISO_DATA_PEDIDO_NAO_RECONHECIDA });
    }

    // Etapa 100 (G13, RN-100.09): IPI % da LINHA. Lido CRU (`numeroFiscalDaPlanilha`, estrito):
    // `'10%'` vira 10, `'5,5'` vira 5.5. Vazio = 0 sem aviso (pedido sem IPI e o caso comum).
    let ipiPercentual = 0;
    const ipiCru = valorCruDoRow(row, ...CHAVES_IPI);
    if (ipiCru != null) {
      const ipiLido = numeroFiscalDaPlanilha(ipiCru, 'percentual');
      if (ipiLido != null && ipiLido >= 0 && ipiLido <= 100) ipiPercentual = ipiLido;
      else avisos.push({ linha: numeroDaLinha, campo: 'ipi_percentual', motivo: AVISO_IPI_NAO_RECONHECIDO });
    }

    // RN-100.10: frete, ICMS-ST e desconto da linha (do cabecalho, repetidos pelo export).
    const encargosDaLinha = {};
    for (const { campo, rotulo, chaves } of ENCARGOS_DA_PLANILHA) {
      const cru = valorCruDoRow(row, ...chaves);
      if (cru == null) continue;
      const lido = numeroFiscalDaPlanilha(cru, 'valor');
      if (lido != null && lido >= 0) encargosDaLinha[campo] = lido;
      else avisos.push({ linha: numeroDaLinha, campo, motivo: avisoEncargoNaoReconhecido(rotulo) });
    }

    // Etapa 193 (RN-193.09): a OS da linha (ver `osDaLinhaDaPlanilha`). Longa demais -> aviso e a linha entra sem OS.
    const osDaLinha = osDaLinhaDaPlanilha(row);
    if (osDaLinha.aviso) avisos.push({ linha: numeroDaLinha, campo: 'os_texto', motivo: osDaLinha.aviso });
    // Etapa 312 (RN-312.04): OS do item que nao e uma OS cadastrada aberta -> AVISO e a linha entra sem OS (como a longa demais).
    // Descartado: recusar a planilha inteira — a OS do item e so justificativa, e perder o pedido por ela seria pior.
    if (osDaLinha.os != null && !(await numerosDeOsAceitos(db, [osDaLinha.os])).has(osDaLinha.os)) {
      avisos.push({ linha: numeroDaLinha, campo: 'os_texto', motivo: avisoOsDoItemNaoCadastrada(osDaLinha.os) });
      osDaLinha.os = null;
    }

    if (!grupos.has(chaveGrupo)) grupos.set(chaveGrupo, new Map());
    const porFornecedor = grupos.get(chaveGrupo);
    if (!porFornecedor.has(fornecedor.id)) {
      porFornecedor.set(fornecedor.id, { chave: chaveGrupo, fornecedorId: fornecedor.id, linhas: [] });
    }
    porFornecedor.get(fornecedor.id).linhas.push({
      numeroDaLinha,
      row,
      previsao: previsaoDaLinha,
      dataPedido: dataPedidoDaLinha,
      encargos: encargosDaLinha,
      item: { material_id: material.id, quantidade, valor_unitario: valorUnitario, ipi_percentual: ipiPercentual, os_texto: osDaLinha.os,
        ...unidadeEPeso.campos }, // Etapa 350 (RN-350.01): unidade de compra e peso da planilha, quando vieram
    });
  }

  const pedidos = [];
  let itensImportados = 0;

  // Laco de DOIS niveis: a ordem da planilha por fora, o fornecedor por dentro (ver o comentario
  // da chave de grupo). Duas linhas da mesma OC com fornecedores diferentes viram DOIS pedidos, e
  // os dois registram a MESMA ordem de origem em `observacoes` — e a unica pista de qual linha da
  // planilha virou qual `PC-…`.
  for (const porFornecedor of grupos.values()) {
    for (const grupo of porFornecedor.values()) {
      // A previsao do grupo e a PRIMEIRA linha que trouxe uma data valida (a planilha costuma
      // repeti-la ou traze-la so na primeira linha da ordem); as ja convertidas para
      // `AAAA-MM-DD` — nunca a celula crua.
      const previsao = grupo.linhas.map((l) => l.previsao).find((v) => v) || null;
      // ⚠️ SEM COLUNA DE DATA O PEDIDO NASCE COM A DE HOJE, nunca NULL (F7): `data_pedido` nao tem
      // DEFAULT no DDL, e NULL virava "Data Pedido: -" em toda linha importada.
      const dataPedido = grupo.linhas.map((l) => l.dataPedido).find((v) => v) || hojeLocalISO();
      // A observacao registra o agrupador da planilha: e a UNICA pista de qual ordem virou qual
      // `PC-…` depois da importacao, e o roteiro de teste manual confere por ela.
      const observacoes = grupo.chave === SEM_AGRUPADOR
        ? 'Importado de planilha (sem coluna de pedido)'
        : `Planilha: ${grupo.chave}`;

      // Etapa 100 (RN-100.10): por encargo, o PRIMEIRO valor valido das linhas deste grupo. Uma linha
      // posterior com valor DIFERENTE vira aviso (revisao final, achado 2): planilha de fornecedor com
      // frete/desconto POR LINHA teria so o da primeira contado, apresentado como o do pedido — e o
      // operador precisa saber. O export do CRM repete o mesmo valor, entao nao gera aviso.
      const encargosDoGrupo = {};
      for (const { campo, rotulo } of ENCARGOS_DA_PLANILHA) {
        const comValor = grupo.linhas.filter((l) => l.encargos[campo] != null);
        if (comValor.length === 0) continue;
        encargosDoGrupo[campo] = comValor[0].encargos[campo];
        for (const l of comValor.slice(1)) {
          if (l.encargos[campo] !== encargosDoGrupo[campo]) {
            avisos.push({ linha: l.numeroDaLinha, campo, motivo: avisoEncargoDivergente(rotulo) });
          }
        }
      }

      try {
        const pedido = await criarPedido(db, {
          fornecedor_id: grupo.fornecedorId,
          itens: grupo.linhas.map((l) => l.item),
          observacoes,
          data_pedido: dataPedido,
          ...(previsao ? { previsao_entrega: previsao } : {}),
          // Etapa 100 (RN-100.10): ausente = 0 (`encargosDoPayload`), o mesmo de antes desta etapa.
          ...encargosDoGrupo,
        }, user, { sugerirUnidadeDeCompra: true }); // Etapa 339 (RN-339.02, B143): sem unidade na linha, a sugerida (peso nao exigido); Etapa 350: a da planilha ja vem validada
        pedidos.push({ id: pedido.id, numero: pedido.numero, itens: (pedido.itens || []).length });
        itensImportados += (pedido.itens || []).length;
      } catch (e) {
        // Caminho de defesa, nao caminho de contrato: fornecedor e materiais do grupo acabaram de
        // ser resolvidos, entao as guardas de `criarPedido` ja passaram. Se ainda assim ele recusar
        // (um material apagado no meio da importacao, uma coluna que mudou), o grupo vira
        // `ignorados` com a mensagem do servico — e os OUTROS grupos continuam. Derrubar a resposta
        // inteira faria o operador perder o que ja gravou e reimportar tudo (e sem idempotencia,
        // duplicando).
        for (const l of grupo.linhas) ignorados.push({ linha: l.numeroDaLinha, motivo: e.message });
      }
    }
  }

  // `ignorados` sai na ORDEM DA PLANILHA: as recusas de linha nascem no primeiro laco e as de
  // grupo (fornecedor) no segundo, entao sem esta ordenacao a lista sairia fora de ordem e o
  // operador teria de caçar as linhas na planilha dele.
  ignorados.sort((a, b) => a.linha - b.linha);
  // Mesma regra para os avisos: a lista sai na ordem da planilha do operador.
  avisos.sort((a, b) => a.linha - b.linha);

  return { pedidos, itens: itensImportados, ignorados, avisos };
}

module.exports = {
  criarPedido,
  relerPedido,
  obterPedido,
  atualizarPedido,
  alterarStatusPedido,
  cancelarPedido,
  CANCELAR_PELO_BOTAO,
  // Etapa 319 (RN-319.05): o historico do pedido, para a rota `GET /api/compras/pedidos/:id/historico`.
  lerHistorico: historicoDoPedido.lerHistorico,
  MOTIVO_CANCELAMENTO_OBRIGATORIO,
  excluirPedido,
  buscarMateriais,
  importarPedidos,
  PEDIDO_NAO_ENCONTRADO,
  CORPO_PLANILHA_INVALIDO,
  MOTIVO_QUANTIDADE_INVALIDA,
  MOTIVO_SEM_CODIGO,
  MOTIVO_FORNECEDOR_NAO_ENCONTRADO,
  AVISO_PREVISAO_NAO_RECONHECIDA,
  AVISO_DATA_PEDIDO_NAO_RECONHECIDA,
  hojeLocalISO,
  derivarAtraso,
  STATUS_PEDIDO_FORA_DO_ATRASO,
  // Etapa 40, Task 1 — o molde de erro e a guarda de fornecedor passam a servir `cotacaoService.js`
  // (T3): um segundo `erro()` e um segundo `SELECT id FROM fornecedores` divergiriam na primeira
  // edicao, e a literal do 400 tem de ser UMA para pedido e cotacao.
  erro,
  assertFornecedor,
  assertFornecedorAtivo,
  FORNECEDOR_INATIVO_PEDIDO,
  FORNECEDOR_NAO_ENCONTRADO,
  // Etapa 41: reusada por `cotacaoService` — a frase 'Material não encontrado' tem um dono, e as
  // linhas da cotacao ganham `codigo`/`descricao`/`unidade` copiados do material pela MESMA regra
  // do pedido (a conversao copia sem renomear).
  resolverItens,
  // Etapa 39: a projecao do pedido para o painel do recebimento (rota `-aux` em `extended.js`) e
  // o resolvedor UNICO de snapshot x cadastro.
  lerPedidoParaRecebimento,
  montarFornecedor,
  // Etapa 171 (RN-171.03/05): o conjunto de OS fechada (T3 reusa) e a leitura viva da OS para a lista.
  STATUS_OS_FECHADA,
  osFechada,
  numerosDasOs,
  CONDICOES_COMERCIAIS,
  COLUNAS_SNAPSHOT,
  // Etapa 192: exposto para o teste do fornecedor com CPF / em maiusculas achado pela planilha.
  resolverFornecedorDaLinha,
};
