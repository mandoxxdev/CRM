/**
 * Etapa 70 (feature 08 + 19) — o aviso da nota que entrou no estoque.
 *
 * Quando um recebimento termina de dar entrada (vira `PROCESSADO` por `processarNota` ou `APROVADO`
 * pelo ramo direto de `aprovarRecebimento`), a fila da 19 (`fila_notificacoes_almoxarifado`, so
 * `enfileirar` — quem envia e o worker) ganha:
 *   - UM aviso DA NOTA (`RECEBIMENTO_ENTRADA`, dedupe `recebimento-entrada-<id>`) para a lista
 *     `notificacoes_dest_recebimento`; vazia -> `notificacoes_dest_compras` -> `compras_notificar_emails`
 *     (D2: o banco nao tem o comprador do pedido; o setor de Compras e o "comprador" possivel).
 *     Governado por `notificar_recebimento_entrada`, que nasce '0' (Fase 2: o deploy mandaria e-mail
 *     na hora para uma lista compartilhada real — ligar e decisao de quem opera).
 *   - UM aviso POR REQUISICAO a quem pediu o material (`RECEBIMENTO_ENTRADA_REQUISITANTE`, dedupe
 *     `recebimento-entrada-<id>-req-<requisicao_id>`), para `usuarios.email` do solicitante.
 *     Governado por `notificar_recebimento_solicitante`, que nasce '1' (o aviso vai so a quem pediu —
 *     e o valor da etapa).
 *
 * Criterio "quem esperava" (Fase 2, por ITEM e nao por status AGUARDANDO_*): requisicao ativa, em
 * `PODE_SEPARAR` exceto `EM_SEPARACAO`, com item cujo pendente de separacao menos o reservado ATIVO
 * para o item seja > 1e-9, de material que entrou LIVRE nesta nota. Material retido para inspecao
 * nao avisa o solicitante (D5: prometeria material que pode ser reprovado).
 *
 * O conteudo e lido do BANCO (itens com `entrada_estoque_em`), nao do que a chamada moveu (D6): a
 * retomada apos falha parcial lista tudo o que entrou. "Retido" reflete o estado ATUAL do item
 * (declarado: numa retomada depois de a inspecao liberar, o item aparece "disponivel").
 *
 * Lanca so em erro de banco — quem chama (os ganchos do receiptService) engole com `console.warn`
 * (RN-05: o aviso nunca derruba a entrada). `alertService` e requerido LAZY (ciclo documentado em
 * `notificationQueueService.js`).
 */
const { dbGet, dbAll } = require('./db');
const { numeroPtBr } = require('./quantidadeDoMovimento'); // Etapa 302 (RN-302.03): a virgula no texto dos avisos
const notificationQueueService = require('./notificationQueueService');
const { PODE_SEPARAR } = require('./requisitionStateMachine');
// Etapa 74 (T2): o disponivel atual do material decide se a linha de quem nao ganhou reserva entra no aviso.
const { disponivelSql } = require('./availabilitySql');
// Etapa 219 (B1457): o aviso nao promete o que esta em lote bloqueado, reprovado ou vencido (a regua da aprovacao). Sem ciclo.
const { loteImpedidoSql, predicadoLoteImpedidoSql } = require('./loteImpedido');

/** Etapa 219 (B1457 a): o fim da linha do item livre que entrou em lote impedido, no aviso da entrada da nota. */
const FRASE_ITEM_EM_LOTE_IMPEDIDO = 'em lote bloqueado, reprovado ou vencido (não sai até o lote ser liberado)';

const EPS = 1e-9;

// Etapa 70, Fase 5: a quantidade que o item levou ao estoque, em SQL — `quantidadeDoItem` do
// `receiptService`. `COALESCE` puro devolvia o `''` legado (texto na coluna REAL), e no SQLite
// TEXTO e sempre maior que numero: o item passava no `> 0` e o aviso anunciava "0".
const QTD_DO_ITEM_SQL = `(CASE WHEN ri.quantidade_recebida IS NULL
      OR (typeof(ri.quantidade_recebida) = 'text' AND TRIM(ri.quantidade_recebida) = '')
    THEN ri.quantidade_esperada ELSE ri.quantidade_recebida END)`;
const EVENTO_NOTA = 'RECEBIMENTO_ENTRADA';
const EVENTO_REQUISITANTE = 'RECEBIMENTO_ENTRADA_REQUISITANTE';

