/**
 * Rotas do modulo CORE Compras — extraidas de `server/index.js:19974-20471` na Etapa 38.
 *
 * POR QUE ESTE ARQUIVO EXISTE. As 23 rotas abaixo viviam soltas no meio de `server/index.js`, um
 * arquivo de mais de 20 mil linhas que nenhum teste carrega (require-lo sobe o servidor inteiro).
 * Consequencia medida na Fase 0 da Etapa 38: **ZERO** testes batiam em `/api/compras/*`, e o
 * harness (`tests/helpers/testApp.js`) montava dois registradores — almoxarifado e requisicoes de
 * material — nenhum deles Compras. O modulo nao tinha ONDE ser exercido. A extracao e o
 * pre-requisito escondido da etapa: sem ela, nenhuma regra nova do pedido de compra tem regua.
 *
 * O QUE ESTE ARQUIVO **NAO** FAZ, e isso e contrato:
 *
 * 1. **Nao muda comportamento.** O bloco foi movido VERBATIM — mesmos handlers, mesmas literais,
 *    mesmos status. Ate a indentacao original foi preservada (o corpo nao foi re-indentado para
 *    dentro da funcao): reindentar 498 linhas tornaria o diff da movimentacao impossivel de
 *    auditar linha a linha, que e a unica prova de que nada mudou no caminho.
 *
 * 2. **Nao reordena as rotas.** A ORDEM DE REGISTRO E COMPORTAMENTO NO EXPRESS. Na extracao ela
 *    escondia um defeito: `app.delete("/api/compras/:tipo/:id")` registrado ANTES de
 *    `app.delete("/api/compras/grupos/:id")` o sombreava (400 `'Tipo inválido'`, grupo seguia
 *    ativo). **Corrigido na Etapa 100 (G1):** a rota de grupos subiu para cima do generico, como
 *    as de pedido e cotacao; `tests/api/comprasPedidosRotas.api.test.js` cenario (4), que
 *    congelava o 400 como caracterizacao, passou a provar o 200 e a desativacao.
 *
 * 3. **Nao troca a validacao na mao por Zod** e nao mexe nos `if (!campo) return 400`. Zod entra
 *    na Task 2, e so no pedido de compra.
 *
 * O QUE FICOU PARA TRAS, DE PROPOSITO:
 *
 * - As **3** rotas `/api/compras/solicitacoes-compra` (`index.js:18465`, `:18500`, `:18525`)
 *   continuam em `index.js`: vivem 1.500 linhas acima, cercadas de rotas de outros modulos, e
 *   operam a tabela core `solicitacoes_compra` — que **nao e** a `solicitacoes_compra_almoxarifado`
 *   da reposicao. Duas tabelas homonimas, dois modulos.
 * - As **instancias de multer** (`index.js:807` e `:826`) continuam la e entram por **injecao de
 *   dependencia**: elas fecham sobre `uploadsGruposComprasDir`/`uploadsFornecedoresDir`, variaveis
 *   de modulo do `index.js`, e mover as instancias mudaria ONDE O ARQUIVO E GRAVADO. Passa-las por
 *   DI nao muda nada — os dois diretorios vao no mesmo objeto `uploads`, pelo mesmo motivo (os
 *   handlers de foto e foto-base64 os usam direto, para apagar a foto antiga e para escrever o
 *   base64). Desde a Etapa 263 o POST /fornecedores/:id/foto tem cenario (comprasFornecedorFoto); as demais de foto nao.
 *
 * Gate de todas as rotas daqui: `authenticateToken` + `checkModulePermission('compras')`. Este
 * modulo core tem **UMA** camada de autorizacao, nao duas: nenhum `requirePermission`, nenhum
 * `ACAO_PERFIS` (medido nas 26 rotas). Nao invente perfil de Compras sem etapa propria.
 *
 * @param {object} app      express()
 * @param {object} db       sqlite3.Database
 * @param {Function} authenticateToken       middleware de auth (DI: o harness injeta um stub)
 * @param {Function} checkModulePermission   fabrica de middleware de permissao de modulo
 * @param {object} uploads  { uploadGrupoCompras, uploadFornecedor,
 *                            uploadsGruposComprasDir, uploadsFornecedoresDir,
 *                            assinadores (criarAssinadoresCrm), gerarPdfDeHtml? } — Etapa 78: `gerarPdfDeHtml(html, opcoes) -> Buffer`
 *                            (o Chromium da proposta, definido no `index.js`); sem ele o
 *                            `/documento.pdf` responde 503 e o `/documento` (HTML) segue de pe.
 */
const path = require('path');
const fs = require('fs');
// Etapa 82 (RN-82.06): tipo da imagem base64 so pelo mapa do extensaoSegura.
const { decodificarImagemBase64 } = require('../services/imagemUpload');
const { apagarDaPasta, idParaNome } = require('../services/arquivoDaPasta');
// Etapa 38: os primeiros Zod do modulo core Compras. `validate` vem do almoxarifado por `require`,
// NAO por copia (decisao 7 do design) — duplicar o formatador daria dois "Dados invalidos" que
// divergiriam na primeira edicao.
const { validate } = require('../services/almoxarifado/validation');
// Etapa 171 (RN-171.06): a rota aux de OS e async.
const { dbAll } = require('../services/almoxarifado/db');
// Etapa 192 Fase 5 (X2): a busca que acha o fornecedor gravado em MAIUSCULAS com acento (RN-192.05) — ver buscaSemCaixa.js.
const { condicaoDeBusca } = require('../services/buscaSemCaixa');
const {
  PedidoCompraCreateSchema, PedidoStatusSchema, FornecedorSchema, CotacaoSchema,
  // Etapa 39 (RN-39.05): o schema TOLERANTE da calculadora — nunca o de gravacao (ver `/calcular`).
  PedidoCalcularSchema,
} = require('../services/compras/schemas');
const pedidoCompraService = require('../services/compras/pedidoCompraService');
const { recebidoDosPedidos, faltaReceber } = require('../services/compras/recebidoDoPedido');
const { criarPedidoDaSolicitacao } = require('../services/compras/solicitacaoDoSetor');
const sectorMaterialService = require('../services/almoxarifado/sectorMaterialService');
// Etapa 331 (RN-PC.20): Compras -> Departamentos, pela porta do cadastro do Compras.
const departamentosService = require('../services/compras/departamentosService');
const { criarPortaCompras } = require('../services/compras/cadastroDeMaterial');
const { registrarAuditoria } = require('../services/almoxarifado/audit');
// Etapa 39 (RN-39.02/RN-39.05/RN-39.06): a conta do documento e as opcoes do formulario, ambas da
// Etapa 32 da main, restauradas apos o merge B18. `calcularTotaisPedido` e o implementador UNICO da
// conta — a calculadora chama a MESMA funcao que `criarPedido` grava, e o teste afirma previa == gravado.
const { calcularTotaisPedido } = require('../services/compras/pedidoTotais');
const { carregarOpcoes, lerEmpresa } = require('../services/compras/opcoesPedido');
// Etapa 78 (RN-78.02): o documento impresso do pedido — funcao PURA, a rota so junta os dados.
const {
  gerarHTMLPedidoCompra,
  formatarDataHora,
  escapar: escaparHtml,
} = require('../services/compras/pedidoDocumentoHtml');
// Etapa 40, Task 3: a cotacao ganha servico proprio (D9 do design), no molde do pedido.
const cotacaoService = require('../services/compras/cotacaoService');
// Etapa 367 (RN-367.01 a 07, B150): o pedido de cotacao — nome e prazo que agrupam as cotacoes.
const pedidoCotacaoService = require('../services/compras/pedidoCotacaoService');
// Etapa 38, Task 4: os 5 leitores de planilha sairam do escopo deste registrador para
// `services/compras/planilhaCompras.js` (movidos VERBATIM, md5 conferido) porque a importacao de
// PEDIDOS tambem os usa e aqui dentro eles eram inalcancaveis por `require`. A rota de itens do
// fornecedor la embaixo continua chamando os MESMOS quatro nomes — o cenario (5) de
// `comprasPedidosRotas.api.test.js` e a regua de que a movimentacao nao mudou nada.
// Sao requeridos os TRES que este arquivo chama: `normalizarCampo` (codigo morto desde antes da
// extracao) e `parsePrecoBackend` (chamado so de dentro dos outros dois) ficam no modulo novo.
const {
  extrairDoRow,
  extrairPrecoDoRow,
  extrairDescricaoDoRow,
} = require('../services/compras/planilhaCompras');

