/**
 * Etapa 333 (RN-PC.18, 2a parte; RN-333.10 a .18) — o AJUSTE DA SEPARACAO: o Almoxarifado passa quantidade da reserva que a chegada de
 * um item de pedido dividido criou (a da OS ou a do departamento — Etapas 171/332) para outro destino do MESMO item (outra OS ou
 * departamento da divisao) ou para o estoque. Decisao do Andre (12/12/2026): "o almoxarifado pode ajustar a separacao na mao".
 *
 * Motor: libera a quantidade da origem e cria a do destino com a MESMA marca da nota, tudo dentro de `naTravaDoMaterial` — quem reserva
 * le o livre sob a trava (CLAUDE.md, "Trava por material"): fora dela a aprovacao de outra requisicao levava o que a origem soltou antes
 * de o destino nascer (RN-333.18). A parte gravada de cada item por destino (`recebimento_itens_destinos_almoxarifado`, Etapa 332)
 * acompanha o ajuste (-q na origem, +q no destino): o estorno da nota solta a reserva nova e a nota seguinte repoe o destino que cedeu
 * (RN-333.14). Para o estoque: so libera, sem distribuir (como "Liberar", D2 da Etapa 76) e sem mexer na parte (RN-333.15).
 */
const { dbGet, dbAll, dbRun } = require('./db');
const stockService = require('./stockService');
const trava = require('./travaPorMaterial');
const reservaDaOs = require('./reservaDaOs');
const reservaDoSetor = require('./reservaDoSetor');
const { registrarAuditoriaDoAto } = require('./audit');
const { numeroPtBr } = require('./quantidadeDoMovimento');
const Q = require('./quantidade');
const caixaSql = require('./caixaSql');
const { estornoConcluidoSql } = require('./devolucaoViva'); // Fase 5 (achado 2): o item da nota com a entrada estornada nao conta

const EPS = 1e-9;
const num = (v) => Number(v) || 0;
const erro = (status, message) => Object.assign(new Error(message), { status });

/** As literais do contrato (plano da Etapa 333, "Contratos congelados"). */
const MSG = {
  naoDaNota: (id) => `A reserva ${id} não veio de uma nota de compra para uma OS ou departamento — use Transferir ou Liberar.`,
  inativa: (id, status) => `A reserva ${id} não está mais ativa (${status}) — atualize a lista.`,
  motivo: 'Informe o motivo do ajuste.',
  quantidade: 'Informe a quantidade a passar (maior que zero).',
  acima: (q, saldo) => `A quantidade (${numeroPtBr(q)}) é maior que a reservada nesta reserva (${numeroPtBr(saldo)}).`,
  mesmo: (id, rotulo) => `A reserva ${id} já é ${rotulo} — escolha outro destino.`,
  foraDaDivisao: 'O destino escolhido não é um dos destinos deste item no pedido de compra — escolha uma OS ou um departamento da '
    + 'divisão, ou o estoque.',
  osEncerrada: (numero, status) => `A OS ${numero} está encerrada (${status}) — não recebe mais reserva.`,
  setorDesativado: (nome) => `O departamento ${nome} está desativado — não recebe mais reserva.`,
  materialDeCliente: (codigo) => `O material ${codigo} é de cliente — não pode ficar reservado para um departamento.`,
  // Fase 2 (A1): com o livre de caixa negativo, a reserva do destino nao caberia — e nem a origem voltaria.
  livreNegativo: (codigo, livre) => `O livre do material ${codigo} está negativo (${numeroPtBr(livre)}): há mais material separado para `
    + 'requisições do que livre — entregue ou devolva o separado antes de ajustar.',
  // Fase 2 (A3): o teto da parte gravada — so passa o que veio de itens que tem o destino na divisao.
  acimaDaParte: (maximo, rotulo) => `Só ${numeroPtBr(maximo)} desta reserva veio de itens que têm ${rotulo} na divisão do pedido — passe no `
    + `máximo ${numeroPtBr(maximo)}.`,
};

/** A reserva da chegada para OS ou departamento (RN-333.11): MANUAL, com a marca da nota e um destino. */
const daChegada = (r) => !!r && r.origem === 'MANUAL' && r.recebimento_id != null && (r.os_id != null || r.setor_destino != null);
const origemDa = (r) => (r.setor_destino != null
  ? { tipo: 'setor', setor: r.setor_destino, os_id: null, numero_os: null }
  : { tipo: 'os', os_id: Number(r.os_id), numero_os: r.os_referencia || `#${r.os_id}`, setor: null });