/**
 * Etapa 75 (Fase 5) — a FALTA do item: a regua UNICA do miolo da reserva (`reservaChegadaService`, quem
 * ganha e quanto) e dos dois avisos ao solicitante (chegada da 74, liberacao da 75 — o "pendente na
 * requisicao" do e-mail). Pura. `item`: { quantidade_solicitada, quantidade_entregue, quantidade_atendida };
 * `hold`: o hold ATIVO que ja cobre o item (o aviso passa o hold ALHEIO ao documento).
 *
 * falta = pendente de ENTREGA − hold
 *
 * O separado na caixa NAO desconta: a separacao nao consome a reserva (so a entrega) e o separado continua no
 * saldo — quem o protege de ser prometido a outro e o hold. A regua antiga dos avisos,
 * `(solicitada − separada) − hold`, descontava duas vezes o separado que o hold cobre: numa
 * PARCIALMENTE_ATENDIDA 10/6/4 com hold 2 o e-mail dizia "pendente 2; reservado 2" e o miolo tinha
 * reservado 4 (o certo e 4/4). Descartado na Fase 5: `pendente − max(hold, separado na caixa)` — deixava o
 * separado do livre (sem hold) fora do hold e o disponivel contava a caixa como livre (o RN-06 da 74 caiu).
 */
function faltaDoItem(item, hold) {
  const entregue = Number(item.quantidade_entregue ?? item.quantidade_atendida) || 0;
  return Math.max(0, (Number(item.quantidade_solicitada) || 0) - entregue) - (Number(hold) || 0);
}

// Fase 2: EM_SEPARACAO fica fora — a separacao ja esta acontecendo, o almoxarife esta com ela.
const STATUS_QUE_ESPERAM = PODE_SEPARAR.filter((s) => s !== 'EM_SEPARACAO');

const SITUACAO_REQUISICAO = {
  APROVADO: 'Aprovada',
  AGUARDANDO_ESTOQUE: 'Aguardando estoque',
  AGUARDANDO_COMPRA: 'Aguardando compra',
  PARCIALMENTE_RESERVADA: 'Parcialmente reservada',
  TOTALMENTE_RESERVADA: 'Totalmente reservada',
  PARCIALMENTE_ATENDIDA: 'Parcialmente atendida',
};

/**
 * O link de "Minhas requisicoes" de quem pediu, pelo modulo de onde a requisicao saiu (Fase 2: quem
 * pediu pela Fabrica nao enxerga `/almoxarifado/requisicoes`).
 *
 * ⚠️ ESPELHO de `basePath` em `client/src/config/requisicoesMaterialConfig.js` (MODULOS_REQUISICAO),
 * que e ESM do CRA e nao pode ser requerido daqui. A fonte unica e garantida por TESTE:
 * `recebimentoAvisoEntrada.api.test.js` le o arquivo do cliente e compara este mapa com ele — uma
 * entrada nova la sem a linha aqui derruba o teste. A rota da lista e `${basePath}/requisicoes-material`
 * (`MENU_REQUISICAO_ITEMS`). Sem modulo (ou modulo desconhecido) -> a lista do almoxarifado.
 */
const BASE_PATH_POR_MODULO = {
  comercial: '/comercial',
  compras: '/compras',
  financeiro: '/financeiro',
  operacional: '/fabrica',
  engenharia: '/engenharia',
  engenharia_projetos: '/engenharia-projetos',
  almoxarifado: '/almoxarifado',
  administrativo: '/configuracoes',
  admin: '/admin',
  frota: '/frota',
};

function caminhoRequisicoesDoModulo(moduloOrigem) {
  const base = BASE_PATH_POR_MODULO[moduloOrigem];
  return base ? `${base}/requisicoes-material` : '/almoxarifado/requisicoes';
}

/** `String(Number(q.toFixed(6)))`: sem zeros a direita e sem ruido de ponto flutuante. */
function fmtQtd(q) {
  return numeroPtBr(Number(Number(q).toFixed(6))); // Etapa 302 (RN-302.03): a virgula
}
function qtdComUnidade(q, unidade) {
  return unidade ? `${fmtQtd(q)} ${unidade}` : fmtQtd(q);
}

/**
 * Pura. `dados`: { numero, nota_fiscal, fornecedor_nome, fornecedor_cnpj, pedido_compra_numero,
 * data_hora, usuario, itens: [{ codigo, nome, quantidade, unidade, localizacao, retido }],
 * requisicoes: [{ numero, solicitante_nome }], link }.
 */
function montarAvisoNota(dados) {
  const assunto = `[Almoxarifado] Entrada confirmada — ${dados.numero}`
    + (dados.nota_fiscal ? ` — NF ${dados.nota_fiscal}` : '');
  const linhas = [
    'A nota deu entrada no estoque.',
    `Recebimento: ${dados.numero}`,
    `Nota fiscal: ${dados.nota_fiscal || 'não informada'}`,
    `Fornecedor: ${dados.fornecedor_nome || dados.fornecedor_cnpj || 'não informado'}`,
  ];
  if (dados.pedido_compra_numero) linhas.push(`Pedido de compra: ${dados.pedido_compra_numero}`);
  linhas.push(`Data/hora: ${dados.data_hora}`);
  linhas.push(`Usuário: ${dados.usuario}`);
  linhas.push('Itens que entraram:');
  for (const it of dados.itens) {
    linhas.push(`- ${it.codigo} — ${it.nome}: ${qtdComUnidade(it.quantidade, it.unidade)}`
      + (it.localizacao ? ` em ${it.localizacao}` : '')
      // Etapa 219 (B1457 a; Fase 2 item 3): o retido vem primeiro; o livre em lote impedido nao e "disponível"
      + ` — ${it.retido ? 'retido para inspeção' : (it.em_lote_impedido ? FRASE_ITEM_EM_LOTE_IMPEDIDO : 'disponível')}`);
  }
  if (dados.requisicoes && dados.requisicoes.length) {
    linhas.push('Requisições que aguardavam estes materiais: '
      + dados.requisicoes.map((r) => `${r.numero} (${r.solicitante_nome})`).join(', '));
  }
  linhas.push(`Link: ${dados.link}`);
  return { assunto, corpo_texto: linhas.join('\n'), linhas };
}