module.exports = (app, db, authenticateToken, checkModulePermission, uploads) => {
const {
  uploadGrupoCompras,
  uploadFornecedor,
  uploadsGruposComprasDir,
  uploadsFornecedoresDir,
  // O endereco assinado das fotos (services/uploadsAssinadosCrm): vai no `foto_src` de quem lista e no `url` de quem envia.
  assinadores: { fotoSrcFornecedor, fotoSrcGrupoCompras },
  // Etapa 78 (RN-78.05): HTML -> PDF pelo Chromium do `index.js`; ausente -> 503 na rota do PDF.
  gerarPdfDeHtml,
} = uploads;
const grupoComFoto = (g) => ({ ...g, foto_src: fotoSrcGrupoCompras(g.foto) });

// ========== ROTAS MÓDULO COMPRAS ==========
// Fornecedores
app.get('/api/compras/fornecedores', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const { search, status } = req.query;
  let query = 'SELECT * FROM fornecedores WHERE 1=1';
  const params = [];

  // Etapa 210 (RN-210.05): pela regua sem caixa, como a lista de pedidos abaixo — o "AÇOS" novo acha por "aços" e o legado ao contrario
  const buscaFornecedor = condicaoDeBusca(['razao_social', 'nome_fantasia', 'cnpj'], search);
  if (buscaFornecedor.sql) {
    query += ` AND ${buscaFornecedor.sql}`;
    params.push(...buscaFornecedor.params);
  }
  if (status) {
    query += ' AND status = ?';
    params.push(status);
  }

  query += ' ORDER BY created_at DESC';

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Pedidos de Compra
app.get('/api/compras/pedidos', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const { search, status } = req.query;
  // Etapa 39 (contrato da lista): `total_itens` (subquery) e `total_geral` (= `valor_total`, o
  // espelho da RN-10) entram SEM renomear nada — `Compras.js` (lista e export) le `valor_total` e
  // `fornecedor_nome`, e os dois continuam como estavam.
  let query = `SELECT p.*, f.razao_social as fornecedor_nome,
                      (SELECT COUNT(*) FROM itens_pedido_compra i WHERE i.pedido_id = p.id) AS total_itens,
                      p.valor_total AS total_geral
               FROM pedidos_compra p
               LEFT JOIN fornecedores f ON p.fornecedor_id = f.id
               WHERE 1=1`;
  const params = [];

  if (search) {
    // Etapa 192 (RN-192.08): a busca acha tambem pela OS digitada (`os_texto`). Fase 5 (X2): pela regua sem caixa — a razao
    // social e gravada em maiusculas com acento (RN-192.05) e o LIKE do SQLite nao achava "AÇOS" por "aços".
    // Etapa 193 (RN-193.09): e pela OS de qualquer ITEM do pedido (a subconsulta junta as OS das linhas; sem linha com OS = '').
    const osDosItens = "(SELECT GROUP_CONCAT(i.os_texto, ' | ') FROM itens_pedido_compra i WHERE i.pedido_id = p.id)";
    const cond = condicaoDeBusca(['p.numero', 'f.razao_social', 'p.os_texto', osDosItens], search);
    if (cond.sql) { query += ` AND ${cond.sql}`; params.push(...cond.params); }
  }
  if (status) {
    query += ' AND p.status = ?';
    params.push(status);
  }
  // Etapa 171 (RN-171.05): os pedidos de UMA OS. So inteiro positivo liga o filtro; o resto e ignorado, como os
  // outros filtros desta lista (nenhum deles responde 400).
  const osFiltro = String(req.query.os_id ?? '').trim();
  if (/^\d+$/.test(osFiltro) && Number(osFiltro) > 0) {
    query += ' AND p.os_id = ?';
    params.push(Number(osFiltro));
  }

  query += ' ORDER BY p.created_at DESC';

  db.all(query, params, async (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    // Etapa 171 (RN-171.05, M2): `os_numero` lido VIVO das OS dos pedidos desta pagina (uma consulta so, e so quando
    // algum pedido tem OS — `numerosDasOs` explica por que nao e um JOIN). OS sumida -> `null`; a tela mostra `OS #<id>`.
    let numerosOs;
    try {
      numerosOs = await pedidoCompraService.numerosDasOs(db, rows.map((r) => r.os_id));
    } catch (e) {
      return res.status(500).json({ error: e.message });
    }
    // Etapa 375 (B1846): quanto ja chegou de cada pedido, com uma consulta so para a lista inteira.
    let recebidos;
    try {
      recebidos = await recebidoDosPedidos(db, rows.map((r) => r.id));
    } catch (e) {
      return res.status(500).json({ error: e.message });
    }
    rows = rows.map((r) => ({ ...r, recebido: recebidos.get(r.id), os_numero: r.os_id == null ? null : (numerosOs.get(Number(r.os_id)) ?? null) }));
    // M2 da revisao da Etapa 39: o `p.*` traz as 10 colunas cruas `snap_fornecedor_*` em toda
    // linha da lista; ninguem as le aqui (o GET /:id resolve o snapshot em `fornecedor{}`). So
    // payload, sem exposicao (gate compras) — mas 10 chaves x N pedidos a cada carregamento.
    rows = rows.map((r) => {
      const limpo = {};
      for (const k of Object.keys(r)) if (!k.startsWith('snap_fornecedor_')) limpo[k] = r[k];
      return limpo;
    });
    // Etapa 39 (RN-D04/RN-D06): `atrasado` e `dias_atraso` são DERIVADOS na leitura, nunca
    // gravados — apagar estas quatro linhas apaga a feature inteira, sem migration nem coluna
    // órfã. `hoje` é calculado UMA vez para a resposta toda: chamar `hojeLocalISO()` por linha
    // faria duas linhas da mesma resposta caírem em dias diferentes na virada da meia-noite.
    const hoje = pedidoCompraService.hojeLocalISO();
    const comAtraso = rows.map((linha) => ({ ...linha, ...pedidoCompraService.derivarAtraso(linha, hoje) }));
    // Só a string '1' liga o filtro: `if (req.query.atrasados)` ligaria com '0' também.
    let lista = req.query.atrasados === '1' ? comAtraso.filter((l) => l.atrasado === 1) : comAtraso;
    // Etapa 378 (B1878): "Falta receber" — mesma regra do `atrasados` (so a string '1' liga) e soma com ele: o atrasado olha a previsao,
    // este olha o que ja chegou (`recebido`, Etapa 375).
    if (req.query.falta_receber === '1') lista = lista.filter(faltaReceber);
    res.json(lista);
  });
});

/**
 * Etapa 171 (RN-171.06) — as OS para o `<select>` do pedido de compra, no portao de COMPRAS (a
 * `/api/almoxarifado/aux/ordens-servico` exige o modulo do almoxarifado, que o comprador pode nao ter).
 * So as OS ABERTAS (fora de `STATUS_OS_FECHADA`, sem caixa e sem espaco), `ORDER BY id DESC LIMIT 300`; `?incluir=<id>`
 * devolve TAMBEM essa OS mesmo fechada — o pedido que ja a tem precisa mostra-la no `<select>` da edicao. Ela e
 * buscada a parte e acrescentada se nao veio: num `OR id = ?` dentro do LIMIT, uma OS antiga ficaria de fora com
 * mais de 300 abertas. `incluir` que nao e inteiro positivo e ignorado.
 * Tres segmentos e GET: o generico `app.delete('/api/compras/:tipo/:id')` nao a sombreia (verbo e aridade).
 */
app.get('/api/compras/aux/ordens-servico', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try {
    const fechadas = pedidoCompraService.STATUS_OS_FECHADA;
    const sel = `SELECT os.id, os.numero_os, os.status, c.razao_social AS cliente_nome
      FROM ordens_servico os LEFT JOIN clientes c ON c.id = os.cliente_id`;
    const rows = await dbAll(db, `${sel}
      WHERE LOWER(TRIM(COALESCE(os.status, ''))) NOT IN (${fechadas.map(() => '?').join(', ')})
      ORDER BY os.id DESC LIMIT 300`, fechadas);
    const incluir = String(req.query.incluir ?? '').trim();
    if (/^\d+$/.test(incluir) && Number(incluir) > 0 && !rows.some((r) => Number(r.id) === Number(incluir))) {
      const extra = await dbAll(db, `${sel} WHERE os.id = ?`, [Number(incluir)]);
      rows.push(...extra);
    }
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/**
 * Etapa 324 (RN-324.02, B131) — os DEPARTAMENTOS para o destino de um item dividido, no portao de COMPRAS. A lista e a de
 * `setores_requisicao_almoxarifado` (a mesma do campo Departamento da requisicao, `GET /api/almoxarifado/setores-requisicao`, que
 * exige o modulo do almoxarifado). So `id` e `nome` dos ativos, na ordem do cadastro.
 */
app.get('/api/compras/aux/setores', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try {
    await sectorMaterialService.ensureSetoresRequisicao(db);
    res.json(await dbAll(db, 'SELECT id, nome FROM setores_requisicao_almoxarifado WHERE ativo = 1 ORDER BY ordem, nome'));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/**
 * Etapa 331 (RN-PC.20, RN-331.01 a 07; B135) — Compras -> Departamentos: listar, cadastrar, renomear, desativar/reativar a lista
 * acima. Pela porta do CADASTRO do Compras (`criarPortaCompras`, a mesma de familias/categorias/tipos): le e grava o administrador do
 * modulo Compras ou do sistema; o resto -> 403. As regras moram em `services/compras/departamentosService.js`. Sem DELETE (desativar),
 * entao o generico `DELETE /api/compras/:tipo/:id` la embaixo nao interfere. Auditoria: entidade `departamento`.
 */
const portaCadastroCompras = criarPortaCompras({ authenticateToken, checkModulePermission });
const responderDepartamento = (res, e) => (e && e.status
  ? res.status(e.status).json({ error: e.message })
  : res.status(500).json({ error: e && e.message }));
const auditarDepartamento = (req, acao, id, antes, depois) => registrarAuditoria(db, {
  entidade: 'departamento', entidade_id: id, acao, usuario_id: req.user && req.user.id,
  usuario_nome: req.user && (req.user.nome || req.user.email), dados_anteriores: antes || null, dados_novos: depois || null,
}).catch((errAudit) => console.error('[compras] Falha ao auditar departamento:', errAudit.message));

app.get('/api/compras/departamentos', ...portaCadastroCompras.leitura, async (req, res) => {
  try { res.json(await departamentosService.listar(db)); } catch (e) { responderDepartamento(res, e); }
});
app.post('/api/compras/departamentos', ...portaCadastroCompras.cadastro, async (req, res) => {
  try {
    const dep = await departamentosService.criar(db, req.body && req.body.nome);
    await auditarDepartamento(req, 'CRIACAO', dep.id, null, dep);
    res.status(201).json(dep);
  } catch (e) { responderDepartamento(res, e); }
});
app.put('/api/compras/departamentos/:id', ...portaCadastroCompras.cadastro, async (req, res) => {
  try {
    const { departamento: dep, anterior } = await departamentosService.renomear(db, req.params.id, req.body && req.body.nome);
    await auditarDepartamento(req, 'EDICAO', dep.id, { nome: anterior.nome }, { nome: dep.nome });
    res.json(dep);
  } catch (e) { responderDepartamento(res, e); }
});
app.patch('/api/compras/departamentos/:id/ativo', ...portaCadastroCompras.cadastro, async (req, res) => {
  try {
    const r = await departamentosService.mudarAtivo(db, req.params.id, req.body && req.body.ativo);
    if (r.mudou) await auditarDepartamento(req, 'EDICAO', r.departamento.id, { ativo: r.anterior.ativo }, { ativo: r.departamento.ativo });
    res.json(r.departamento);
  } catch (e) { responderDepartamento(res, e); }
});

/**
 * Etapa 38 (RN-C02 a RN-C05, RN-C13) — a porta que CRIA o pedido de compra com os itens.
 *
 * Ate esta linha existir, o modulo tinha `app.get('/api/compras/pedidos')` e mais nada: nenhum
 * `app.post`, nenhum `app.put`. `COUNT(pedidos_compra) = 0` em producao e a Etapa 37 inteira
 * (recebimento contra pedido, saldo, excedente) era inalcancavel por um clique — o roteiro de
 * teste dela comeca com "criar pedido no modulo Compras".
 *
 * ⚠️ POSICAO NO ARQUIVO E CONTRATO. Esta rota fica ACIMA de `app.delete('/api/compras/:tipo/:id')`
 * junto das outras de pedido. Para o `POST` o metodo ja difere do generico, mas as rotas de pedido
 * da Task 3 (`PUT`/`DELETE /api/compras/pedidos/:id`) **precisam** vir antes dele — registradas
 * depois, `/api/compras/pedidos/7` seria capturado pelo generico e a regua de recebimento nunca
 * seria alcancada. Manter as quatro juntas e aqui e o que impede o proximo de separa-las.
 *
 * ⚠️ VALIDACAO POR `validate()` DO ALMOXARIFADO, reusado por `require` e nao copiado (decisao 7):
 * ele responde o 400 no formato da casa e **substitui `req.body` por `parsed.data`** — e e por isso
 * que os schemas sao `z.looseObject`: com `z.object`, `itens` e `solicitacao_id` sumiriam do corpo
 * antes de chegar aqui. Estes sao os primeiros schemas Zod do modulo core Compras.
 *
 * Gate: o mesmo das outras 23 — `authenticateToken` + `checkModulePermission('compras')`. O core
 * tem UMA camada de autorizacao, nao duas (nenhum `requirePermission`): a porta de escrita nova
 * herda exatamente o gate das de leitura, e isso esta declarado no fechamento da etapa.
 */
app.post('/api/compras/pedidos', authenticateToken, checkModulePermission('compras'),
  validate(PedidoCompraCreateSchema), async (req, res) => {
    try {
      // Etapa 375 (B1848): o pedido gerado da solicitacao de um setor (material de escritorio) nasce ligado a ela.
      const criar = req.body.solicitacao_setor_id == null ? pedidoCompraService.criarPedido : criarPedidoDaSolicitacao;
      res.status(201).json(await criar(db, req.body, req.user));
    } catch (e) {
      // `e.status` vem do molde `erro()` do servico (400 nas guardas de fornecedor/material);
      // qualquer outra coisa e defeito nosso e sai 500 com a mensagem, como nas demais rotas.
      // `acao`/`perfil` so existem no 403 do gate condicional do vinculo (fix 1 da Task 2) e vao
      // junto para o corpo ficar IDENTICO ao de `requirePermission` do almoxarifado — a tela ja
      // sabe ler esses dois campos para dizer qual permissao falta.
      const corpo = { error: e.message };
      if (e.acao) { corpo.acao = e.acao; corpo.perfil = e.perfil; }
      res.status(e.status || 500).json(corpo);
    }
  });

// Pedido de compra — leitura, edicao e exclusao (Etapa 38, Task 3: RN-C06, RN-C07, RN-C08)
//
// ⚠️ ESTE BLOCO TEM DE FICAR ACIMA DE `app.delete('/api/compras/:tipo/:id')`, e a posicao e
// COMPORTAMENTO, nao organizacao: `/api/compras/pedidos/7` tem DOIS segmentos e casa o padrao
// `/:tipo/:id` do generico (medicao 2 da Fase 0 — o mesmo sombreamento que faz `DELETE
// /api/compras/grupos/:id` responder `400 'Tipo inválido'` ate a Etapa 99). Registradas DEPOIS dele, as
// rotas abaixo nunca seriam alcancadas: medido por sonda contra o codigo de hoje, o generico
// respondeu `200 'Item excluído com sucesso'` a um pedido COM material recebido, apagou a cabeca e
// deixou a linha de `itens_pedido_compra` orfa. Mover este bloco para baixo derruba os cenarios
// (5) e (7) de `comprasPedidoEditarExcluir.api.test.js`.
//
// As tres respondem pelo servico (a rota nao faz SQL) e traduzem `e.status`: 404 (nao existe), 400
// (`PUT` com recebimento), 409 (`DELETE` com recebimento).
app.get('/api/compras/pedidos/:id', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try {
    res.json(await pedidoCompraService.obterPedido(db, req.params.id));
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

/**
 * Etapa 78 (RN-78.01, RN-78.05) — o DOCUMENTO IMPRESSO do pedido de compra: o que a GMP emite ao
 * fornecedor. Duas portas sobre a MESMA montagem: `/documento` (HTML — pre-visualizacao e teste) e
 * `/documento.pdf` (o PDF que o client baixa por blob, Bearer — nunca `?token=`, B27).
 *
 * Os dados: `obterPedido` (Etapa 39 — o snapshot do fornecedor, os totais gravados) + `lerEmpresa`
 * (configuracoes; sem a tabela, tudo "—"). O HTML e da funcao PURA `gerarHTMLPedidoCompra`.
 * O usuario e a hora da impressao vem DAQUI (`req.user`, relogio do servidor — `TZ` no Dockerfile).
 *
 * "Folha X/Y" e "Impresso por" vao no `footerTemplate` do Puppeteer: CSS INLINE e `font-size`
 * explicito (o `<style>` do documento nao chega ao rodape) e o usuario ESCAPADO (o template e HTML).
 *
 * `gerarPdfDeHtml` vem injetado pelo `index.js` (o Chromium da proposta). Ausente (harness antigo,
 * registrador montado sem a chave) -> 503, e o HTML continua de pe. Falha do Chromium -> 500
 * `{error}` sem stack (o `index.js` ja derrubou o navegador).
 *
 * POSICAO: `/pedidos/:id/documento` tem TRES segmentos — o generico `DELETE /:tipo/:id` nao o
 * alcanca (e metodo diferente) — mas fica junto das rotas de pedido pelo contrato de posicao.
 */
async function montarDocumentoPedido(req) {
  const [pedido, empresa] = await Promise.all([
    pedidoCompraService.obterPedido(db, req.params.id),
    lerEmpresa(db),
  ]);
  const usuario = (req.user && (req.user.nome || req.user.email || req.user.username)) || '';
  const dataHora = new Date();
  const html = gerarHTMLPedidoCompra({ pedido, empresa, impressao: { usuario, dataHora } });
  return { pedido, html, usuario, dataHora };
}

function rodapePedidoCompra(usuario, dataHora) {
  return '<div style="width:100%; font-family: Arial, Helvetica, sans-serif; font-size: 8px; '
    + 'color: #444; padding: 0 12mm; display: flex; justify-content: space-between;">'
    + '<span>Folha <span class="pageNumber"></span>/<span class="totalPages"></span></span>'
    + `<span>Impresso por ${escaparHtml(usuario) || '—'} em ${formatarDataHora(dataHora)}</span>`
    + '</div>';
}

app.get('/api/compras/pedidos/:id/documento', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try {
    const { html } = await montarDocumentoPedido(req);
    res.type('text/html; charset=utf-8').send(html);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

app.get('/api/compras/pedidos/:id/documento.pdf', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  let doc;
  try {
    doc = await montarDocumentoPedido(req);
  } catch (e) {
    return res.status(e.status || 500).json({ error: e.message });
  }
  if (typeof gerarPdfDeHtml !== 'function') {
    return res.status(503).json({ error: 'Geração de PDF indisponível' });
  }
  const nomeArquivo = `pedido-compra-${String(doc.pedido.numero || doc.pedido.id).replace(/[^\w.-]+/g, '_')}.pdf`;
  try {
    const pdf = await gerarPdfDeHtml(doc.html, {
      nomeArquivo,
      headerTemplate: '<span></span>',
      footerTemplate: rodapePedidoCompra(doc.usuario, doc.dataHora),
      margin: { top: '12mm', right: '12mm', bottom: '12mm', left: '12mm' },
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${nomeArquivo}"`);
    res.end(pdf);
  } catch (e) {
    console.error('[PDF] pedido de compra', req.params.id, e);
    res.status(500).json({ error: `Erro ao gerar o PDF do pedido: ${e.message || 'erro desconhecido'}` });
  }
});

// `PUT` validado pelo MESMO `PedidoCompraCreateSchema` do `POST` (contrato 4: "o mesmo payload,
// menos `solicitacao_id`"). Um schema proprio daria uma segunda lista de 7 status e uma segunda
// literal de quantidade para a mesma regra — e o servico ignora `solicitacao_id` de proposito.
app.put('/api/compras/pedidos/:id', authenticateToken, checkModulePermission('compras'),
  validate(PedidoCompraCreateSchema), async (req, res) => {
    try {
      res.json(await pedidoCompraService.atualizarPedido(db, req.params.id, req.body, req.user));
    } catch (e) {
      res.status(e.status || 500).json({ error: e.message });
    }
  });

// Etapa 317 (RN-317.01 a 03, B124): CANCELAR com motivo, sem apagar — a unica porta que poe `cancelado` (as outras recusam com
// `Para cancelar, use o botão Cancelar e informe o motivo.`). Corpo `{ motivo }`, validado no servico (literal propria, sem o
// prefixo do Zod). Mesmo gate das outras portas de pedido. Fica ACIMA do `DELETE` generico `/:tipo/:id` com as outras (POST nao
// e sombreado, mas as rotas de pedido ficam juntas). O `DELETE` abaixo continua no servidor (a tela nao o oferece mais).
app.post('/api/compras/pedidos/:id/cancelar', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try {
    res.json(await pedidoCompraService.cancelarPedido(db, req.params.id, req.body && req.body.motivo, req.user));
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

// Etapa 319 (RN-319.05, B126): o HISTORICO do pedido — o que mudou, quem mudou, quando (criar, editar, status, cancelar, as
// automaticas do recebimento), da mais nova para a mais antiga. Mesmo gate do `GET` do pedido. Tres segmentos: o generico
// `DELETE /:tipo/:id` nao o alcanca, mas fica junto das outras rotas de pedido.
app.get('/api/compras/pedidos/:id/historico', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try {
    res.json(await pedidoCompraService.lerHistorico(db, req.params.id));
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

app.delete('/api/compras/pedidos/:id', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try {
    res.json(await pedidoCompraService.excluirPedido(db, req.params.id, req.user));
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

/**
 * Etapa 39, onda de correcao F4 — A SAIDA DO BECO DA RN-D12, e ela e uma porta propria.
 *
 * O FURO: todo pedido que o almoxarifado recebe DEPOIS da data prometida ficava "Atrasado" para
 * sempre (o `processar` da Etapa 37 nao escreve `status` no pedido CORE, decisao 4/RN-24) e o
 * comprador nao tinha gesto de tela que corrigisse — o `PUT` com `status:'recebido'` bate na
 * guarda da Etapa 38 e volta 400. Nao e canto raro: e o caminho normal de TODO pedido recebido
 * com atraso, ou seja, exatamente o caso que o filtro `Só atrasados` existe para mostrar.
 *
 * ⚠️ PORTA NOVA, e nao guarda afrouxada, porque `atualizarPedido` faz DELETE+INSERT das linhas e
 * zeraria `quantidade_recebida` (estoque recebido duas vezes) — o raciocinio inteiro esta no
 * cabecalho de `alterarStatusPedido`. Aqui o servico escreve UMA coluna (e, desde a Fase 5 da
 * Etapa 71, a trilha `STATUS_MANUAL_ALTERADO` quando o status muda — `req.user` vai junto) e nunca toca
 * `itens_pedido_compra`, entao a porta e permitida COM ou SEM recebimento: o pedido preso no beco
 * e, por definicao, um pedido COM recebimento.
 *
 * ⚠️ `PATCH`, nao `PUT`: o corpo e um DELTA (`{ status }`), nao a representacao inteira do pedido.
 * Um segundo `PUT` na mesma URL do outro confundiria os dois contratos.
 *
 * POSICAO: junto das outras quatro de pedido e ACIMA do generico `/:tipo/:id`. Nao ha `PUT`/`PATCH`
 * generico hoje (o generico e so `app.delete`) e esta URL tem TRES segmentos, entao o sombreamento
 * medido na Etapa 38 nao a alcanca — mas manter as rotas de pedido juntas e o que impede o proximo
 * de separa-las, e e contrato escrito desde a Task 3 da 38.
 *
 * VALIDACAO pelo MESMO `STATUS_PEDIDO_COMPRA` do `POST`/`PUT`, via schema proprio de UM campo: e a
 * mesma literal (`status do pedido inválido (…)`) nas tres portas, e uma segunda lista de 7 status
 * divergiria na primeira edicao. `z.object` (e nao `looseObject`) de proposito: `validate()`
 * SUBSTITUI `req.body` por `parsed.data`, entao o `strip` do Zod e o que garante que nada alem de
 * `status` chegue ao servico por esta porta.
 *
 * Gate: o mesmo das outras 24 — `authenticateToken` + `checkModulePermission('compras')`. O core
 * tem UMA camada de autorizacao, nao duas (B101 da Etapa 38): nenhum `requirePermission` novo.
 */
app.patch('/api/compras/pedidos/:id/status', authenticateToken, checkModulePermission('compras'),
  validate(PedidoStatusSchema), async (req, res) => {
    try {
      res.json(await pedidoCompraService.alterarStatusPedido(db, req.params.id, req.body.status, req.user));
    } catch (e) {
      res.status(e.status || 500).json({ error: e.message });
    }
  });

/**
 * Etapa 38, Task 4 (RN-C10, RN-C11) — IMPORTAR PEDIDOS DE PLANILHA, um pedido por ordem.
 *
 * Fica JUNTO das outras rotas de pedido e acima do `DELETE` generico. `POST` nao sofre o
 * sombreamento de `/:tipo/:id` (metodo diferente), mas separar as rotas de pedido e exatamente o
 * que o comentario do bloco acima pede para nao fazer — quem as espalhar perde a garantia de
 * ordem que o `PUT`/`DELETE` dependem.
 *
 * ⚠️ SEM `validate()` AQUI, de proposito: o corpo e uma PLANILHA de forma desconhecida (o
 * cabecalho vem em qualquer grafia) e a guarda e a MESMA do precedente de importacao de itens do
 * fornecedor, com a MESMA literal de 400 — um schema Zod responderia `'Dados inválidos — …'` e
 * daria duas frases para o mesmo fato. A validacao por linha e o `ignorados` da resposta.
 *
 * 201 mesmo com linhas recusadas (sucesso PARCIAL): `{ pedidos: [{id, numero, itens}], itens: N,
 * ignorados: [{linha, motivo}] }`. Quem recusa a planilha inteira e so a guarda do corpo (400).
 */
app.post('/api/compras/pedidos/importar', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try {
    res.status(201).json(await pedidoCompraService.importarPedidos(db, req.body, req.user));
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

/**
 * Etapa 38, Task 4 (RN-C09) — a BUSCA DE MATERIAL do proprio modulo Compras, somente leitura.
 *
 * ⚠️ ESTA ROTA EXISTE PORQUE O COMPRADOR NAO ALCANCA A DO ALMOXARIFADO:
 * `app.use('/api/almoxarifado', authenticateToken, checkModulePermission('almoxarifado'))`
 * (`routes/almoxarifado.js:282-285`) barra o prefixo INTEIRO antes de qualquer handler — quem tem
 * o modulo `compras` e nao tem o `almoxarifado` toma 403 em `GET /api/almoxarifado/materiais`
 * (`:353`) sem nunca chegar na rota. Sem esta porta o formulario de pedido (Task 5) nao escolhe
 * material. Descartado: dar o modulo almoxarifado ao comprador para resolver um `<select>`.
 *
 * ⚠️ O harness de teste LIBERA a camada 2 (`fakeCheckModulePermission`), entao a suite **nao
 * prova** o 403 de producao — a prova e a leitura daquelas quatro linhas. Declarado no cabecalho de
 * `tests/api/comprasPedidoImportar.api.test.js`, cenario (5).
 */
app.get('/api/compras/materiais', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try {
    res.json(await pedidoCompraService.buscarMateriais(db, req.query.search));
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});
// Etapa 192 (RN-192.10): o CADASTRO de material pelo Compras (lista, incluir, editar e os auxiliares do formulario) NAO mora
// aqui: `/api/compras/materiais/cadastro...` e `/api/compras/materiais/aux/...` sao registradas em `routes/almoxarifado.js` e
// `routes/almoxarifado/extended.js`, ao lado das rotas do almoxarifado cujos handlers reaproveitam
// (`services/compras/cadastroDeMaterial.js`). Esta busca continua sendo a somente leitura do pedido.

/**
 * Etapa 39 (RN-39.05) — a PREVIA dos totais, para o formulario mostrar o valor ANTES de salvar.
 *
 * Existe para que o navegador NAO reimplemente a conta (RN-14 da Etapa 32): `pedidoTotais` e o
 * implementador unico da RN-03/04/05 e a ordem do arredondamento e normativa (cada linha arredonda
 * antes de somar); uma segunda copia em JS do navegador divergiria em centavos do que o servidor
 * grava — o comprador veria um total na tela e outro depois de salvar. O teste do documento afirma
 * previa === gravado em 40 pedidos aleatorios.
 *
 * ⚠️ `validate(PedidoCalcularSchema)`, o schema TOLERANTE, e NAO o `PedidoCompraCreateSchema`: e
 * calculadora, nao porta de gravacao. O form chama isto num debounce a cada tecla, e limpar o
 * campo quantidade manda `''` — com o Zod de gravacao daria 400 a cada tecla. So `ipi_percentual`
 * fora de 0–100 recusa (mesma literal da gravacao). Nao escreve nada.
 *
 * POSICAO: junto das outras de pedido, acima do generico `/:tipo/:id` (`POST` nao sofre o
 * sombreamento, mas manter o bloco de pedido junto e contrato desde a Task 3 da 38).
 */
app.post('/api/compras/pedidos/calcular', authenticateToken, checkModulePermission('compras'),
  validate(PedidoCalcularSchema), (req, res) => {
    const { itens, totais } = calcularTotaisPedido(req.body.itens, req.body);
    res.json({ itens, totais });
  });

/**
 * Etapa 39 (RN-39.06) — as OPCOES do formulario de pedido, numa chamada so: listas fixas (6
 * modalidades de frete SEFAZ, 14 condicoes, 5 vias, 14 unidades, IPI sugerido) UNIDAS ao `DISTINCT`
 * do que ja foi usado (o que o comprador digita em "Outro" vira botao no proximo pedido) + dados da
 * empresa. Sem `proximo_numero` (era do numero digitado da 32; desde a 38 o numero e gerado, B19).
 * `pedidos-aux` tem DOIS segmentos e nao colide com o generico `DELETE /:tipo/:id` (metodo
 * diferente) — mas fica no bloco de pedido pelo mesmo contrato de posicao das demais.
 */
app.get('/api/compras/pedidos-aux/opcoes', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try {
    res.json(await carregarOpcoes(db));
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

/**
 * Etapa 308 (RN-308.01, 02 e 07) — o ultimo preco comprado de cada material, abaixo do valor unitario no formulario do pedido e da
 * cotacao. Portao do PEDIDO (modulo Compras), nao o do cadastro de material como o historico da 214 (B111). So leitura.
 */
app.get('/api/compras/pedidos-aux/ultimos-precos', authenticateToken, checkModulePermission('compras'),
  require('../services/compras/ultimosPrecos').criarHandler(db));

// Cotações
// Etapa 41 (RN-F04): a lista ganha `pedido_numero` por `LEFT JOIN pedidos_compra` (o `c.*` ja traz
// `pedido_id`). A lista NAO carrega itens — quem precisa deles le `GET /cotacoes/:id`.
app.get('/api/compras/cotacoes', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const { search, status } = req.query;
  let query = `SELECT c.*, f.razao_social as fornecedor_nome, p.numero AS pedido_numero, pc.nome AS pedido_cotacao_nome
               FROM cotacoes c
               LEFT JOIN fornecedores f ON c.fornecedor_id = f.id
               LEFT JOIN pedidos_compra p ON p.id = c.pedido_id
               LEFT JOIN pedidos_cotacao pc ON pc.id = c.pedido_cotacao_id
               WHERE 1=1`;
  const params = [];
  // Etapa 367 (RN-367.07): so as cotacoes de um pedido de cotacao — a fonte do "Comparar as cotacoes deste pedido".
  let pedidoCotacaoId;
  try { pedidoCotacaoId = pedidoCotacaoService.filtroDaLista(req.query.pedido_cotacao_id); }
  catch (e) { return res.status(e.status || 400).json({ error: e.message }); }
  if (pedidoCotacaoId !== undefined) { query += ' AND c.pedido_cotacao_id = ?'; params.push(pedidoCotacaoId); }

  if (search) {
    // Etapa 192 Fase 5 (X2): a razao social em maiusculas com acento (RN-192.05) — a regua sem caixa.
    const cond = condicaoDeBusca(['c.numero', 'f.razao_social'], search);
    if (cond.sql) { query += ` AND ${cond.sql}`; params.push(...cond.params); }
  }
  if (status) {
    query += ' AND c.status = ?';
    params.push(status);
  }

  // Etapa 367 (Fase 2, 10): desempate por id — duas cotacoes no mesmo segundo saiam em ordem variavel, e o "6 mais recentes" do
  // Comparar as cotacoes deste pedido (RN-367.08) le esta ordem.
  query += ' ORDER BY c.created_at DESC, c.id DESC';

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// ── Cotacao de compra — criacao, leitura por id, edicao (Etapa 40, Task 3), conversao em pedido e
// lixeira propria (Etapa 41, Task 2) ─────────────────────────────────────────────────────────────
// Mesmo molde das portas de pedido (:169-230): `validate(CotacaoSchema)` na frente, a rota nao faz
// SQL e traduz `e.status` do servico (400 fornecedor/schema/material, 404 nao existe, 409 numero
// repetido ou cotacao ja convertida).
//
// ⚠️ Este comentario dizia "Nenhuma e DELETE, entao a posicao em relacao ao generico `/:tipo/:id` e
// convencao, nao comportamento". Era verdade ate a Etapa 40. Desde a 41 o `DELETE /cotacoes/:id`
// PROPRIO existe (abaixo) e a posicao deste bloco — ACIMA do generico — passou a ser COMPORTAMENTO,
// pelo mesmo motivo do bloco de pedidos (:189-199): `/api/compras/cotacoes/7` casa `/:tipo/:id`, e
// registrada depois a rota propria nunca seria alcancada. A sabotagem 5 da T2 da 41 move a rota
// para baixo e os cenarios (8) e (10) de `comprasCotacaoItens` caem.
const respondeErro = (res, e) => res.status(e.status || 500).json({ error: e.message });

app.post('/api/compras/cotacoes', authenticateToken, checkModulePermission('compras'),
  validate(CotacaoSchema), async (req, res) => {
    try { res.status(201).json(await cotacaoService.criarCotacao(db, req.body)); }
    catch (e) { respondeErro(res, e); }
  });
app.get('/api/compras/cotacoes/:id', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try { res.json(await cotacaoService.obterCotacao(db, req.params.id)); }
  catch (e) { respondeErro(res, e); }
});
app.put('/api/compras/cotacoes/:id', authenticateToken, checkModulePermission('compras'),
  validate(CotacaoSchema), async (req, res) => {
    try { res.json(await cotacaoService.atualizarCotacao(db, req.params.id, req.body)); }
    catch (e) { respondeErro(res, e); }
  });
// Etapa 41 (RN-F07…F11): a conversao. Sem corpo — tudo vem da cotacao; o servico chama
// `pedidoCompraService.criarPedido` (numero gerado — sequencial de 6 digitos desde a Etapa 318, total derivado, resolverItens), grava o vinculo
// e devolve o pedido relido. 201 como o POST de pedido. `req.user` vai para `criarPedido` (o gate de
// `gerenciar_reposicao` nao dispara: a conversao nao manda `solicitacao_id`).
app.post('/api/compras/cotacoes/:id/gerar-pedido', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try { res.status(201).json(await cotacaoService.gerarPedidoDaCotacao(db, req.params.id, req.user)); }
  catch (e) { respondeErro(res, e); }
});
// Etapa 41 (RN-F06): a lixeira PROPRIA da cotacao, e ela tem de ficar ACIMA do generico
// `DELETE /api/compras/:tipo/:id` (posicao e comportamento — o mesmo motivo do bloco de pedidos,
// :189-199). Ate a Etapa 40 o generico apagava `cotacoes` cru; com `itens_cotacao` (FK) isso da 500 em
// producao e passa no harness deixando orfaos. Aqui: 409 se ja gerou pedido, senao filhos primeiro.
app.delete('/api/compras/cotacoes/:id', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try { res.json(await cotacaoService.excluirCotacao(db, req.params.id)); }
  catch (e) { respondeErro(res, e); }
});

// ── Etapa 367 (RN-367.01 a 04, B150) — PEDIDO DE COTACAO. O MESMO portao da cotacao (modulo Compras), nao o `portaCompras` do
// cadastro: e documento de compra, quem lanca cotacao cria o pedido dela (B150 (3)). ⚠️ POSICAO E COMPORTAMENTO: acima do
// `app.delete('/api/compras/:tipo/:id')` generico — registrado depois, o DELETE daqui responderia 400 'Tipo inválido' (cenario (8)).
app.get('/api/compras/pedidos-cotacao', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try { res.json(await pedidoCotacaoService.listar(db)); } catch (e) { respondeErro(res, e); }
});
app.get('/api/compras/pedidos-cotacao/:id', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try { res.json(await pedidoCotacaoService.obter(db, req.params.id)); } catch (e) { respondeErro(res, e); }
});
app.post('/api/compras/pedidos-cotacao', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try { res.status(201).json(await pedidoCotacaoService.criar(db, req.body)); } catch (e) { respondeErro(res, e); }
});
app.put('/api/compras/pedidos-cotacao/:id', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try { res.json(await pedidoCotacaoService.atualizar(db, req.params.id, req.body)); } catch (e) { respondeErro(res, e); }
});
app.delete('/api/compras/pedidos-cotacao/:id', authenticateToken, checkModulePermission('compras'), async (req, res) => {
  try { res.json(await pedidoCotacaoService.excluir(db, req.params.id)); } catch (e) { respondeErro(res, e); }
});

/**
 * Etapa 100 (G1, RN-100.01/03) — desativar grupo de fornecedores homologados.
 *
 * ⚠️ POSICAO E COMPORTAMENTO: esta rota TEM DE FICAR ACIMA de `app.delete('/api/compras/:tipo/:id')`,
 * como os DELETE de pedido e de cotacao. `/api/compras/grupos/7` tem dois segmentos e casa o padrao
 * do generico; `tables['grupos']` nao existe no mapa dele, entao ate a Etapa 99 (quando ela vivia
 * ~160 linhas abaixo) o botao "Remover grupo" da aba Grupos respondia 400 'Tipo inválido' e o
 * grupo NUNCA era desativado. Mover para baixo do generico derruba o cenario (4) de
 * `comprasPedidosRotas.api.test.js`.
 *
 * Soft-delete (`ativo = 0`) e SEM tocar `fornecedores.grupo_id` (B45): os fornecedores continuam
 * apontando para o grupo, e reativar a linha no banco devolve o grupo inteiro. A ficha do
 * fornecedor mostra "Grupo desativado (#id)" (`FornecedorForm.js`, RN-100.04).
 */
app.delete('/api/compras/grupos/:id', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const id = req.params.id;
  db.run('UPDATE grupos_compras SET ativo = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Grupo não encontrado' });
    res.json({ message: 'Grupo desativado' });
  });
});

// Delete genérico
app.delete('/api/compras/:tipo/:id', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const { tipo, id } = req.params;
  const tables = {
    'fornecedores': 'fornecedores',
    'pedidos': 'pedidos_compra',
    // sombreado desde a Etapa 41 pela rota propria `DELETE /api/compras/cotacoes/:id` — fica no mapa
    // por caracterizacao, como `pedidos` (sombreado desde a 38).
    'cotacoes': 'cotacoes'
  };

  // Validação de input
  if (!tipo || !id) {
    return res.status(400).json({ error: 'Tipo e ID são obrigatórios' });
  }

  // Validar que o ID é numérico
  const idNum = parseInt(id);
  if (isNaN(idNum) || idNum <= 0) {
    return res.status(400).json({ error: 'ID inválido' });
  }

  const table = tables[tipo];
  if (!table) {
    return res.status(400).json({ error: 'Tipo inválido' });
  }

  // Usar prepared statement para prevenir SQL injection
  const apagar = () => db.run(`DELETE FROM ${table} WHERE id = ?`, [idNum], function(err) {
    if (err) {
      console.error('Erro ao deletar:', err);
      return res.status(500).json({ error: 'Erro ao excluir item' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Item não encontrado' });
    }
    res.json({ message: 'Item excluído com sucesso' });
  });

  /**
   * ⚠️ FORNECEDOR COM PEDIDO NAO E APAGAVEL, e foi ESTA ETAPA que tornou o caminho alcancavel
   * (onda de correcao, F5 — achado I2 da revisao de UX, reproduzido por sonda contra o esquema de
   * PRODUCAO com `PRAGMA foreign_keys = ON`).
   *
   * `pedidos_compra` declara `FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id)`
   * (`index.js:19241`) e producao roda com a FK LIGADA (`sqliteConcurrency.js:50`). O generico faz
   * `DELETE FROM fornecedores WHERE id = ?` sem checar referencia: com pedido vinculado a sonda
   * mediu `SQLITE_CONSTRAINT: FOREIGN KEY constraint failed`, que cai no `catch` acima e responde
   * **500 'Erro ao excluir item'**. O comprador clica na lixeira, le uma frase generica, tenta de
   * novo e NUNCA fica sabendo que existe pedido vinculado — e o conserto da Task 5
   * (`Compras.js:126`, que passou a mostrar a literal do servidor) mostra justamente essa frase.
   *
   * Por que e achado desta etapa e nao divida antiga: a Fase 0 mediu `COUNT(pedidos_compra) = 0` e
   * **zero** codigo que inserisse um pedido. Antes da Etapa 38 nenhuma linha podia referenciar
   * `fornecedores`, entao o caminho era INALCANCAVEL. Esta e a primeira etapa que cria essas
   * linhas — e a primeira em que a lixeira da aba Fornecedores pode falhar.
   *
   * 409 ANTES do `DELETE`, e nao traducao da constraint no `catch`: a mensagem passa a ser a mesma
   * no harness (`foreign_keys = 0`, onde a FK nao dispararia e o fornecedor seria apagado deixando
   * o pedido apontando para o vazio) e em producao (onde a FK dispara). Um `catch` traduzido diria
   * a frase certa so no ambiente que tem a FK, e o teste nao poderia prova-la.
   *
   * Nenhum outro ramo do generico muda: `pedidos` aqui esta sombreado pela rota propria da Task 3.
   *
   * ⚠️ CORRECAO DA ETAPA 40 — este paragrafo dizia "`cotacoes` tem a MESMA FK e continua com
   * `COUNT = 0` (sem porta de criacao, sem risco)". Era VERDADE ate a Etapa 39 e DEIXOU DE SER: a
   * Etapa 40 criou `POST /api/compras/cotacoes`, entao uma cotacao apontando para o fornecedor volta
   * a fazer o `DELETE` cru cair na FK em producao (500 'Erro ao excluir item'). A segunda contagem
   * abaixo (RN-E12) fecha isso do mesmo jeito da F5: 409 ANTES do DELETE, mesma frase no harness e
   * em producao. Pedido e checado PRIMEIRO — com os dois vinculos, a literal e a de pedido.
   * A literal de cotacao NAO mora aqui: e `cotacaoService.FORNECEDOR_COM_COTACOES` (a T2 a escreveu
   * inline porque a T3 rodava em paralelo; a T6 trocou pela constante e afirma a identidade).
   *
   * ⚠️ ONDA DE CORRECAO DA ETAPA 40, F1 (achado I1 da revisao de RN) — `fornecedores` tem TRES FKs
   * apontando para ela, nao duas, e as duas correcoes acima enumeravam so as de documento:
   *   1. `pedidos_compra.fornecedor_id`  (`index.js:19241`)  — contagem 1, literal inline abaixo;
   *   2. `cotacoes.fornecedor_id`        (`index.js:19255`)  — contagem 2, `FORNECEDOR_COM_COTACOES`;
   *   3. `itens_fornecedor.fornecedor_id` (`index.js:19295`) — a lista de precos do fornecedor
   *      (`POST /:id/itens` e `/itens/importar`, mais abaixo neste arquivo), que ficou FORA da
   *      enumeracao, do design (D10) e do harness ate esta onda. Fornecedor com lista de precos e
   *      sem documento passava pelas duas contagens, o `DELETE` cru caia na FK em producao e a
   *      lixeira respondia 500 'Erro ao excluir item' — exatamente o defeito que a F5 da 39 e a D10
   *      desta etapa diziam ter fechado (sonda A do revisor, DDL de producao + `foreign_keys = 1`).
   * A terceira contagem entra DEPOIS das duas (precedencia pedido -> cotacao -> itens): documento
   * pesa mais que item de lista, e a literal de itens mora aqui, inline como a de pedido (ha duas
   * literais inline neste bloco e uma no servico; registrado na letra B do fechamento). O caminho
   * alternativo — cascatear `DELETE FROM itens_fornecedor WHERE fornecedor_id = ?` antes de apagar —
   * foi descartado nesta onda: e irreversivel e apagaria dado que o comprador importou por planilha
   * sem avisar; o 409 obriga a esvaziar a lista pela tela de itens primeiro.
   */
  if (tipo === 'fornecedores') {
    return db.get('SELECT COUNT(*) AS n FROM pedidos_compra WHERE fornecedor_id = ?', [idNum], (err, row) => {
      if (err) {
        console.error('Erro ao checar pedidos do fornecedor:', err);
        return res.status(500).json({ error: 'Erro ao excluir item' });
      }
      if ((row && row.n) > 0) {
        return res.status(409).json({ error: 'Fornecedor possui pedidos de compra — não pode ser excluído' });
      }
      return db.get('SELECT COUNT(*) AS n FROM cotacoes WHERE fornecedor_id = ?', [idNum], (err2, row2) => {
        if (err2) {
          console.error('Erro ao checar cotacoes do fornecedor:', err2);
          return res.status(500).json({ error: 'Erro ao excluir item' });
        }
        if ((row2 && row2.n) > 0) {
          return res.status(409).json({ error: cotacaoService.FORNECEDOR_COM_COTACOES });
        }
        return db.get('SELECT COUNT(*) AS n FROM itens_fornecedor WHERE fornecedor_id = ?', [idNum], (err3, row3) => {
          if (err3) {
            console.error('Erro ao checar itens do fornecedor:', err3);
            return res.status(500).json({ error: 'Erro ao excluir item' });
          }
          if ((row3 && row3.n) > 0) {
            return res.status(409).json({ error: 'Fornecedor possui itens cadastrados — não pode ser excluído' });
          }
          return apagar();
        });
      });
    });
  }

  apagar();
});

// ---------- Grupos de fornecedores homologados (Compras) ----------
// Etapa 103 (RN-103.05, B51): `?incluir_inativos=1` devolve tambem os desativados (ativos primeiro) —
// so a tela de grupos (`GruposFornecedores.js`, para oferecer "Reativar") e a do grupo
// (`FornecedoresDoGrupo.js`, para mostrar "desativado" em vez de "Grupo") pedem. SEM o parametro nada
// muda: a ficha do fornecedor e Variaveis tecnicas continuam vendo so ativos (B46).
const incluirInativos = (req) => String(req.query.incluir_inativos || '') === '1';
app.get('/api/compras/grupos', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const sql = incluirInativos(req)
    ? 'SELECT * FROM grupos_compras ORDER BY ativo DESC, COALESCE(numero, 999) ASC, ordem ASC, nome ASC'
    : 'SELECT * FROM grupos_compras WHERE ativo = 1 ORDER BY COALESCE(numero, 999) ASC, ordem ASC, nome ASC';
  db.all(sql, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json((rows || []).map(grupoComFoto));
  });
});
app.get('/api/compras/grupos/:id', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const id = req.params.id;
  const sql = incluirInativos(req)
    ? 'SELECT * FROM grupos_compras WHERE id = ?'
    : 'SELECT * FROM grupos_compras WHERE id = ? AND ativo = 1';
  db.get(sql, [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Grupo não encontrado' });
    res.json(grupoComFoto(row));
  });
});
app.post('/api/compras/grupos', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const body = req.body || {};
  const nome = (body.nome || '').trim();
  if (!nome) return res.status(400).json({ error: 'Nome do grupo é obrigatório' });
  const numero = parseInt(body.numero, 10);
  const ordem = parseInt(body.ordem, 10) || 0;
  db.run('INSERT INTO grupos_compras (nome, numero, ordem, ativo) VALUES (?, ?, ?, 1)', [nome, isNaN(numero) || numero < 10 ? 10 : numero, ordem], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID, nome, numero: isNaN(numero) || numero < 10 ? 10 : numero, ordem });
  });
});
app.put('/api/compras/grupos/:id', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const id = req.params.id;
  const body = req.body || {};
  const nome = (body.nome || '').trim();
  if (!nome) return res.status(400).json({ error: 'Nome do grupo é obrigatório' });
  const numero = parseInt(body.numero, 10);
  const ordem = parseInt(body.ordem, 10) || 0;
  db.run('UPDATE grupos_compras SET nome = ?, numero = ?, ordem = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [nome, isNaN(numero) || numero < 10 ? 10 : numero, ordem, id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Grupo não encontrado' });
    res.json({ id, nome, numero: isNaN(numero) || numero < 10 ? 10 : numero, ordem });
  });
});
// Etapa 100 (G1): o `DELETE /api/compras/grupos/:id` mora ACIMA do generico `/:tipo/:id` — ver la.
// Etapa 103 (RN-103.04, B51): reativar o grupo desativado pelo "Remover grupo". Idempotente como o
// DELETE (ja ativo -> 200). Nao toca `fornecedores.grupo_id`: quem ficou ligado volta com o grupo (B45).
// POST com tres segmentos depois de /api/compras — nenhum generico casa (o generico e so DELETE /:tipo/:id).
app.post('/api/compras/grupos/:id/reativar', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const id = req.params.id;
  db.run('UPDATE grupos_compras SET ativo = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Grupo não encontrado' });
    res.json({ message: 'Grupo reativado' });
  });
});
app.post('/api/compras/grupos/:id/foto', authenticateToken, checkModulePermission('compras'), uploadGrupoCompras.single('foto'), (req, res) => {
  const id = req.params.id;
  if (!req.file || !req.file.filename) return res.status(400).json({ error: 'Nenhuma imagem enviada' });
  const filename = req.file.filename;
  db.get('SELECT * FROM grupos_compras WHERE id = ?', [id], (err, grupo) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!grupo) return res.status(404).json({ error: 'Grupo não encontrado' });
    const oldFoto = grupo.foto;
    db.run('UPDATE grupos_compras SET foto = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [filename, id], (updateErr) => {
      if (updateErr) return res.status(500).json({ error: updateErr.message });
      if (oldFoto) {
        apagarDaPasta(uploadsGruposComprasDir, oldFoto);
      }
      res.json({ foto: filename, url: fotoSrcGrupoCompras(filename) });
    });
  });
});
app.post('/api/compras/grupos/:id/foto-base64', authenticateToken, checkModulePermission('compras'), (req, res) => {
  try {
    const id = req.params.id;
    const b64 = req.body && req.body.foto_base64;
    if (!b64 || typeof b64 !== 'string') return res.status(400).json({ error: 'foto_base64 é obrigatório' });
    // Etapa 82 (RN-82.06): tipo so pelo mapa do extensaoSegura. Antes `data:image/html` gravava
    // `.html` e o texto sem prefixo era decodificado cru e salvo como `.jpg` (svg+xml caia ali).
    const img = decodificarImagemBase64(b64);
    if (img.erro) return res.status(400).json({ error: img.erro });
    const ext = img.ext;
    const buf = img.buf;
    if (!fs.existsSync(uploadsGruposComprasDir)) fs.mkdirSync(uploadsGruposComprasDir, { recursive: true });
    const filename = 'grupo_compras_' + idParaNome(id) + '_' + Date.now() + ext;
    const filePath = path.join(uploadsGruposComprasDir, filename);
    fs.writeFile(filePath, buf, (err) => {
      if (err) return res.status(500).json({ error: 'Erro ao salvar arquivo: ' + err.message });
      db.get('SELECT * FROM grupos_compras WHERE id = ?', [id], (dbErr, grupo) => {
        if (dbErr) return res.status(500).json({ error: dbErr.message });
        if (!grupo) return res.status(404).json({ error: 'Grupo não encontrado' });
        const oldFoto = grupo.foto;
        db.run('UPDATE grupos_compras SET foto = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [filename, id], (upErr) => {
          if (upErr) return res.status(500).json({ error: upErr.message });
          if (oldFoto) {
            apagarDaPasta(uploadsGruposComprasDir, oldFoto);
          }
          res.json({ foto: filename, url: fotoSrcGrupoCompras(filename) });
        });
      });
    });
  } catch (e) {
    console.error('Erro foto-base64 grupo compras:', e);
    res.status(500).json({ error: e.message || 'Erro ao processar foto' });
  }
});