/** A chave de um destino na parte gravada (a mesma do estorno: o nome exato do departamento, o id da OS). */
const chaveDaParte = (tipo, osId, setor) => (tipo === 'setor' ? `s:${setor}` : (tipo === 'os' ? `o:${Number(osId)}` : null));
const rotuloDa = (d) => (d.tipo === 'setor' ? `do departamento ${d.setor}` : `da OS ${d.numero_os}`);
const rotuloPara = (d) => (d.tipo === 'setor' ? `o departamento ${d.setor}` : (d.tipo === 'os' ? `a OS ${d.numero_os}` : 'o estoque'));

/**
 * Os itens da nota (mesmo material) cuja parte gravada tem a chave da ORIGEM, com a cota da origem em cada um e os destinos `os`/`setor`
 * da linha do pedido de cada item (RN-333.12). Lido sob a trava no ajuste; sem trava na consulta da tela.
 */
async function itensDaOrigem(db, reserva) {
  const origem = origemDa(reserva);
  const kOrigem = chaveDaParte(origem.tipo, origem.os_id, origem.setor);
  // Fase 5 (achado 2): o item cuja entrada ja foi estornada nao conta — a parte dele nao vale mais (a nota seguinte e o estorno do
  // outro item a ignoram), e mover -q/+q nele deixava o estorno do item vivo recusado.
  const itens = await dbAll(db, `SELECT ri.id, ri.pedido_item_id FROM recebimentos_material_itens_almoxarifado ri
    LEFT JOIN movimentacoes_almoxarifado mv ON mv.id = ri.movimentacao_entrada_id
    WHERE ri.recebimento_id = ? AND ri.material_id = ? AND (mv.id IS NULL OR NOT ${estornoConcluidoSql('mv')})
    ORDER BY ri.id`, [reserva.recebimento_id, reserva.material_id]);
  const out = [];
  for (const it of itens) {
    // eslint-disable-next-line no-await-in-loop
    const partes = await dbAll(db, `SELECT destino_id, tipo, os_id, setor, quantidade FROM recebimento_itens_destinos_almoxarifado
      WHERE recebimento_item_id = ?`, [it.id]);
    let cota = 0;
    let destinoIdOrigem = null;
    for (const p of partes) {
      if (chaveDaParte(p.tipo, p.os_id, p.setor) !== kOrigem) continue; // eslint-disable-line no-continue
      cota += num(p.quantidade);
      if (destinoIdOrigem == null && p.destino_id != null) destinoIdOrigem = Number(p.destino_id);
    }
    if (!(cota > EPS) || it.pedido_item_id == null) continue; // eslint-disable-line no-continue
    // eslint-disable-next-line no-await-in-loop
    const destinos = await dbAll(db, `SELECT id, tipo, os_id, os_numero, setor FROM itens_pedido_compra_destinos
      WHERE item_id = ? AND tipo IN ('os', 'setor') ORDER BY CASE tipo WHEN 'os' THEN 0 ELSE 1 END, ordem, id`, [it.pedido_item_id]);
    out.push({ id: Number(it.id), cota: Q.qtd(cota), destinoIdOrigem, destinos });
  }
  return { origem, kOrigem, itens: out };
}

/** Os destinos possiveis (sem a origem), um por chave, na ordem OS -> departamento. */
function destinosPossiveis(ctx) {
  const vistos = new Map();
  for (const it of ctx.itens) {
    for (const d of it.destinos) {
      const k = chaveDaParte(d.tipo, d.os_id, d.setor);
      if (!k || k === ctx.kOrigem || vistos.has(k)) continue; // eslint-disable-line no-continue
      vistos.set(k, { tipo: d.tipo, os_id: d.os_id != null ? Number(d.os_id) : null, numero_os: d.os_numero || null, setor: d.setor || null });
    }
  }
  return [...vistos.values()];
}

/** O destino OS: aberto? (RN-333.16) `{ ok, numero_os, status }` — numero ao vivo; sumida = 'excluída'. */
async function estadoDaOs(db, osId, numeroFoto) {
  let os = null;
  try {
    os = await dbGet(db, 'SELECT id, numero_os, status FROM ordens_servico WHERE id = ?', [osId]);
  } catch (e) {
    if (!/no such table/i.test(String(e && e.message))) throw e;
  }
  // eslint-disable-next-line global-require
  const { osFechada } = require('../compras/pedidoCompraService');
  const numero = (os && os.numero_os) || numeroFoto || `#${osId}`;
  if (!os) return { ok: false, numero_os: numero, status: 'excluída' };
  return { ok: !osFechada(os.status), numero_os: numero, status: os.status };
}