/**
 * Etapa 74 (T2, D7/B373): as três frases finais do aviso ao solicitante. L0 é a da Etapa 70, intacta.
 * L1: todo material listado ganhou reserva nesta nota. L2: parte ganhou, parte não.
 */
const FRASE_SEM_RESERVA = 'O material ainda não está reservado para a sua requisição — a separação é feita pelo almoxarifado.';
const FRASE_TUDO_RESERVADO = 'O material indicado como reservado fica guardado para a sua requisição — outra requisição '
  + 'não pode levá-lo. A separação é feita pelo almoxarifado.';
const FRASE_PARTE_RESERVADA = 'Só o material indicado como reservado fica guardado para a sua requisição; o restante ainda '
  + 'não está reservado — a separação é feita pelo almoxarifado.';

/**
 * Pura. `dados`: { numero_requisicao, status, numero_recebimento,
 * materiais: [{ codigo, nome, unidade, entrou, pendente, reservado? }], link }.
 * Etapa 74: `reservado` (> 0) é o que esta nota reservou para a requisição; a linha ganha
 * "; reservado para a sua requisição: N" e a frase final passa a ter três formas (L0/L1/L2).
 */
function montarAvisoRequisitante(dados) {
  const assunto = `[Almoxarifado] Chegou material da sua requisição ${dados.numero_requisicao}`;
  const comReserva = dados.materiais.filter((m) => Number(m.reservado) > EPS).length;
  let frase = FRASE_SEM_RESERVA;
  if (comReserva > 0) frase = comReserva === dados.materiais.length ? FRASE_TUDO_RESERVADO : FRASE_PARTE_RESERVADA;
  const linhas = [
    'Chegou ao estoque material que a sua requisição aguardava.',
    `Requisição: ${dados.numero_requisicao}`,
    `Situação da requisição: ${SITUACAO_REQUISICAO[dados.status] || dados.status}`,
    `Recebimento: ${dados.numero_recebimento}`,
    'Materiais que chegaram:',
    ...dados.materiais.map((m) => `- ${m.codigo} — ${m.nome}: entrou ${qtdComUnidade(m.entrou, m.unidade)}`
      + ` (pendente na requisição: ${qtdComUnidade(m.pendente, m.unidade)}`
      + (Number(m.reservado) > EPS ? `; reservado para a sua requisição: ${qtdComUnidade(m.reservado, m.unidade)})` : ')')),
    frase,
    `Link: ${dados.link}`,
  ];
  return { assunto, corpo_texto: linhas.join('\n'), linhas };
}

/**
 * Etapa 75 (T3, D7/B389) — pura. O aviso da LIBERAÇÃO (a inspeção aprovou / a NC aceitou o material que a
 * requisição aguardava). `dados`: { origem: 'INSPECAO'|'NAO_CONFORMIDADE', documento_numero (NC),
 * numero_requisicao, status, numero_recebimento (pode faltar), material: { codigo, nome, unidade, liberado,
 * pendente, reservado }, link }. Um material só (a liberação é de um item): a frase é L1 com reserva, L0 sem
 * — as constantes da 74, sem cópia; L2 não se aplica.
 */
function montarAvisoLiberacao(dados) {
  const assunto = `[Almoxarifado] Material liberado para a sua requisição ${dados.numero_requisicao}`;
  const m = dados.material;
  const reservado = Number(m.reservado) > EPS;
  const linhas = [
    // Etapa 220 (B1464): a liberacao do lote (certificado, status ATIVO, vencimento liberado) tem a frase dela
    dados.origem === 'LOTE_LIBERADO'
      ? `O lote ${dados.documento_numero} do material que a sua requisição aguardava foi liberado e está no estoque.`
      : dados.origem === 'NAO_CONFORMIDADE'
        ? `O material que a sua requisição aguardava foi liberado pela não conformidade ${dados.documento_numero} e está no estoque.`
        : 'O material que a sua requisição aguardava foi aprovado na inspeção e está no estoque.',
    `Requisição: ${dados.numero_requisicao}`,
    `Situação da requisição: ${SITUACAO_REQUISICAO[dados.status] || dados.status}`,
  ];
  if (dados.numero_recebimento) linhas.push(`Recebimento: ${dados.numero_recebimento}`);
  linhas.push(
    'Material liberado:',
    `- ${m.codigo} — ${m.nome}: liberado ${qtdComUnidade(m.liberado, m.unidade)}`
      + ` (pendente na requisição: ${qtdComUnidade(m.pendente, m.unidade)}`
      + (reservado ? `; reservado para a sua requisição: ${qtdComUnidade(m.reservado, m.unidade)})` : ')'),
    reservado ? FRASE_TUDO_RESERVADO : FRASE_SEM_RESERVA,
    `Link: ${dados.link}`,
  );
  return { assunto, corpo_texto: linhas.join('\n'), linhas };
}