// Fornecedores de um grupo (homologados no grupo)
// ⚠️ ONDA DE CORRECAO DA ETAPA 40, F3 (achado I2 da revisao de UX + I4 da Fase 2): esta rota filtrava
// `AND status = 'ativo'`. Enquanto `inativo` era inalcancavel pela tela isso era inofensivo; a T4 desta
// etapa criou o botao que inativa, e o fornecedor inativado num grupo SUMIA da lista do grupo (sem
// selo, sem "Remover") e nao entrava no modal "Adicionar existente" (que exclui quem ja tem o
// grupo_id) — so voltava reativando em Compras > Fornecedores. Passa a devolver TODOS os status,
// ativos primeiro, e a tela (`FornecedoresDoGrupo.js`, unico consumidor) pinta o selo "Inativo".
// `status NULL` (fornecedor legado, anterior a coluna) ordena JUNTO com os ativos: e assim que a
// tela o mostra (UX M5) e e assim que o `PUT` o grava na primeira edicao. `listarFornecedoresAux`
// (o seletor do almoxarifado) continua so com ativos — la o inativo nao deve ser escolhido.
app.get('/api/compras/grupos/:grupoId/fornecedores', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const grupoId = req.params.grupoId;
  db.all(`SELECT * FROM fornecedores WHERE grupo_id = ?
          ORDER BY CASE WHEN status = 'inativo' THEN 1 ELSE 0 END, razao_social`, [grupoId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json((rows || []).map((f) => ({ ...f, foto_src: fotoSrcFornecedor(f.foto) })));
  });
});