/** Por que o destino nao recebe a reserva agora (as literais 8, 9, 10), ou null. */
async function recusaDoDestino(db, material, d) {
  if (d.tipo === 'os') {
    const est = await estadoDaOs(db, d.os_id, d.numero_os);
    d.numero_os = est.numero_os;
    if (!est.ok) return MSG.osEncerrada(est.numero_os, est.status);
    // eslint-disable-next-line global-require
    const problemas = await require('./ownerRules').problemasDoDonoComOs(db,
      [{ codigo: material.codigo, proprietario_cliente_id: material.proprietario_cliente_id }], d.os_id);
    return problemas.length ? problemas.join('; ') : null;
  }
  if (d.tipo === 'setor') {
    if (!(await reservaDoSetor.setorAtivo(db, d.setor))) return MSG.setorDesativado(d.setor);
    // eslint-disable-next-line global-require
    if (!(await require('./ownerRules').saidaPassaNaRegraDoDono(db, material, null, null))) return MSG.materialDeCliente(material.codigo);
  }
  return null;
}

async function lerReserva(db, reservaId) {
  const r = await dbGet(db, 'SELECT * FROM reservas_material_almoxarifado WHERE id = ?', [reservaId]);
  if (!r) throw erro(404, 'Reserva não encontrada');
  if (!daChegada(r)) throw erro(400, MSG.naoDaNota(r.id));
  return r;
}
const saldoDa = (r) => Q.qtd(num(r.quantidade) - num(r.quantidade_utilizada));

/** `GET /reservas/:id/destinos-do-ajuste` — so leitura, sem trava (o ajuste rele e confere tudo dentro dela). */
async function destinosDoAjuste(db, reservaId) {
  const r = await lerReserva(db, reservaId);
  if (r.status !== 'ATIVA') throw erro(400, MSG.inativa(r.id, r.status));
  const material = await dbGet(db, 'SELECT id, codigo, proprietario_cliente_id FROM materiais_almoxarifado WHERE id = ?', [r.material_id]);
  const ctx = await itensDaOrigem(db, r);
  const destinos = [];
  for (const d of destinosPossiveis(ctx)) {
    // eslint-disable-next-line no-await-in-loop
    const motivo = await recusaDoDestino(db, material || {}, d);
    destinos.push({ ...d, disponivel: !motivo, ...(motivo ? { motivo } : {}) });
  }
  destinos.push({ tipo: 'estoque', disponivel: true });
  const origem = origemDa(r);
  if (origem.tipo === 'os') origem.numero_os = (await estadoDaOs(db, origem.os_id, origem.numero_os)).numero_os;
  return { reserva_id: Number(r.id), material_id: Number(r.material_id), saldo: saldoDa(r), origem, destinos };
}

/** Gancho do teste de corrida (RN-333.18): chamado pelo objeto do modulo DENTRO da secao, depois de liberar a origem. */
async function depoisDeLiberarAOrigem() { /* nada */ }

/** Recria a origem (o destino nao nasceu): reserva da OS ou do departamento, mesma nota, sem prazo. Nunca lanca. */
function recriarOrigem(db, user, r, origem, q) {
  const base = { material_id: r.material_id, quantidade: q, recebimento_id: r.recebimento_id };
  return origem.tipo === 'setor'
    ? reservaDoSetor.recriarReservaDoSetor(db, user, { ...base, setor_destino: origem.setor }, 'devolvida: o ajuste da separação não aconteceu')
    : reservaDaOs.recriarReservaDaOs(db, user, { ...base, os_id: origem.os_id, numero_os: origem.numero_os },
      'devolvida: o ajuste da separação não aconteceu');
}

/**
 * Fase 5 (achado 1): o ajuste que falha depois de a fila do destino levar algo desfaz tambem o que a fila levou — senao a tela
 * dizia "nada mudou" e a origem perdia o que foi para a requisicao (de uma OS que acabou de encerrar), sem auditoria e sem a parte
 * acompanhar. Devolve quanto foi desfeito (o que voltou ao livre e pode voltar para a origem). Nunca lanca.
 */