function html(linhas, escapeHtml) {
  return `<div>${linhas.map((l) => `<p>${escapeHtml(l)}</p>`).join('\n')}</div>`;
}

async function chaveLigada(alertService, db, chave, padrao) {
  const v = await alertService.getConfigValue(db, chave);
  return (v === undefined || v === null ? padrao : String(v)) === '1';
}

/** D2: lista propria -> lista de Compras -> e-mails de Compras. O toggle de alertas NAO governa. */
async function destinatariosDaNota(alertService, db) {
  for (const chave of ['notificacoes_dest_recebimento', 'notificacoes_dest_compras', 'compras_notificar_emails']) {
    const lista = alertService.parseList(await alertService.getConfigValue(db, chave));
    if (lista.length) return lista;
  }
  return [];
}

/**
 * E-mail (ativo, nao vazio) de cada solicitante. A tabela `usuarios` e do core: no harness pode
 * nao existir — a consulta falhar vira "ninguem tem e-mail", e o aviso da nota sai mesmo assim.
 */
async function emailsDosUsuarios(db, ids) {
  const mapa = new Map();
  if (!ids.length) return mapa;
  try {
    const rows = await dbAll(db, `SELECT id, email FROM usuarios
      WHERE id IN (${ids.map(() => '?').join(',')})
        AND COALESCE(ativo, 1) = 1 AND email IS NOT NULL AND TRIM(email) <> ''`, ids);
    for (const r of rows) mapa.set(r.id, String(r.email).trim());
  } catch (e) {
    console.warn(`[recebimento] aviso de entrada: e-mail dos solicitantes indisponivel: ${e.message}`);
  }
  return mapa;
}