// Etapa 40, Task 2 (RN-E06): a linha de UM fornecedor, para o formulario de edicao. Projecao NOMEADA
// e nao `SELECT *`: `planilha_dados` e o JSON inteiro da planilha do fornecedor (`index.js:19272`), e
// a licao da F3 da Etapa 39 vale aqui — a coluna que ninguem le nao viaja. `cidade`/`estado`/`cep`
// viajam porque existem na DDL, mesmo sem consumidor (a tela nao os mostra, declarado).
app.get('/api/compras/fornecedores/:id', authenticateToken, checkModulePermission('compras'), (req, res) => {
  db.get(`SELECT id, razao_social, nome_fantasia, cnpj, contato, email, telefone, endereco, cidade, estado, cep,
                 status, grupo_id, foto, created_at, updated_at
          FROM fornecedores WHERE id = ?`, [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: pedidoCompraService.FORNECEDOR_NAO_ENCONTRADO });
    res.json(row);
  });
});

// Criar fornecedor (opcional: grupo_id para já homologar no grupo).
// Etapa 40, Task 2: `validate(FornecedorSchema)` na frente — RN-E01 pelo schema (mesma literal de
// antes, agora com o prefixo da casa), textos trimados, `grupo_id` ja resolvido para numero|null.
// `status` e IGNORADO aqui de proposito (RN-E04): fornecedor nasce 'ativo'.
app.post('/api/compras/fornecedores', authenticateToken, checkModulePermission('compras'),
  validate(FornecedorSchema), (req, res) => {
  const body = req.body;
  const nome_fantasia = body.nome_fantasia || '';
  const cnpj = body.cnpj || '';
  const contato = body.contato || null;
  const email = body.email || null;
  const telefone = body.telefone || null;
  const endereco = body.endereco || null;
  const grupo_id = body.grupo_id == null ? null : body.grupo_id;
  db.run('INSERT INTO fornecedores (razao_social, nome_fantasia, cnpj, contato, email, telefone, endereco, grupo_id, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [body.razao_social, nome_fantasia, cnpj, contato, email, telefone, endereco, grupo_id, 'ativo'], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID, razao_social: body.razao_social, nome_fantasia, grupo_id });
  });
});