async function desfazerFila(db, user, fila) {
  let desfeito = 0;
  for (const x of fila) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await stockService.liberarReserva(db, user, x.reserva_id, null, {
        statusFinal: 'LIBERADA',
        motivo: 'Desfeita: o ajuste da separação não aconteceu',
        motivoMovimentacao: 'Ajuste da separação desfeito',
      });
      desfeito += num(x.quantidade);
    } catch (e) {
      console.warn(`[almoxarifado-ajuste-separacao] nao desfez a reserva ${x.reserva_id} da fila do destino: ${e.message}`);
    }
  }
  return Q.qtd(desfeito);
}

/** RN-333.14 — a parte gravada acompanha: -q na chave da origem, +q na do destino, nos itens que tem a origem (pela cota de cada um). */
async function moverAParte(db, ctx, para, q) {
  let resta = q;
  for (const it of ctx.itens) {
    if (resta <= EPS) break;
    const d = it.destinos.find((x) => chaveDaParte(x.tipo, x.os_id, x.setor) === chaveDaParte(para.tipo, para.os_id, para.setor));
    if (!d) continue; // eslint-disable-line no-continue
    const p = Q.qtd(Math.min(resta, it.cota));
    if (!(p > EPS)) continue; // eslint-disable-line no-continue
    const o = ctx.origem;
    // eslint-disable-next-line no-await-in-loop
    await dbRun(db, `INSERT INTO recebimento_itens_destinos_almoxarifado (recebimento_item_id, destino_id, tipo, os_id, setor, quantidade)
      VALUES (?, ?, ?, ?, ?, ?)`, [it.id, it.destinoIdOrigem, o.tipo, o.tipo === 'os' ? o.os_id : null, o.tipo === 'setor' ? o.setor : null, -p]);
    // eslint-disable-next-line no-await-in-loop
    await dbRun(db, `INSERT INTO recebimento_itens_destinos_almoxarifado (recebimento_item_id, destino_id, tipo, os_id, setor, quantidade)
      VALUES (?, ?, ?, ?, ?, ?)`, [it.id, Number(d.id), d.tipo, d.tipo === 'os' ? Number(d.os_id) : null, d.tipo === 'setor' ? d.setor : null, p]);
    resta = Q.qtd(resta - p);
  }
  if (resta > EPS) console.warn(`[almoxarifado-ajuste-separacao] a parte gravada nao tinha cota para ${resta} do ajuste`);
}

/**
 * `POST /reservas/:id/ajustar-destino` — `{ quantidade, para: { tipo, os_id?, setor? }, motivo }`. As conferencias de estado (status,
 * saldo, destino aberto/ativo, dono) moram DENTRO da secao da trava do material (relidas); as de forma vem antes.
 */
async function ajustarDestino(db, user, reservaId, body = {}) {
  const r0 = await lerReserva(db, reservaId);
  const motivo = String(body.motivo == null ? '' : body.motivo).trim();
  if (!motivo) throw erro(400, MSG.motivo);
  const q = Q.qtd(Number(body.quantidade));
  if (!Number.isFinite(Number(body.quantidade)) || !(q > 0)) throw erro(400, MSG.quantidade);
  const paraCorpo = body.para || {};
  const tipo = String(paraCorpo.tipo || '');
  if (!['os', 'setor', 'estoque'].includes(tipo)) throw erro(400, MSG.foraDaDivisao);
  // eslint-disable-next-line global-require
  const rcs = require('./reservaChegadaService');
  const pendencia = rcs.novaPendencia();
  try {
    return await trava.naTravaDoMaterial(r0.material_id,
      () => module.exports.ajustarSobTrava(db, user, reservaId, { motivo, q, tipo, paraCorpo, pendencia }));
  } finally {
    // RN-333.21: o recalculo das requisicoes que a fila do destino tocou roda DEPOIS de soltar a trava (ela nao e reentrante)
    await rcs.concluirPendencia(db, user, pendencia);
  }
}

/** Fase 2 (A7): o dono da origem pode solta-la sem a trava (a OS que encerra, Liberar) — a recusa do motor vira a literal do contrato. */
async function liberarAOrigem(db, user, r, q, saldo, opcoes) {
  try {
    await stockService.liberarReserva(db, user, r.id, q >= saldo - EPS ? null : q, opcoes);
  } catch (e) {
    const agora = await dbGet(db, 'SELECT * FROM reservas_material_almoxarifado WHERE id = ?', [r.id]).catch(() => null);
    if (agora && agora.status !== 'ATIVA') throw erro(400, MSG.inativa(r.id, agora.status));
    if (agora && q > saldoDa(agora) + EPS) throw erro(400, MSG.acima(q, saldoDa(agora)));
    throw e;
  }
}