async function avisarEntradaConfirmada(db, user, recebimentoId) {
  const alertService = require('./alertService');
  const avisarNota = await chaveLigada(alertService, db, 'notificar_recebimento_entrada', '0');
  const avisarSolicitante = await chaveLigada(alertService, db, 'notificar_recebimento_solicitante', '1');
  if (!avisarNota && !avisarSolicitante) return { desligado: true };

  const rec = await dbGet(db, 'SELECT * FROM recebimentos_material_almoxarifado WHERE id = ?', [recebimentoId]);
  if (!rec) return { sem_entrada: true };

  // `QTD_DO_ITEM_SQL` e o espelho SQL de `quantidadeDoItem` (Etapa 70 T0 + Fase 5): o 0 conferido
  // nao entrou e nao aparece; o `''` LEGADO vale a esperada. So o que tem `entrada_estoque_em` (D6).
  const itens = await dbAll(db, `SELECT ri.id, ri.material_id,
      ${QTD_DO_ITEM_SQL} AS quantidade,
      COALESCE(ri.quantidade_em_inspecao, 0) AS em_inspecao,
      m.codigo, m.nome, m.unidade, m.proprietario_cliente_id, l.codigo AS localizacao,
      -- Etapa 219 (B1457; Fase 2 item 2): lote impedido so conta em material com controle de lote (B1371)
      CASE WHEN lt.id IS NOT NULL AND COALESCE(m.controle_lote, 0) = 1 AND ${predicadoLoteImpedidoSql('lt')} THEN 1 ELSE 0 END
        AS em_lote_impedido
    FROM recebimentos_material_itens_almoxarifado ri
    JOIN materiais_almoxarifado m ON m.id = ri.material_id
    LEFT JOIN localizacoes_almoxarifado l ON l.id = ri.localizacao_entrada_id
    LEFT JOIN lotes_almoxarifado lt ON lt.id = ri.lote_id
    WHERE ri.recebimento_id = ? AND ri.entrada_estoque_em IS NOT NULL
      AND ${QTD_DO_ITEM_SQL} > 0
    ORDER BY ri.id`, [recebimentoId]);
  if (!itens.length) return { sem_entrada: true };

  // Quanto entrou LIVRE de cada material (somado: o mesmo material em dois itens da nota).
  const livrePorMaterial = new Map();
  // Etapa 219 (B1457 b): o que entrou livre FORA de lote impedido — so isso pode virar "ha saldo livre para separar".
  const livreQueSaiPorMaterial = new Map();
  for (const it of itens) {
    if (it.em_inspecao > EPS) continue;
    livrePorMaterial.set(it.material_id, (livrePorMaterial.get(it.material_id) || 0) + Number(it.quantidade));
    if (Number(it.em_lote_impedido) !== 1) {
      livreQueSaiPorMaterial.set(it.material_id, (livreQueSaiPorMaterial.get(it.material_id) || 0) + Number(it.quantidade));
    }
  }
  const materiaisDaNota = [...new Set(itens.map((it) => it.material_id))];

  // Requisicoes com pendente (entrega - reservado do item) de material que entrou nesta nota.
  // Etapa 75 (Fase 5): o pendente e a `faltaDoItem` (a regua do MIOLO) com o hold ALHEIO a esta nota, nao
  // `(solicitada - separada) - hold`: o hold que sobra numa PARCIALMENTE_ATENDIDA cobre justamente o
  // separado na caixa, e a regua antiga o descontava duas vezes ("pendente 2; reservado 2" quando a
  // chegada tinha reservado 4 — o certo e 4/4).
  // Etapa 74 (T2, D7): o hold que ESTA nota criou (reservaChegadaService, `recebimento_id`) NAO desconta
  // o pendente — senao quem ganhou tudo na chegada ficava sem e-mail (Surpresa 1); os demais holds
  // descontam como antes. `reservado_nesta_nota`: o que a chegada desta nota reservou para o item (ATIVA
  // ou ja consumida; a liberada nao conta — a liberacao total guarda a quantidade so como historico).
  const marcasMat = materiaisDaNota.map(() => '?').join(',');
  const marcasSt = STATUS_QUE_ESPERAM.map(() => '?').join(',');
  const linhasReq = await dbAll(db, `SELECT r.id AS requisicao_id, r.numero, r.status, r.solicitante_id,
      r.solicitante_nome, r.modulo_origem, r.projeto_id, r.os_id, ir.material_id,
      ir.quantidade_solicitada, ir.quantidade_entregue, ir.quantidade_atendida,
      COALESCE((
        SELECT SUM(rs.quantidade - COALESCE(rs.quantidade_utilizada, 0))
        FROM reservas_material_almoxarifado rs
        WHERE rs.item_requisicao_id = ir.id AND rs.material_id = ir.material_id
          AND rs.status = 'ATIVA' AND rs.origem = 'REQUISICAO'
          AND COALESCE(rs.recebimento_id, 0) <> ?), 0) AS hold_alheio,
      COALESCE((
        SELECT SUM(rs.quantidade)
        FROM reservas_material_almoxarifado rs
        WHERE rs.item_requisicao_id = ir.id AND rs.material_id = ir.material_id
          AND rs.status IN ('ATIVA', 'CONSUMIDA') AND rs.recebimento_id = ?), 0) AS reservado_nesta_nota
    FROM itens_requisicao_almoxarifado ir
    JOIN requisicoes_almoxarifado r ON r.id = ir.requisicao_id
    WHERE COALESCE(r.ativo, 1) = 1 AND r.status IN (${marcasSt}) AND ir.material_id IN (${marcasMat})
    ORDER BY r.id, ir.id`, [Number(recebimentoId), Number(recebimentoId), ...STATUS_QUE_ESPERAM, ...materiaisDaNota]);

  // Agrupa por requisicao; `pendenteLivre` so com o material que entrou livre (o que avisa o solicitante).
  const porRequisicao = new Map();
  for (const l of linhasReq) {
    l.pendente = faltaDoItem(l, l.hold_alheio);
    if (!(Number(l.pendente) > EPS)) continue;
    if (!porRequisicao.has(l.requisicao_id)) {
      porRequisicao.set(l.requisicao_id, { ...l, pendentePorMaterial: new Map(), reservadoPorMaterial: new Map() });
    }
    const req = porRequisicao.get(l.requisicao_id);
    req.pendentePorMaterial.set(l.material_id, (req.pendentePorMaterial.get(l.material_id) || 0) + Number(l.pendente));
    req.reservadoPorMaterial.set(l.material_id,
      (req.reservadoPorMaterial.get(l.material_id) || 0) + Math.min(Number(l.reservado_nesta_nota) || 0, Number(l.pendente)));
  }
  const requisicoes = [...porRequisicao.values()];

  const appBase = alertService.resolveAppBaseUrl(await alertService.getConfigValue(db, alertService.APP_URL_CONFIG_KEY));
  const resultado = { nota: null, requisitantes: [] };

  if (avisarNota) {
    const aviso = montarAvisoNota({
      numero: rec.numero,
      nota_fiscal: rec.nota_fiscal,
      fornecedor_nome: rec.fornecedor_nome,
      fornecedor_cnpj: rec.fornecedor_cnpj,
      pedido_compra_numero: rec.pedido_compra_numero,
      data_hora: alertService.formatDateTimePtBr(),
      usuario: user?.nome || user?.email || `usuário #${user?.id}`,
      itens: itens.map((it) => ({
        codigo: it.codigo, nome: it.nome, quantidade: it.quantidade, unidade: it.unidade,
        localizacao: it.localizacao, retido: it.em_inspecao > EPS, em_lote_impedido: Number(it.em_lote_impedido) === 1,
      })),
      requisicoes: requisicoes.map((r) => ({ numero: r.numero, solicitante_nome: r.solicitante_nome })),
      link: `${appBase}/almoxarifado/recebimentos`,
    });
    resultado.nota = await notificationQueueService.enfileirar(db, {
      evento: EVENTO_NOTA,
      dedupe_chave: `recebimento-entrada-${recebimentoId}`,
      destinatarios: await destinatariosDaNota(alertService, db),
      assunto: aviso.assunto,
      corpo_texto: aviso.corpo_texto,
      corpo_html: html(aviso.linhas, alertService.escapeHtml),
      payload: {
        recebimento_id: Number(recebimentoId), numero: rec.numero, itens: itens.length,
        requisicoes: requisicoes.map((r) => r.requisicao_id),
      },
    });
  } else {
    resultado.nota = { enfileirada: false, motivo: 'DESLIGADO' };
  }

  if (avisarSolicitante) {
    // Etapa 74 (T2, D7 + Fase 2): a LINHA de um material so entra quando a chegada reservou dele para esta
    // requisicao OU ainda ha disponivel livre dele para separar — senao o e-mail prometeria material que
    // foi reservado para outra requisicao (o defeito medido na A2 da Fase 0). Sem linha, sem e-mail.
    const disponivelPorMaterial = new Map();
    for (const m of livrePorMaterial.keys()) {
      // eslint-disable-next-line no-await-in-loop
      // Etapa 219 (B1457 b): o livre que PODE SAIR (sem o lote impedido), a regua da aprovacao
      const row = await dbGet(db, `SELECT ${disponivelSql('ma')} - ${loteImpedidoSql('ma')} AS d FROM materiais_almoxarifado ma
        WHERE ma.id = ?`, [m]);
      disponivelPorMaterial.set(m, Number(row && row.d) || 0);
    }
    // Etapa 75 (Fase 5): nem a linha do material de cliente que a requisicao nao pode retirar (sem o projeto do
    // dono a entrega recusaria) — a MESMA regra com que o miolo da 74 a pulou. Antes ela recebia "Chegou
    // material" com L0 (havia livre) de um material que nunca poderia levar.
    const ownerRules = require('./ownerRules');
    const materialInfo = new Map(itens.map((it) => [it.material_id, it]));
    const donoRecusa = new Set();
    for (const r of requisicoes) {
      for (const m of r.pendentePorMaterial.keys()) {
        // eslint-disable-next-line no-await-in-loop
        if (!(await ownerRules.saidaPassaNaRegraDoDono(db, materialInfo.get(m), r.projeto_id, r.os_id))) donoRecusa.add(`${r.requisicao_id}|${m}`);
      }
    }
    const linhaAvisavel = (r, m) => livrePorMaterial.has(m)
      && !donoRecusa.has(`${r.requisicao_id}|${m}`)
      && ((r.reservadoPorMaterial.get(m) || 0) > EPS
        || ((livreQueSaiPorMaterial.get(m) || 0) > EPS && (disponivelPorMaterial.get(m) || 0) > EPS));
    const avisaveis = requisicoes.filter((r) => [...r.pendentePorMaterial.keys()].some((m) => linhaAvisavel(r, m)));
    const emails = await emailsDosUsuarios(db, [...new Set(avisaveis.map((r) => r.solicitante_id))]);
    for (const r of avisaveis) {
      const materiais = [...r.pendentePorMaterial.entries()]
        .filter(([m]) => linhaAvisavel(r, m))
        .map(([m, pendente]) => {
          const info = materialInfo.get(m);
          return {
            codigo: info.codigo, nome: info.nome, unidade: info.unidade, entrou: livrePorMaterial.get(m), pendente,
            reservado: r.reservadoPorMaterial.get(m) || 0,
          };
        });
      const aviso = montarAvisoRequisitante({
        numero_requisicao: r.numero,
        status: r.status,
        numero_recebimento: rec.numero,
        materiais,
        link: `${appBase}${caminhoRequisicoesDoModulo(r.modulo_origem)}`,
      });
      // eslint-disable-next-line no-await-in-loop
      const fila = await notificationQueueService.enfileirar(db, {
        evento: EVENTO_REQUISITANTE,
        dedupe_chave: `recebimento-entrada-${recebimentoId}-req-${r.requisicao_id}`,
        destinatarios: emails.has(r.solicitante_id) ? [emails.get(r.solicitante_id)] : [],
        assunto: aviso.assunto,
        corpo_texto: aviso.corpo_texto,
        corpo_html: html(aviso.linhas, alertService.escapeHtml),
        payload: { recebimento_id: Number(recebimentoId), requisicao_id: r.requisicao_id, numero_requisicao: r.numero },
      });
      resultado.requisitantes.push({ requisicao_id: r.requisicao_id, ...fila });
    }
  }

  return resultado;
}