// Atualizar fornecedor. SUBSTITUICAO TOTAL dos sete textos (RN-E02, caracterizado — a tela de
// edicao reenvia todos). `grupo_id` e `status` so entram no UPDATE quando vieram no corpo
// (`!== undefined`): ausente = nao mexe. E `grupo_id: null` LIMPA (RN-E03) — ate a Etapa 40 o
// `!= null` daqui tratava null como ausente, e o botao "Remover do grupo" de
// `FornecedoresDoGrupo.js:188-200` respondia sucesso sem remover nada (sonda da Fase 0).
app.put('/api/compras/fornecedores/:id', authenticateToken, checkModulePermission('compras'),
  validate(FornecedorSchema), (req, res) => {
  const id = req.params.id;
  const body = req.body;
  const updates = ['razao_social = ?', 'nome_fantasia = ?', 'cnpj = ?', 'contato = ?', 'email = ?', 'telefone = ?', 'endereco = ?', 'updated_at = CURRENT_TIMESTAMP'];
  const params = [body.razao_social, body.nome_fantasia || '', body.cnpj || '', body.contato || null, body.email || null, body.telefone || null, body.endereco || null];
  if (body.grupo_id !== undefined) { updates.push('grupo_id = ?'); params.push(body.grupo_id); }
  if (body.status !== undefined) { updates.push('status = ?'); params.push(body.status); }
  params.push(id);
  db.run('UPDATE fornecedores SET ' + updates.join(', ') + ' WHERE id = ?', params, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: pedidoCompraService.FORNECEDOR_NAO_ENCONTRADO });
    res.json({ message: 'Fornecedor atualizado' });
  });
});