/** O corpo do ajuste, DENTRO da secao da trava do material (`naTravaDoMaterial`; nunca aninha outra trava). */
async function ajustarSobTrava(db, user, reservaId, { motivo, q, tipo, paraCorpo, pendencia }) {
  const r = await lerReserva(db, reservaId);
  if (r.status !== 'ATIVA') throw erro(400, MSG.inativa(r.id, r.status));
  const saldo = saldoDa(r);
  if (q > saldo + EPS) throw erro(400, MSG.acima(q, saldo));
  const origem = origemDa(r);
  if (origem.tipo === 'os') origem.numero_os = (await estadoDaOs(db, origem.os_id, origem.numero_os)).numero_os;

  let para = { tipo: 'estoque' };
  let ctx = null;
  if (tipo !== 'estoque') {
    const mesmo = tipo === 'os'
      ? origem.tipo === 'os' && Number(paraCorpo.os_id) === origem.os_id
      : origem.tipo === 'setor' && reservaDoSetor.chaveDoSetor(paraCorpo.setor) === reservaDoSetor.chaveDoSetor(origem.setor);
    if (mesmo) throw erro(400, MSG.mesmo(r.id, rotuloDa(origem)));
    ctx = await itensDaOrigem(db, r);
    const kPara = (d) => chaveDaParte(d.tipo, d.os_id, d.setor);
    const achado = destinosPossiveis(ctx).find((d) => (tipo === 'os'
      ? d.tipo === 'os' && d.os_id === Number(paraCorpo.os_id)
      : d.tipo === 'setor' && !!reservaDoSetor.chaveDoSetor(paraCorpo.setor)
        && reservaDoSetor.chaveDoSetor(d.setor) === reservaDoSetor.chaveDoSetor(paraCorpo.setor)));
    if (!achado) throw erro(400, MSG.foraDaDivisao);
    para = achado;
    const material = await dbGet(db, `SELECT id, codigo, proprietario_cliente_id, ${caixaSql.livreDeCaixaSql()} AS livre
      FROM materiais_almoxarifado WHERE id = ?`, [r.material_id]);
    const recusa = await recusaDoDestino(db, material || {}, para);
    if (recusa) throw erro(400, recusa);
    // Fase 2 (A3): so passa o que veio de itens cuja linha do pedido tem o destino (a parte acompanha item a item).
    const maximo = Q.qtd(ctx.itens.filter((it) => it.destinos.some((d) => kPara(d) === kPara(para))).reduce((s, it) => s + it.cota, 0));
    if (q > maximo + EPS) throw erro(400, MSG.acimaDaParte(maximo, rotuloPara(para)));
    // Fase 2 (A1): o destino cabe se o livre de caixa de agora nao for negativo (soltar q e criar q nao muda o livre).
    if (num(material && material.livre) < -1e-6) throw erro(400, MSG.livreNegativo(material.codigo, Q.qtd(num(material.livre))));
  }

  const opcoesMov = `Ajuste da separação: reserva ${rotuloDa(origem)} para ${rotuloPara(para)}`;
  await liberarAOrigem(db, user, r, q, saldo, {
    statusFinal: 'LIBERADA',
    motivo: `Ajuste da separação: ${numeroPtBr(q)} para ${rotuloPara(para)} — ${motivo}`,
    motivoMovimentacao: opcoesMov,
  });
  await module.exports.depoisDeLiberarAOrigem({ reservaId: Number(r.id), materialId: Number(r.material_id), quantidade: q, para });

  let nova = null;
  let fila = [];
  if (para.tipo !== 'estoque') {
    const rec = await dbGet(db, 'SELECT numero FROM recebimentos_material_almoxarifado WHERE id = ?', [r.recebimento_id]);
    let usado = 0;
    try {
      // RN-333.21 (Fase 2, A2): a fila do destino (as requisicoes dele que ja esperavam) leva primeiro, como na chegada.
      // eslint-disable-next-line global-require
      const d = await require('./reservaChegadaService').distribuirAjusteParaDestinoSobTrava(db, user, {
        materialId: Number(r.material_id), teto: q, destino: para, recebimentoId: r.recebimento_id,
        recNumero: rec ? rec.numero : String(r.recebimento_id), pendencia,
      });
      usado = d.usado;
      fila = d.reservas.map((x) => ({ requisicao_id: x.requisicao_id, reserva_id: x.reserva_id, quantidade: x.quantidade }));
    } catch (e) {
      console.warn(`[almoxarifado-ajuste-separacao] a fila do destino falhou no ajuste da reserva ${r.id}: ${e.message}`);
    }
    // Fase 5 (achado 1): a OS do destino encerrou depois da conferencia — a fila dela nao fica com nada; tudo volta para a origem.
    if (para.tipo === 'os' && usado > EPS && !(await estadoDaOs(db, para.os_id, para.numero_os)).ok) {
      await recriarOrigem(db, user, r, origem, Q.qtd(q - usado + await desfazerFila(db, user, fila)));
      const est = await estadoDaOs(db, para.os_id, para.numero_os);
      throw erro(400, MSG.osEncerrada(est.numero_os, est.status));
    }
    const resto = Q.qtd(q - usado);
    if (resto > EPS) {
      const obs = `ajuste da separação (reserva ${r.id}): ${motivo}`;
      const opcoes = { sistema: true, recebimento_id: r.recebimento_id, semExpiracao: true, motivo: opcoesMov };
      try {
        const criada = para.tipo === 'os'
          ? await stockService.criarReservaSemTrava(db, user, { material_id: r.material_id, quantidade: resto, os_id: para.os_id,
            os_referencia: para.numero_os, observacoes: `${reservaDaOs.motivoReservaDaOs(para.numero_os)} — ${obs}` }, opcoes)
          : await stockService.criarReservaSemTrava(db, user, { material_id: r.material_id, quantidade: resto,
            observacoes: `${reservaDoSetor.motivoReservaDoSetor(para.setor)} — ${obs}` }, { ...opcoes, setor_destino: para.setor });
        nova = { id: Number(criada.id), quantidade: resto, tipo: para.tipo,
          ...(para.tipo === 'os' ? { os_id: para.os_id, numero_os: para.numero_os } : { setor_destino: para.setor }) };
      } catch (e) {
        // RN-333.16 (+ Fase 5, achado 1): o que a fila levou tambem e desfeito, e tudo volta para a origem.
        await recriarOrigem(db, user, r, origem, Q.qtd(resto + await desfazerFila(db, user, fila)));
        throw e;
      }
      // RN-333.16: a OS fechou entre a conferencia e a criacao (o encerramento nao pega a trava) -> a nova sai solta; o resto volta.
      if (para.tipo === 'os' && await reservaDaOs.soltarSeOsFechou(db, user, nova.id, para.os_id, para.numero_os)) {
        await recriarOrigem(db, user, r, origem, Q.qtd(resto + await desfazerFila(db, user, fila)));
        const est = await estadoDaOs(db, para.os_id, para.numero_os);
        throw erro(400, MSG.osEncerrada(est.numero_os, est.status));
      }
    }
    try {
      await moverAParte(db, ctx, para, q);
    } catch (e) {
      console.warn(`[almoxarifado-ajuste-separacao] a parte gravada nao acompanhou o ajuste da reserva ${r.id}: ${e.message}`);
    }
  }

  // RN-333.17: o ajuste ja aconteceu — a auditoria que falha so avisa.
  await registrarAuditoriaDoAto(db, {
    entidade: 'reserva',
    entidade_id: Number(r.id),
    acao: 'AJUSTE_DESTINO',
    usuario_id: user && user.id,
    usuario_nome: user && (user.nome || user.email),
    dados_anteriores: { destino: origem, saldo },
    dados_novos: { destino: para, quantidade: q, reserva_nova_id: nova ? nova.id : null, fila },
    justificativa: motivo,
  });

  const depois = await dbGet(db, 'SELECT * FROM reservas_material_almoxarifado WHERE id = ?', [r.id]);
  return {
    success: true,
    // Fase 5 (achado 3): a reserva que saiu inteira responde saldo 0 (a coluna guarda o ultimo saldo).
    reserva_origem: { id: Number(r.id), saldo: depois.status === 'ATIVA' ? saldoDa(depois) : 0, status: depois.status },
    reserva_nova: nova,
    fila,
    quantidade: q,
    para,
  };
}

module.exports = { MSG, destinosDoAjuste, ajustarDestino, ajustarSobTrava, depoisDeLiberarAOrigem };
