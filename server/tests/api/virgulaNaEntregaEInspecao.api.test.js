/**
 * Etapa 301 (D (300) 1, B1705) — a recusa da entrega, o "Informe o lote", as frases da nao conformidade, a inspecao, a devolucao e o
 * recebimento escrevem a fracao com virgula, como a separacao ja escrevia (Etapa 300).
 *
 * O TEXTO passa pelo `numeroPtBr` do servidor (quantidadeDoMovimento.js, paridade em estornoDoAjusteParado RN-300.04): virgula na fracao,
 * ponto no milhar, ate seis casas. Nenhum campo numerico do JSON muda (o `sem_lote` do erro continua numero); o status e o mesmo.
 *
 * RN-301.01/.02 (entrega), RN-301.03 (Informe o lote), RN-301.04 (NC), RN-301.07 (recebimento), RN-301.08 (as recusas da 300 sem teste
 * proprio). A RN-301.01 pela rota, a .05 e a .06 ficam nos literais de quantidadeArredondadaRequisicao/quantidadeArredondadaServicos.
 *
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa301-virgula-na-entrega-inspecao-devolucao-e-recebimento.md
 * Executar: cd server && node tests/api/virgulaNaEntregaEInspecao.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const requisitionService = require('../../services/almoxarifado/requisitionService');
const stockService = require('../../services/almoxarifado/stockService');
const receiptService = require('../../services/almoxarifado/receiptService');
const scrapDisposalService = require('../../services/almoxarifado/scrapDisposalService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

const ADMIN = { id: 1, nome: 'Adm 301', role: 'admin', is_superadmin: 1, email: 'a301@t.com' };
const API = '/api/almoxarifado';

(async () => {
  console.log('\n=== Etapa 301: a virgula na entrega, na inspecao, na NC, na devolucao e no recebimento (D (300) 1) ===\n');
  const { app, db } = await createTestApp({ user: { ...ADMIN } });
  const post = (u, b = {}) => request(app).post(u).send(b);

  // ── RN-301.01/.02 — as partes da recusa da entrega (puras) ─────────────────────────────────────────────────────────────────
  await test('[RN-301.01] o disponivel negativo: "(0,5 PC bloqueados, 1,25 PC em inspeção)"', async () => {
    const s = requisitionService.sufixoDisponivelNegativo('M301', 'PC',
      { disponivel_material: -0.5, bloqueada: 0.5, em_inspecao: 1.25, em_terceiros: 0, reservado_para_item: 0 });
    assert.strictEqual(s, ' — o disponível de M301 está negativo (0,5 PC bloqueados, 1,25 PC em inspeção): nada dele sai pela entrega até '
      + 'liberar outra reserva deste material ou desbloquear');
  });

  await test('[RN-301.01] a inspecao que limita: "— 0,5 un em inspeção (lote L1 0,3, sem lote 0,2)"', async () => {
    const s = requisitionService.sufixoInspecaoNaEntrega('un', { disponivel_material: 1, em_inspecao: 0.5 }, 0.2, 0.7,
      [{ codigo: 'L1', q: 0.3 }]);
    assert.strictEqual(s, ' — 0,5 un em inspeção (lote L1 0,3, sem lote 0,2) só saem depois de decidida a inspeção');
  });

  await test('[RN-301.02] o lote impedido: "entregar 2,5 un — faltam 0,5 un … L2 (bloqueado, 0,5 un) … entregue 0,5 un a menos"', async () => {
    const s = requisitionService.fraseEntregaLoteImpedido('M301', 2.5, 'un', 0.5, [{ codigo: 'L2', status: 'BLOQUEADO', quantidade: 0.5 }]);
    assert.strictEqual(s, 'M301: não é possível entregar 2,5 un — faltam 0,5 un em lote que pode sair. Em lote impedido: L2 (bloqueado, 0,5 un). '
      + 'Libere o lote (mude o status ou libere o vencimento) ou entregue 0,5 un a menos.');
  });

  await test('[RN-301.02] a guarda de outra caixa: "entregar 2,5 un — faltam 0,5 un … entregue 0,5 un a menos"', async () => {
    const s = requisitionService.fraseEntregaGuardaDeOutra('M301', 2.5, 'un', 0.5, { lotes: ['L1'], reqs: ['R-1'] }, false);
    assert.strictEqual(s, 'M301: não é possível entregar 2,5 un — faltam 0,5 un em lote que pode sair. O resto do lote L1 está separado '
      + 'na caixa de R-1 ou em prateleira bloqueada ou sem endereço. Desbloqueie a prateleira ou transfira as peças para uma prateleira livre, '
      + 'ou entregue 0,5 un a menos.');
  });

  // ── RN-301.07 — o excedente do recebimento (as duas frases, puras; a da conferencia tambem pela rota em excedenteDaConferenciaDepoisDoAto)
  await test('[RN-301.07] "Quantidade recebida (2,5) maior que a esperada (2) no item #1234"; o id nao ganha ponto', async () => {
    assert.strictEqual(receiptService.mensagemExcedenteSemFlag(2.5, 2, 1234),
      'Quantidade recebida (2,5) maior que a esperada (2) no item #1234 — a autorização de excedente é de Compras ou do Administrador');
    assert.strictEqual(receiptService.mensagemAcimaDoSaldoDoPedido(1500.5, 0.5, 'C-1'),
      'Quantidade recebida (1.500,5) maior que o saldo do pedido (0,5) para o material C-1 — a autorização de excedente é de Compras ou do '
      + 'Administrador');
  });

  // ── RN-301.03 / .08 — pela rota, com lote ──────────────────────────────────────────────────────────────────────────────────
  const alm = await post(`${API}/almoxarifados`, { codigo: 'ALM301', nome: 'A301' });
  await post(`${API}/localizacoes`, { codigo: 'A301', descricao: 'A301', almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
  const A = await dbGet(db, "SELECT id FROM localizacoes_almoxarifado WHERE codigo = 'A301'");
  let seq = 0;
  const material = async (lote) => {
    const c = `VR301-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, controle_lote,
      controle_serie, permite_saldo_negativo, localizacao_padrao_id, custo_unitario) VALUES (?,?,'UN',0,1,?,0,0,?,1)`, [c, c, lote ? 1 : 0, A.id])).lastID;
    return { id, codigo: c };
  };
  const entrar = async (m, q, lote) => {
    const e = await post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA', quantidade: q, motivo: 't301',
      justificativa: 't301', localizacao_destino_id: A.id, ...(lote ? { lote } : {}) });
    assert.strictEqual(e.status, 201, `premissa: entrada ${JSON.stringify(e.body)}`);
  };
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const bloquear = (m, q, lote) => post(`${API}/materiais/${m.id}/bloquear`, { quantidade: q, justificativa: 'teste da etapa 301',
    ...(lote ? { lote_id: lote } : {}) });

  await test('[RN-301.03] "Informe o lote: só 0,5 UN bloqueado(s) sem lote — o resto está em lote (L1: 1,5)"; sem_lote numero', async () => {
    const m = await material(true);
    await entrar(m, 3, 'L1');
    const L1 = await loteId(m, 'L1');
    assert.strictEqual((await bloquear(m, 1.5, L1)).status, 200, 'premissa: bloqueio do L1');
    assert.strictEqual((await bloquear(m, 0.5)).status, 200, 'premissa: bloqueio sem lote');
    const r = await post(`${API}/materiais/${m.id}/desbloquear`, { quantidade: 1, justificativa: 'teste da etapa 301' });
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'Informe o lote: só 0,5 UN bloqueado(s) sem lote — o resto está em lote (L1: 1,5)');
    // O motor: o campo numerico do erro continua numero (a NC monta a frase dela com ele).
    await assert.rejects(() => stockService.registrarMovimentacao(db, { ...ADMIN }, { material_id: m.id, tipo: 'DESBLOQUEIO', quantidade: 1,
      motivo: 't301', justificativa: 't301' }), (e) => e.sem_lote === 0.5 && e.lotes_texto === 'L1: 1,5');
  });

  await test('[RN-301.04] a frase do sucateamento pela NC: "só 0,5 UN … a reprovação tem 1,5 UN … (… em lote: L1: 1,5)"', async () => {
    const m = await material(true);
    await entrar(m, 3, 'L1');
    assert.strictEqual((await bloquear(m, 1.5, await loteId(m, 'L1'))).status, 200, 'premissa: bloqueio do L1');
    assert.strictEqual((await bloquear(m, 0.5)).status, 200, 'premissa: bloqueio sem lote');
    const s = await scrapDisposalService.recusaDoSemLote(db, m.id, 1.5, null, 'SOLICITAR');
    assert.strictEqual(s, 'Não é possível sucatear pela não conformidade: só 0,5 UN do bloqueado está sem lote e a reprovação tem 1,5 UN — '
      + 'parte dela pode já ter sido liberada pelo Desbloquear (o resto do bloqueado está em lote: L1: 1,5). Bloqueie de novo, sem lote, o '
      + 'que falta e solicite outra vez, ou cancele a não conformidade');
  });

  await test('[RN-301.08] lote ao bloquear: "Saldo livre do lote L1 insuficiente para bloquear: 1,5 UN"', async () => {
    const m = await material(true);
    await entrar(m, 1.5, 'L1');
    await entrar(m, 3, 'L2');
    const r = await bloquear(m, 2, await loteId(m, 'L1'));
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'Saldo livre do lote L1 insuficiente para bloquear: 1,5 UN');
  });

  await test('[RN-301.08] inspecao: "Quantidade em inspeção insuficiente: 0,5"', async () => {
    const m = await material(false);
    await entrar(m, 3);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_em_inspecao = 0.5 WHERE id = ?', [m.id]);
    await assert.rejects(() => stockService.registrarMovimentacao(db, { ...ADMIN }, { material_id: m.id, tipo: 'LIBERACAO_INSPECAO',
      quantidade: 1, motivo: 't301', justificativa: 't301' }), (e) => {
      assert.strictEqual(e.message, 'Quantidade em inspeção insuficiente: 0,5');
      return true;
    });
  });

  await test('[RN-301.08] terceiro: "Saldo disponível insuficiente para enviar ao terceiro: 2,5 UN"', async () => {
    const m = await material(false);
    await entrar(m, 2.5);
    await assert.rejects(() => stockService.registrarMovimentacao(db, { ...ADMIN }, { material_id: m.id, tipo: 'REMESSA_TERCEIRO',
      quantidade: 3, motivo: 't301', justificativa: 't301' }), (e) => {
      assert.strictEqual(e.message, 'Saldo disponível insuficiente para enviar ao terceiro: 2,5 UN');
      return true;
    });
  });

  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