app.post('/api/compras/fornecedores/:id/foto', authenticateToken, checkModulePermission('compras'), uploadFornecedor.single('foto'), (req, res) => {
  const id = req.params.id;
  if (!req.file || !req.file.filename) return res.status(400).json({ error: 'Nenhuma imagem enviada' });
  const filename = req.file.filename;
  db.get('SELECT * FROM fornecedores WHERE id = ?', [id], (err, fornecedor) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!fornecedor) return res.status(404).json({ error: 'Fornecedor não encontrado' });
    const oldFoto = fornecedor.foto;
    db.run('UPDATE fornecedores SET foto = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [filename, id], (updateErr) => {
      if (updateErr) return res.status(500).json({ error: updateErr.message });
      if (oldFoto) {
        apagarDaPasta(uploadsFornecedoresDir, oldFoto);
      }
      res.json({ foto: filename, url: fotoSrcFornecedor(filename) });
    });
  });
});
app.post('/api/compras/fornecedores/:id/foto-base64', authenticateToken, checkModulePermission('compras'), (req, res) => {
  try {
    const id = req.params.id;
    const b64 = req.body && req.body.foto_base64;
    if (!b64 || typeof b64 !== 'string') return res.status(400).json({ error: 'foto_base64 é obrigatório' });
    // Etapa 82 (RN-82.06): tipo so pelo mapa do extensaoSegura. Antes `data:image/html` gravava
    // `.html` e o texto sem prefixo era decodificado cru e salvo como `.jpg` (svg+xml caia ali).
    const img = decodificarImagemBase64(b64);
    if (img.erro) return res.status(400).json({ error: img.erro });
    const ext = img.ext;
    const buf = img.buf;
    if (!fs.existsSync(uploadsFornecedoresDir)) fs.mkdirSync(uploadsFornecedoresDir, { recursive: true });
    const filename = 'fornecedor_' + idParaNome(id) + '_' + Date.now() + ext;
    const filePath = path.join(uploadsFornecedoresDir, filename);
    fs.writeFile(filePath, buf, (err) => {
      if (err) return res.status(500).json({ error: 'Erro ao salvar arquivo: ' + err.message });
      db.get('SELECT * FROM fornecedores WHERE id = ?', [id], (dbErr, fornecedor) => {
        if (dbErr) return res.status(500).json({ error: dbErr.message });
        if (!fornecedor) return res.status(404).json({ error: 'Fornecedor não encontrado' });
        const oldFoto = fornecedor.foto;
        db.run('UPDATE fornecedores SET foto = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [filename, id], (upErr) => {
          if (upErr) return res.status(500).json({ error: upErr.message });
          if (oldFoto) {
            apagarDaPasta(uploadsFornecedoresDir, oldFoto);
          }
          res.json({ foto: filename, url: fotoSrcFornecedor(filename) });
        });
      });
    });
  } catch (e) {
    console.error('Erro foto-base64 fornecedor:', e);
    res.status(500).json({ error: e.message || 'Erro ao processar foto' });
  }
});