/**
 * Etapa 75 (T3, D7/B389, RN-09) — avisa quem esperava de que o material saiu da inspeção (ou da NC). Chamada
 * pelo `aposLiberacaoSemFalhar` (reservaChegadaService) DEPOIS da reserva, com o resultado dela (o parcial,
 * se a reserva falhou no meio — Fase 2: o e-mail diz o que de fato ficou).
 *
 * Quem: requisição ativa em `STATUS_QUE_ESPERAM` (a lista da 70) com item do material; `reservado` = o que
 * ESTA liberação reservou para o item (do resultado, nunca do banco: outra liberação do mesmo material na
 * mesma nota não conta); `pendente = faltaDoItem(item, hold ATIVO do item − reservado)` — a régua do miolo
 * (Fase 5: era `(solicitada − separada) − (hold − reservado)`, que descontava duas vezes o separado na caixa
 * que o hold cobre — numa PARCIALMENTE_ATENDIDA o e-mail dizia "pendente 2; reservado 2" e o certo era 4/4) (a
 * reserva desta liberação NÃO desconta — senão quem ganhou tudo ficaria sem e-mail, a Surpresa 1 da 74);
 * entra se `pendente > 0` E (`reservado > 0` OU há disponível livre do material) — sem isso o e-mail
 * prometeria material reservado a outra requisição (o defeito A2 da 74).
 * Mesmo evento e mesma chave da 70; dedupe POR DOCUMENTO (`inspecao-liberada-<id>-req-<rid>` /
 * `nc-liberada-<id>-req-<rid>`): a chave da 70 (`recebimento-entrada-<rec>-req-<rid>`) engoliria a segunda
 * liberação da mesma nota (dois itens, ou inspeção + NC). Lança só em erro de banco — quem chama engole.
 * @returns {Promise<{requisitantes: Array<{requisicao_id, enfileirada, ...}>} | {desligado: true}>}
 */
