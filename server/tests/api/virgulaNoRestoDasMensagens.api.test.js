/**
 * Etapa 302 (D (301) 1 e 2, B1706) — o resto das mensagens do almoxarifado escreve a fracao com virgula: as frases da separacao e da
 * entrega por prateleira e por lote (o `r6` local), o material critico, a devolucao a prateleira, as demais recusas do estoque (ajuste,
 * lote, saida da prateleira, terceiro, reserva, estornos), da NC, do material e das series, e os avisos por e-mail.
 *
 * O TEXTO passa pelo `numeroPtBr` do servidor (quantidadeDoMovimento.js, Etapa 300): virgula na fracao, ponto no milhar, ate seis casas.
 * Nenhum campo numerico do JSON muda; status e codigos tambem nao. Os numeros de documento (ids, "R-1") nao passam pela funcao.
 *
 * RN-302.01 (separacao/entrega), RN-302.02 (recusas do estoque), RN-302.03 (avisos por e-mail), RN-302.04 (o que nao muda).
 *
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa302-virgula-no-resto-das-mensagens.md
 * Executar: cd server && node tests/api/virgulaNoRestoDasMensagens.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const requisitionService = require('../../services/almoxarifado/requisitionService');
const stockService = require('../../services/almoxarifado/stockService');
const materialService = require('../../services/almoxarifado/materialService');
const alertService = require('../../services/almoxarifado/alertService');
const { ALERT_REGISTRY } = require('../../services/almoxarifado/alertRegistry');
const receiptNotificationService = require('../../services/almoxarifado/receiptNotificationService');
const requisitionNotificationService = require('../../services/almoxarifado/requisitionNotificationService');
const requisitionPurchaseNotifyService = require('../../services/almoxarifado/requisitionPurchaseNotifyService');
const requisitionReminderService = require('../../services/almoxarifado/requisitionReminderService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

const ADMIN = { id: 1, nome: 'Adm 302', role: 'admin', is_superadmin: 1, email: 'a302@t.com' };
const API = '/api/almoxarifado';
const alerta = (chave) => ALERT_REGISTRY.find((a) => a.chave === chave);

(async () => {
  console.log('\n=== Etapa 302: a virgula no resto das mensagens do almoxarifado (D (301) 1 e 2) ===\n');
  const { app, db } = await createTestApp({ user: { ...ADMIN } });
  const post = (u, b = {}) => request(app).post(u).send(b);

  // ── RN-302.01 — separacao e entrega por prateleira e por lote (puras) ───────────────────────────────────────────────────────
  await test('[RN-302.01] "em A-01 há 4,5 (já contando 0,5 desta entrega) para esta entrega, mas 2,5 … sobra 2, … (2,25)"', async () => {
    const s = requisitionService.mensagemSeparadoDeOutras({ gesto: 'entrega', cod: 'A-01', saldo: 4.5, jaPedido: 0.5, outrasQ: 2.5,
      numeros: ['R-1'], qty: 2.25 });
    assert.ok(s.startsWith('em A-01 há 4,5 (já contando 0,5 desta entrega) para esta entrega, mas 2,5 já está separado dali para outra '
      + 'requisição (R-1); sobra 2, que não cobre a quantidade (2,25). Escolha outro endereço'), s);
  });

  await test('[RN-302.01] a separacao com irmaos: "… e 0,75 para outra peça desta requisição; sobra 0,25 …"; o milhar "1.000,5"', async () => {
    const s = requisitionService.mensagemSeparadoDeOutras({ gesto: 'entrega', cod: 'B-02', saldo: 1000.5, jaPedido: 0, outrasQ: 999.5,
      numeros: ['R-1'], qty: 3, irmaosQ: 0.75, irmaosN: 1 });
    assert.ok(s.startsWith('em B-02 há 1.000,5 para esta entrega, mas 999,5 já está separado dali para outra requisição (R-1) e 0,75 para '
      + 'outra peça desta requisição; sobra 0,25, que não cobre a quantidade (3).'), s);
  });

  await test('[RN-302.01] "no lote L1 há 4,5 UN, mas só 1,5 podem sair nesta entrega: 1,5 UN estão bloqueadas …; 0,5 UN em inspeção …"', async () => {
    const s = requisitionService.fraseLivreDoLote({ gesto: 'entrega', lote: 'L1', saldo: 4.5, podeSair: 1.5, retido: 1.5, inspecao: 0.5,
      guardado: 0.25, jaPedido: 0.75, qty: 2.5, unidade: 'UN' });
    assert.strictEqual(s, 'no lote L1 há 4,5 UN, mas só 1,5 pode sair nesta entrega: 1,5 UN está bloqueada nele (quarentena, reprovação na '
      + 'inspeção ou com terceiro); 0,5 UN em inspeção; 0,25 UN já separada dele para outras requisições ou outras peças desta; 0,75 UN já '
      + 'pedida nesta entrega; não cobre a quantidade (2,5)');
  });

  // ── RN-302.02 — recusas do estoque (puras) ─────────────────────────────────────────────────────────────────────────────────
  await test('[RN-302.02] o ajuste que deixaria o disponivel negativo: "Ajuste para 0,5 UN … (reservada: 0,75, bloqueada: 0,25, …: 1,5 UN)"', async () => {
    const s = stockService.motivoRecusaAjustePorRetencao({ unidade: 'UN', quantidade_reservada: 0.75, quantidade_bloqueada: 0.25 }, 0.5, 0.5);
    assert.strictEqual(s, 'Ajuste para 0,5 UN deixaria o disponível negativo (reservada: 0,75, bloqueada: 0,25, separada na caixa de '
      + 'requisição: 0,5, mínimo aceitável: 1,5 UN). Resolva a retenção antes de ajustar para menos, ou ajuste para um valor maior ou igual ao mínimo.');
  });

  await test('[RN-302.02] inativar com saldo: "o saldo físico é 2,5 (bloqueado 0,5)"', async () => {
    const s = materialService.mensagemInativarComSaldo('M302', { fisico: 2.5, retidos: [['bloqueado', 0.5]], cliente: false });
    assert.ok(s.startsWith('Não é possível inativar o material M302: o saldo físico é 2,5 (bloqueado 0,5). Material inativo'), s);
  });

  // ── RN-302.02 — recusas do estoque pela rota e pelo motor ──────────────────────────────────────────────────────────────────
  const alm = await post(`${API}/almoxarifados`, { codigo: 'ALM302', nome: 'A302' });
  await post(`${API}/localizacoes`, { codigo: 'A302', descricao: 'A302', almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
  const A = await dbGet(db, "SELECT id FROM localizacoes_almoxarifado WHERE codigo = 'A302'");
  let seq = 0;
  const material = async () => {
    const c = `VR302-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, controle_lote,
      controle_serie, permite_saldo_negativo, localizacao_padrao_id, custo_unitario) VALUES (?,?,'UN',0,1,0,0,0,?,1)`, [c, c, A.id])).lastID;
    return { id, codigo: c };
  };
  const mov = async (m, body) => {
    const r = await post(`${API}/movimentacoes/v2`, { material_id: m.id, motivo: 't302', justificativa: 't302', localizacao_destino_id: A.id,
      ...body });
    assert.strictEqual(r.status, 201, `premissa: ${body.tipo} ${JSON.stringify(r.body)}`);
    return (await dbGet(db, 'SELECT id FROM movimentacoes_almoxarifado WHERE material_id = ? AND tipo = ? ORDER BY id DESC LIMIT 1',
      [m.id, body.tipo])).id;
  };

  await test('[RN-302.02] terceiro: "Retorno acima do que está no terceiro: ainda há 2,5 UN lá fora"', async () => {
    const m = await material();
    await mov(m, { tipo: 'ENTRADA', quantidade: 5 });
    await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_em_terceiros = 2.5 WHERE id = ?', [m.id]);
    await assert.rejects(() => stockService.registrarMovimentacao(db, { ...ADMIN }, { material_id: m.id, tipo: 'RETORNO_TERCEIRO',
      quantidade: 3, motivo: 't302', justificativa: 't302' }), (e) => {
      assert.strictEqual(e.message, 'Retorno acima do que está no terceiro: ainda há 2,5 UN lá fora');
      return true;
    });
  });

  await test('[RN-302.02] reserva: "Quantidade acima do saldo da reserva: 1,5" pela rota do liberar', async () => {
    const m = await material();
    await mov(m, { tipo: 'ENTRADA', quantidade: 5 });
    const r = await post(`${API}/reservas`, { material_id: m.id, quantidade: 1.5, os_referencia: 'OS-302', observacoes: 't302' });
    assert.ok(r.status === 200 || r.status === 201, `premissa: reserva ${JSON.stringify(r.body)}`);
    const id = r.body.id || (await dbGet(db, 'SELECT id FROM reservas_material_almoxarifado WHERE material_id = ?', [m.id])).id;
    const l = await post(`${API}/reservas/${id}/liberar`, { quantidade: 2 });
    assert.strictEqual(l.status, 400, JSON.stringify(l.body));
    assert.strictEqual(l.body.error, 'Quantidade acima do saldo da reserva: 1,5');
  });

  await test('[RN-302.02] estorno da saida devolvida em parte: "0,5 UN desta saída já voltou … devolução dos 2 UN que faltam"', async () => {
    const m = await material();
    await mov(m, { tipo: 'ENTRADA', quantidade: 5 });
    const saidaId = await mov(m, { tipo: 'SAIDA', quantidade: 2.5, localizacao_origem_id: A.id, localizacao_destino_id: undefined });
    const d = await post(`${API}/devolucoes`, { material_id: m.id, quantidade: 0.5, motivo: 'NAO_UTILIZADO', destino: 'ESTOQUE',
      movimentacao_saida_id: saidaId });
    assert.strictEqual(d.status, 201, `premissa: devolucao ${JSON.stringify(d.body)}`);
    const r = await post(`${API}/movimentacoes/${saidaId}/cancelar`, { motivo: 'estorno t302' });
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'Não é possível estornar: 0,5 UN desta saída já voltou pela devolução — o estorno devolveria '
      + 'de novo o que já voltou. Para desfazer o resto, registre a devolução dos 2 UN que faltam.');
  });

  await test('[RN-302.02] (Fase 5, F1) devolucao com serie: "informe 1,5 número(s) de série para 1,5 unidade(s) devolvida(s) — recebidos 1"', async () => {
    const m = await material();
    await dbRun(db, 'UPDATE materiais_almoxarifado SET controle_serie = 1 WHERE id = ?', [m.id]);
    const r = await post(`${API}/devolucoes`, { material_id: m.id, quantidade: 1.5, motivo: 'NAO_UTILIZADO', destino: 'ESTOQUE',
      series: ['S302-1'] });
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'Material com controle de série: informe 1,5 número(s) de série para 1,5 unidade(s) devolvida(s) — '
      + 'recebidos 1');
  });

  // ── RN-302.03 — avisos por e-mail ──────────────────────────────────────────────────────────────────────────────────────────
  await test('[RN-302.03] estoque minimo: "Saldo atual: 2,5 UN" e "Estoque mínimo: 1.000,5 UN" (texto, HTML e WhatsApp)', async () => {
    const msg = alertService.buildMensagem({ nome: 'M302', codigo: 'M302', unidade: 'UN', quantidade_atual: 2.5, quantidade_minima: 1000.5 });
    assert.ok(msg.text.includes('Saldo atual: 2,5 UN (ABAIXO DO MÍNIMO)'), msg.text);
    assert.ok(msg.text.includes('Estoque mínimo: 1.000,5 UN'), msg.text);
    assert.ok(msg.html.includes('2,5') && msg.html.includes('1.000,5') && !msg.html.includes('2.5'), 'html');
    assert.ok(msg.whatsapp.includes('Saldo atual: *2,5 UN*'), msg.whatsapp);
  });

  await test('[RN-302.03] a central de alertas: pedido parcial, divergencia, estoque parado (R$ 12,50), reserva, lote', async () => {
    const parcial = alerta('PEDIDO_COMPRA_PARCIAL').corpo({ numero: 'PC-1', quantidade_pedida: 10, quantidade_recebida: 2.5,
      saldo_pendente: 7.5, status: 'PARCIAL' });
    assert.ok(parcial.includes('Quantidade recebida: 2,5') && parcial.includes('Saldo pendente: 7,5'), parcial);
    const div = alerta('DIVERGENCIA_RECEBIMENTO').corpo({ material_codigo: 'M', material_nome: 'M', quantidade_esperada: 2,
      quantidade_recebida: 2.5, divergencia: 0.5, recebimento_numero: 'RC-1' });
    assert.ok(div.includes('Quantidade esperada: 2\nQuantidade recebida: 2,5\nDivergência: 0,5'), div);
    const parado = alerta('ESTOQUE_SEM_CONSUMO').corpo({ codigo: 'M', nome: 'M', quantidade_atual: 2.5, unidade: 'UN', valor_parado: 12.5 });
    assert.ok(parado.includes('Quantidade: 2,5 UN') && parado.includes('Valor parado: R$ 12,50'), parado);
    const reserva = alerta('RESERVA_PARADA').corpo({ id: 1234, material_codigo: 'M', material_nome: 'M', quantidade: 0.5,
      material_unidade: 'UN', created_at: 'x' });
    assert.ok(reserva.includes('Reserva: #1234') && reserva.includes('Quantidade: 0,5 UN'), reserva);
  });

  await test('[RN-302.03] a entrada confirmada e a chegada da requisicao: "2,5 UN"; requisicao nova, compras e lembrete: "0,5 UN"', async () => {
    const nota = receiptNotificationService.montarAvisoNota({ numero: 'RC-1', itens: [{ codigo: 'M', nome: 'M', quantidade: 2.5, unidade: 'UN' }],
      link: 'x', data_hora: 'x', usuario: 'x' });
    assert.ok(nota.corpo_texto.includes('- M — M: 2,5 UN'), nota.corpo_texto);
    const req = receiptNotificationService.montarAvisoRequisitante({ numero_requisicao: 'R-1', status: 'APROVADO', numero_recebimento: 'RC-1',
      link: 'x', materiais: [{ codigo: 'M', nome: 'M', entrou: 2.5, pendente: 0.5, reservado: 0.25, unidade: 'UN' }] });
    assert.ok(req.corpo_texto.includes('entrou 2,5 UN (pendente na requisição: 0,5 UN; reservado para a sua requisição: 0,25 UN)'),
      req.corpo_texto);
    const nova = requisitionNotificationService.buildRequisicaoMensagem({ numero: 'R-1' },
      [{ nome: 'M', codigo: 'M', quantidade_solicitada: 0.5, unidade: 'UN' }], null);
    assert.ok(nova.text.includes('1. M (M) — 0,5 UN') && nova.html.includes('0,5'), nova.text);
    const compras = requisitionPurchaseNotifyService.buildComprasMensagem({ numero: 'R-1' },
      [{ material_nome: 'M', material_codigo: 'M', quantidade: 0.5, unidade: 'UN', disponibilidade: 'parcial' }], null);
    assert.ok(compras.text.includes('Qtd solicitada: 0,5 UN') && compras.html.includes('0,5'), compras.text);
    const lembrete = requisitionReminderService.buildMensagemLembrete({ numero: 'R-1', status: 'PENDENTE' },
      [{ material_nome: 'M', material_codigo: 'M', quantidade_solicitada: 0.5, unidade: 'UN' }], 2, null);
    assert.ok(lembrete.text.includes('• M — 0,5 UN') && lembrete.html.includes('0,5'), lembrete.text);
  });

  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