// Itens padrão / lista de preços do fornecedor
app.get('/api/compras/fornecedores/:fornecedorId/itens', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const fornecedorId = req.params.fornecedorId;
  // Etapa 212 (RN-212.05): a linha que e de um material da GMP traz o codigo dele (`material_codigo`).
  db.all(`SELECT i.*, m.codigo AS material_codigo FROM itens_fornecedor i
    LEFT JOIN materiais_almoxarifado m ON m.id = i.material_id
    WHERE i.fornecedor_id = ? ORDER BY i.descricao`, [fornecedorId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});
app.post('/api/compras/fornecedores/:fornecedorId/itens', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const fornecedorId = req.params.fornecedorId;
  const body = req.body || {};
  const codigo = (body.codigo || '').trim();
  const descricao = (body.descricao || '').trim();
  const unidade = (body.unidade || 'UN').trim();
  const preco = parseFloat(body.preco);
  const observacoes = (body.observacoes || '').trim();
  if (!descricao) return res.status(400).json({ error: 'Descrição é obrigatória' });
  db.run('INSERT INTO itens_fornecedor (fornecedor_id, codigo, descricao, unidade, preco, observacoes) VALUES (?, ?, ?, ?, ?, ?)',
    [fornecedorId, codigo || null, descricao, unidade || 'UN', isNaN(preco) ? 0 : preco, observacoes || null], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID, fornecedor_id: parseInt(fornecedorId, 10), codigo, descricao, unidade, preco: isNaN(preco) ? 0 : preco, observacoes: observacoes || null });
  });
});
// Etapa 212 (Fase 2, achado 3): a linha vinculada a um material so muda/sai por quem cadastra material.
const guardaLinhaDoMaterial = require('../services/compras/fornecedoresDoMaterial')
  .guardarLinhaDoMaterial(db, require('../services/compras/cadastroDeMaterial').pode);