async function avisarLiberacao(db, user, ctx, resultadoReserva) {
  const alertService = require('./alertService');
  if (!(await chaveLigada(alertService, db, 'notificar_recebimento_solicitante', '1'))) return { desligado: true };
  const resultado = { requisitantes: [] };
  const liberado = Number(ctx && ctx.quantidade) || 0;
  if (!(liberado > EPS) || !ctx.material_id) return resultado;
  // Etapa 229 (B1511): a liberacao cujo lote continua impedido nao liberou nada que possa sair — sem "Material liberado", mesmo com
  // livre de outra entrada no material. Quem espera e avisado quando o lote for liberado (Etapa 220, LOTE_LIBERADO).
  if (resultadoReserva && resultadoReserva.lote_impedido) return resultado;
  // Etapa 219 (B1457 c): `disponivel` aqui e o livre que PODE SAIR (sem o lote impedido) — so ele faz `haLivre`
  const mat = await dbGet(db, `SELECT ma.id, ma.codigo, ma.nome, ma.unidade, ma.proprietario_cliente_id,
      ${disponivelSql('ma')} - ${loteImpedidoSql('ma')} AS disponivel
    FROM materiais_almoxarifado ma WHERE ma.id = ?`, [ctx.material_id]);
  if (!mat) return resultado;
  const rec = ctx.recebimento_id
    ? await dbGet(db, 'SELECT numero FROM recebimentos_material_almoxarifado WHERE id = ?', [ctx.recebimento_id])
    : null;

  const reservadoPorItem = new Map();
  for (const r of (resultadoReserva && resultadoReserva.reservas) || []) {
    if (Number(r.material_id) !== Number(mat.id)) continue;
    reservadoPorItem.set(Number(r.item_id), (reservadoPorItem.get(Number(r.item_id)) || 0) + (Number(r.quantidade) || 0));
  }

  const marcasSt = STATUS_QUE_ESPERAM.map(() => '?').join(',');
  const linhasReq = await dbAll(db, `SELECT r.id AS requisicao_id, r.numero, r.status, r.solicitante_id, r.modulo_origem, r.projeto_id, r.os_id,
      ir.id AS item_id,
      ir.quantidade_solicitada, ir.quantidade_entregue, ir.quantidade_atendida,
      COALESCE((SELECT SUM(rs.quantidade - COALESCE(rs.quantidade_utilizada, 0))
        FROM reservas_material_almoxarifado rs
        WHERE rs.item_requisicao_id = ir.id AND rs.material_id = ir.material_id
          AND rs.status = 'ATIVA' AND rs.origem = 'REQUISICAO'), 0) AS hold
    FROM itens_requisicao_almoxarifado ir
    JOIN requisicoes_almoxarifado r ON r.id = ir.requisicao_id
    WHERE COALESCE(r.ativo, 1) = 1 AND r.status IN (${marcasSt}) AND ir.material_id = ?
    ORDER BY r.id, ir.id`, [...STATUS_QUE_ESPERAM, mat.id]);

  const porRequisicao = new Map();
  for (const l of linhasReq) {
    const reservado = reservadoPorItem.get(Number(l.item_id)) || 0;
    const pendente = faltaDoItem(l, Number(l.hold) - reservado);
    if (!(pendente > EPS)) continue;
    if (!porRequisicao.has(l.requisicao_id)) porRequisicao.set(l.requisicao_id, { ...l, pendente: 0, reservado: 0 });
    const req = porRequisicao.get(l.requisicao_id);
    req.pendente += pendente;
    req.reservado += Math.min(reservado, pendente);
  }
  const haLivre = Number(mat.disponivel) > EPS;
  // Etapa 75 (Fase 5): a requisicao que a regra do dono pulou no miolo (material de cliente sem o projeto do
  // dono — a entrega recusaria) nao e avisada: antes recebia "Material liberado para a sua requisicao" com L0.
  const ownerRules = require('./ownerRules');
  const avisaveis = [];
  for (const r of porRequisicao.values()) {
    if (!(r.reservado > EPS || haLivre)) continue;
    // eslint-disable-next-line no-await-in-loop
    if (!(await ownerRules.saidaPassaNaRegraDoDono(db, mat, r.projeto_id, r.os_id))) continue; // Etapa 176 (I3): com a OS
    avisaveis.push(r);
  }
  if (!avisaveis.length) return resultado;

  const emails = await emailsDosUsuarios(db, [...new Set(avisaveis.map((r) => r.solicitante_id))]);
  const appBase = alertService.resolveAppBaseUrl(await alertService.getConfigValue(db, alertService.APP_URL_CONFIG_KEY));
  // Etapa 220 (B1464): o lote pode ser bloqueado e liberado de novo — a chave e por LIBERACAO (`ctx.liberacao`), nao por documento
  const prefixo = ctx.origem === 'LOTE_LIBERADO' ? `lote-liberado-${ctx.documento_id}-${ctx.liberacao}`
    : (ctx.origem === 'NAO_CONFORMIDADE' ? 'nc-liberada' : 'inspecao-liberada');
  const chaveDoc = ctx.origem === 'LOTE_LIBERADO' ? prefixo : `${prefixo}-${ctx.documento_id}`;
  for (const r of avisaveis) {
    const aviso = montarAvisoLiberacao({
      origem: ctx.origem,
      documento_numero: ctx.documento_numero,
      numero_requisicao: r.numero,
      status: r.status,
      numero_recebimento: rec ? rec.numero : null,
      material: { codigo: mat.codigo, nome: mat.nome, unidade: mat.unidade, liberado, pendente: r.pendente, reservado: r.reservado },
      link: `${appBase}${caminhoRequisicoesDoModulo(r.modulo_origem)}`,
    });
    // eslint-disable-next-line no-await-in-loop
    const fila = await notificationQueueService.enfileirar(db, {
      evento: EVENTO_REQUISITANTE,
      dedupe_chave: `${chaveDoc}-req-${r.requisicao_id}`,
      destinatarios: emails.has(r.solicitante_id) ? [emails.get(r.solicitante_id)] : [],
      assunto: aviso.assunto,
      corpo_texto: aviso.corpo_texto,
      corpo_html: html(aviso.linhas, alertService.escapeHtml),
      payload: {
        recebimento_id: ctx.recebimento_id ? Number(ctx.recebimento_id) : null,
        requisicao_id: r.requisicao_id, numero_requisicao: r.numero,
        origem: ctx.origem, documento_id: ctx.documento_id,
      },
    });
    resultado.requisitantes.push({ requisicao_id: r.requisicao_id, ...fila });
  }
  return resultado;
}

module.exports = {
  avisarEntradaConfirmada,
  // Etapa 75 (T3): o aviso da liberação (inspeção / NC).
  avisarLiberacao,
  montarAvisoLiberacao,
  // Etapa 75 (Fase 5): a regua unica da falta do item (miolo da reserva e os dois avisos).
  faltaDoItem,
  montarAvisoNota,
  montarAvisoRequisitante,
  caminhoRequisicoesDoModulo,
  BASE_PATH_POR_MODULO,
  EVENTO_NOTA,
  EVENTO_REQUISITANTE,
  // Etapa 71, Fase 5: a NF relancavel (`receiptService.assertNotaNaoDuplicada`) usa a MESMA regua.
  QTD_DO_ITEM_SQL,
  // Etapa 74 (T2): as tres frases finais do aviso ao solicitante (L0 da 70, L1, L2).
  FRASE_SEM_RESERVA,
  FRASE_TUDO_RESERVADO,
  FRASE_PARTE_RESERVADA,
};