app.put('/api/compras/fornecedores/:fornecedorId/itens/:id', authenticateToken, checkModulePermission('compras'), guardaLinhaDoMaterial, (req, res) => {
  const { fornecedorId, id } = req.params;
  const body = req.body || {};
  const codigo = (body.codigo || '').trim();
  const descricao = (body.descricao || '').trim();
  const unidade = (body.unidade || 'UN').trim();
  const preco = parseFloat(body.preco);
  const observacoes = (body.observacoes || '').trim();
  if (!descricao) return res.status(400).json({ error: 'Descrição é obrigatória' });
  db.run('UPDATE itens_fornecedor SET codigo = ?, descricao = ?, unidade = ?, preco = ?, observacoes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND fornecedor_id = ?',
    [codigo || null, descricao, unidade || 'UN', isNaN(preco) ? 0 : preco, observacoes || null, id, fornecedorId], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Item não encontrado' });
    res.json({ message: 'Item atualizado' });
  });
});
app.delete('/api/compras/fornecedores/:fornecedorId/itens/:id', authenticateToken, checkModulePermission('compras'), guardaLinhaDoMaterial, (req, res) => {
  const { fornecedorId, id } = req.params;
  db.run('DELETE FROM itens_fornecedor WHERE id = ? AND fornecedor_id = ?', [id, fornecedorId], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Item não encontrado' });
    res.json({ message: 'Item excluído' });
  });
});

// Salvar planilha do fornecedor (para visualização no software)
app.post('/api/compras/fornecedores/:fornecedorId/planilha', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const fornecedorId = req.params.fornecedorId;
  const body = req.body || {};
  const nome = (body.nome || body.nomeArquivo || '').trim() || 'planilha';
  const linhas = body.linhas || body.rows || [];
  if (!Array.isArray(linhas)) {
    return res.status(400).json({ error: 'Envie "linhas" com array de linhas (array de arrays)' });
  }
  const planilhaDados = JSON.stringify(linhas);
  db.run(
    'UPDATE fornecedores SET planilha_dados = ?, planilha_nome = ?, planilha_atualizado_em = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [planilhaDados, nome, fornecedorId],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'Fornecedor não encontrado' });
      res.json({ message: 'Planilha salva', nome, linhas: linhas.length });
    }
  );
});

// Obter planilha salva do fornecedor (para visualização no software)
app.get('/api/compras/fornecedores/:fornecedorId/planilha', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const fornecedorId = req.params.fornecedorId;
  db.get('SELECT planilha_dados, planilha_nome, planilha_atualizado_em FROM fornecedores WHERE id = ?', [fornecedorId], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Fornecedor não encontrado' });
    let linhas = [];
    if (row.planilha_dados) {
      try {
        linhas = JSON.parse(row.planilha_dados);
      } catch (_) {}
    }
    res.json({ nome: row.planilha_nome || null, linhas, atualizado_em: row.planilha_atualizado_em || null });
  });
});

// Importar itens do fornecedor via planilha (JSON de linhas ou arquivo)
// Aceita qualquer formato: o backend tenta achar descrição, código, unidade e preço em várias chaves possíveis
// ⚠️ OS 5 HELPERS DE PLANILHA MORAM AGORA EM `services/compras/planilhaCompras.js` (Task 4),
// requeridos no topo deste arquivo. Foram movidos VERBATIM (md5 das 48 linhas conferido) porque
// a importacao de PEDIDOS precisa dos mesmos leitores e, presos no escopo deste registrador,
// eles eram inalcancaveis por `require` — e exportar daqui criaria ciclo com o servico.
app.post('/api/compras/fornecedores/:fornecedorId/itens/importar', authenticateToken, checkModulePermission('compras'), (req, res) => {
  const fornecedorId = req.params.fornecedorId;
  const body = req.body || {};
  const linhas = body.linhas || body.rows || [];
  if (!Array.isArray(linhas) || linhas.length === 0) {
    return res.status(400).json({ error: 'Envie "linhas" ou "rows" com array de objetos (qualquer formato de planilha)' });
  }
  let inseridos = 0;
  const next = (i) => {
    if (i >= linhas.length) return res.json({ message: 'Importação concluída', inseridos });
    const row = linhas[i];
    const descricao = extrairDescricaoDoRow(row);
    if (!descricao) return next(i + 1);
    const codigo = extrairDoRow(row, 'codigo', 'código', 'cod', 'sku', 'referencia', 'referência', 'ref') || null;
    const unidade = (extrairDoRow(row, 'unidade', 'und', 'um', 'un', 'unid') || 'UN').trim();
    const preco = extrairPrecoDoRow(row);
    db.run('INSERT INTO itens_fornecedor (fornecedor_id, codigo, descricao, unidade, preco) VALUES (?, ?, ?, ?, ?)',
      [fornecedorId, codigo, descricao, unidade || 'UN', preco], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        inseridos++;
        next(i + 1);
      });
  };
  next(0);
});

};
